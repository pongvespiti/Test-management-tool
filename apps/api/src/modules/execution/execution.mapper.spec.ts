import { describe, expect, it } from '@jest/globals';
import { Prisma } from '@tmt/database';
import { emptyCounts } from '@tmt/shared';
import {
  planRow,
  runCaseResultRow,
  runCaseRow,
  runRow,
  suiteRow,
} from '../../../test/unit/fixtures.js';
import {
  envInput,
  stepResultsInput,
  toPlanDTO,
  toResultHistoryDTO,
  toRunCaseDTO,
  toRunDTO,
  toRunSummaryDTO,
  toTimeEntryDTO,
} from './execution.mapper.js';

const users = new Map([[5, { id: 5, username: 'tom', displayName: 'Tom' }]]);

describe('execution mapper', () => {
  it('maps a run with defaults for source run and estimate', () => {
    const dto = toRunDTO(
      runRow({ environment: [{ label: 'FW', value: '1.1' }], testerId: 5, judgement: 'pass' }),
      planRow({ status: 'completed' }),
      suiteRow({ fieldDefs: [{ key: 'reg', label: 'Register', type: 'text' }] }),
      { ...emptyCounts(), ok: 1 },
      users,
    );
    expect(dto).toMatchObject({
      planStatus: 'completed',
      environment: [{ label: 'FW', value: '1.1' }],
      tester: { id: 5 },
      judgement: 'pass',
      testedDate: null,
      suggestedJudgement: 'pass',
      sourceRun: null,
      estimate: { totalMinutes: 0, remainingMinutes: 0 },
      createdAt: '2026-01-15T08:00:00.000Z',
    });
    expect(dto.suite.fieldDefs).toEqual([{ key: 'reg', label: 'Register', type: 'text' }]);
    expect(dto.suite.isGuiTest).toBe(false);
  });

  it('tells the run page when the suite is a GUI test', () => {
    const dto = toRunDTO(runRow(), planRow(), suiteRow({ isGuiTest: true }), emptyCounts(), users);
    expect(dto.suite.isGuiTest).toBe(true);
  });

  it('maps run cases, their history and run summaries', () => {
    const rc = toRunCaseDTO(
      runCaseRow({
        template: 'steps',
        steps: [{ action: 'a', expected: 'b', sharedStepName: null }],
        stepResults: [{ status: 'ok', actual: '' }],
        executedById: 5,
        executedAt: new Date('2026-10-27T07:00:00Z'),
        custom: { reg: '40001' },
      }),
      users,
      2,
      1,
    );
    expect(rc).toMatchObject({
      steps: [{ action: 'a', expected: 'b', sharedStepName: null }],
      stepResults: [{ status: 'ok', actual: '' }],
      executedBy: { id: 5 },
      executedAt: '2026-10-27T07:00:00.000Z',
      custom: { reg: '40001' },
      defectCount: 2,
      attachmentCount: 1,
      assignee: null,
    });
    expect(toRunCaseDTO(runCaseRow(), users)).toMatchObject({
      stepResults: null,
      defectCount: 0,
      attachmentCount: 0,
    });
    expect(
      toResultHistoryDTO(runCaseResultRow({ source: 'junit', executedById: 5 }), users),
    ).toMatchObject({ source: 'junit', executedBy: { id: 5 }, stepResults: null });
    expect(toRunSummaryDTO(runRow(), 'Modbus', emptyCounts(), { id: 1, code: 'S' })).toEqual({
      id: 3,
      code: 'KR_01',
      scenario: null,
      suiteName: 'Modbus',
      environment: [],
      counts: emptyCounts(),
      judgement: null,
      sourceRun: { id: 1, code: 'S' },
      time: { elapsedSec: 0, waitingSec: 0, loggedSec: 0 },
    });
  });

  it('sums plan counts over its runs and suggests a judgement', () => {
    const runs = [
      toRunSummaryDTO(runRow(), 'S', { ...emptyCounts(), ok: 2 }, null),
      toRunSummaryDTO(runRow({ id: 4 }), 'S', { ...emptyCounts(), ng: 1 }, null),
    ];
    const dto = toPlanDTO(planRow({ completedAt: new Date('2026-02-01T00:00:00Z') }), {
      release: null,
      signedCopy: null,
      runs,
      users,
    });
    expect(dto.counts).toMatchObject({ ok: 2, ng: 1 });
    expect(dto.suggestedJudgement).toBe('not_pass');
    expect(dto.completedAt).toBe('2026-02-01T00:00:00.000Z');
    const empty = toPlanDTO(planRow(), { release: null, signedCopy: null, runs: [], users });
    expect(empty.counts).toEqual(emptyCounts());
    expect(empty.suggestedJudgement).toBeNull();
  });

  it('maps a time entry with its person and day, and survives a deleted person', () => {
    const row = {
      id: 8,
      runId: 3,
      userId: 5,
      kind: 'setup' as const,
      seconds: 1800,
      note: 'Flash units',
      workedOn: new Date('2026-12-07T00:00:00Z'),
      createdAt: new Date('2026-12-07T03:00:00Z'),
    };
    expect(toTimeEntryDTO(row, users)).toEqual({
      id: 8,
      runId: 3,
      user: { id: 5, username: 'tom', displayName: 'Tom' },
      kind: 'setup',
      seconds: 1800,
      note: 'Flash units',
      date: '2026-12-07',
      createdAt: '2026-12-07T03:00:00.000Z',
    });
    expect(toTimeEntryDTO({ ...row, userId: null }, users).user).toBeNull();
  });

  it('sums the time of the runs into the plan', () => {
    const run = (id: number, time: { elapsedSec: number; waitingSec: number; loggedSec: number }) =>
      toRunSummaryDTO(runRow({ id }), 'S', emptyCounts(), null, time);
    const dto = toPlanDTO(planRow(), {
      release: null,
      signedCopy: null,
      runs: [
        run(3, { elapsedSec: 60, waitingSec: 10, loggedSec: 0 }),
        run(4, { elapsedSec: 40, waitingSec: 0, loggedSec: 300 }),
      ],
      users,
    });
    expect(dto.time).toEqual({ elapsedSec: 100, waitingSec: 10, loggedSec: 300 });
  });

  it('converts JSON inputs', () => {
    expect(stepResultsInput(null)).toBe(Prisma.DbNull);
    expect(stepResultsInput([{ status: 'ok', actual: '' }])).toEqual([
      { status: 'ok', actual: '' },
    ]);
    expect(envInput([{ label: 'OS', value: '16' }])).toEqual([{ label: 'OS', value: '16' }]);
  });
});
