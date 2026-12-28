import { describe, expect, it } from '@jest/globals';
import { emptyCounts, type StatusCounts, type TraceabilityDTO } from '@tmt/shared';
import {
  daysBetween,
  dueRunsOf,
  requirementsSummary,
  topicOf,
  topicsOf,
  type DashboardRunRow,
} from './dashboard-extras.js';

const counts = (c: Partial<StatusCounts>): StatusCounts => ({ ...emptyCounts(), ...c });

const run = (over: Partial<DashboardRunRow>): DashboardRunRow => ({
  id: 1,
  code: 'RUN-1',
  scenario: null,
  planId: 7,
  planDocNo: 'D-1',
  planStatus: 'in_progress',
  suiteId: 1,
  suiteName: 'Unit operation – Model A',
  suiteTopic: 'Unit operation',
  suiteOrder: 0,
  testerId: null,
  dueDate: null,
  counts: counts({ untested: 2 }),
  ...over,
});

const TODAY = '2026-11-21';

describe('dashboard topics', () => {
  it('uses the suite topic, else the suite name', () => {
    expect(topicOf({ suiteTopic: ' Modbus ', suiteName: 'MB' })).toBe('Modbus');
    expect(topicOf({ suiteTopic: '  ', suiteName: 'MB' })).toBe('MB');
    expect(topicOf({ suiteTopic: null, suiteName: 'MB' })).toBe('MB');
  });

  it('groups runs by topic in suite order with state and the earliest open due date', () => {
    const topics = topicsOf(
      [
        run({ id: 1, suiteId: 2, suiteOrder: 5, suiteTopic: 'Adapter', dueDate: '2026-11-25' }),
        run({
          id: 2,
          suiteId: 3,
          suiteOrder: 6,
          suiteTopic: 'Adapter',
          dueDate: '2026-11-20',
          counts: counts({ ok: 3 }),
        }),
        run({ id: 3, suiteId: 1, suiteOrder: 1, suiteTopic: 'Unit', dueDate: '2026-11-19' }),
        run({
          id: 4,
          suiteId: 4,
          suiteOrder: 2,
          suiteTopic: 'Modbus',
          dueDate: '2026-11-01',
          planStatus: 'completed',
          counts: counts({ ok: 1, untested: 1 }),
        }),
      ],
      TODAY,
    );
    expect(topics.map((t) => t.topic)).toEqual(['Unit', 'Modbus', 'Adapter']);
    expect(topics[2]).toEqual({
      topic: 'Adapter',
      suites: 2,
      runs: 2,
      counts: counts({ untested: 2, ok: 3 }),
      state: 'in_progress',
      // The done run (due Nov 20) does not count.
      dueDate: '2026-11-25',
      overdue: false,
    });
    expect(topics[0]).toMatchObject({ state: 'not_started', dueDate: '2026-11-19', overdue: true });
    // A completed plan is never overdue.
    expect(topics[1]).toMatchObject({ dueDate: null, overdue: false });
  });
});

describe('dashboard due runs', () => {
  const testers = new Map([[5, { id: 5, username: 'tom', displayName: 'Tom' }]]);

  it('lists open runs due by today + 2 days, overdue first, with the days left', () => {
    const due = dueRunsOf(
      [
        run({ id: 1, code: 'B', dueDate: '2026-11-23', testerId: 5 }),
        run({ id: 2, code: 'A', dueDate: '2026-11-19' }),
        run({ id: 3, code: 'C', dueDate: '2026-11-24' }),
        run({ id: 4, code: 'D', dueDate: '2026-11-18', counts: counts({ ok: 2 }) }),
        run({ id: 5, code: 'E', dueDate: '2026-11-18', planStatus: 'completed' }),
        run({ id: 6, code: 'F', dueDate: null }),
        run({ id: 7, code: 'G', dueDate: '2026-11-18', counts: emptyCounts() }),
      ],
      testers,
      TODAY,
      2,
      10,
    );
    expect(due.total).toBe(2);
    expect(due.items.map((r) => [r.code, r.daysLeft, r.tester?.displayName ?? null])).toEqual([
      ['A', -2, null],
      ['B', 2, 'Tom'],
    ]);
    expect(due.items[0]).toMatchObject({ topic: 'Unit operation', planDocNo: 'D-1' });
  });

  it('keeps the total when the list is cut', () => {
    const rows = [1, 2, 3].map((id) => run({ id, code: `R${id}`, dueDate: TODAY }));
    const due = dueRunsOf(rows, new Map(), TODAY, 2, 2);
    expect(due.total).toBe(3);
    expect(due.items).toHaveLength(2);
    expect(due.items[0]?.daysLeft).toBe(0);
  });

  it('counts whole days', () => {
    expect(daysBetween('2026-11-21', '2026-12-01')).toBe(10);
    expect(daysBetween('2026-11-21', '2026-11-20')).toBe(-1);
  });
});

describe('dashboard requirements', () => {
  type Row = TraceabilityDTO['rows'][number];
  const row = (over: Partial<Row>, statuses: Array<Row['cases'][number]['status']>): Row => ({
    reference: 'REQ-1',
    requirement: {
      id: 1,
      title: 'R',
      source: 'manual',
      externalUrl: null,
      externalStatus: null,
      needsReview: false,
    },
    cases: statuses.map((status, i) => ({
      id: i,
      displayId: `C-${i}`,
      title: 't',
      suite: { id: 1, name: 'S' },
      status,
      via: 'linked',
    })),
    counts: {
      total: statuses.length,
      passed: statuses.filter((s) => s === 'ok' || s === 'ok_cond').length,
      failed: statuses.filter((s) => s === 'ng' || s === 'blocked').length,
      notExecuted: statuses.filter((s) => s === 'untested' || s === 'nt' || s === 'na').length,
      neverRun: statuses.filter((s) => s === null).length,
    },
    defects: [],
    openDefects: 0,
    ...over,
  });

  it('classifies the requirements of the table and skips plain references', () => {
    const summary = requirementsSummary({
      rows: [
        row({}, ['ok', 'na']),
        row({}, ['ok', 'ng']),
        row({}, ['ok', 'blocked', null]),
        row({}, ['ok', null]),
        row({}, ['ok', 'nt']),
        row({}, []),
        row(
          {
            requirement: {
              id: 9,
              title: 'R',
              source: 'excel',
              externalUrl: null,
              externalStatus: null,
              needsReview: true,
            },
          },
          ['ok_cond'],
        ),
        row({ requirement: null }, ['ng']),
      ],
      casesWithoutReference: 0,
      totalCases: 0,
    });
    expect(summary).toEqual({
      total: 7,
      passing: 2,
      failing: 2,
      inProgress: 2,
      notCovered: 1,
      needsReview: 1,
    });
  });
});
