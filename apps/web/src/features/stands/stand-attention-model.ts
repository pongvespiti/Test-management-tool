/** Pure helpers of the "Needs attention" queue and of the grouped request list. */
import {
  OPEN_STAND_REQUEST_STATUSES,
  STAND_REQUEST_STATUSES,
  type StandIssueDTO,
  type StandRequestDTO,
  type StandRequestStatus,
} from '@tmt/shared';

export type AttentionKind = 'all' | 'problems' | 'requests';

export interface AttentionGroups {
  problems: StandIssueDTO[];
  requests: StandRequestDTO[];
}

const newestFirst = <T extends { createdAt: string }>(a: T, b: T) =>
  b.createdAt.localeCompare(a.createdAt);

/**
 * What needs someone's attention: the open problems first, then the requests a technician still
 * has to act on; each newest first. `kind` narrows it to one of the two.
 */
export function attentionGroups(
  issues: readonly StandIssueDTO[],
  requests: readonly StandRequestDTO[],
  kind: AttentionKind,
): AttentionGroups {
  return {
    problems:
      kind === 'requests' ? [] : issues.filter((i) => i.resolvedAt === null).toSorted(newestFirst),
    requests:
      kind === 'problems'
        ? []
        : requests
            .filter((r) => OPEN_STAND_REQUEST_STATUSES.includes(r.status))
            .toSorted(newestFirst),
  };
}

export const attentionCount = (g: AttentionGroups) => g.problems.length + g.requests.length;

export interface RequestGroup {
  status: StandRequestStatus;
  items: StandRequestDTO[];
}

/** Requests grouped by state in the workflow order (requested → accepted → …); empty ones left out. */
export function groupRequests(requests: readonly StandRequestDTO[]): RequestGroup[] {
  return STAND_REQUEST_STATUSES.map((status) => ({
    status,
    items: requests.filter((r) => r.status === status),
  })).filter((g) => g.items.length > 0);
}

/** Does a request match what was typed (stand, unit, title, people, project)? Empty = all. */
export function requestMatches(r: StandRequestDTO, text: string, described: string): boolean {
  const q = text.trim().toLowerCase();
  if (!q) return true;
  return [
    described,
    r.standCode,
    r.zoneName,
    r.requestedBy.displayName,
    r.technician.displayName,
    r.project?.key,
  ]
    .filter(Boolean)
    .some((v) => v!.toLowerCase().includes(q));
}
