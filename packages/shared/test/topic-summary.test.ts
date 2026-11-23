import { describe, expect, it } from '@jest/globals';
import {
  buildTopicSummary,
  sumTopicTotals,
  topicKeyOf,
  topicNotesSchema,
  topicSummaryQuerySchema,
  scopesOfRuns,
  type ResultStatus,
  type TopicRunCaseInput,
  type TopicRunInput,
} from '../src';

const unitA = { id: 1, name: 'Unit operation – type A', topic: 'Unit operation', sortOrder: 1 };
const unitB = { id: 2, name: 'Unit operation – type B', topic: 'unit  operation', sortOrder: 2 };
const install = { id: 3, name: 'App install/update', topic: null, sortOrder: 0 };

function run(
  id: number,
  suite: TopicRunInput['suite'],
  env: Record<string, string>,
  build: string | null = '1.1.6 (build 2.0.0)',
): TopicRunInput {
  return {
    id,
    code: `T-${id}`,
    scenario: null,
    sortOrder: id,
    build,
    suite,
    environment: Object.entries(env).map(([label, value]) => ({ label, value })),
  };
}

function rc(
  runId: number,
  summaryGroup: string,
  status: ResultStatus,
  sortOrder = 0,
): TopicRunCaseInput {
  return { runId, summaryGroup, sectionPath: ['Main'], caseType: 'Normal', status, sortOrder };
}

const runs = [
  run(1, unitA, { Group: 'New models', Platform: 'Android', Adapter: 'v4' }),
  run(2, unitA, { Group: 'Regression', Platform: 'iOS', Adapter: 'v4' }),
  run(3, unitA, { Group: 'New models', Platform: 'iOS', Adapter: 'v4' }),
  run(4, unitB, { Platform: 'Android', Adapter: 'v4' }, '1.1.6 (build 3.0.0)'),
  run(5, install, { Platform: 'Android' }),
];
const cases = [
  rc(1, 'ON-OFF', 'ok', 1),
  rc(1, 'ON-OFF', 'ok', 2),
  rc(1, 'Schedule', 'na', 3),
  rc(2, 'ON-OFF', 'ng', 1),
  rc(2, 'Schedule', 'ok', 2),
  rc(3, 'ON-OFF', 'ok', 1),
  rc(3, 'Schedule', 'untested', 2),
  rc(4, 'Ion', 'ok', 1),
  rc(5, 'Install', 'ok', 1),
];

describe('topic summary', () => {
  it('matches topics whatever the case and spacing, and lists the plan topics in suite order', () => {
    expect(topicKeyOf('  Unit   Operation ')).toBe('unit operation');
    expect(scopesOfRuns(runs)).toEqual([
      { value: 'App install/update', number: '1', level: 1 },
      { value: 'Unit operation', number: '2', level: 1 },
      { value: 'Unit operation – type A', number: '2.1', level: 2 },
      { value: 'Unit operation – type B', number: '2.2', level: 2 },
    ]);
  });

  it('groups by suite, one row per run, one column per function with the worst result', () => {
    const part = buildTopicSummary('UNIT OPERATION', runs, cases, 'summary', null);
    expect(part.groups.map((g) => [g.letter, g.title, g.rows.map((r) => r.run.code)])).toEqual([
      ['A', 'Unit operation – type A', ['T-1', 'T-2', 'T-3']],
      ['B', 'Unit operation – type B', ['T-4']],
    ]);
    const a = part.groups[0]!;
    expect(a.columns).toEqual(['ON-OFF', 'Schedule']);
    expect(a.envLabels).toEqual(['Group', 'Platform', 'Adapter']);
    expect(a.rows.map((r) => [r.cells, r.overall])).toEqual([
      [['pass', 'na'], 'pass'],
      [['ng', 'pass'], 'ng'],
      [['pass', 'untested'], 'in_progress'],
    ]);
    expect(a.totals).toEqual({
      configs: 3,
      checkpoints: 6,
      pass: 3,
      ng: 1,
      na: 1,
      nt: 0,
      open: 1,
      passRate: 0.75,
      judgement: 'not_pass',
    });
    expect(part.totals.configs).toBe(4);
    expect(part.totals.judgement).toBe('not_pass');
    expect(part.commonEnvironment).toEqual([{ label: 'Adapter', value: 'v4' }]);
    expect(part.builds).toEqual(['1.1.6 (build 2.0.0)', '1.1.6 (build 3.0.0)']);
  });

  it('splits a suite by an environment list and leaves that list out of the columns', () => {
    const part = buildTopicSummary('Unit operation', runs, cases, 'summary', 'group');
    expect(part.groups.map((g) => [g.letter, g.title, g.value, g.rows.length])).toEqual([
      ['A', 'Unit operation – type A – New models', 'New models', 2],
      ['B', 'Unit operation – type A – Regression', 'Regression', 1],
      ['C', 'Unit operation – type B', null, 1],
    ]);
    expect(part.groups[0]!.envLabels).toEqual(['Platform', 'Adapter']);
    expect(part.groups[0]!.rows[0]!.env).toEqual(['Android', 'v4']);
  });

  it('reports one suite (a sub-topic) when the scope names a suite', () => {
    const part = buildTopicSummary('unit operation – TYPE A', runs, cases, 'summary', 'Group');
    expect(part.groups.map((g) => g.title)).toEqual(['New models', 'Regression']);
  });

  it('titles a group by its value when the topic has one suite', () => {
    const one = runs.filter((r) => r.suite.id === 1);
    const part = buildTopicSummary('Unit operation', one, cases, 'summary', 'Group');
    expect(part.groups.map((g) => g.title)).toEqual(['New models', 'Regression']);
  });

  it('judges pass, in progress and not started', () => {
    const passOnly = buildTopicSummary('App install/update', runs, cases, 'summary', null);
    expect(passOnly.totals.judgement).toBe('pass');
    const notRun = buildTopicSummary(
      'App install/update',
      runs,
      [rc(5, 'Install', 'untested')],
      'summary',
      null,
    );
    expect(notRun.totals.judgement).toBe('not_started');
    expect(notRun.totals.passRate).toBeNull();
    expect(buildTopicSummary('Nothing', runs, cases, 'summary', null).groups).toEqual([]);
    expect(sumTopicTotals([]).judgement).toBe('not_started');
  });

  it('validates the query and the texts', () => {
    expect(topicSummaryQuerySchema.parse({ topic: ' Unit ', groupBy: '' })).toEqual({
      topic: 'Unit',
      columns: 'summary',
      groupBy: null,
    });
    expect(
      topicSummaryQuerySchema.parse({ topic: 'U', refPlanId: '4', columns: 'section' }).refPlanId,
    ).toBe(4);
    expect(topicSummaryQuerySchema.safeParse({ topic: '' }).success).toBe(false);
    expect(topicNotesSchema.parse({ topic: 'U', purpose: 'P' })).toEqual({
      topic: 'U',
      docNo: '',
      purpose: 'P',
      method: '',
      criteria: '',
      scope: '',
      remarks: '',
    });
    expect(topicNotesSchema.safeParse({ topic: 'U', remarks: 'x'.repeat(4001) }).success).toBe(
      false,
    );
  });
});
