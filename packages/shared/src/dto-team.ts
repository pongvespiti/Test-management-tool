/** Answers of the Team page: `…/projects/:projectId/team/…`. */
import type { NamedRef, Paged, StatusCounts, TopicRunDTO, TopicState, UserRef } from './dto';
import type { ReleaseStatus } from './enums';
import type { TeamReleaseChoice, TeamView } from './schemas/team';

/** Untested cases of a run that go to another person with it (no explicit assignee). */
export interface TeamMovingDTO {
  movingCases: number;
  movingMinutes: number;
  /** Moving cases without an estimate: the minutes are then only a lower bound. */
  movingWithoutEstimate: number;
}

export interface TeamPersonCasesDTO {
  user: UserRef;
  cases: number;
}

export interface TeamReleaseDTO {
  id: number;
  name: string;
  status: ReleaseStatus;
  runs: number;
}

export interface TeamScopeDTO {
  /** The choice that was applied (without one: `active`, or `all` when no release is active). */
  release: TeamReleaseChoice;
  /** Today in the report time zone: what "overdue" is measured against (`isRunOverdue`). */
  today: string;
  timezone: string;
}

/** Numbers of a group of runs in the release choice, whatever the other filters are. */
export interface TeamGroupDTO {
  runs: number;
  done: number;
  noTester: number;
  overdue: number;
  counts: StatusCounts;
  total: number;
  state: TopicState;
  /** Earliest due date of the open runs. */
  dueDate: string | null;
  /** Runs of the group that pass the filters. */
  matching: number;
}

export interface TeamSuiteDTO extends TeamGroupDTO {
  suite: { id: number; name: string; prefix: string };
}

export interface TeamTopicDTO extends TeamGroupDTO {
  topic: string;
  suites: TeamSuiteDTO[];
}

export interface TeamTopicsDTO extends TeamScopeDTO {
  releases: TeamReleaseDTO[];
  runsWithoutRelease: number;
  /** Runs outside the release choice and the releases they are in. */
  outside: { runs: number; releases: NamedRef[] };
  /** Builds of the runs in the release choice. */
  builds: NamedRef[];
  totals: TeamGroupDTO;
  viewCounts: Record<TeamView, number>;
  /** Untested cases in runs of completed plans. */
  completedUntested: number;
  suitesWithoutRuns: Array<{ id: number; name: string; topic: string }>;
  topics: TeamTopicDTO[];
}

export interface TeamRunDTO extends TopicRunDTO, TeamMovingDTO {
  release: NamedRef | null;
  suite: { id: number; name: string; prefix: string };
  topic: string;
  /** Days past the due date; 0 when the run is not overdue. */
  overdueDays: number;
  /** Cases of the run given to somebody who is not its tester. */
  others: TeamPersonCasesDTO[];
  /** Untested cases that stay with their person, whoever gets the run. */
  staying: TeamPersonCasesDTO[];
}

export interface TeamRunsDTO extends Paged<TeamRunDTO> {
  today: string;
}

/** A run that can be handed out, as little as ticking it needs. */
export interface TeamSelectionRunDTO extends TeamMovingDTO {
  id: number;
  code: string;
  planId: number;
  planDocNo: string;
  planStatus: TopicRunDTO['planStatus'];
  /** null = a plan without a release. */
  releaseId: number | null;
  topic: string;
  suite: { id: number; name: string };
  tester: UserRef | null;
  dueDate: string | null;
  state: TopicState;
  counts: StatusCounts;
  overdue: boolean;
  /** Untested cases that stay with their person, whoever gets the run. */
  staying: TeamPersonCasesDTO[];
}

export interface TeamSelectionDTO {
  today: string;
  runs: TeamSelectionRunDTO[];
}

export interface TeamLoadNumbersDTO {
  /** `all` = done + open (can be handed out) + completedUnfinished (of completed plans). */
  runs: { all: number; done: number; open: number; overdue: number; completedUnfinished: number };
  /** Cases of the person (assignee, else run tester) in every run of the release choice. */
  cases: { total: number; tested: number; ng: number; recent: number };
  /** Untested cases in plans that are not completed. */
  left: {
    cases: number;
    minutes: number;
    withoutEstimate: number;
    /** Releases with cases left; `releaseId` null = plans without a release. */
    byRelease: Array<{ releaseId: number | null; cases: number }>;
    /** The same over all active releases and plans without a release, whatever is shown. */
    allActive: number;
  };
  /** Cases the person holds in runs somebody else tests (or nobody). */
  inOthers: { runs: number; cases: number; casesLeft: number };
}

export interface TeamLoadRowDTO extends TeamLoadNumbersDTO {
  /** null = runs without a tester. */
  user: UserRef | null;
  /** May be given a run. */
  canReceive: boolean;
}

export interface TeamLoadDTO extends TeamScopeDTO {
  releases: TeamReleaseDTO[];
  rows: TeamLoadRowDTO[];
  /** Every run and case counted once. */
  total: TeamLoadNumbersDTO;
}

export const TEAM_ASSIGN_OUTCOMES = [
  'given',
  'tester_gone',
  'not_found',
  'plan_locked',
  'done',
  'changed_by_other',
] as const;
export type TeamAssignOutcome = (typeof TEAM_ASSIGN_OUTCOMES)[number];

export interface TeamAssignResultDTO {
  runId: number;
  outcome: TeamAssignOutcome;
  /** What is stored now (null for a run that was not found). */
  testerId: number | null;
  dueDate: string | null;
  /** The run already was as wanted: nothing was written, logged or sent. */
  unchanged?: boolean;
}

export interface TeamAssignRunsDTO {
  results: TeamAssignResultDTO[];
}
