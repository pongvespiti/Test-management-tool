import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { Prisma } from '@tmt/database';
import {
  authUser,
  planRow,
  projectCtx,
  runCaseResultRow,
  runCaseRow,
  runRow,
  groupByMock,
} from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import type { ActivityService } from '../activity/activity.service.js';
import { nextResultValues, ResultsService } from './results.service.js';

const steps = [
  { action: 'a', expected: '', sharedStepName: null },
  { action: 'b', expected: '', sharedStepName: null },
];

describe('nextResultValues', () => {
  const current = runCaseRow({
    actualResult: 'old',
    resultRemark: 'remark',
    elapsedSec: 10,
    waitingSec: 20,
    stepResults: [{ status: 'ok', actual: '' }],
  });

  it('keeps omitted fields', () => {
    expect(nextResultValues(current, { status: 'ok' })).toEqual({
      actualResult: 'old',
      remark: 'remark',
      elapsedSec: 10,
      waitingSec: 20,
      stepResults: [{ status: 'ok', actual: '' }],
    });
  });

  it('clears with null or empty values and normalises texts', () => {
    expect(
      nextResultValues(current, {
        status: 'ng',
        actualResult: null,
        remark: 'Line 1  \r\n',
        elapsedSec: null,
        waitingSec: null,
        stepResults: [],
      }),
    ).toEqual({
      actualResult: null,
      remark: 'Line 1',
      elapsedSec: null,
      waitingSec: null,
      stepResults: null,
    });
    expect(nextResultValues(current, { status: 'ok', waitingSec: 90 }).waitingSec).toBe(90);
    expect(
      nextResultValues(current, {
        status: 'ng',
        stepResults: [
          { status: 'ng', actual: 'Spinner\r\n' },
          { status: 'ok', actual: '' },
        ],
      }).stepResults,
    ).toEqual([
      { status: 'ng', actual: 'Spinner' },
      { status: 'ok', actual: '' },
    ]);
  });
});

describe('ResultsService', () => {
  const me = authUser({ id: 1 });
  const ctx = projectCtx();
  let mock: PrismaMock;
  let activity: { log: jest.Mock<ActivityService['log']> };
  let service: ResultsService;

  beforeEach(() => {
    mock = createPrismaMock();
    activity = { log: jest.fn<ActivityService['log']>().mockResolvedValue(undefined) };
    service = new ResultsService(mock.prisma, activity as unknown as ActivityService);
    mock.db.testPlan.findUnique.mockResolvedValue(planRow());
    groupByMock(mock.db.attachment.groupBy).mockResolvedValue([]);
    groupByMock(mock.db.runCaseResult.groupBy).mockResolvedValue([]);
    mock.db.runCaseResult.create.mockResolvedValue(runCaseResultRow());
  });

  const withRunCase = (rc = runCaseRow({ steps }), plan = planRow()) => {
    mock.db.runCase.findFirst.mockResolvedValue({
      ...rc,
      run: { ...runRow(), plan },
    } as never);
    mock.db.runCase.findUnique.mockResolvedValue(rc);
    mock.db.runCase.findMany.mockResolvedValue([{ ...rc, _count: { defectLinks: 0 } }] as never);
  };

  it('checks the step count against the snapshot', async () => {
    withRunCase();
    await expect(
      service.setResult(
        ctx,
        me,
        50,
        { status: 'ok', stepResults: [{ status: 'ok', actual: '' }] },
        'ui',
      ),
    ).rejects.toMatchObject({
      code: 'STEP_COUNT_MISMATCH',
      details: { expected: 2, received: 1 },
    });
  });

  it('refuses an NG step without a note when a person saves in the app', async () => {
    withRunCase();
    await expect(
      service.setResult(
        ctx,
        me,
        50,
        {
          status: 'ng',
          stepResults: [
            { status: 'ng', actual: ' \n' },
            { status: 'ng', actual: '' },
          ],
        },
        'ui',
      ),
    ).rejects.toMatchObject({
      code: 'STEP_NOTE_REQUIRED',
      message: 'Steps 1, 2 are NG: write what was different before saving',
      details: { steps: [1, 2] },
    });
    expect(mock.db.runCase.update).not.toHaveBeenCalled();
  });

  it('names a single step, lets Blocked and notes through, and skips API tokens', async () => {
    withRunCase();
    await expect(
      service.setResult(
        ctx,
        me,
        50,
        {
          status: 'ng',
          stepResults: [
            { status: 'blocked', actual: '' },
            { status: 'ng', actual: '' },
          ],
        },
        'ui',
      ),
    ).rejects.toMatchObject({ message: 'Step 2 is NG: write what was different before saving' });
    const noNote = [
      { status: 'ng' as const, actual: '' },
      { status: 'ok' as const, actual: '' },
    ];
    await service.setResult(ctx, me, 50, { status: 'ng', stepResults: noNote }, 'api');
    expect(mock.db.runCase.update).toHaveBeenCalledTimes(1);
  });

  it('records a result with its history row and moves the plan to in progress', async () => {
    withRunCase();
    await service.setResult(
      ctx,
      me,
      50,
      {
        status: 'ng',
        actualResult: 'No response',
        stepResults: [
          { status: 'ok', actual: '' },
          { status: 'ng', actual: 'x' },
        ],
      },
      'api',
    );
    const data = mock.db.runCase.update.mock.calls[0]![0].data;
    expect(data).toMatchObject({ status: 'ng', actualResult: 'No response', executedById: 1 });
    expect(data.executedAt).toBeInstanceOf(Date);
    expect(mock.db.runCaseResult.create.mock.calls[0]![0].data).toMatchObject({
      runCaseId: 50,
      status: 'ng',
      source: 'api',
      executedById: 1,
    });
    expect(mock.db.testPlan.updateMany).toHaveBeenCalled();
    expect(activity.log.mock.calls[0]![1]).toMatchObject({
      entityType: 'run_case',
      action: 'result_set',
      summary: 'MBS-036 → NG in run KR_01',
      data: { status: 'ng', previous: 'untested' },
    });
  });

  it('clears the executor when a result goes back to untested', async () => {
    withRunCase(runCaseRow({ status: 'ok', stepResults: null }));
    await service.setResult(ctx, me, 50, { status: 'untested' }, 'ui');
    expect(mock.db.runCase.update.mock.calls[0]![0].data).toMatchObject({
      executedById: null,
      executedAt: null,
      stepResults: Prisma.DbNull,
    });
    expect(mock.db.testPlan.updateMany).not.toHaveBeenCalled();
  });

  it('sets results in bulk for run cases of the run only', async () => {
    mock.db.testRun.findFirst.mockResolvedValue({ ...runRow(), plan: planRow() } as never);
    mock.db.runCase.updateManyAndReturn.mockResolvedValue([]);
    mock.db.runCase.findMany.mockResolvedValue([runCaseRow({ id: 50 })]);
    mock.db.runCaseResult.createManyAndReturn.mockResolvedValue([
      { id: 901 },
      { id: 902 },
    ] as never);
    expect(await service.bulk(ctx, me, 3, { runCaseIds: [50], status: 'ok' }, 'ui')).toEqual({
      affected: 0,
      changed: [],
      skipped: 0,
      resultIds: [],
    });
    expect(activity.log).not.toHaveBeenCalled();
    mock.db.runCase.findMany.mockResolvedValue([runCaseRow({ id: 50 }), runCaseRow({ id: 51 })]);
    mock.db.runCase.updateManyAndReturn.mockResolvedValue([
      { id: 50, actualResult: 'a', resultRemark: null, elapsedSec: 5, stepResults: null },
      {
        id: 51,
        actualResult: null,
        resultRemark: 'r',
        elapsedSec: null,
        stepResults: [{ status: 'ok', actual: '' }],
      },
    ] as never);
    expect(
      await service.bulk(ctx, me, 3, { runCaseIds: [50, 51, 99], status: 'ok_cond' }, 'ui'),
    ).toEqual({ affected: 2, changed: [], skipped: 0, resultIds: [901, 902] });
    expect(mock.db.runCase.updateManyAndReturn.mock.calls[1]![0]!.where).toEqual({
      runId: 3,
      id: { in: [50, 51] },
    });
    expect(mock.db.runCaseResult.createManyAndReturn.mock.calls[0]![0]!.data).toEqual([
      expect.objectContaining({
        runCaseId: 50,
        status: 'ok_cond',
        source: 'bulk',
        stepResults: Prisma.DbNull,
      }),
      expect.objectContaining({
        runCaseId: 51,
        remark: 'r',
        stepResults: [{ status: 'ok', actual: '' }],
      }),
    ]);
    expect(activity.log.mock.calls[0]![1]).toMatchObject({
      action: 'results_bulk',
      summary: 'Set 2 result(s) to OK w/ cond. in run KR_01',
    });
  });

  describe('bulk scope and NG text', () => {
    const cases = [runCaseRow({ id: 50 }), runCaseRow({ id: 51, status: 'ng' })];
    const written = () => mock.db.runCase.updateManyAndReturn.mock.calls.map((c) => c[0]!);

    beforeEach(() => {
      mock.db.testRun.findFirst.mockResolvedValue({ ...runRow(), plan: planRow() } as never);
      mock.db.runCase.findMany.mockResolvedValue(cases);
      mock.db.runCase.updateManyAndReturn.mockResolvedValue([]);
      mock.db.user.findMany.mockResolvedValue([]);
      mock.db.runCaseResult.findMany.mockResolvedValue([]);
    });

    const bulk = (input: Record<string, unknown>, source: 'ui' | 'api' = 'ui') =>
      service.bulk(ctx, me, 3, { runCaseIds: [50, 51], status: 'ok', ...input }, source);

    it('leaves cases that are not untested any more and counts them', async () => {
      await expect(bulk({ scope: 'untested' })).resolves.toMatchObject({ skipped: 1 });
      expect(written()).toHaveLength(1);
      expect(written()[0]!.where).toEqual({ runId: 3, id: { in: [50] } });
    });

    it('under scope all empties the actual result and steps of a case that had a result', async () => {
      await bulk({ scope: 'all', actualResult: 'Checked' });
      expect(written()[1]!.where).toEqual({ runId: 3, id: { in: [51] } });
      expect(written()[1]!.data).toMatchObject({
        actualResult: 'Checked',
        stepResults: Prisma.DbNull,
      });
      expect(written()[0]!.data).not.toHaveProperty('stepResults');
    });

    it('without a scope keeps actual results and steps', async () => {
      await bulk({});
      expect(written()).toHaveLength(1);
      expect(written()[0]!.data).not.toHaveProperty('actualResult');
      expect(written()[0]!.data).not.toHaveProperty('stepResults');
    });

    it('refuses NG without text from the app only', async () => {
      await expect(bulk({ status: 'ng', actualResult: '  ' })).rejects.toMatchObject({
        code: 'NG_NEEDS_TEXT',
      });
      await expect(bulk({ status: 'ng' }, 'api')).resolves.toBeDefined();
    });
  });

  it('refuses a single NG without text from the app', async () => {
    withRunCase(runCaseRow({ actualResult: null, stepResults: null }));
    await expect(service.setResult(ctx, me, 50, { status: 'ng' }, 'ui')).rejects.toMatchObject({
      code: 'NG_NEEDS_TEXT',
    });
    expect(mock.db.runCase.update).not.toHaveBeenCalled();
  });

  it('returns the run case detail with history, files, defects and other runs', async () => {
    withRunCase(runCaseRow({ testCaseId: null }));
    mock.db.runCaseResult.findMany.mockResolvedValue([runCaseResultRow()]);
    mock.db.attachment.findMany.mockResolvedValue([]);
    mock.db.defectLink.findMany.mockResolvedValue([]);
    mock.db.user.findMany.mockResolvedValue([]);
    const d = await service.detail(10, 50);
    expect(d).toMatchObject({ id: 50, attachments: [], defects: [], otherRuns: [] });
    expect(d.history).toHaveLength(1);
    expect(mock.db.runCaseResult.findMany.mock.calls[0]![0]!.orderBy).toEqual([
      { executedAt: 'desc' },
      { id: 'desc' },
    ]);
  });
  describe('two people and lost replies', () => {
    const latest = runCaseResultRow({ id: 901, status: 'ng', clientKey: 'their-key-1' });
    const send = (input: Record<string, unknown>) =>
      service.setResult(ctx, me, 50, { status: 'ok', ...input }, 'ui');

    it('refuses a result typed by somebody else than the signed-in person', async () => {
      await expect(send({ savedBy: 2 })).rejects.toMatchObject({ code: 'SIGNED_IN_AS_OTHER' });
      expect(mock.db.runCaseResult.create).not.toHaveBeenCalled();
    });

    it('refuses when a newer result was recorded, with that result in the details', async () => {
      withRunCase();
      mock.db.runCaseResult.findFirst.mockResolvedValue(latest);
      mock.db.user.findMany.mockResolvedValue([]);
      for (const lastResultId of [900, null]) {
        await expect(send({ lastResultId })).rejects.toMatchObject({
          code: 'RESULT_CHANGED',
          details: { result: { id: 901, status: 'ng', clientKey: 'their-key-1' } },
        });
      }
      expect(mock.db.runCaseResult.create).not.toHaveBeenCalled();
      expect(mock.db.runCase.update).not.toHaveBeenCalled();
    });

    it('saves on top of the result that was seen, and without the field (API tokens)', async () => {
      withRunCase();
      mock.db.runCaseResult.findFirst.mockResolvedValue(latest);
      await expect(send({ lastResultId: 901, clientKey: 'my-key-0001' })).resolves.toMatchObject({
        savedResultId: 900,
      });
      expect(mock.db.runCaseResult.create.mock.calls[0]![0].data).toMatchObject({
        clientKey: 'my-key-0001',
      });
      await send({});
      expect(mock.db.runCaseResult.create).toHaveBeenCalledTimes(2);
    });

    it('answers a repeated key as saved, without a second entry, also in a closed plan', async () => {
      withRunCase(runCaseRow({ steps }), planRow({ status: 'completed' }));
      mock.db.runCaseResult.findUnique.mockResolvedValue(
        runCaseResultRow({ id: 905, runCaseId: 50, executedById: 1 }),
      );
      await expect(send({ clientKey: 'my-key-0001', lastResultId: null })).resolves.toMatchObject({
        savedResultId: 905,
      });
      expect(mock.db.runCaseResult.create).not.toHaveBeenCalled();
    });

    it('refuses a key that belongs to another case or person', async () => {
      withRunCase();
      for (const other of [{ runCaseId: 51 }, { executedById: 2 }]) {
        mock.db.runCaseResult.findUnique.mockResolvedValue(runCaseResultRow(other));
        await expect(send({ clientKey: 'my-key-0001' })).rejects.toMatchObject({
          code: 'CLIENT_KEY_REUSED',
        });
      }
    });
  });
});
