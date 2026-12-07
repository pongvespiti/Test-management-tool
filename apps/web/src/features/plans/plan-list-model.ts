import type { PlanDTO, ReleaseDTO } from '@tmt/shared';

/** Groupings of the Test plans list (View options). */
export const PLAN_GROUPINGS = [
  { value: 'release', label: 'Release' },
  { value: 'none', label: 'None' },
] as const;
export type PlanGrouping = (typeof PLAN_GROUPINGS)[number]['value'];
export const PLAN_GROUPING_VALUES = PLAN_GROUPINGS.map((g) => g.value);

export interface PlanGroup {
  /** `release-<id>` or `none`. */
  key: string;
  /** null = plans without a release. */
  release: Pick<ReleaseDTO, 'id' | 'name' | 'startDate' | 'endDate'> | null;
  plans: PlanDTO[];
}

/**
 * Plans in one group per release, in the order of the release list (newest start first, as the
 * server sends it); releases the list does not know follow by name, plans without a release last.
 * Releases without plans are left out.
 */
export function groupPlansByRelease(
  plans: readonly PlanDTO[],
  releases: readonly ReleaseDTO[],
): PlanGroup[] {
  const order = new Map(releases.map((r, i) => [r.id, i]));
  const byId = new Map(releases.map((r) => [r.id, r]));
  const groups = new Map<string, PlanGroup>();
  for (const plan of plans) {
    const key = plan.release ? `release-${plan.release.id}` : 'none';
    let group = groups.get(key);
    if (!group) {
      const known = plan.release ? byId.get(plan.release.id) : undefined;
      group = {
        key,
        release: plan.release
          ? (known ?? { ...plan.release, startDate: null, endDate: null })
          : null,
        plans: [],
      };
      groups.set(key, group);
    }
    group.plans.push(plan);
  }
  const rank = (g: PlanGroup) =>
    g.release === null ? Number.MAX_SAFE_INTEGER : (order.get(g.release.id) ?? releases.length);
  return [...groups.values()].toSorted(
    (a, b) => rank(a) - rank(b) || (a.release?.name ?? '').localeCompare(b.release?.name ?? ''),
  );
}

/** Plans the release filter keeps (`null` = every release). */
export function plansOfRelease(plans: readonly PlanDTO[], releaseId: number | null): PlanDTO[] {
  return releaseId === null ? [...plans] : plans.filter((p) => p.release?.id === releaseId);
}

/** Plans per release id (`none` for plans without a release), for the Release filter counts. */
export function countByRelease(plans: readonly PlanDTO[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of plans) {
    const key = p.release ? String(p.release.id) : 'none';
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}
