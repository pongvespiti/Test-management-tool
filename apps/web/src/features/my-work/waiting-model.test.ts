import { describe, expect, it } from '@jest/globals';
import type { MyWorkItemDTO } from '@tmt/shared';
import { groupWaiting, matchesWaiting } from './waiting-model';

const item = (over: Partial<MyWorkItemDTO>): MyWorkItemDTO => ({
  runCaseId: 1,
  displayId: 'SY-001',
  code: null,
  title: 'Power on',
  status: 'untested',
  priority: 'medium',
  estimateMinutes: null,
  runId: 4,
  runCode: 'R1',
  planId: 2,
  planDocNo: 'MY-1',
  release: null,
  build: { id: 8, name: '1.1.7(2.0.0)' },
  dueDate: null,
  from: null,
  ...over,
});

describe('waiting list', () => {
  const all = [
    item({ runCaseId: 1, status: 'untested' }),
    item({ runCaseId: 2, status: 'ng', title: 'Timer resets', displayId: 'SY-002' }),
    item({ runCaseId: 3, status: 'untested', runCode: 'R2' }),
    item({ runCaseId: 4, status: 'blocked', title: 'Defrost' }),
  ];

  it('groups into NG, Blocked, Untested and leaves empty groups out', () => {
    const groups = groupWaiting(all, '');
    expect(groups.map((g) => [g.status, g.items.length])).toEqual([
      ['ng', 1],
      ['blocked', 1],
      ['untested', 2],
    ]);
    expect(groupWaiting([all[0]!], '').map((g) => g.status)).toEqual(['untested']);
  });

  it('finds by case id, title, run, plan or build, ignoring case', () => {
    expect(matchesWaiting(all[1]!, 'sy-002')).toBe(true);
    expect(matchesWaiting(all[1]!, 'TIMER')).toBe(true);
    expect(matchesWaiting(all[2]!, 'r2')).toBe(true);
    expect(matchesWaiting(all[0]!, 'my-1')).toBe(true);
    expect(matchesWaiting(all[0]!, '2.0.0')).toBe(true);
    expect(matchesWaiting(all[0]!, 'nothing')).toBe(false);
    expect(groupWaiting(all, 'defrost').map((g) => g.status)).toEqual(['blocked']);
  });
});
