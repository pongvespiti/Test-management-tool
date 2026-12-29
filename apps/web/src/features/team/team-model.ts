/** Pure rules of the Team page: the order of the people, their other releases, the release counts. */
import type { TeamLoadRowDTO, TeamReleaseChoice, TeamTopicsDTO } from '@tmt/shared';

/**
 * With one release shown: the cases the person has left in the other releases being tested
 * ("+N"). 0 when every release being tested is shown.
 */
export function otherActiveLeft(
  row: Pick<TeamLoadRowDTO, 'left'>,
  choice: TeamReleaseChoice,
  activeReleaseIds: ReadonlySet<number>,
): number {
  if (choice === 'active' || choice === 'all') return 0;
  const shownIsActive = choice === 'none' || activeReleaseIds.has(choice);
  return Math.max(0, row.left.allActive - (shownIsActive ? row.left.cases : 0));
}

export type PeopleOrder = 'least' | 'most';

/** No tester first; then by the cases left (other releases counted in), then by name. */
export function sortPeople(
  rows: readonly TeamLoadRowDTO[],
  order: PeopleOrder,
  extra: (row: TeamLoadRowDTO) => number,
): TeamLoadRowDTO[] {
  const sign = order === 'least' ? 1 : -1;
  const left = (row: TeamLoadRowDTO) => row.left.cases + extra(row);
  return rows.toSorted(
    (a, b) =>
      Number(a.user !== null) - Number(b.user !== null) ||
      sign * (left(a) - left(b)) ||
      (a.user?.displayName ?? '').localeCompare(b.user?.displayName ?? ''),
  );
}

/** Runs of every release being tested, with the runs of plans without a release. */
export function activeRuns(data: Pick<TeamTopicsDTO, 'releases' | 'runsWithoutRelease'>): number {
  return data.releases
    .filter((r) => r.status === 'active')
    .reduce((sum, r) => sum + r.runs, data.runsWithoutRelease);
}
