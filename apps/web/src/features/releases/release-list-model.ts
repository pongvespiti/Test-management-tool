import type { ReleaseDTO, ReleaseStatus } from '@tmt/shared';

/** Order of the status groups on the Releases page (board 4G). */
export const RELEASE_GROUP_ORDER: readonly ReleaseStatus[] = ['active', 'planned', 'completed'];

export interface ReleaseGroup {
  status: ReleaseStatus;
  releases: ReleaseDTO[];
}

/** Releases in one group per status (Active, Planned, Completed); every status has a group. */
export function groupReleasesByStatus(releases: readonly ReleaseDTO[]): ReleaseGroup[] {
  return RELEASE_GROUP_ORDER.map((status) => ({
    status,
    releases: releases.filter((r) => r.status === status),
  }));
}

/** Search of the release list: name or description (needle already lower-case). */
export function releaseMatches(release: ReleaseDTO, needle: string): boolean {
  if (!needle) return true;
  return (
    release.name.toLowerCase().includes(needle) ||
    (release.description ?? '').toLowerCase().includes(needle)
  );
}

/**
 * Whether a release shows its builds: active releases start open, the others closed; `flipped`
 * holds the releases the user opened or closed against that default.
 */
export function buildsOpen(release: ReleaseDTO, flipped: ReadonlySet<number>): boolean {
  return (release.status === 'active') !== flipped.has(release.id);
}
