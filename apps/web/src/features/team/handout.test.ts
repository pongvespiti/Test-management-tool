import { describe, expect, it, jest } from '@jest/globals';
import type { TeamAssignResultDTO } from '@tmt/shared';
import { asStored, holdRuns, mergeHeld, withHeldTopics } from './held';
import { boxState, pickOf, pressUnticks, rangeBetween, splitGroup } from './picks';
import { inOrder, previewRows, summarize, type PreviewContext } from './preview';
import { buildItems, sendInParts, undoItem } from './send';
import { ann, makeTeamLoad, makeTeamRun, makeTeamTopics, tom } from './test-fixtures';

const free = pickOf(makeTeamRun({ id: 1, tester: null, movingCases: 3, movingMinutes: 30 }));
const held = pickOf(
  makeTeamRun({ id: 2, tester: tom, movingCases: 2, dueDate: '2026-10-01', overdue: true }),
);
const other = pickOf(makeTeamRun({ id: 3, tester: ann }));

const ctx: PreviewContext = {
  choice: 'active',
  activeIds: new Set([5]),
  today: '2026-11-01',
  due: { mode: 'keep' },
};

describe('ticking', () => {
  it('takes only the runs without a tester, and in a person view only theirs', () => {
    const all = [free, held, other];
    expect(splitGroup(all, undefined)).toEqual({ first: [free], more: [held, other] });
    expect(splitGroup(all, tom.id)).toEqual({ first: [held], more: [] });
  });

  it('is full only when every run is ticked', () => {
    expect(boxState([free, held], new Map())).toBe(false);
    expect(boxState([free, held], new Map([[1, free]]))).toBe('indeterminate');
    expect(boxState([free], new Map([[1, free]]))).toBe(true);
    expect(pressUnticks([free, held], new Map([[1, free]]), undefined)).toBe(true);
    expect(pressUnticks([held], new Map(), undefined)).toBe(false);
    expect(pressUnticks([held], new Map([[2, held]]), undefined)).toBe(true);
  });

  it('ranges over the order on screen', () => {
    expect(rangeBetween([4, 1, 2, 3], 3, 1)).toEqual([1, 2, 3]);
    expect(rangeBetween([1], 9, 1)).toEqual([1]);
  });
});

describe('the preview', () => {
  it('sums moving cases and names the givers', () => {
    const sum = summarize([free, held]);
    expect(sum).toMatchObject({ runs: 2, cases: 5, noTester: 1, overdue: 1 });
    expect(sum.givers).toEqual([{ user: tom, count: 1 }]);
  });

  it('puts givers first, and shows what each load becomes', () => {
    const rows = previewRows(makeTeamLoad().rows, [free, held], ctx);
    expect(rows.map((r) => r.user.displayName)).toEqual(['Tom', 'Ann']);
    // Tom has the held run: given to him only the free one is added.
    expect(rows[0]).toMatchObject({ held: 1, hasAll: false });
    expect(rows[0]!.gets.left).toBe(rows[0]!.before.left + 3);
    expect(rows[0]!.loses.left).toBe(rows[0]!.before.left - 2);
    expect(rows[1]!.gets).toEqual({
      left: rows[1]!.before.left + 5,
      overdue: rows[1]!.before.overdue + 1,
    });
  });

  it('counts no overdue after a later date, and nothing for another release', () => {
    const later = previewRows(makeTeamLoad().rows, [held], {
      ...ctx,
      due: { mode: 'date', date: '2026-12-01' },
    });
    const annRow = later.find((r) => r.user.id === ann.id)!;
    expect(annRow.gets.overdue).toBe(annRow.before.overdue);
    const outside = previewRows(makeTeamLoad().rows, [held], { ...ctx, choice: 4 });
    const same = outside.find((r) => r.user.id === ann.id)!;
    expect(same.gets).toEqual(same.before);
  });

  it('keeps the order of the last tick', () => {
    const rows = previewRows(makeTeamLoad().rows, [free], ctx);
    expect(inOrder(rows, [ann.id, tom.id]).map((r) => r.user.id)).toEqual([ann.id, tom.id]);
  });
});

describe('sending', () => {
  it('builds items with what was seen, leaving out what would not change', () => {
    expect(buildItems([free, held], tom.id, { mode: 'keep' })).toEqual([
      { runId: 1, expectedTesterId: null, expectedDueDate: free.dueDate, testerId: tom.id },
    ]);
    expect(buildItems([held], 'keep', { mode: 'clear' })).toEqual([
      {
        runId: 2,
        expectedTesterId: tom.id,
        expectedDueDate: '2026-10-01',
        testerId: tom.id,
        dueDate: null,
      },
    ]);
  });

  it('swaps what was written and what was there for Undo', () => {
    const [sent] = buildItems([held], ann.id, { mode: 'date', date: '2026-12-01' });
    const result: TeamAssignResultDTO = {
      runId: 2,
      outcome: 'given',
      testerId: ann.id,
      dueDate: '2026-12-01',
    };
    expect(undoItem(sent!, result)).toEqual({
      runId: 2,
      expectedTesterId: ann.id,
      expectedDueDate: '2026-12-01',
      testerId: tom.id,
      dueDate: '2026-10-01',
    });
  });

  it('sends in parts and keeps what was not sent', async () => {
    const items = buildItems([free, held, other], null, { mode: 'clear' });
    const send = jest
      .fn<(part: typeof items) => Promise<TeamAssignResultDTO[]>>()
      .mockResolvedValueOnce([{ runId: 1, outcome: 'given', testerId: null, dueDate: null }])
      .mockRejectedValueOnce(new Error('offline'));
    const sent = await sendInParts(items, 1, send);
    expect(sent.results).toHaveLength(1);
    expect(sent.rest.map((i) => i.runId)).toEqual([2, 3]);
    expect(sent.error).toBeInstanceOf(Error);
  });
});

describe('held rows', () => {
  const runs = [1, 2, 3].map((id) => makeTeamRun({ id }));

  it('go back to their place', () => {
    const kept = holdRuns(runs, new Set([2, 1]));
    expect(mergeHeld([runs[2]!], kept).map((r) => r.id)).toEqual([1, 2, 3]);
    expect(mergeHeld(runs, kept)).toHaveLength(3);
  });

  it('keep their topic in the list, and show what is stored', () => {
    const all = makeTeamTopics().topics;
    const kept = holdRuns(runs, new Set([1]));
    expect(withHeldTopics(all, [], kept)).toEqual([{ ...all[0]!, matching: 0 }]);
    expect(withHeldTopics(all, [], [])).toEqual([]);
    const stored = asStored(runs[0]!, { tester: ann, dueDate: '2026-10-29' }, '2026-11-01');
    expect(stored).toMatchObject({ tester: ann, overdue: true, overdueDays: 3 });
  });
});
