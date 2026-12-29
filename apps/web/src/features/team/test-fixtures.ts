import {
  emptyCounts,
  type TeamGroupDTO,
  type TeamLoadDTO,
  type TeamLoadNumbersDTO,
  type TeamRunDTO,
  type TeamRunsDTO,
  type TeamTopicsDTO,
} from '@tmt/shared';
import { makeTopicRun } from '@/features/topics/test-fixtures';

export const tom = { id: 5, username: 'tom', displayName: 'Tom' };
export const ann = { id: 6, username: 'ann', displayName: 'Ann' };

export function makeTeamRun(over: Partial<TeamRunDTO> = {}): TeamRunDTO {
  return {
    ...makeTopicRun(),
    release: { id: 5, name: 'Step 1.1.7' },
    suite: { id: 1, name: 'Adapter Model A', prefix: 'A35' },
    topic: 'Remote control',
    overdueDays: 0,
    movingCases: 1,
    movingMinutes: 10,
    movingWithoutEstimate: 0,
    others: [],
    staying: [],
    ...over,
  };
}

export function makeGroup(over: Partial<TeamGroupDTO> = {}): TeamGroupDTO {
  return {
    runs: 3,
    done: 1,
    noTester: 1,
    overdue: 0,
    counts: { ...emptyCounts(), ok: 3, untested: 3 },
    total: 6,
    state: 'in_progress',
    dueDate: '2026-11-20',
    matching: 3,
    ...over,
  };
}

export function makeTeamTopics(over: Partial<TeamTopicsDTO> = {}): TeamTopicsDTO {
  return {
    release: 'active',
    today: '2026-11-01',
    timezone: 'UTC',
    releases: [
      { id: 5, name: 'Step 1.1.7', status: 'active', runs: 3 },
      { id: 4, name: 'Step 1.1.6', status: 'completed', runs: 7 },
    ],
    runsWithoutRelease: 2,
    outside: { runs: 7, releases: [{ id: 4, name: 'Step 1.1.6' }] },
    builds: [{ id: 8, name: '1.1.7(2.0.0)' }],
    totals: makeGroup(),
    viewCounts: { all: 3, noTester: 1, overdue: 0, unfinished: 2 },
    completedUntested: 0,
    suitesWithoutRuns: [],
    topics: [
      {
        topic: 'Remote control',
        ...makeGroup(),
        suites: [{ suite: { id: 1, name: 'Adapter Model A', prefix: 'A35' }, ...makeGroup() }],
      },
    ],
    ...over,
  };
}

export function makeTeamRuns(items: TeamRunDTO[], over: Partial<TeamRunsDTO> = {}): TeamRunsDTO {
  return { today: '2026-11-01', items, total: items.length, page: 1, pageSize: 25, ...over };
}

export function makeNumbers(over: Partial<TeamLoadNumbersDTO> = {}): TeamLoadNumbersDTO {
  return {
    runs: { all: 2, done: 1, open: 1, overdue: 0, completedUnfinished: 0 },
    cases: { total: 4, tested: 2, ng: 1, recent: 2 },
    left: {
      cases: 2,
      minutes: 20,
      withoutEstimate: 0,
      byRelease: [{ releaseId: 5, cases: 2 }],
      allActive: 2,
    },
    inOthers: { runs: 0, cases: 0, casesLeft: 0 },
    ...over,
  };
}

const left = (cases: number, allActive = cases) => ({
  cases,
  minutes: cases * 10,
  withoutEstimate: 0,
  byRelease: cases ? [{ releaseId: 5, cases }] : [],
  allActive,
});

/** Nobody, Ann with 9 cases left and Tom with 2. */
export function makeTeamLoad(over: Partial<TeamLoadDTO> = {}): TeamLoadDTO {
  return {
    release: 'active',
    today: '2026-11-01',
    timezone: 'UTC',
    releases: makeTeamTopics().releases,
    rows: [
      { user: null, canReceive: false, ...makeNumbers({ left: left(1) }) },
      { user: ann, canReceive: true, ...makeNumbers({ left: left(9, 12) }) },
      { user: tom, canReceive: true, ...makeNumbers({ left: left(2, 4) }) },
    ],
    total: makeNumbers({ left: left(12, 17) }),
    ...over,
  };
}
