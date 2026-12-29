/**
 * Review of test reports and of the test plan document: approve (lead, manager), back to review
 * after a change, comments in threads with pictures, marked fixed, and manager rights.
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ExcelJS } from '@tmt/excel';
import type { Suite } from '@tmt/database';
import type {
  CommentDTO,
  NotificationDTO,
  PlanDTO,
  ReportReviewDTO,
  RunCaseDTO,
  RunDTO,
  TopicSummaryDTO,
} from '@tmt/shared';
import {
  binary,
  createCase,
  createProject,
  createSection,
  createSuite,
  createTestApp,
  createUser,
  errorCode,
  expectBody,
  login,
  upload,
  type Client,
  type TestApp,
} from './helpers.js';

let t: TestApp;
let lead: Client;
let manager: Client;
let tester: Client;
let viewer: Client;
let P: string;
let ra: Suite;
let ins: Suite;
let plan: PlanDTO;
let raRun: RunDTO;
let insRun: RunDTO;
let managerId: number;

/** A 1×1 PNG. */
const SIGNATURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==';

const reviews = async () =>
  expectBody<ReportReviewDTO[]>(await viewer.get(`${P}/plans/${plan.id}/reviews`), 200);
const reviewOf = async (topic: string) => (await reviews()).find((r) => r.topic === topic)!;
const approve = (c: Client, topic: string) =>
  c.post(`${P}/plans/${plan.id}/reviews/approve`, { topic });

async function firstRunCase(runId: number): Promise<RunCaseDTO> {
  return expectBody<RunCaseDTO[]>(await viewer.get(`${P}/runs/${runId}/cases`), 200)[0]!;
}

async function notificationsOf(c: Client): Promise<NotificationDTO[]> {
  const res = await c.get(`${P}/notifications`);
  const body = expectBody<NotificationDTO[] | { items: NotificationDTO[] }>(res, 200);
  return Array.isArray(body) ? body : body.items;
}

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'lead');
  const m = await createUser(t.prisma, 'manager');
  const te = await createUser(t.prisma, 'tester');
  const v = await createUser(t.prisma, 'viewer');
  managerId = m.id;
  const projectId = (
    await createProject(t.prisma, 'REV', [
      { userId: l.id, role: 'lead' },
      { userId: m.id, role: 'manager' },
      { userId: te.id, role: 'tester' },
      { userId: v.id, role: 'viewer' },
    ])
  ).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'lead');
  manager = await login(t, 'manager');
  tester = await login(t, 'tester');
  viewer = await login(t, 'viewer');

  ra = await createSuite(t, projectId, { name: 'Room AC', prefix: 'RA', topic: 'Unit operation' });
  ins = await createSuite(t, projectId, { name: 'App install', prefix: 'INS' });
  const raMain = await createSection(t, ra.id, 'Main');
  const insMain = await createSection(t, ins.id, 'Main');
  await createCase(t, ra, l.id, { title: 'ON-OFF', sectionId: raMain.id, summaryGroup: 'ON-OFF' });
  await createCase(t, ins, l.id, { title: 'Install', sectionId: insMain.id });

  // Everybody who signs has a signature picture.
  for (const c of [lead, manager, tester])
    expect((await c.put('/auth/me/signature', { image: SIGNATURE })).status).toBe(204);
  plan = expectBody<PlanDTO>(
    await tester.post(`${P}/plans`, { docNo: 'TR-11', title: 'Step 1.1.6' }),
    201,
  );
  raRun = expectBody<RunDTO>(
    await tester.post(`${P}/plans/${plan.id}/runs`, {
      suiteId: ra.id,
      code: 'RA_01',
      testerId: te.id,
    }),
    201,
  );
  insRun = expectBody<RunDTO>(
    await tester.post(`${P}/plans/${plan.id}/runs`, {
      suiteId: ins.id,
      code: 'INS_01',
      testerId: te.id,
    }),
    201,
  );
});
afterAll(() => t.close());

describe('approving test reports', () => {
  it('lists every report of the plan and the test plan document as drafts', async () => {
    const all = await reviews();
    expect(all.map((r) => [r.topic, r.status, r.id])).toEqual([
      ['Unit operation', 'draft', null],
      ['Room AC', 'draft', null],
      ['App install', 'draft', null],
      ['@plan', 'draft', null],
    ]);
  });

  it('lets managers approve, not leads, testers or viewers', async () => {
    expect((await approve(tester, 'Room AC')).status).toBe(403);
    expect((await approve(viewer, 'Room AC')).status).toBe(403);
    expect((await approve(lead, 'Room AC')).status).toBe(403);
    const unknown = await approve(manager, 'Nope');
    expect([unknown.status, errorCode(unknown)]).toEqual([404, 'TOPIC_NOT_FOUND']);

    const r = expectBody<ReportReviewDTO>(await approve(manager, 'room ac'), 201);
    expect(r).toMatchObject({
      topic: 'Room AC',
      status: 'approved',
      approvedBy: { id: managerId },
    });
    const n = await notificationsOf(tester);
    expect(n.find((x) => x.kind === 'report_approved')?.title).toBe(
      'Room AC report · TR-11 approved by Manager',
    );

    const summary = expectBody<TopicSummaryDTO>(
      await viewer.get(`${P}/plans/${plan.id}/topic-summary?topic=Room%20AC`),
      200,
    );
    expect(summary.review.status).toBe('approved');
  });

  it('sends the report and the test plan back to review when a result changes', async () => {
    expectBody(
      await manager.post(`${P}/plans/${plan.id}/reviews/approve`, { topic: '@plan' }),
      201,
    );
    expectBody(await approve(manager, 'Unit operation'), 201);
    expectBody(await approve(manager, 'App install'), 201);
    const rc = await firstRunCase(raRun.id);
    expectBody(
      await tester.put(`${P}/run-cases/${rc.id}/result`, { status: 'ng', actualResult: 'Broken' }),
      200,
    );

    const room = await reviewOf('Room AC');
    // All signatures are cleared.
    expect(room).toMatchObject({
      status: 'draft',
      approved: null,
      changedBy: { username: 'tester' },
      changeNote: `RA_01 · ${rc.displayId} → NG`,
    });
    expect(room.changedAfterApprovalAt).not.toBeNull();
    expect((await reviewOf('Unit operation')).status).toBe('draft');
    expect((await reviewOf('@plan')).status).toBe('draft');
    // Another topic is not touched.
    expect((await reviewOf('App install')).status).toBe('approved');
    const n = await notificationsOf(manager);
    expect(n.filter((x) => x.kind === 'report_changed').map((x) => x.title)).toContain(
      'Room AC report · TR-11 changed after your approval',
    );
  });

  it('sends a report back to review when one of its runs is deleted', async () => {
    const extra = expectBody<RunDTO>(
      await tester.post(`${P}/plans/${plan.id}/runs`, { suiteId: ins.id, code: 'INS_02' }),
      201,
    );
    expectBody(await approve(manager, 'App install'), 201);
    expect((await lead.delete(`${P}/runs/${extra.id}`)).status).toBe(204);
    expect(await reviewOf('App install')).toMatchObject({
      status: 'draft',
      changeNote: 'Run INS_02 deleted',
    });
  });

  it('lets managers edit report texts but not results; approval is kept apart from texts', async () => {
    expectBody(await approve(manager, 'App install'), 201);
    expectBody(
      await manager.put(`${P}/plans/${plan.id}/topic-summary/notes`, {
        topic: 'App install',
        purpose: 'Install from the store',
      }),
      200,
    );
    expect(await reviewOf('App install')).toMatchObject({
      status: 'draft',
      changeNote: 'Texts of App install edited',
    });
    const rc = await firstRunCase(insRun.id);
    expect((await manager.put(`${P}/run-cases/${rc.id}/result`, { status: 'ok' })).status).toBe(
      403,
    );
    expect(
      (await viewer.put(`${P}/plans/${plan.id}/topic-summary/notes`, { topic: 'App install' }))
        .status,
    ).toBe(403);
  });

  it('clears the signatures on reset', async () => {
    expectBody(await approve(manager, 'App install'), 201);
    expect(
      (await tester.post(`${P}/plans/${plan.id}/reviews/reset`, { topic: 'App install' })).status,
    ).toBe(403);
    const r = expectBody<ReportReviewDTO>(
      await lead.post(`${P}/plans/${plan.id}/reviews/reset`, { topic: 'App install' }),
      201,
    );
    expect(r).toMatchObject({ status: 'draft', changeNote: '', changedAfterApprovalAt: null });
  });
});

describe('comments on test reports', () => {
  let reviewId: number;
  let thread: CommentDTO;

  it('takes comments, replies and pictures from managers and testers', async () => {
    reviewId = expectBody<ReportReviewDTO>(
      await manager.post(`${P}/plans/${plan.id}/reviews`, { topic: 'Unit operation' }),
      201,
    ).id!;
    expect(
      (await viewer.post(`${P}/plans/${plan.id}/reviews`, { topic: 'Unit operation' })).status,
    ).toBe(403);
    thread = expectBody<CommentDTO>(
      await manager.post(`${P}/comments`, {
        entityType: 'topic_report',
        entityId: reviewId,
        body: 'Please add model ACU-25 to the device list',
      }),
      201,
    );
    expect(thread).toMatchObject({ parentId: null, resolvedAt: null });
    const n = await notificationsOf(tester);
    expect(n.find((x) => x.kind === 'report_comment')).toMatchObject({
      title: 'Manager commented on Unit operation report · TR-11',
      body: 'Please add model ACU-25 to the device list',
    });

    const picture = await upload(t, manager, `${P}/attachments`, {
      fields: { entityType: 'comment', entityId: String(thread.id) },
      file: { name: 'spot.png', content: 'png', contentType: 'image/png' },
    });
    expect(picture.status).toBe(201);

    const reply = expectBody<CommentDTO>(
      await tester.post(`${P}/comments`, {
        entityType: 'topic_report',
        entityId: reviewId,
        body: 'Added, please check',
        parentId: thread.id,
      }),
      201,
    );
    expect(reply.parentId).toBe(thread.id);
    // The manager wrote on this report before: told about the reply.
    expect((await notificationsOf(manager)).some((x) => x.kind === 'report_comment')).toBe(true);

    const deeper = await manager.post(`${P}/comments`, {
      entityType: 'topic_report',
      entityId: reviewId,
      body: 'x',
      parentId: reply.id,
    });
    expect([deeper.status, errorCode(deeper)]).toEqual([422, 'BAD_PARENT']);
    expect((await reviewOf('Unit operation')).openComments).toBe(1);
    // Managers still cannot comment on other things.
    expect(
      (await manager.post(`${P}/comments`, { entityType: 'plan', entityId: plan.id, body: 'x' }))
        .status,
    ).toBe(403);
  });

  it('marks a thread fixed and reopens it', async () => {
    const fixed = expectBody<CommentDTO>(
      await tester.post(`${P}/comments/${thread.id}/resolve`),
      201,
    );
    expect(fixed.resolvedBy?.username).toBe('tester');
    expect((await reviewOf('Unit operation')).openComments).toBe(0);
    expect((await viewer.post(`${P}/comments/${thread.id}/reopen`)).status).toBe(403);
    expectBody(await manager.post(`${P}/comments/${thread.id}/reopen`), 201);
    expect((await reviewOf('Unit operation')).openComments).toBe(1);
  });
});

async function textsOf(url: string): Promise<string[]> {
  const res = await binary(viewer.get(url));
  expect(res.status).toBe(200);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(res.body as never);
  const out: string[] = [];
  for (const ws of wb.worksheets) {
    ws.eachRow((row) => {
      const vals: string[] = [];
      row.eachCell((c) => vals.push(String(c.value ?? '')));
      out.push(vals.join(' | '));
    });
  }
  return out;
}

describe('printouts carry the review status', () => {
  it('prints DRAFT or APPROVED on the Team form and the test plan', async () => {
    expectBody(await approve(manager, 'Room AC'), 201);
    const team = await textsOf(`${P}/plans/${plan.id}/topic-summary.xlsx?topic=Room%20AC`);
    expect(team.find((r) => r.startsWith('Status'))).toMatch(
      /^Status \| APPROVED · Manager · \d{4}-\d{2}-\d{2} \|/,
    );
    const draft = await textsOf(`${P}/plans/${plan.id}/topic-summary.xlsx?topic=App%20install`);
    expect(draft.find((r) => r.startsWith('Status'))).toMatch(/^Status \| DRAFT/);

    const testPlan = await textsOf(`${P}/plans/${plan.id}/test-plan.xlsx`);
    expect(testPlan.find((r) => r.startsWith('Status'))).toMatch(/^Status: DRAFT/);
    expect(testPlan.find((r) => r.includes('Room AC'))).toMatch(/APPROVED$/);
    expect(testPlan.find((r) => r.includes('App install'))).toMatch(/DRAFT$/);
  });
});

describe('completed plans', () => {
  it('can still be commented on and approved, but not edited', async () => {
    expectBody(await tester.post(`${P}/plans/${plan.id}/complete`, {}), 200);
    expectBody(await approve(manager, 'App install'), 201);
    const edit = await manager.put(`${P}/plans/${plan.id}/topic-summary/notes`, {
      topic: 'App install',
      purpose: 'x',
    });
    expect([edit.status, errorCode(edit)]).toEqual([409, 'PLAN_LOCKED']);
    const review = await reviewOf('App install');
    expect(review.status).toBe('approved');
    expectBody(await manager.post(`${P}/plans/${plan.id}/reviews`, { topic: 'App install' }), 201);
    expectBody(
      await lead.post(`${P}/comments`, {
        entityType: 'topic_report',
        entityId: review.id ?? (await reviewOf('App install')).id,
        body: 'Signed',
      }),
      201,
    );
  });
});
