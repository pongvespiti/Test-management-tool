/**
 * Make / Check / Approve with signatures on the test plan document and topic reports; admins
 * approving for a manager; marks on rows; signatures printed in the built-in Excel.
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ExcelJS } from '@tmt/excel';
import type {
  NotificationDTO,
  PlanDTO,
  ReportReviewDTO,
  RunCaseDTO,
  RunDTO,
  TestPlanDocDTO,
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
  type Client,
  type TestApp,
} from './helpers.js';

const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==';

let t: TestApp;
let admin: Client;
let lead: Client;
let manager: Client;
let tester: Client;
let viewer: Client;
let P: string;
let plan: PlanDTO;
let run: RunDTO;
let managerId: number;
let testerId: number;

const reviewOf = async (topic: string) =>
  expectBody<ReportReviewDTO[]>(await viewer.get(`${P}/plans/${plan.id}/reviews`), 200).find(
    (r) => r.topic === topic,
  )!;
const act = (c: Client, action: string, body: object) =>
  c.post(`${P}/plans/${plan.id}/reviews/${action}`, body);

beforeAll(async () => {
  t = await createTestApp();
  const a = await createUser(t.prisma, 'admin', { isAdmin: true });
  const l = await createUser(t.prisma, 'lead');
  const m = await createUser(t.prisma, 'manager');
  const te = await createUser(t.prisma, 'tester');
  const v = await createUser(t.prisma, 'viewer');
  void a;
  managerId = m.id;
  testerId = te.id;
  const projectId = (
    await createProject(t.prisma, 'SGN', [
      { userId: l.id, role: 'lead' },
      { userId: m.id, role: 'manager' },
      { userId: te.id, role: 'tester' },
      { userId: v.id, role: 'viewer' },
    ])
  ).id;
  P = `/projects/${projectId}`;
  admin = await login(t, 'admin');
  lead = await login(t, 'lead');
  manager = await login(t, 'manager');
  tester = await login(t, 'tester');
  viewer = await login(t, 'viewer');
  const suite = await createSuite(t, projectId, { name: 'Room AC', prefix: 'RA', topic: 'System' });
  await createCase(t, suite, l.id, {
    title: 'ON-OFF',
    sectionId: (await createSection(t, suite.id, 'Main')).id,
  });
  plan = expectBody<PlanDTO>(
    await tester.post(`${P}/plans`, { docNo: 'SG-01', title: 'Step 1' }),
    201,
  );
  run = expectBody<RunDTO>(
    await tester.post(`${P}/plans/${plan.id}/runs`, {
      suiteId: suite.id,
      code: 'RA_01',
      testerId: te.id,
    }),
    201,
  );
});
afterAll(() => t.close());

describe('signatures', () => {
  it('needs a saved PNG or JPEG signature before signing', async () => {
    const r = await act(tester, 'submit', { topic: '@plan' });
    expect([r.status, errorCode(r)]).toEqual([422, 'SIGNATURE_REQUIRED']);
    const bad = await tester.put('/auth/me/signature', {
      image: 'data:image/png;base64,' + Buffer.from('not a picture').toString('base64'),
    });
    expect([bad.status, errorCode(bad)]).toEqual([422, 'BAD_SIGNATURE']);
    const big = await tester.put('/auth/me/signature', {
      image:
        'data:image/png;base64,' +
        Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(201 * 1024)]).toString(
          'base64',
        ),
    });
    expect([big.status, errorCode(big)]).toEqual([422, 'BAD_SIGNATURE']);
    for (const c of [admin, lead, manager, tester])
      expect((await c.put('/auth/me/signature', { image: PNG })).status).toBe(204);
    const me = expectBody<{ hasSignature: boolean }>(await tester.get('/auth/me'), 200);
    expect(me.hasSignature).toBe(true);
    const pic = await binary(tester.get('/auth/me/signature'));
    expect(pic.headers['content-type']).toBe('image/png');
  });
});

describe('Make → Check → Approve', () => {
  it('lets each role sign its own box only', async () => {
    expect((await act(manager, 'submit', { topic: '@plan' })).status).toBe(403);
    expect(errorCode(await act(lead, 'check', { topic: '@plan' }))).toBe('NOT_SUBMITTED');
    let r = expectBody<ReportReviewDTO>(await act(tester, 'submit', { topic: '@plan' }), 201);
    expect(r).toMatchObject({
      status: 'submitted',
      made: { by: { id: testerId } },
      complete: false,
    });
    expect(errorCode(await act(tester, 'submit', { topic: '@plan' }))).toBe('ALREADY_SIGNED');
    expect((await act(manager, 'check', { topic: '@plan' })).status).toBe(403);
    r = expectBody(await act(lead, 'check', { topic: '@plan' }), 201);
    expect(r.status).toBe('checked');
    r = expectBody(await act(manager, 'approve', { topic: '@plan' }), 201);
    expect(r).toMatchObject({
      status: 'approved',
      complete: true,
      approved: { by: { id: managerId }, for: null },
    });
    const sig = await binary(
      viewer.get(`${P}/plans/${plan.id}/reviews/${r.id}/signature/approved`),
    );
    expect([sig.status, sig.headers['content-type']]).toEqual([200, 'image/png']);
  });

  it('prints the signatures in the built-in test plan, or blank boxes', async () => {
    const images = async (q: string) => {
      const res = await binary(viewer.get(`${P}/plans/${plan.id}/test-plan.xlsx${q}`));
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(res.body as never);
      return wb.getWorksheet('TestPlan')!.getImages().length;
    };
    expect(await images('')).toBe(3);
    expect(await images('?blank=1')).toBe(0);
  });

  it('lets a manager approve before the lead checks; the lead checks afterwards', async () => {
    const topic = 'Room AC';
    expectBody(await act(tester, 'submit', { topic }), 201);
    let r = expectBody<ReportReviewDTO>(await act(manager, 'approve', { topic }), 201);
    expect(r).toMatchObject({ status: 'approved', checked: null, complete: false });
    r = expectBody(await act(lead, 'check', { topic }), 201);
    expect(r).toMatchObject({ status: 'approved', complete: true });
  });

  it('clears every signature when a linked result changes and tells all signers', async () => {
    const rc = expectBody<RunCaseDTO[]>(await viewer.get(`${P}/runs/${run.id}/cases`), 200)[0]!;
    expectBody(
      await tester.put(`${P}/run-cases/${rc.id}/result`, { status: 'ng', actualResult: 'Broken' }),
      200,
    );
    for (const topic of ['@plan', 'Room AC']) {
      expect(await reviewOf(topic)).toMatchObject({
        status: 'draft',
        made: null,
        checked: null,
        approved: null,
        complete: false,
      });
    }
    const notes = async (c: Client) => {
      const body = expectBody<NotificationDTO[] | { items: NotificationDTO[] }>(
        await c.get(`${P}/notifications`),
        200,
      );
      return (Array.isArray(body) ? body : body.items).filter((n) => n.kind === 'report_changed')
        .length;
    };
    expect(await notes(lead)).toBeGreaterThan(0);
    expect(await notes(manager)).toBeGreaterThan(0);
    // The tester changed it and is not told about their own change.
    expect(await notes(tester)).toBe(0);
  });

  it('lets an admin approve only for a manager of the project', async () => {
    const topic = '@plan';
    const none = await act(admin, 'approve', { topic });
    expect([none.status, errorCode(none)]).toEqual([422, 'APPROVE_FOR_REQUIRED']);
    const wrong = await act(admin, 'approve', { topic, forUserId: testerId });
    expect(errorCode(wrong)).toBe('APPROVE_FOR_REQUIRED');
    const r = expectBody<ReportReviewDTO>(
      await act(admin, 'approve', { topic, forUserId: managerId }),
      201,
    );
    expect(r.approved).toMatchObject({ by: { username: 'admin' }, for: { id: managerId } });
    const res = await binary(viewer.get(`${P}/plans/${plan.id}/test-plan.xlsx`));
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.body as never);
    const texts: string[] = [];
    wb.getWorksheet('TestPlan')!.eachRow((row) => row.eachCell((c) => texts.push(String(c.value))));
    expect(texts.some((x) => /^Admin for Manager · \d{4}-\d{2}-\d{2}$/.test(x))).toBe(true);
  });
});

describe('row marks', () => {
  it('keeps the lead and manager marks apart and clears them when the row changes', async () => {
    const doc = expectBody<TestPlanDocDTO>(
      await viewer.get(`${P}/plans/${plan.id}/test-plan`),
      200,
    );
    const row = doc.topics[0]!.rows[0]!;
    const base = `${P}/plans/${plan.id}/test-plan/rows/${row.id}`;
    expect((await tester.post(`${base}/mark`, { on: true })).status).toBe(403);
    expectBody(await lead.post(`${base}/mark`, { on: true }), 201);
    const d = expectBody<TestPlanDocDTO>(await manager.post(`${base}/mark`, { on: true }), 201);
    expect(d.topics[0]!.rows[0]).toMatchObject({
      leadReviewed: { by: { username: 'lead' } },
      managerReviewed: { by: { username: 'manager' } },
    });
    const after = expectBody<TestPlanDocDTO>(await tester.patch(base, { remark: 'x' }), 200);
    expect(after.topics[0]!.rows[0]).toMatchObject({ leadReviewed: null, managerReviewed: null });
  });

  it('keeps the cell a comment points at; replies have none', async () => {
    const review = await reviewOf('@plan');
    const c = expectBody<{ id: number; anchor: string | null }>(
      await manager.post(`${P}/comments`, {
        entityType: 'topic_report',
        entityId: review.id,
        body: 'Who is the PIC?',
        anchor: 'row:1:pic',
      }),
      201,
    );
    expect(c.anchor).toBe('row:1:pic');
    const reply = expectBody<{ anchor: string | null }>(
      await tester.post(`${P}/comments`, {
        entityType: 'topic_report',
        entityId: review.id,
        body: 'TEAM',
        parentId: c.id,
        anchor: 'row:1:pic',
      }),
      201,
    );
    expect(reply.anchor).toBeNull();
    const bad = await manager.post(`${P}/comments`, {
      entityType: 'topic_report',
      entityId: review.id,
      body: 'x',
      anchor: '<script>',
    });
    expect(bad.status).toBe(400);
  });
});
