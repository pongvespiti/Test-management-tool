import { emptyCounts, type TopicRunDTO, type TopicsDTO, type TopicSuiteDTO } from '@tmt/shared';

const tom = { id: 5, username: 'tom', displayName: 'Tom' };

/** Without `runCounts` / `runTotal` the whole run is the same as the counts shown (the team's list). */
export function makeTopicRun(over: Partial<TopicRunDTO> = {}): TopicRunDTO {
  const counts = over.counts ?? { ...emptyCounts(), ok: 1, untested: 1 };
  const total = over.total ?? 2;
  return {
    id: 7,
    code: 'KR_01',
    scenario: 'Model A · Phone K9',
    planId: 2,
    planDocNo: '26TR-TEAM-11-001',
    planStatus: 'in_progress',
    tester: tom,
    build: { id: 8, name: '1.1.7(2.0.0)' },
    dueDate: '2026-11-20',
    overdue: false,
    counts,
    total,
    runCounts: counts,
    runTotal: total,
    remainingEstimateMinutes: 10,
    state: 'in_progress',
    ...over,
  };
}

export function makeTopicSuite(over: Partial<TopicSuiteDTO> = {}): TopicSuiteDTO {
  const run = makeTopicRun();
  const counts = over.counts ?? run.counts;
  const total = over.total ?? run.total;
  return {
    suite: { id: 1, name: 'Adapter Model A', prefix: 'A35' },
    runs: [run],
    counts,
    total,
    runCounts: counts,
    runTotal: total,
    state: run.state,
    dueDate: run.dueDate,
    overdue: false,
    ...over,
  };
}

export function makeTopics(over: Partial<TopicsDTO> = {}): TopicsDTO {
  const first = makeTopicSuite();
  const second = makeTopicSuite({
    suite: { id: 2, name: 'Adapter Model B', prefix: 'A50' },
    runs: [
      makeTopicRun({
        id: 8,
        code: 'KR_02',
        tester: null,
        dueDate: '2026-11-05',
        overdue: true,
        counts: { ...emptyCounts(), untested: 2 },
        state: 'not_started',
      }),
    ],
    counts: { ...emptyCounts(), untested: 2 },
    state: 'not_started',
    dueDate: '2026-11-05',
    overdue: true,
  });
  return {
    release: { id: 5, name: 'Step 1.1.7' },
    releases: [
      { id: 5, name: 'Step 1.1.7' },
      { id: 4, name: 'Step 1.1.6' },
    ],
    user: null,
    timezone: 'Asia/Bangkok',
    topics: [
      {
        topic: 'Adapter operation test',
        suites: [first, second],
        counts: { ...emptyCounts(), ok: 1, untested: 3 },
        total: 4,
        runCounts: { ...emptyCounts(), ok: 1, untested: 3 },
        runTotal: 4,
        state: 'in_progress',
      },
    ],
    filterOptions: [
      {
        topic: 'Adapter operation test',
        suites: [
          { id: 1, name: 'Adapter Model A' },
          { id: 2, name: 'Adapter Model B' },
        ],
      },
    ],
    openRuns: { runs: 2, unfinishedRuns: 2, toHandOut: 1 },
    suitesWithoutRuns: [{ id: 9, name: 'Modbus system test', topic: 'Modbus system test' }],
    ...over,
  };
}
