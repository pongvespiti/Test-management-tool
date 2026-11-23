/**
 * Topic summary report: every test run of one topic of a plan, grouped by suite and an
 * environment list, its Excel workbook and its texts (copied forward to the next plan).
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ExcelJS } from '@tmt/excel';
import type { Suite } from '@tmt/database';
import type {
  PlanDTO,
  RunCaseDTO,
  RunDTO,
  TestPlanFormDTO,
  TopicNotesDTO,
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
  type Client,
  type TestApp,
} from './helpers.js';

let t: TestApp;
let lead: Client;
let tester: Client;
let viewer: Client;
let P: string;
let ra: Suite;
let apu: Suite;
let other: Suite;
let step5: PlanDTO;
let step6: PlanDTO;

async function run(
  planId: number,
  suite: Suite,
  code: string,
  env: Record<string, string>,
): Promise<RunDTO> {
  return expectBody<RunDTO>(
    await tester.post(`${P}/plans/${planId}/runs`, {
      suiteId: suite.id,
      code,
      environment: Object.entries(env).map(([label, value]) => ({ label, value })),
    }),
    201,
  );
}

/** Sets every case of the run whose title starts with a key to that status. */
async function results(runId: number, byTitle: Record<string, string>): Promise<void> {
  const rcs = expectBody<RunCaseDTO[]>(await viewer.get(`${P}/runs/${runId}/cases`), 200);
  for (const [prefix, status] of Object.entries(byTitle)) {
    const ids = rcs.filter((rc) => rc.title.startsWith(prefix)).map((rc) => rc.id);
    expectBody(
      await tester.post(`${P}/runs/${runId}/results/bulk`, { runCaseIds: ids, status }),
      200,
    );
  }
}

const q = (topic: string, extra = '') => `topic=${encodeURIComponent(topic)}${extra}`;

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'lead');
  const te = await createUser(t.prisma, 'tester');
  const v = await createUser(t.prisma, 'viewer');
  const projectId = (
    await createProject(t.prisma, 'TSR', [
      { userId: l.id, role: 'lead' },
      { userId: te.id, role: 'tester' },
      { userId: v.id, role: 'viewer' },
    ])
  ).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'lead');
  tester = await login(t, 'tester');
  viewer = await login(t, 'viewer');

  ra = await createSuite(t, projectId, { name: 'Room AC', prefix: 'RA', topic: 'Unit operation' });
  apu = await createSuite(t, projectId, {
    name: 'Purifier',
    prefix: 'APU',
    topic: 'unit operation',
  });
  other = await createSuite(t, projectId, { name: 'App install', prefix: 'INS' });
  const raMain = await createSection(t, ra.id, 'Main');
  const apuMain = await createSection(t, apu.id, 'Main');
  const otherMain = await createSection(t, other.id, 'Main');
  for (const [title, group] of [
    ['ON-OFF 1', 'Operation ON-OFF'],
    ['ON-OFF 2', 'Operation ON-OFF'],
    ['Temp 1', 'Set Temperature'],
    ['Lock 1', 'Child lock'],
  ] as const) {
    await createCase(t, ra, l.id, { title, sectionId: raMain.id, summaryGroup: group });
  }
  await createCase(t, apu, l.id, {
    title: 'Ion 1',
    sectionId: apuMain.id,
    summaryGroup: 'Ion mode',
  });
  await createCase(t, other, l.id, { title: 'Install 1', sectionId: otherMain.id });

  step5 = expectBody<PlanDTO>(
    await tester.post(`${P}/plans`, { docNo: 'TR-05', title: 'Step 1.1.5' }),
    201,
  );
  step6 = expectBody<PlanDTO>(
    await tester.post(`${P}/plans`, { docNo: 'TR-06', title: 'Step 1.1.6' }),
    201,
  );

  const old = await run(step5.id, ra, 'RA_00', { Platform: 'Android', Adapter: 'v4' });
  await results(old.id, { 'ON-OFF': 'ok', Temp: 'ok', Lock: 'ok' });

  const r1 = await run(step6.id, ra, 'RA_01', {
    Group: 'New models',
    Platform: 'Android',
    Adapter: 'v4',
  });
  const r2 = await run(step6.id, ra, 'RA_02', {
    Group: 'Regression',
    Platform: 'iOS',
    Adapter: 'v4',
  });
  const r3 = await run(step6.id, ra, 'RA_03', {
    Group: 'New models',
    Platform: 'iOS',
    Adapter: 'v4',
  });
  const r4 = await run(step6.id, apu, 'APU_03', { Platform: 'Android', Adapter: 'v4' });
  await run(step6.id, other, 'INS_01', { Platform: 'Android' });
  await results(r1.id, { 'ON-OFF': 'ok', Temp: 'ok', Lock: 'na' });
  await results(r2.id, { 'ON-OFF 1': 'ok', 'ON-OFF 2': 'ng', Temp: 'ok', Lock: 'ok' });
  await results(r3.id, { 'ON-OFF': 'ok', Temp: 'ok', Lock: 'ok' });
  await results(r4.id, { Ion: 'ok' });
});
afterAll(() => t.close());

describe('topic summary report', () => {
  it('lists every run of the topic, grouped by suite and by an environment list', async () => {
    const data = expectBody<TopicSummaryDTO>(
      await viewer.get(
        `${P}/plans/${step6.id}/topic-summary?${q('UNIT OPERATION', '&groupBy=Group')}`,
      ),
      200,
    );
    expect(data.topic).toBe('Unit operation');
    expect(data.scopes).toEqual([
      { value: 'Unit operation', number: '1', level: 1 },
      { value: 'Room AC', number: '1.1', level: 2 },
      { value: 'Purifier', number: '1.2', level: 2 },
      { value: 'App install', number: '2', level: 1 },
    ]);
    expect(data.groupByOptions).toEqual(['Group', 'Platform', 'Adapter']);
    expect(data.current.plan).toMatchObject({ docNo: 'TR-06' });
    expect(data.current.commonEnvironment).toEqual([{ label: 'Adapter', value: 'v4' }]);
    expect(
      data.current.groups.map((g) => [
        g.letter,
        g.title,
        g.columns,
        g.rows.map((r) => [r.run.code, r.cells, r.overall]),
      ]),
    ).toEqual([
      [
        'A',
        'Room AC – New models',
        ['Operation ON-OFF', 'Set Temperature', 'Child lock'],
        [
          ['RA_01', ['pass', 'pass', 'na'], 'pass'],
          ['RA_03', ['pass', 'pass', 'pass'], 'pass'],
        ],
      ],
      [
        'B',
        'Room AC – Regression',
        ['Operation ON-OFF', 'Set Temperature', 'Child lock'],
        [['RA_02', ['ng', 'pass', 'pass'], 'ng']],
      ],
      ['C', 'Purifier', ['Ion mode'], [['APU_03', ['pass'], 'pass']]],
    ]);
    expect(data.current.groups[0]!.envLabels).toEqual(['Platform', 'Adapter']);
    expect(data.current.totals).toMatchObject({
      configs: 4,
      checkpoints: 10,
      pass: 8,
      ng: 1,
      na: 1,
      judgement: 'not_pass',
    });
    expect(data.reference).toBeNull();
    expect(data.notes).toMatchObject({ purpose: '', copiedFrom: null });

    // Columns from the sections instead of the summary groups.
    const bySection = expectBody<TopicSummaryDTO>(
      await viewer.get(
        `${P}/plans/${step6.id}/topic-summary?${q('Unit operation', '&columns=section')}`,
      ),
      200,
    );
    expect(bySection.current.groups.map((g) => [g.title, g.columns])).toEqual([
      ['Room AC', ['Main']],
      ['Purifier', ['Main']],
    ]);
  });

  it('reports one sub-topic (suite) of a topic', async () => {
    const data = expectBody<TopicSummaryDTO>(
      await viewer.get(`${P}/plans/${step6.id}/topic-summary?${q('room ac', '&groupBy=Group')}`),
      200,
    );
    expect(data.topic).toBe('Room AC');
    expect(data.current.groups.map((g) => [g.letter, g.title])).toEqual([
      ['A', 'New models'],
      ['B', 'Regression'],
    ]);
  });

  it('adds the same topic of an earlier plan for reference', async () => {
    const data = expectBody<TopicSummaryDTO>(
      await viewer.get(
        `${P}/plans/${step6.id}/topic-summary?${q('Unit operation', `&refPlanId=${step5.id}`)}`,
      ),
      200,
    );
    expect(data.reference?.plan.docNo).toBe('TR-05');
    expect(data.reference?.groups.map((g) => g.rows.map((r) => r.run.code))).toEqual([['RA_00']]);
    expect(data.reference?.totals.judgement).toBe('pass');
  });

  it('answers 404 for an unknown topic or plan and 400 for a bad query', async () => {
    expect(errorCode(await viewer.get(`${P}/plans/${step6.id}/topic-summary?${q('Nope')}`))).toBe(
      'TOPIC_NOT_FOUND',
    );
    expect(
      errorCode(await viewer.get(`${P}/plans/999999/topic-summary?${q('Unit operation')}`)),
    ).toBe('PLAN_NOT_FOUND');
    expect(
      errorCode(
        await viewer.get(
          `${P}/plans/${step6.id}/topic-summary?${q('Unit operation', '&refPlanId=999999')}`,
        ),
      ),
    ).toBe('PLAN_NOT_FOUND');
    // Without a topic: the first topic of the plan.
    expect(
      expectBody<TopicSummaryDTO>(await viewer.get(`${P}/plans/${step6.id}/topic-summary`), 200)
        .topic,
    ).toBe('Unit operation');
    expect((await viewer.get(`${P}/plans/${step6.id}/topic-summary?topic=`)).status).toBe(400);
    expect(
      (
        await viewer.get(
          `${P}/plans/${step6.id}/topic-summary?${q('Unit operation', '&columns=row')}`,
        )
      ).status,
    ).toBe(400);
  });

  it('saves the texts for the plan and offers them to the next plan of the topic', async () => {
    const body = {
      topic: 'unit operation',
      docNo: 'TR-05-UO',
      purpose: 'Confirm unit operation',
      method: 'Operate from the app',
      remarks: 'Raw data on the share',
    };
    expect((await viewer.put(`${P}/plans/${step5.id}/topic-summary/notes`, body)).status).toBe(403);
    const saved = expectBody<TopicNotesDTO>(
      await tester.put(`${P}/plans/${step5.id}/topic-summary/notes`, body),
      200,
    );
    expect(saved).toMatchObject({
      docNo: 'TR-05-UO',
      purpose: 'Confirm unit operation',
      criteria: '',
      copiedFrom: null,
      updatedBy: expect.objectContaining({ username: 'tester' }),
    });

    // Step 1.1.6 has no texts yet: it starts from step 1.1.5.
    const next = expectBody<TopicSummaryDTO>(
      await viewer.get(`${P}/plans/${step6.id}/topic-summary?${q('Unit operation')}`),
      200,
    );
    expect(next.notes).toMatchObject({
      // The document number belongs to that plan's report: not copied.
      docNo: '',
      purpose: 'Confirm unit operation',
      copiedFrom: { planId: step5.id, docNo: 'TR-05' },
      updatedAt: null,
    });
    const own = expectBody<TopicNotesDTO>(
      await lead.put(`${P}/plans/${step6.id}/topic-summary/notes`, {
        ...body,
        docNo: 'TR-06-UO',
        purpose: 'Confirm 1.1.6',
      }),
      200,
    );
    expect(own).toMatchObject({ purpose: 'Confirm 1.1.6', copiedFrom: null });
    // The earlier plan keeps its own texts.
    const back = expectBody<TopicSummaryDTO>(
      await viewer.get(`${P}/plans/${step5.id}/topic-summary?${q('Unit operation')}`),
      200,
    );
    expect(back.notes.purpose).toBe('Confirm unit operation');

    expect(
      errorCode(await tester.put(`${P}/plans/${step6.id}/topic-summary/notes`, { topic: 'Nope' })),
    ).toBe('TOPIC_NOT_FOUND');
    expect(
      (
        await tester.put(`${P}/plans/${step6.id}/topic-summary/notes`, {
          topic: 'Unit operation',
          purpose: 'x'.repeat(4001),
        })
      ).status,
    ).toBe(400);
    expect(
      expectBody<{ activities?: unknown }>(
        await tester.post(`${P}/plans/${step5.id}/complete`),
        200,
      ),
    ).toBeDefined();
    const locked = await tester.put(`${P}/plans/${step5.id}/topic-summary/notes`, body);
    expect(locked.status).toBe(409);
    expect(errorCode(locked)).toBe('PLAN_LOCKED');
  });

  it('exports the report as a workbook with live formulas and a reference sheet', async () => {
    const res = await binary(
      viewer.get(
        `${P}/plans/${step6.id}/topic-summary.xlsx?${q('Unit operation', `&groupBy=Group&refPlanId=${step5.id}`)}`,
      ),
    );
    expect(res.status).toBe(200);
    expect(String(res.headers['content-disposition'])).toContain(
      'TR-06 Unit operation summary.xlsx',
    );
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.body as never);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Summary', 'Ref TR-05']);
    const ws = wb.getWorksheet('Summary')!;
    const text: string[] = [];
    ws.eachRow((row) =>
      row.eachCell((c) => {
        if (typeof c.value === 'string') text.push(c.value);
      }),
    );
    expect(text).toEqual(
      expect.arrayContaining([
        'TSR project  Unit operation  |  Test Summary Report',
        '1.  TEST OVERVIEW',
        'Confirm 1.1.6',
        '2.  OVERALL RESULT',
        'A.  Room AC – New models',
        'B.  Room AC – Regression',
        'C.  Purifier',
        'RA_02',
        'NG',
        'Raw data on the share',
        'Approved',
      ]),
    );
    // The overall table counts the cells below with formulas (cached results included).
    const formulas: { formula: string; result: unknown }[] = [];
    ws.eachRow((row) =>
      row.eachCell((c) => {
        const v = c.value as { formula?: string; result?: unknown } | null;
        if (v && typeof v === 'object' && 'formula' in v)
          formulas.push({ formula: v.formula!, result: v.result });
      }),
    );
    expect(formulas.some((f) => f.formula.startsWith('COUNTIF(') && f.result === 1)).toBe(true);
    expect(formulas.some((f) => f.formula.startsWith('IF(') && f.result === 'NOT PASS')).toBe(true);
  });

  it('exports the test report of one topic, of one run, and the test plan form', async () => {
    const sheetsOf = async (url: string) => {
      const res = await binary(viewer.get(url));
      expect(res.status).toBe(200);
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(res.body as never);
      return { wb, name: String(res.headers['content-disposition']) };
    };
    // One sub-topic: a sheet per run of that suite only.
    const topic = await sheetsOf(`${P}/plans/${step6.id}/export.xlsx?topic=room%20ac`);
    const names = topic.wb.worksheets.map((w) => w.name);
    expect(names).toEqual(expect.arrayContaining(['RA_01', 'RA_02', 'RA_03']));
    expect(names).not.toContain('APU_03');
    expect(names).not.toContain('INS_01');
    // A topic: every suite of it, and the file is named after its report number.
    const whole = await sheetsOf(`${P}/plans/${step6.id}/export.xlsx?topic=Unit%20operation`);
    expect(whole.wb.worksheets.map((w) => w.name)).toEqual(
      expect.arrayContaining(['RA_01', 'APU_03']),
    );
    expect(whole.name).toContain('TR-06-UO Unit operation.xlsx');
    // One run.
    const runs = expectBody<RunDTO[]>(await viewer.get(`${P}/plans/${step6.id}/runs`), 200);
    const apuRun = runs.find((r) => r.code === 'APU_03')!;
    const one = await sheetsOf(`${P}/plans/${step6.id}/export.xlsx?runId=${apuRun.id}`);
    const oneNames = one.wb.worksheets.map((w) => w.name);
    expect(oneNames).toContain('APU_03');
    expect(oneNames).not.toContain('RA_01');
    expect(errorCode(await viewer.get(`${P}/plans/${step6.id}/export.xlsx?topic=Nope`))).toBe(
      'TOPIC_NOT_FOUND',
    );
    expect(
      errorCode(await viewer.get(`${P}/plans/${step5.id}/export.xlsx?runId=${apuRun.id}`)),
    ).toBe('RUN_NOT_FOUND');

    // Test plan form (built-in layout): one row per sub-topic with result and report number.
    const plan = await sheetsOf(`${P}/plans/${step6.id}/test-plan.xlsx`);
    const ws = plan.wb.getWorksheet('TestPlan')!;
    const rows: string[][] = [];
    ws.eachRow((row) => {
      const vals: string[] = [];
      row.eachCell((c) => vals.push(String(c.value ?? '')));
      rows.push(vals);
    });
    const flat = rows.map((r) => r.join(' | '));
    expect(flat.some((r) => r.includes('Sub topic') && r.includes('Device under test'))).toBe(true);
    const roomAc = flat.find((r) => r.includes('Room AC'))!;
    expect(roomAc).toContain('1.1');
    expect(roomAc).toContain('NOT PASS');
    expect(roomAc).toContain('RA_02: Regression / iOS / v4');
    expect(flat.find((r) => r.includes('App install'))).toContain('NOT STARTED');
  });

  it('lets the test plan rows be typed over, keeping the texts and the generated values', async () => {
    const before = expectBody<TestPlanFormDTO>(
      await viewer.get(`${P}/plans/${step6.id}/test-plan`),
      200,
    );
    const room = before.rows.find((r) => r.value === 'Room AC')!;
    expect(room).toMatchObject({ subNo: '1.1', runs: 3, notes: { devices: '' } });
    expect(room.generated.devices).toContain('RA_01: New models / Android / v4');
    expect(room.shown.devices).toBe(room.generated.devices);

    // Only the overrides are sent: the texts offered for the topic stay.
    expectBody(
      await tester.put(`${P}/plans/${step6.id}/topic-summary/notes`, {
        topic: 'Room AC',
        devices: 'Phone A, Phone B',
        pic: 'TEAM',
        result: 'PASS',
        planRemark: 'Retest done',
      }),
      200,
    );
    expectBody(
      await tester.put(`${P}/plans/${step6.id}/topic-summary/notes`, {
        topic: 'Unit operation',
        result: 'PASS WITH CONDITION',
      }),
      200,
    );
    const after = expectBody<TestPlanFormDTO>(
      await viewer.get(`${P}/plans/${step6.id}/test-plan`),
      200,
    );
    const edited = after.rows.find((r) => r.value === 'Room AC')!;
    expect(edited.shown).toMatchObject({
      devices: 'Phone A, Phone B',
      pic: 'TEAM',
      result: 'PASS',
      remark: 'Retest done',
    });
    expect(edited.generated.result).toBe('NOT PASS');
    const unit = expectBody<TopicSummaryDTO>(
      await viewer.get(`${P}/plans/${step6.id}/topic-summary?${q('Unit operation')}`),
      200,
    );
    // The topic's texts were not wiped by saving only the result.
    expect(unit.notes).toMatchObject({ purpose: 'Confirm 1.1.6', result: 'PASS WITH CONDITION' });

    // Clearing an override goes back to the generated value.
    expectBody(
      await tester.put(`${P}/plans/${step6.id}/topic-summary/notes`, {
        topic: 'Room AC',
        devices: '',
      }),
      200,
    );
    const cleared = expectBody<TestPlanFormDTO>(
      await viewer.get(`${P}/plans/${step6.id}/test-plan`),
      200,
    ).rows.find((r) => r.value === 'Room AC')!;
    expect(cleared.shown.devices).toBe(cleared.generated.devices);
    expect(cleared.shown.pic).toBe('TEAM');

    // The exported form shows what was typed.
    const res = await binary(viewer.get(`${P}/plans/${step6.id}/test-plan.xlsx`));
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.body as never);
    const texts: string[] = [];
    wb.getWorksheet('TestPlan')!.eachRow((row) =>
      row.eachCell((c) => texts.push(String(c.value ?? ''))),
    );
    expect(texts).toEqual(expect.arrayContaining(['TEAM', 'PASS', 'Retest done']));
  });
});
