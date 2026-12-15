import {
  DEFECT_SEVERITIES,
  evaluateReleaseGate,
  executedOf,
  passRateOf,
  progressOf,
  totalOf,
  type DefectSeverity,
  type DefectStatus,
  type ReleaseGate,
  type ReleaseSummaryBuildDTO,
  type ReleaseSummaryDTO,
  type ReleaseSummaryRowDTO,
  type StatusCounts,
} from '@tmt/shared';

/** Shown for a linked run case outside any section. */
export const NO_SECTION = '(No section)';

/** A defect of the release with where it was found and fixed. */
export interface SummaryDefect {
  severity: DefectSeverity;
  status: DefectStatus;
  foundInBuildId: number | null;
  fixedInBuildId: number | null;
  /** Suite and top section of the first linked run case; null when not linked to one. */
  source: { suite: string; section: string | null } | null;
}

export interface ReleaseSummaryInput {
  release: { id: number; name: string };
  /** Every build of the release, oldest first. */
  builds: ReleaseSummaryBuildDTO[];
  /** Chosen builds; empty = all. */
  selectedBuildIds: number[];
  notCounted: DefectStatus[];
  defects: SummaryDefect[];
  /** Current results of the run cases covered. */
  progress: StatusCounts;
  /** Latest result per library case over the runs of each build. */
  buildResults: ReadonlyMap<number, StatusCounts>;
  gate: ReleaseGate;
}

function bySeverity(): Record<DefectSeverity, number> {
  return Object.fromEntries(DEFECT_SEVERITIES.map((s) => [s, 0])) as Record<DefectSeverity, number>;
}

function ratio(part: number, whole: number): number | null {
  return whole === 0 ? null : part / whole;
}

/** Where a defect sits in the release's build order: found at, and closed at (null = open). */
interface Placed {
  defect: SummaryDefect;
  found: number;
  closed: number | null;
}

/**
 * Places the defects found in a build of this release. A closed defect counts as closed in its fix
 * build; when that is empty, outside the release or before the found build, where it was found.
 * Defects found in no build of the release are left out (they are the "no build" note).
 */
function placeDefects(builds: ReleaseSummaryBuildDTO[], defects: SummaryDefect[]): Placed[] {
  const pos = new Map(builds.map((b, i) => [b.id, i]));
  const at = (id: number | null) => (id === null ? undefined : pos.get(id));
  return defects.flatMap((d) => {
    const found = at(d.foundInBuildId);
    if (found === undefined) return [];
    const closed = d.status === 'closed' ? Math.max(found, at(d.fixedInBuildId) ?? found) : null;
    return [{ defect: d, found, closed }];
  });
}

/**
 * Rows of the chosen builds. New = found in the build; closed = counted as closed in it; still
 * open and the closure rate are cumulative over the release's build order up to that build.
 */
function perBuild(
  builds: ReleaseSummaryBuildDTO[],
  shown: ReleaseSummaryBuildDTO[],
  defects: SummaryDefect[],
  buildResults: ReadonlyMap<number, StatusCounts>,
): ReleaseSummaryRowDTO[] {
  const placed = placeDefects(builds, defects);
  const pos = new Map(builds.map((b, i) => [b.id, i]));
  return shown.map((b) => {
    const here = pos.get(b.id)!;
    const found = placed.filter((p) => p.found === here);
    const sev = bySeverity();
    for (const p of found) sev[p.defect.severity] += 1;
    const cumFound = placed.filter((p) => p.found <= here).length;
    const cumClosed = placed.filter((p) => p.closed !== null && p.closed <= here).length;
    const counts = buildResults.get(b.id);
    return {
      ...b,
      bySeverity: sev,
      found: found.length,
      closed: placed.filter((p) => p.closed === here).length,
      stillOpen: cumFound - cumClosed,
      closureRate: ratio(cumClosed, cumFound),
      passRate: counts ? passRateOf(counts) : null,
    };
  });
}

function bySource(defects: SummaryDefect[]): ReleaseSummaryDTO['bySource'] {
  const groups = new Map<string, ReleaseSummaryDTO['bySource'][number]>();
  for (const d of defects) {
    if (!d.source) continue;
    const section = d.source.section?.trim() || NO_SECTION;
    const key = `${d.source.suite}\u0000${section}`;
    const g = groups.get(key) ?? { suite: d.source.suite, section, closed: 0, open: 0 };
    if (d.status === 'closed') g.closed += 1;
    else g.open += 1;
    groups.set(key, g);
  }
  return [...groups.values()].toSorted(
    (a, b) =>
      b.closed + b.open - (a.closed + a.open) ||
      a.suite.localeCompare(b.suite) ||
      a.section.localeCompare(b.section),
  );
}

/**
 * Release summary from the loaded facts. Defects with a "not counted" status are left out; with
 * builds chosen, only defects found in them count.
 */
export function releaseSummaryOf(input: ReleaseSummaryInput): ReleaseSummaryDTO {
  const chosen = new Set(input.selectedBuildIds);
  const shown = chosen.size === 0 ? input.builds : input.builds.filter((b) => chosen.has(b.id));
  const counted = input.defects.filter((d) => !input.notCounted.includes(d.status));
  const defects =
    chosen.size === 0
      ? counted
      : counted.filter((d) => d.foundInBuildId !== null && chosen.has(d.foundInBuildId));
  const open = defects.filter((d) => d.status !== 'closed');
  const openOf = (s: DefectSeverity) => open.filter((d) => d.severity === s).length;
  const closed = defects.length - open.length;
  const passRate = passRateOf(input.progress);
  const rows = perBuild(input.builds, shown, defects, input.buildResults);
  const totalsBySeverity = bySeverity();
  for (const r of rows) for (const s of DEFECT_SEVERITIES) totalsBySeverity[s] += r.bySeverity[s];
  const last = rows.at(-1);
  const releaseBuildIds = new Set(input.builds.map((b) => b.id));
  const inRelease = (id: number | null): id is number => id !== null && releaseBuildIds.has(id);
  const facts = {
    openCritical: openOf('critical'),
    openMajor: openOf('major'),
    executed: progressOf(input.progress),
    passRate,
  };
  return {
    release: input.release,
    builds: input.builds,
    selectedBuildIds: shown.length === input.builds.length ? [] : shown.map((b) => b.id),
    lastBuild: shown.at(-1) ?? null,
    notCounted: input.notCounted,
    gate: { ...evaluateReleaseGate(input.gate, facts), settings: input.gate },
    progress: {
      total: totalOf(input.progress),
      executed: executedOf(input.progress),
      counts: input.progress,
      passRate,
    },
    defects: {
      found: defects.length,
      buildsWithDefects: new Set(defects.map((d) => d.foundInBuildId).filter(inRelease)).size,
      openCritical: facts.openCritical,
      openMajor: facts.openMajor,
      closed,
      closureRate: ratio(closed, defects.length),
      notLinked: defects.filter((d) => !d.source).length,
      noBuild: defects.filter((d) => !inRelease(d.foundInBuildId)).length,
      excluded: input.defects.length - counted.length,
    },
    perBuild: rows,
    totals: {
      bySeverity: totalsBySeverity,
      found: rows.reduce((n, r) => n + r.found, 0),
      closed: rows.reduce((n, r) => n + r.closed, 0),
      stillOpen: last?.stillOpen ?? 0,
      closureRate: last?.closureRate ?? null,
    },
    bySource: bySource(defects),
  };
}
