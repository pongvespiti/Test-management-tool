/**
 * Undo of a result, the scope of a bulk result, NG needs text, who may give a run and hand back
 * (real PostgreSQL, real row locks).
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type {
  BulkResultDTO,
  MyWorkDTO,
  NotificationListDTO,
  PlanDTO,
  RunCaseDetailDTO,
  RunCaseDTO,
  RunDTO,
  SavedRunCaseDTO,
  UndoResultsDTO,
  UserRef,
} from '@tmt/shared';
import {
  anon,
  API,
  createCase,
  createProject,
  createSection,
  createSuite,
  createTestApp,
  createUser,
  errorCode,
  expectBody,
  login,
  type Client,
  type TestApp,
} from './helpers.js';

let t: TestApp;
let lead: Client;
let anna: Client;
let bert: Client;
let mona: Client;
const ids: Record<'lead' | 'anna' | 'bert' | 'mona' | 'vera' | 'dev', number> = {
  lead: 0,
  anna: 0,
  bert: 0,
  mona: 0,
  vera: 0,
  dev: 0,
};
let projectId: number;
let P: string;
let suiteId: number;
let plan: PlanDTO;
let next = 0;

beforeAll(async () => {
  t = await createTestApp();
  const roles = {
    lead: 'lead',
    anna: 'tester',
    bert: 'tester',
    mona: 'manager',
    vera: 'viewer',
    dev: 'developer',
  } as const;
  for (const name of Object.keys(roles) as (keyof typeof roles)[]) {
    ids[name] = (await createUser(t.prisma, `undo${name}`)).id;
  }
  projectId = (
    await createProject(
      t.prisma,
      'UNDO',
      (Object.keys(roles) as (keyof typeof roles)[]).map((n) => ({
        userId: ids[n],
        role: roles[n],
      })),
    )
  ).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'undolead');
  anna = await login(t, 'undoanna');
  bert = await login(t, 'undobert');
  mona = await login(t, 'undomona');
  const suite = await createSuite(t, projectId, { name: 'Basic', prefix: 'UND' });
  suiteId = suite.id;
  const section = await createSection(t, suite.id, 'A');
  for (let i = 0; i < 6; i++) {
    await createCase(t, suite, ids.lead, { title: `Case ${i}`, sectionId: section.id });
  }
  plan = expectBody<PlanDTO>(
    await lead.post(`${P}/plans`, { docNo: 'UNDO-1', title: 'Undo' }),
    201,
  );
});

afterAll(async () => {
  await t.close();
});

async function newRun(body: Record<string, unknown> = {}, who: Client = lead): Promise<RunDTO> {
  next += 1;
  return expectBody<RunDTO>(
    await who.post(`${P}/plans/${plan.id}/runs`, { code: `U${next}`, suiteId, ...body }),
    201,
  );
}
const casesOf = async (runId: number) =>
  expectBody<RunCaseDTO[]>(await lead.get(`${P}/runs/${runId}/cases`), 200);
const detail = async (id: number) =>
  expectBody<RunCaseDetailDTO>(await lead.get(`${P}/run-cases/${id}`), 200);
const save = (who: Client, id: number, body: Record<string, unknown>) =>
  who.put(`${P}/run-cases/${id}/result`, body);
const undo = (who: Client, runId: number, resultIds: number[]) =>
  who.post(`${P}/runs/${runId}/results/undo`, { resultIds });
const bulk = (who: Client, runId: number, body: Record<string, unknown>) =>
  who.post(`${P}/runs/${runId}/results/bulk`, body);

describe('undo', () => {
  it('gives back the colleague result, name and time; my work does not count it', async () => {
    const run = await newRun();
    const [rc] = await casesOf(run.id);
    expectBody(await save(bert, rc!.id, { status: 'ok', remark: 'by bert', elapsedSec: 30 }), 200);
    const before = await detail(rc!.id);
    const mine = expectBody<SavedRunCaseDTO>(
      await save(anna, rc!.id, {
        status: 'ng',
        actualResult: 'No sound',
        remark: 'by anna',
        lastResultId: before.lastResultId,
      }),
      200,
    );
    const answer = expectBody<UndoResultsDTO>(await undo(anna, run.id, [mine.savedResultId]), 200);
    expect(answer).toEqual({
      undone: [{ runCaseId: rc!.id, lastResultId: before.lastResultId }],
      skipped: [],
    });
    const after = await detail(rc!.id);
    expect(after).toMatchObject({
      status: 'ok',
      resultRemark: 'by bert',
      actualResult: null,
      elapsedSec: 30,
      executedBy: before.executedBy,
      executedAt: before.executedAt,
      lastResultId: before.lastResultId,
    });
    expect(after.history.map((h) => [h.id, h.undoneAt !== null])).toEqual([
      [mine.savedResultId, true],
      [before.lastResultId, false],
    ]);
    const work = expectBody<MyWorkDTO>(await anna.get(`${P}/my-work`), 200);
    expect(work.summary.executed).toBe(0);
    // Asked again (a lost answer): the same answer, nothing more written.
    expect(expectBody<UndoResultsDTO>(await undo(anna, run.id, [mine.savedResultId]), 200)).toEqual(
      answer,
    );
    // Saving again on what the answer named does not conflict.
    expectBody(
      await save(anna, rc!.id, { status: 'ok', lastResultId: answer.undone[0]!.lastResultId }),
      200,
    );
  });

  it('empties an untested case again, and a repeated save key stays answered', async () => {
    const run = await newRun();
    const [rc] = await casesOf(run.id);
    const body = { status: 'ok', clientKey: 'undo-key-0001', lastResultId: null };
    const mine = expectBody<SavedRunCaseDTO>(await save(anna, rc!.id, body), 200);
    expectBody(await undo(anna, run.id, [mine.savedResultId]), 200);
    expect(await detail(rc!.id)).toMatchObject({
      status: 'untested',
      executedBy: null,
      executedAt: null,
      lastResultId: null,
    });
    const replay = expectBody<SavedRunCaseDTO>(await save(anna, rc!.id, body), 200);
    expect(replay).toMatchObject({ savedResultId: mine.savedResultId, status: 'untested' });
  });

  it('changes nothing when somebody recorded on top, or the result is not the caller own', async () => {
    const run = await newRun();
    const [rc] = await casesOf(run.id);
    const mine = expectBody<SavedRunCaseDTO>(await save(anna, rc!.id, { status: 'ok' }), 200);
    expect(expectBody(await undo(bert, run.id, [mine.savedResultId]), 200)).toEqual({
      undone: [],
      skipped: [{ runCaseId: rc!.id, displayId: rc!.displayId }],
    });
    expectBody(await save(bert, rc!.id, { status: 'blocked' }), 200);
    expect(expectBody(await undo(anna, run.id, [mine.savedResultId]), 200)).toEqual({
      undone: [],
      skipped: [{ runCaseId: rc!.id, displayId: rc!.displayId }],
    });
    expect(await detail(rc!.id)).toMatchObject({ status: 'blocked' });
  });

  it('is refused for a manager', async () => {
    const run = await newRun();
    expect((await undo(mona, run.id, [1])).status).toBe(403);
  });

  it('keeps what it wrote when another id of the same case is skipped', async () => {
    const run = await newRun();
    const [rc] = await casesOf(run.id);
    const theirs = expectBody<SavedRunCaseDTO>(await save(bert, rc!.id, { status: 'ok' }), 200);
    const mine = expectBody<SavedRunCaseDTO>(await save(anna, rc!.id, { status: 'blocked' }), 200);
    const answer = expectBody<UndoResultsDTO>(
      await undo(anna, run.id, [theirs.savedResultId, mine.savedResultId]),
      200,
    );
    expect(answer).toEqual({
      undone: [{ runCaseId: rc!.id, lastResultId: theirs.savedResultId }],
      skipped: [],
    });
    const logged = await t.prisma.db.activityLog.count({
      where: { entityType: 'run', entityId: run.id, action: 'results_undone' },
    });
    expect(logged).toBe(1);
  });
});

describe('bulk result', () => {
  it('under untested leaves the others, also one recorded in between, and can be undone', async () => {
    const run = await newRun();
    const cases = await casesOf(run.id);
    expectBody(await save(anna, cases[0]!.id, { status: 'ng', actualResult: 'Broken' }), 200);
    const seen = (await casesOf(run.id)).map((c) => ({
      runCaseId: c.id,
      lastResultId: c.lastResultId,
    }));
    // Recorded between opening the dialog and confirming it.
    expectBody(await save(bert, cases[1]!.id, { status: 'blocked' }), 200);
    const body = {
      runCaseIds: cases.map((c) => c.id),
      status: 'ok',
      scope: 'untested',
      lastResults: seen,
      clientKey: 'undo-bulk-0001',
    };
    const res = expectBody<BulkResultDTO>(await bulk(anna, run.id, body), 200);
    expect(res).toMatchObject({ affected: 4, skipped: 2, changed: [] });
    expect(res.resultIds).toHaveLength(4);
    const again = expectBody<BulkResultDTO>(await bulk(anna, run.id, body), 200);
    expect(again).toMatchObject({ affected: 4, skipped: 2 });
    expect(again.resultIds.toSorted()).toEqual(res.resultIds.toSorted());
    expect((await casesOf(run.id)).map((c) => c.status)).toEqual([
      'ng',
      'blocked',
      'ok',
      'ok',
      'ok',
      'ok',
    ]);
    const back = expectBody<UndoResultsDTO>(await undo(anna, run.id, res.resultIds), 200);
    expect(back.undone).toHaveLength(4);
    expect((await casesOf(run.id)).filter((c) => c.status === 'untested')).toHaveLength(4);
  });

  it('under all replaces the text, and undo brings the old one back', async () => {
    const run = await newRun();
    const [first] = await casesOf(run.id);
    expectBody(await save(anna, first!.id, { status: 'ng', actualResult: 'Broken' }), 200);
    const res = expectBody<BulkResultDTO>(
      await bulk(anna, run.id, { runCaseIds: [first!.id], status: 'ok', scope: 'all' }),
      200,
    );
    expect(await detail(first!.id)).toMatchObject({ status: 'ok', actualResult: null });
    expectBody(await undo(anna, run.id, res.resultIds), 200);
    expect(await detail(first!.id)).toMatchObject({ status: 'ng', actualResult: 'Broken' });
  });
});

describe('NG needs text', () => {
  it('refuses a single and a bulk NG without text in the app, not with an API token', async () => {
    const run = await newRun();
    const [rc] = await casesOf(run.id);
    expect(errorCode(await save(anna, rc!.id, { status: 'ng' }))).toBe('NG_NEEDS_TEXT');
    expect(errorCode(await bulk(anna, run.id, { runCaseIds: [rc!.id], status: 'ng' }))).toBe(
      'NG_NEEDS_TEXT',
    );
    const token = expectBody<{ token: string }>(
      await anna.post('/auth/tokens', { name: 'ci', expiresInDays: 30 }),
      201,
    );
    const res = await anon(t)
      .put(`${API}${P}/run-cases/${rc!.id}/result`)
      .set('authorization', `Bearer ${token.token}`)
      .send({ status: 'ng' });
    expect(res.status).toBe(200);
  });
});

describe('who may have a run', () => {
  it('refuses a viewer, manager or developer as tester on every route', async () => {
    const run = await newRun({ testerId: ids.anna });
    const [rc] = await casesOf(run.id);
    for (const testerId of [ids.mona, ids.vera, ids.dev]) {
      const answers = [
        await lead.post(`${P}/plans/${plan.id}/runs`, { code: 'X', suiteId, testerId }),
        await lead.patch(`${P}/runs/${run.id}`, { testerId }),
        await lead.post(`${P}/runs/${run.id}/duplicate`, { code: 'X', testerId }),
        await lead.post(`${P}/runs/${run.id}/rerun`, {
          code: 'X',
          testerId,
          statuses: ['untested'],
        }),
        await lead.post(`${P}/runs/${run.id}/assign`, {
          runCaseIds: [rc!.id],
          assigneeId: testerId,
        }),
        await lead.post(`${P}/topics/assign-run`, { runId: run.id, testerId }),
      ];
      expect(answers.map(errorCode)).toEqual(answers.map(() => 'UNKNOWN_USER'));
    }
    const people = expectBody<UserRef[]>(await anna.get(`${P}/runs/assignees`), 200);
    expect(people.map((p) => p.id)).toEqual(expect.arrayContaining([ids.lead, ids.anna]));
    expect(people.map((p) => p.id)).not.toEqual(expect.arrayContaining([ids.mona]));
  });

  it('edits a run of a former member without changing the tester', async () => {
    const gone = (await createUser(t.prisma, 'undogone')).id;
    await t.prisma.db.projectMember.create({ data: { projectId, userId: gone, role: 'tester' } });
    const run = await newRun({ testerId: gone });
    await t.prisma.db.projectMember.deleteMany({ where: { projectId, userId: gone } });
    expectBody(await lead.patch(`${P}/runs/${run.id}`, { testerId: gone, scenario: 'b' }), 200);
    const copy = expectBody<RunDTO>(
      await lead.post(`${P}/runs/${run.id}/duplicate`, { code: `U${run.code}c` }),
      201,
    );
    expect(copy.tester).toBeNull();
  });

  it('lets a tester name only themselves, and not change the tester in Edit', async () => {
    const run = await newRun({ testerId: ids.bert });
    const [rc] = await casesOf(run.id);
    expectBody(
      await lead.post(`${P}/runs/${run.id}/assign`, { runCaseIds: [rc!.id], assigneeId: ids.anna }),
      200,
    );
    expect(
      errorCode(
        await anna.post(`${P}/plans/${plan.id}/runs`, {
          code: 'X',
          suiteId,
          testerId: ids.bert,
        }),
      ),
    ).toBe('ONLY_LEAD_ASSIGNS');
    expect(errorCode(await anna.patch(`${P}/runs/${run.id}`, { testerId: ids.anna }))).toBe(
      'ONLY_LEAD_ASSIGNS',
    );
    for (const route of ['duplicate', 'rerun']) {
      const copy = expectBody<RunDTO>(
        await anna.post(`${P}/runs/${run.id}/${route}`, {
          code: `${run.code}-${route}`,
          ...(route === 'rerun' && { statuses: ['untested'] }),
        }),
        201,
      );
      expect(copy.tester).toBeNull();
      if (route === 'rerun') {
        // Keep assignees keeps only the tester's own.
        const kept = (await casesOf(copy.id)).map((c) => c.assignee?.id ?? null);
        expect(kept.filter((id) => id !== null)).toEqual([ids.anna]);
      }
    }
    expect(
      (await anna.post(`${P}/runs/${run.id}/assign`, { runCaseIds: [rc!.id], assigneeId: null }))
        .status,
    ).toBe(403);
    expectBody(
      await mona.post(`${P}/runs/${run.id}/assign`, { runCaseIds: [rc!.id], assigneeId: null }),
      200,
    );
  });
});

describe('hand back', () => {
  const handBack = (who: Client, runId: number) => who.post(`${P}/runs/${runId}/hand-back`, {});

  it('gives an own run back, clears the own case assignments and tells the leads once', async () => {
    const run = await newRun({ testerId: ids.anna });
    const [a, b] = await casesOf(run.id);
    expectBody(
      await lead.post(`${P}/runs/${run.id}/assign`, { runCaseIds: [a!.id], assigneeId: ids.anna }),
      200,
    );
    expectBody(
      await lead.post(`${P}/runs/${run.id}/assign`, { runCaseIds: [b!.id], assigneeId: ids.bert }),
      200,
    );
    expectBody(await save(anna, a!.id, { status: 'ok' }), 200);
    expect(errorCode(await handBack(bert, run.id))).toBe('NOT_YOUR_RUN');
    const back = expectBody<RunDTO>(await handBack(anna, run.id), 200);
    expect(back.tester).toBeNull();
    const after = await casesOf(run.id);
    expect(after.slice(0, 2).map((c) => [c.status, c.assignee?.id ?? null])).toEqual([
      ['ok', null],
      ['untested', ids.bert],
    ]);
    const notes = expectBody<NotificationListDTO>(await lead.get(`${P}/notifications`), 200);
    expect(notes.items.filter((n) => n.title.includes(`handed back run ${run.code}`))).toHaveLength(
      1,
    );
    expect(errorCode(await handBack(lead, run.id))).toBe('RUN_HAS_NO_TESTER');
  });

  it('sends a signed report back to review', async () => {
    const run = await newRun({ testerId: ids.anna });
    const review = await t.prisma.db.reportReview.create({
      data: {
        projectId,
        planId: plan.id,
        topic: '@plan',
        topicKey: '@plan',
        status: 'approved',
      },
    });
    expectBody(await handBack(anna, run.id), 200);
    const after = await t.prisma.db.reportReview.findUniqueOrThrow({ where: { id: review.id } });
    expect(after.status).toBe('draft');
    await t.prisma.db.reportReview.delete({ where: { id: review.id } });
  });

  it('is refused for a finished run and a completed plan; a manager may take a run back', async () => {
    const judged = await newRun({ testerId: ids.anna });
    expectBody(await lead.patch(`${P}/runs/${judged.id}`, { judgement: 'pass' }), 200);
    expect(errorCode(await handBack(anna, judged.id))).toBe('RUN_FINISHED');
    const done = await newRun({ testerId: ids.anna });
    const all = (await casesOf(done.id)).map((c) => c.id);
    expectBody(await bulk(anna, done.id, { runCaseIds: all, status: 'ok' }), 200);
    expect(errorCode(await handBack(anna, done.id))).toBe('RUN_FINISHED');
    const open = await newRun({ testerId: ids.anna });
    expectBody(await handBack(mona, open.id), 200);
    const locked = await newRun({ testerId: ids.anna });
    await t.prisma.db.testPlan.update({ where: { id: plan.id }, data: { status: 'completed' } });
    expect(errorCode(await handBack(anna, locked.id))).toBe('PLAN_LOCKED');
  });
});
