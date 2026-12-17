/**
 * A plan's own test plan table: created on first open from the runs, edited freely (topics, rows,
 * grey "not tested", suite links with generated values, pictures), copied to the next step.
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ExcelJS } from '@tmt/excel';
import type { Suite } from '@tmt/database';
import {
  DEFAULT_DEVICE_TABLE_COLORS,
  type PlanDTO,
  type ReportReviewDTO,
  type RunDTO,
  type TestPlanDocDTO,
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
let step5: PlanDTO;
let step6: PlanDTO;
let otherProjectPlan: number;

const doc = async (planId: number) =>
  expectBody<TestPlanDocDTO>(await viewer.get(`${P}/plans/${planId}/test-plan`), 200);
const outline = (d: TestPlanDocDTO) =>
  d.topics.map((x) => [`${x.no} ${x.name}`, x.rows.map((r) => `${r.no} ${r.subTopic}`)]);

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'lead');
  const m = await createUser(t.prisma, 'manager');
  const te = await createUser(t.prisma, 'tester');
  const v = await createUser(t.prisma, 'viewer');
  const members = [
    { userId: l.id, role: 'lead' as const },
    { userId: m.id, role: 'manager' as const },
    { userId: te.id, role: 'tester' as const },
    { userId: v.id, role: 'viewer' as const },
  ];
  const projectId = (await createProject(t.prisma, 'TPT', members)).id;
  const other = (await createProject(t.prisma, 'OTH', members)).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'lead');
  manager = await login(t, 'manager');
  tester = await login(t, 'tester');
  viewer = await login(t, 'viewer');

  ra = await createSuite(t, projectId, { name: 'Room AC', prefix: 'RA', topic: 'System' });
  ins = await createSuite(t, projectId, { name: 'App install', prefix: 'INS' });
  await createCase(t, ra, l.id, {
    title: 'ON-OFF',
    sectionId: (await createSection(t, ra.id, 'Main')).id,
  });
  await createCase(t, ins, l.id, {
    title: 'Install',
    sectionId: (await createSection(t, ins.id, 'Main')).id,
  });
  step5 = expectBody<PlanDTO>(
    await tester.post(`${P}/plans`, { docNo: 'TP-05', title: 'Step 5' }),
    201,
  );
  step6 = expectBody<PlanDTO>(
    await tester.post(`${P}/plans`, { docNo: 'TP-06', title: 'Step 6' }),
    201,
  );
  otherProjectPlan = expectBody<PlanDTO>(
    await tester.post(`/projects/${other}/plans`, { docNo: 'OT-01', title: 'Other' }),
    201,
  ).id;
  for (const [suite, code, docNo] of [
    [ra, 'RA_01', '26TR-1'],
    [ins, 'INS_01', ''],
  ] as const) {
    expectBody<RunDTO>(
      await tester.post(`${P}/plans/${step5.id}/runs`, {
        suiteId: suite.id,
        code,
        testerId: te.id,
        environment: [{ label: 'Platform', value: 'Android' }],
        reportDocNo: docNo,
      }),
      201,
    );
  }
});
afterAll(() => t.close());

describe('test plan table', () => {
  it('is created once on first open from the runs', async () => {
    const [a, b] = await Promise.all([doc(step5.id), doc(step5.id)]);
    expect(outline(a)).toEqual([
      ['1 System', ['1.1 Room AC']],
      ['2 App install', ['2.1 App install']],
    ]);
    expect(b.topics.map((x) => x.id)).toEqual(a.topics.map((x) => x.id));
    const room = a.topics[0]!.rows[0]!;
    expect(room).toMatchObject({ suiteIds: [ra.id], pic: '', runs: 1, notTested: false });
    expect(room.shown).toMatchObject({
      device: 'RA_01: Android',
      pic: 'Tester',
      result: 'NOT STARTED',
    });
    // An empty plan starts empty.
    expect((await doc(step6.id)).topics).toEqual([]);
  });

  it('keeps the run report Doc No. on the run', async () => {
    const runs = expectBody<RunDTO[]>(await viewer.get(`${P}/plans/${step5.id}/runs`), 200);
    expect(runs.map((r) => [r.code, r.reportDocNo])).toEqual([
      ['RA_01', '26TR-1'],
      ['INS_01', ''],
    ]);
  });

  it('edits topics and rows; numbers follow the order', async () => {
    const base = `${P}/plans/${step5.id}/test-plan`;
    let d = expectBody<TestPlanDocDTO>(
      await tester.post(`${base}/topics`, { name: 'Server' }),
      201,
    );
    const server = d.topics[2]!;
    d = expectBody(
      await tester.patch(`${base}/topics/${server.id}`, { name: 'Server (API)' }),
      200,
    );
    d = expectBody(
      await manager.post(`${base}/rows`, { topicId: server.id, subTopic: 'API test' }),
      201,
    );
    expect(outline(d)[2]).toEqual(['3 Server (API)', ['3.1 New sub-topic', '3.2 API test']]);

    const api = d.topics[2]!.rows[1]!;
    d = expectBody(
      await tester.patch(`${base}/rows/${api.id}`, {
        pic: 'Partner team',
        notTested: true,
        purpose: 'APIs work',
      }),
      200,
    );
    expect(d.topics[2]!.rows[1]).toMatchObject({ pic: 'Partner team', notTested: true, runs: 0 });

    d = expectBody(await tester.post(`${base}/rows/${api.id}/move`, { direction: 'up' }), 201);
    expect(outline(d)[2]![1]).toEqual(['3.1 API test', '3.2 New sub-topic']);
    // Past the top of a topic: to the end of the previous one.
    d = expectBody(await tester.post(`${base}/rows/${api.id}/move`, { direction: 'up' }), 201);
    expect(outline(d)[1]![1]).toEqual(['2.1 App install', '2.2 API test']);
    // The first topic cannot go up: nothing changes.
    d = expectBody(
      await tester.post(`${base}/topics/${d.topics[0]!.id}/move`, { direction: 'up' }),
      201,
    );
    expect(outline(d)[0]![0]).toBe('1 System');

    const blank = d.topics[2]!.rows[0]!;
    d = expectBody(await tester.delete(`${base}/rows/${blank.id}`), 200);
    // The topic stays without rows.
    expect(outline(d)[2]).toEqual(['3 Server (API)', []]);
    d = expectBody(await tester.delete(`${base}/topics/${d.topics[2]!.id}`), 200);
    expect(d.topics).toHaveLength(2);
  });

  it('fills empty cells from the linked suites and keeps typed values', async () => {
    const base = `${P}/plans/${step5.id}/test-plan`;
    let d = await doc(step5.id);
    const room = d.topics[0]!.rows[0]!;
    d = expectBody(
      await tester.patch(`${base}/rows/${room.id}`, { pic: 'TEAM', suiteIds: [] }),
      200,
    );
    expect(d.topics[0]!.rows[0]!.shown).toMatchObject({ device: '', pic: 'TEAM', result: '' });
    d = expectBody(
      await tester.patch(`${base}/rows/${room.id}`, { suiteIds: [ra.id, ins.id] }),
      200,
    );
    expect(d.topics[0]!.rows[0]!.shown.device).toBe('RA_01: Android\nINS_01: Android');
    expect(errorCode(await tester.patch(`${base}/rows/${room.id}`, { suiteIds: [999999] }))).toBe(
      'SUITE_NOT_FOUND',
    );
  });

  it('takes pictures for the environment and device cells', async () => {
    const row = (await doc(step5.id)).topics[0]!.rows[0]!;
    const res = await upload(t, tester, `${P}/attachments`, {
      fields: { entityType: 'plan_row_env', entityId: String(row.id) },
      file: { name: 'env.png', content: 'png', contentType: 'image/png' },
    });
    expect(res.status).toBe(201);
    expect((await doc(step5.id)).topics[0]!.rows[0]!.pictures.environment).toHaveLength(1);
    const denied = await upload(t, viewer, `${P}/attachments`, {
      fields: { entityType: 'plan_row_env', entityId: String(row.id) },
      file: { name: 'env.png', content: 'png', contentType: 'image/png' },
    });
    expect(denied.status).toBe(403);
  });

  it('copies the table to the next step, without results', async () => {
    const src = await doc(step5.id);
    const room = src.topics[0]!.rows[0]!;
    expectBody(
      await tester.patch(`${P}/plans/${step5.id}/test-plan/rows/${room.id}`, { result: 'PASS' }),
      200,
    );
    const d = expectBody<TestPlanDocDTO>(
      await lead.post(`${P}/plans/${step6.id}/test-plan/copy`, { fromPlanId: step5.id }),
      201,
    );
    expect(outline(d)).toEqual(outline(src));
    expect(d.topics[0]!.rows[0]).toMatchObject({
      result: '',
      pic: 'TEAM',
      suiteIds: [ra.id, ins.id],
    });
    expect(d.topics[0]!.rows[0]!.pictures.environment).toHaveLength(1);
    expect(d.topics[1]!.rows[1]).toMatchObject({ subTopic: 'API test', notTested: true });

    // Not again: step 6 now has edited rows.
    const again = await lead.post(`${P}/plans/${step6.id}/test-plan/copy`, {
      fromPlanId: step5.id,
    });
    expect([again.status, errorCode(again)]).toEqual([409, 'TEST_PLAN_NOT_EMPTY']);
    const foreign = await lead.post(`${P}/plans/${step6.id}/test-plan/copy`, {
      fromPlanId: otherProjectPlan,
    });
    expect(errorCode(foreign)).toBe('PLAN_NOT_FOUND');
  });

  it('exports the table: Test environment column, grey rows and pictures', async () => {
    const res = await binary(viewer.get(`${P}/plans/${step6.id}/test-plan.xlsx`));
    expect(res.status).toBe(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.body as never);
    const ws = wb.getWorksheet('TestPlan')!;
    const rows: string[][] = [];
    ws.eachRow((r) => {
      const v: string[] = [];
      r.eachCell((c) => v.push(String(c.value ?? '')));
      rows.push(v);
    });
    expect(rows.find((r) => r.includes('Sub topic'))).toContain('Test environment');
    let grey = '';
    ws.eachRow((r) =>
      r.eachCell((c) => {
        if (String(c.value) === 'API test')
          grey = (c.fill as { fgColor?: { argb?: string } })?.fgColor?.argb ?? '';
      }),
    );
    expect(grey).toBe('FFD9D9D9');
    expect(ws.getImages()).toHaveLength(1);
  });

  it('is read-only for viewers and on completed plans; edits send an approved plan back', async () => {
    const base = `${P}/plans/${step6.id}/test-plan`;
    expect((await viewer.post(`${base}/topics`, { name: 'X' })).status).toBe(403);
    await manager.put('/auth/me/signature', {
      image:
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==',
    });
    expectBody(
      await manager.post(`${P}/plans/${step6.id}/reviews/approve`, { topic: '@plan' }),
      201,
    );
    const d = expectBody<TestPlanDocDTO>(
      await tester.post(`${base}/topics`, { name: 'Voice' }),
      201,
    );
    const review = expectBody<ReportReviewDTO[]>(
      await viewer.get(`${P}/plans/${step6.id}/reviews`),
      200,
    ).find((r) => r.topic === '@plan')!;
    expect(review).toMatchObject({ status: 'draft', changeNote: 'Test plan: Added topic Voice' });

    expectBody(await tester.post(`${P}/plans/${step6.id}/complete`, {}), 200);
    const locked = await tester.patch(`${base}/topics/${d.topics[0]!.id}`, { name: 'Y' });
    expect([locked.status, errorCode(locked)]).toEqual([409, 'PLAN_LOCKED']);
  });
});

describe('device under test table', () => {
  const table = {
    columns: [
      { label: 'Unit', typeId: null },
      { label: 'Phone', typeId: null },
    ],
    rows: [
      ['ACU-01', 'Phone A'],
      ['ACU-01', 'Phone B'],
    ],
  };

  it('is generated from the runs, stored when edited, reset to the runs and copied', async () => {
    const plan = expectBody<PlanDTO>(
      await tester.post(`${P}/plans`, { docNo: 'TP-07', title: 'Step 7' }),
      201,
    );
    for (const [code, phone] of [
      ['RA_07', 'Phone A'],
      ['RA_08', 'Phone B'],
      ['RA_09', 'Phone A'],
    ])
      expectBody<RunDTO>(
        await tester.post(`${P}/plans/${plan.id}/runs`, {
          suiteId: ra.id,
          code,
          environment: [
            { label: 'Phone', value: phone },
            { label: 'Unit', value: 'ACU-01' },
          ],
        }),
        201,
      );
    const row = (await doc(plan.id)).topics[0]!.rows[0]!;
    expect(row.deviceTable).toBeNull();
    // Matrix input: latest run per environment with its result (RA_09 replaced RA_07).
    expect(row.deviceRuns.map((r) => [r.code, r.result])).toEqual([
      ['RA_09', 'not_started'],
      ['RA_08', 'not_started'],
    ]);
    expect(row.generatedDeviceTable.rows).toEqual([
      ['Phone A', 'ACU-01'],
      ['Phone B', 'ACU-01'],
    ]);
    const url = `${P}/plans/${plan.id}/test-plan/rows/${row.id}`;

    expectBody(await tester.patch(url, { device: 'typed text' }), 200);
    let after = expectBody<TestPlanDocDTO>(await tester.patch(url, { deviceTable: table }), 200)
      .topics[0]!.rows[0]!;
    expect(after.deviceTable).toEqual(table);
    expect(after.device).toBe('');
    expect(after.shown.device).toBe('ACU-01 / Phone A\nACU-01 / Phone B');
    expect(after.deviceTableEdited?.by?.displayName).toBe('Tester');

    const bad = await tester.patch(url, {
      deviceTable: { columns: table.columns, rows: [['only one']] },
    });
    expect(bad.status).toBe(400);

    // The next step copies the stored table.
    const next = expectBody<PlanDTO>(
      await tester.post(`${P}/plans`, { docNo: 'TP-08', title: 'Step 8' }),
      201,
    );
    const copied = expectBody<TestPlanDocDTO>(
      await lead.post(`${P}/plans/${next.id}/test-plan/copy`, { fromPlanId: plan.id }),
      201,
    );
    expect(copied.topics[0]!.rows[0]!.deviceTable).toEqual(table);

    // Excel: the stored table is written as cells, with the page setup of the plan.
    expectBody(
      await tester.put(`${P}/plans/${next.id}/test-plan/print-setup`, {
        ...copied.printSetup,
        paper: 'A3',
        deviceStyle: 'C',
      }),
      200,
    );
    const file = await binary(viewer.get(`${P}/plans/${next.id}/test-plan.xlsx`));
    expect(file.status).toBe(200);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(file.body as never);
    const sheet = book.getWorksheet('TestPlan')!;
    expect(sheet.pageSetup.paperSize).toBe(8);
    const cells: string[] = [];
    sheet.eachRow((r) => r.eachCell((c) => cells.push(String(c.value ?? ''))));
    expect(cells).toEqual(expect.arrayContaining(['Phone', 'Unit', 'Phone A', 'Phone B']));
    // ACU-01 is repeated in both rows: one merged cell (the second row points at the first).
    let unit: { row: number | string; col: number | string; address: string } | undefined;
    sheet.eachRow((r) =>
      r.eachCell((c) => {
        if (c.value === 'ACU-01') unit ??= c;
      }),
    );
    expect(sheet.getCell(Number(unit!.row) + 1, Number(unit!.col)).master.address).toBe(
      unit!.address,
    );

    after = expectBody<TestPlanDocDTO>(await tester.patch(url, { deviceTable: null }), 200)
      .topics[0]!.rows[0]!;
    expect(after.deviceTable).toBeNull();
    expect(after.deviceTableEdited).toBeNull();
    expect(after.shown.device).toBe(
      'RA_07: Phone A / ACU-01\nRA_08: Phone B / ACU-01\nRA_09: Phone A / ACU-01',
    );
  });
});

describe('device under test views', () => {
  it('keeps the project view settings (lead) and the view of each user', async () => {
    const projectId = Number(P.split('/')[2]);
    const settings = {
      defaultView: 'C',
      colors: { ...DEFAULT_DEVICE_TABLE_COLORS, headerBg: '#112233', stripe: '#EEEEEE' },
      limits: { A: 3, B: 4, C: 3, D: 6, fRows: 5, fCols: 3 },
    };
    expect((await tester.patch(P, { deviceTableSettings: settings })).status).toBe(403);
    expect((await lead.patch(P, { deviceTableSettings: { defaultView: 'Z' } })).status).toBe(400);
    const project = expectBody<{ deviceTableSettings: unknown }>(
      await lead.patch(P, { deviceTableSettings: settings }),
      200,
    );
    expect(project.deviceTableSettings).toEqual(settings);
    expect(projectId).toBeGreaterThan(0);
    const badColour = {
      ...settings,
      colors: { ...settings.colors, headerBg: 'red' },
    };
    expect((await lead.patch(P, { deviceTableSettings: badColour })).status).toBe(400);
    // Settings without colours (older clients) get the default colours.
    const { colors: _colors, ...older } = settings;
    const reset = expectBody<{ deviceTableSettings: { colors: unknown } }>(
      await lead.patch(P, { deviceTableSettings: older }),
      200,
    );
    expect(reset.deviceTableSettings.colors).toEqual(DEFAULT_DEVICE_TABLE_COLORS);

    type Me = { preferences: { deviceTableView: string | null } };
    expect(expectBody<Me>(await tester.get('/auth/me'), 200).preferences).toEqual({
      deviceTableView: null,
      runListPercent: null,
    });
    expect((await tester.put('/auth/me/preferences', { deviceTableView: 'F' })).status).toBe(204);
    expect(expectBody<Me>(await tester.get('/auth/me'), 200).preferences.deviceTableView).toBe('F');
    expect((await tester.put('/auth/me/preferences', { deviceTableView: 'X' })).status).toBe(400);
    expect((await tester.put('/auth/me/preferences', { deviceTableView: null })).status).toBe(204);
    expect(
      expectBody<Me>(await tester.get('/auth/me'), 200).preferences.deviceTableView,
    ).toBeNull();
  });
});

describe('print setup', () => {
  it('is saved per plan and drops breaks of other plans', async () => {
    const d = await doc(step5.id);
    expect(d.printSetup).toMatchObject({ paper: 'A4', orientation: 'landscape', breaks: [] });
    const rowId = d.topics[0]!.rows[0]!.id;
    const url = `${P}/plans/${step5.id}/test-plan/print-setup`;
    const setup = { ...d.printSetup, paper: 'A3', breaks: [rowId, 999999], deviceStyle: 'C' };
    expect((await viewer.put(url, setup)).status).toBe(403);
    expect((await tester.put(url, { ...setup, paper: 'B5' })).status).toBe(400);
    const saved = expectBody<TestPlanDocDTO['printSetup']>(await tester.put(url, setup), 200);
    expect(saved).toMatchObject({ paper: 'A3', breaks: [rowId], deviceStyle: 'C' });
    expect((await doc(step5.id)).printSetup).toEqual(saved);
  });
});
