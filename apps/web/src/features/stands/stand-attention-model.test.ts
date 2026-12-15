import { describe, expect, it } from '@jest/globals';
import type { StandIssueDTO, StandRequestDTO } from '@tmt/shared';
import { attentionGroups, groupRequests, requestMatches } from './stand-attention-model';

const ref = (id: number, displayName: string) => ({ id, displayName, username: `u${id}` });
const issue = (id: number, createdAt: string, resolvedAt: string | null = null) =>
  ({
    id,
    standId: 1,
    standCode: 'L1/A-1',
    text: `Problem ${id}`,
    createdAt,
    resolvedAt,
  }) as StandIssueDTO;
const req = (id: number, status: StandRequestDTO['status'], createdAt = '2026-12-01') =>
  ({
    id,
    status,
    createdAt,
    standCode: 'L1/B-1',
    zoneName: 'Zone B',
    project: { id: 3, key: 'ACS', name: 'ACS' },
    requestedBy: ref(1, 'Alice Tester'),
    technician: ref(9, 'Tina Tech'),
  }) as StandRequestDTO;

describe('attentionGroups', () => {
  it('keeps open problems and open requests, newest first, narrowed by kind', () => {
    const issues = [
      issue(1, '2026-12-01'),
      issue(2, '2026-12-02'),
      issue(3, '2026-12-03', '2026-12-03'),
    ];
    const requests = [
      req(4, 'requested', '2026-12-01'),
      req(5, 'accepted', '2026-12-02'),
      req(6, 'done'),
    ];
    const all = attentionGroups(issues, requests, 'all');
    expect(all.problems.map((i) => i.id)).toEqual([2, 1]);
    expect(all.requests.map((r) => r.id)).toEqual([5, 4]);
    expect(attentionGroups(issues, requests, 'problems').requests).toEqual([]);
    expect(attentionGroups(issues, requests, 'requests').problems).toEqual([]);
  });
});

describe('groupRequests', () => {
  it('groups by state in the workflow order and leaves out empty ones', () => {
    const groups = groupRequests([req(1, 'done'), req(2, 'requested'), req(3, 'done')]);
    expect(groups.map((g) => [g.status, g.items.map((r) => r.id)])).toEqual([
      ['requested', [2]],
      ['done', [1, 3]],
    ]);
  });
});

describe('requestMatches', () => {
  it('matches the description, stand, zone, people and project, ignoring case', () => {
    const r = req(1, 'requested');
    expect(requestMatches(r, '', 'Install ACU-35')).toBe(true);
    expect(requestMatches(r, 'acu-35', 'Install ACU-35')).toBe(true);
    expect(requestMatches(r, 'b-1', 'Install ACU-35')).toBe(true);
    expect(requestMatches(r, 'tina', 'Install ACU-35')).toBe(true);
    expect(requestMatches(r, 'acs', 'Install ACU-35')).toBe(true);
    expect(requestMatches(r, 'zzz', 'Install ACU-35')).toBe(false);
  });
});
