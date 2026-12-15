import { describe, expect, it } from '@jest/globals';
import { DEFAULT_RELEASE_GATE, emptyCounts, type StatusCounts } from '@tmt/shared';
import {
  NO_SECTION,
  releaseSummaryOf,
  type ReleaseSummaryInput,
  type SummaryDefect,
} from './release-summary.js';

const builds = [
  { id: 1, name: '1.0', builtDate: '2026-11-03' },
  { id: 2, name: '2.0', builtDate: '2026-11-17' },
  { id: 3, name: '3.0', builtDate: null },
];

function defect(over: Partial<SummaryDefect> = {}): SummaryDefect {
  return {
    severity: 'minor',
    status: 'open',
    foundInBuildId: 1,
    fixedInBuildId: null,
    source: { suite: 'Unit', section: 'Mode' },
    ...over,
  };
}

function counts(over: Partial<StatusCounts>): StatusCounts {
  return { ...emptyCounts(), ...over };
}

function input(over: Partial<ReleaseSummaryInput> = {}): ReleaseSummaryInput {
  return {
    release: { id: 9, name: 'R1' },
    builds,
    selectedBuildIds: [],
    notCounted: ['rejected'],
    defects: [],
    progress: counts({ ok: 9, ng: 1 }),
    buildResults: new Map(),
    gate: DEFAULT_RELEASE_GATE,
    ...over,
  };
}

describe('releaseSummaryOf', () => {
  // Build 1 finds 3 (1 critical, 2 major); build 2 finds 1 and closes 2; build 3 closes 2.
  const defects = [
    defect({ severity: 'critical', status: 'closed', fixedInBuildId: 2 }),
    defect({ severity: 'major', status: 'closed', fixedInBuildId: 2 }),
    defect({ severity: 'major', status: 'closed', fixedInBuildId: 3 }),
    defect({ foundInBuildId: 2, status: 'closed', fixedInBuildId: 3, source: null }),
  ];

  it('counts new, closed, cumulative still open and closure rate per build', () => {
    const r = releaseSummaryOf(input({ defects }));
    expect(r.perBuild.map((b) => [b.found, b.closed, b.stillOpen, b.closureRate])).toEqual([
      [3, 0, 3, 0],
      [1, 2, 2, 0.5],
      [0, 2, 0, 1],
    ]);
    expect(r.perBuild[0]?.bySeverity).toEqual({ critical: 1, major: 2, minor: 0, trivial: 0 });
    expect(r.totals).toMatchObject({ found: 4, closed: 4, stillOpen: 0, closureRate: 1 });
    expect(r.defects).toMatchObject({
      found: 4,
      buildsWithDefects: 2,
      closed: 4,
      closureRate: 1,
      notLinked: 1,
      noBuild: 0,
      excluded: 0,
    });
    expect(r.lastBuild?.id).toBe(3);
    expect(r.selectedBuildIds).toEqual([]);
  });

  it('leaves out not-counted statuses and counts them as excluded', () => {
    const r = releaseSummaryOf(
      input({ defects: [defect({ status: 'rejected' }), defect({ severity: 'major' })] }),
    );
    expect(r.defects.found).toBe(1);
    expect(r.defects.excluded).toBe(1);
    expect(r.defects.openMajor).toBe(1);
    expect(r.notCounted).toEqual(['rejected']);
    expect(
      releaseSummaryOf(input({ notCounted: [], defects: [defect({ status: 'rejected' })] })).defects
        .found,
    ).toBe(1);
  });

  it('keeps defects without a found build out of the build rows but in the totals', () => {
    const r = releaseSummaryOf(
      input({ defects: [defect({ foundInBuildId: null, status: 'closed', fixedInBuildId: 2 })] }),
    );
    expect(r.defects.noBuild).toBe(1);
    expect(r.perBuild.every((b) => b.closed === 0 && b.stillOpen === 0)).toBe(true);
    expect(r.defects.closed).toBe(1);
  });

  it('counts a closed defect with no fix build as closed where it was found', () => {
    const r = releaseSummaryOf(
      input({ defects: [defect({ status: 'closed', foundInBuildId: 2 })] }),
    );
    expect(r.perBuild[1]).toMatchObject({ found: 1, closed: 1, stillOpen: 0 });
  });

  it('counts a defect fixed in a build of another release as closed where it was found', () => {
    const r = releaseSummaryOf(
      input({ defects: [defect({ status: 'closed', foundInBuildId: 2, fixedInBuildId: 99 })] }),
    );
    expect(r.perBuild.map((b) => [b.found, b.closed, b.stillOpen])).toEqual([
      [0, 0, 0],
      [1, 1, 0],
      [0, 0, 0],
    ]);
    expect(r.totals).toMatchObject({ closed: 1, stillOpen: 0, closureRate: 1 });
    expect(r.defects.closureRate).toBe(1);
  });

  it('never counts a defect as closed before the build it was found in', () => {
    const r = releaseSummaryOf(
      input({ defects: [defect({ status: 'closed', foundInBuildId: 3, fixedInBuildId: 1 })] }),
    );
    expect(r.perBuild.map((b) => [b.found, b.closed, b.stillOpen])).toEqual([
      [0, 0, 0],
      [0, 0, 0],
      [1, 1, 0],
    ]);
  });

  it('notes a defect found in a build of another release instead of dropping it silently', () => {
    const r = releaseSummaryOf(input({ defects: [...defects, defect({ foundInBuildId: 99 })] }));
    expect(r.defects).toMatchObject({ found: 5, noBuild: 1, buildsWithDefects: 2 });
    expect(r.totals.found).toBe(4);
    expect(r.totals.found + r.defects.noBuild).toBe(r.defects.found);
  });

  it('with builds chosen, shows their rows and counts only defects found in them', () => {
    const r = releaseSummaryOf(input({ defects, selectedBuildIds: [2, 3] }));
    expect(r.perBuild.map((b) => b.id)).toEqual([2, 3]);
    expect(r.defects.found).toBe(1);
    expect(r.perBuild.map((b) => [b.found, b.closed, b.stillOpen])).toEqual([
      [1, 0, 1],
      [0, 1, 0],
    ]);
    expect(r.selectedBuildIds).toEqual([2, 3]);
    expect(r.builds).toHaveLength(3);
  });

  it('takes each build pass rate from its latest results and leaves it empty without runs', () => {
    const r = releaseSummaryOf(input({ buildResults: new Map([[1, counts({ ok: 3, ng: 1 })]]) }));
    expect(r.perBuild.map((b) => b.passRate)).toEqual([0.75, null, null]);
  });

  it('checks the gate against open defects, executed share and pass rate', () => {
    const r = releaseSummaryOf(
      input({
        defects: [defect({ severity: 'critical' })],
        progress: counts({ ok: 19, untested: 1 }),
      }),
    );
    expect(r.progress).toMatchObject({ total: 20, executed: 19, passRate: 1 });
    expect(r.gate.criteria.map((c) => [c.key, c.actual, c.passed])).toEqual([
      ['openCritical', 1, false],
      ['openMajor', 0, true],
      ['executedPct', 95, true],
      ['passRatePct', 100, true],
    ]);
    expect(r.gate).toMatchObject({ met: 3, ready: false, settings: DEFAULT_RELEASE_GATE });
  });

  it('groups by suite › section, most first, unsectioned under a placeholder', () => {
    const r = releaseSummaryOf(
      input({
        defects: [
          defect({ source: { suite: 'B', section: null } }),
          defect({ source: { suite: 'A', section: 'X' }, status: 'closed' }),
          defect({ source: { suite: 'A', section: 'X' } }),
        ],
      }),
    );
    expect(r.bySource).toEqual([
      { suite: 'A', section: 'X', closed: 1, open: 1 },
      { suite: 'B', section: NO_SECTION, closed: 0, open: 1 },
    ]);
  });

  it('handles a release with no builds and no defects', () => {
    const r = releaseSummaryOf(input({ builds: [], progress: emptyCounts() }));
    expect(r.lastBuild).toBeNull();
    expect(r.totals).toMatchObject({ stillOpen: 0, closureRate: null });
    expect(r.defects.closureRate).toBeNull();
    expect(r.gate.ready).toBe(false);
  });
});
