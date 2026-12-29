import { describe, expect, it } from '@jest/globals';
import { teamFiltersSchema } from '@tmt/shared';
import { toRunFacts, type CaseCell, type RunRow } from './team.facts.js';
import { loadOf } from './team-load.rules.js';
import { inView, matches, releaseScope, sortRuns, topicsOf } from './team.rules.js';

const TODAY = '2026-03-10';

const cell = (over: Partial<CaseCell> = {}): CaseCell => ({
  assigneeId: null,
  status: 'untested',
  cases: 1,
  minutes: 10,
  withoutEstimate: 0,
  recent: 0,
  ...over,
});

let nextId = 0;
const run = (over: Partial<RunRow> = {}, cells: CaseCell[] = [cell()]) => {
  nextId += 1;
  return toRunFacts(
    {
      id: nextId,
      code: `RUN_${nextId}`,
      scenario: null,
      sortOrder: nextId,
      planId: 1,
      planDocNo: 'DOC-1',
      planStatus: 'in_progress',
      releaseId: 1,
      suite: { id: 1, name: 'Alpha', prefix: 'AL', sortOrder: 1 },
      topic: 'Power',
      build: null,
      testerId: null,
      tester: over.testerId ? { id: over.testerId, username: 't', displayName: 'Tester' } : null,
      dueDate: null,
      ...over,
    },
    cells,
    TODAY,
  );
};

const filters = (query: object) => teamFiltersSchema.parse(query);
const done = [cell({ status: 'ok' })];

describe('run facts', () => {
  it('moves the untested cases without an assignee only', () => {
    const facts = run({}, [
      cell({ cases: 9, minutes: 90, withoutEstimate: 2 }),
      cell({ assigneeId: 5, cases: 4, minutes: 40 }),
      cell({ status: 'ok', cases: 7 }),
    ]);
    expect(facts).toMatchObject({
      total: 20,
      movingCases: 9,
      movingMinutes: 90,
      movingWithoutEstimate: 2,
      remainingMinutes: 130,
      state: 'in_progress',
    });
  });

  it('is never overdue without cases or in a completed plan', () => {
    const late = { dueDate: '2026-03-09' };
    expect(run(late).overdue).toBe(true);
    expect(run({ dueDate: TODAY }).overdue).toBe(false);
    expect(run(late, []).overdue).toBe(false);
    expect(run({ ...late, planStatus: 'completed' }).overdue).toBe(false);
  });
});

describe('release choice', () => {
  it('shows active releases and releaseless runs, or everything when none is active', () => {
    const scope = releaseScope(undefined, new Set([1]));
    expect(scope.choice).toBe('active');
    expect([1, 2, null].map((r) => scope.has(r))).toEqual([true, false, true]);
    expect(releaseScope(undefined, new Set()).choice).toBe('all');
    expect([1, null].map((r) => releaseScope('none', new Set([1])).has(r))).toEqual([false, true]);
    expect([1, 2].map((r) => releaseScope(2, new Set([1])).has(r))).toEqual([false, true]);
  });
});

describe('filters and views', () => {
  it('asks for every word, as plain text', () => {
    const r = run({
      code: 'R1',
      scenario: 'Cold start 100%',
      tester: { id: 3, username: 'b', displayName: 'Bee' },
    });
    expect(matches(r, filters({ q: 'power bee 100%' }))).toBe(true);
    expect(matches(r, filters({ q: 'power zed' }))).toBe(false);
    expect(matches(r, filters({ q: '_' }))).toBe(false);
  });

  it('takes a person who tests the run or has a case in it', () => {
    const r = run({ testerId: 3 }, [cell({ assigneeId: 4 })]);
    expect([3, 4, 5].map((person) => matches(r, filters({ person })))).toEqual([true, true, false]);
  });

  it('counts an unfinished run of a completed plan as unfinished, not as without tester', () => {
    const r = run({ planStatus: 'completed' });
    expect([inView(r, 'unfinished'), inView(r, 'noTester')]).toEqual([true, false]);
  });
});

describe('order and groups', () => {
  it('lists open runs first: overdue, without tester, by date; done runs last', () => {
    const finished = run({ dueDate: '2026-01-01' }, done);
    const undated = run({ testerId: 1 });
    const dated = run({ testerId: 1, dueDate: '2026-04-01' });
    const free = run({ dueDate: '2026-05-01' });
    const late = run({ testerId: 1, dueDate: '2026-03-01' });
    const all = [finished, undated, dated, free, late];
    expect(sortRuns(all, 'group', all)).toEqual([late, free, dated, undated, finished]);
    expect(sortRuns(all, 'due', all)).toEqual([late, dated, free, undated, finished]);
  });

  it('keeps the topic order when a filter leaves out the first runs of a topic', () => {
    const a = run();
    const b = run({ topic: 'Beta', suite: { id: 2, name: 'B', prefix: 'B', sortOrder: 2 } });
    const c = run({ suite: { id: 3, name: 'C', prefix: 'C', sortOrder: 3 } });
    expect(sortRuns([b, c], 'group', [a, b, c])).toEqual([c, b]);
  });

  it('puts the unfinished runs of completed plans after the runs that can be handed out', () => {
    const locked = run({ planStatus: 'completed', dueDate: '2026-01-01' });
    const open = run({ testerId: 1 });
    const finished = run({}, done);
    const all = [finished, locked, open];
    expect(sortRuns(all, 'group', all)).toEqual([open, locked, finished]);
  });

  it('keeps the sub topics of a topic together and leaves out groups without a match', () => {
    const a = run();
    const b = run({ topic: 'Beta', suite: { id: 2, name: 'B', prefix: 'B', sortOrder: 2 } });
    const c = run({ suite: { id: 3, name: 'C', prefix: 'C', sortOrder: 3 } });
    expect(sortRuns([a, b, c], 'group', [a, b, c])).toEqual([a, c, b]);
    const topics = topicsOf([a, b, c], new Set([c.id]));
    expect(topics).toHaveLength(1);
    expect(topics[0]).toMatchObject({ topic: 'Power', runs: 2, matching: 1 });
    expect(topics[0]!.suites.map((s) => s.suite.id)).toEqual([3]);
  });
});

describe('load', () => {
  it('counts every run and case once per row and in total', () => {
    const runs = [
      run({ testerId: 1 }, [cell({ cases: 3 }), cell({ assigneeId: 2, cases: 2 })]),
      run({ planStatus: 'completed', testerId: 1 }),
      run({ releaseId: 2 }, [cell({ cases: 5 })]),
    ];
    const active = releaseScope('active', new Set([1, 2]));
    const { rows, total } = loadOf(runs, releaseScope(1, new Set([1, 2])), active, [9]);
    expect(rows.get(1)).toMatchObject({
      runs: { all: 2, open: 1, completedUnfinished: 1 },
      cases: { total: 4 },
      left: { cases: 3, byRelease: [{ releaseId: 1, cases: 3 }], allActive: 3 },
    });
    expect(rows.get(2)).toMatchObject({
      runs: { all: 0 },
      inOthers: { runs: 1, cases: 2, casesLeft: 2 },
    });
    expect(rows.get(9)!.cases.total).toBe(0);
    expect(rows.get(null)!.runs.all).toBe(0);
    expect(total).toMatchObject({ runs: { all: 2 }, left: { cases: 5, allActive: 10 } });
  });
});
