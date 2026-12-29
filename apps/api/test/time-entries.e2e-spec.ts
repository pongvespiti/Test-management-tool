/**
 * Time on a run (R5b): waiting time next to hands-on time on results, hand-logged entries
 * (Setup / Other) and the totals on the run and its plan.
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { PlanDTO, RunCaseDTO, RunDTO, TimeEntryDTO } from '@tmt/shared';
import {
  createCase,
  createProject,
  createSection,
  createSuite,
  createTestApp,
  createUser,
  expectBody,
  login,
  type Client,
  type TestApp,
} from './helpers.js';

let t: TestApp;
let lead: Client;
let tom: Client;
let ann: Client;
let viewer: Client;
let P: string;
let plan: PlanDTO;
let run: RunDTO;
let cases: RunCaseDTO[];

const entries = async (client: Client = tom) =>
  expectBody<TimeEntryDTO[]>(await client.get(`${P}/runs/${run.id}/time-entries`), 200);
const log = (client: Client, body: Record<string, unknown>) =>
  client.post(`${P}/runs/${run.id}/time-entries`, body);
const runNow = async () => expectBody<RunDTO>(await tom.get(`${P}/runs/${run.id}`), 200);

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'lead');
  const a = await createUser(t.prisma, 'tom');
  const b = await createUser(t.prisma, 'ann');
  const v = await createUser(t.prisma, 'viewer');
  const projectId = (
    await createProject(t.prisma, 'TIM', [
      { userId: l.id, role: 'lead' },
      { userId: a.id, role: 'tester' },
      { userId: b.id, role: 'tester' },
      { userId: v.id, role: 'viewer' },
    ])
  ).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'lead');
  tom = await login(t, 'tom');
  ann = await login(t, 'ann');
  viewer = await login(t, 'viewer');
  const suite = await createSuite(t, projectId, { name: 'System', prefix: 'SY' });
  const section = await createSection(t, suite.id, 'All');
  for (const title of ['Power on', 'Power off']) {
    await createCase(t, suite, l.id, { title, sectionId: section.id });
  }
  plan = expectBody<PlanDTO>(await tom.post(`${P}/plans`, { docNo: 'TIM-1', title: 'Time' }), 201);
  run = expectBody<RunDTO>(
    await tom.post(`${P}/plans/${plan.id}/runs`, { suiteId: suite.id, code: 'R1', testerId: a.id }),
    201,
  );
  cases = expectBody<RunCaseDTO[]>(await tom.get(`${P}/runs/${run.id}/cases`), 200);
});
afterAll(() => t.close());

describe('waiting time on results', () => {
  it('starts with no time on the run and the plan', async () => {
    expect((await runNow()).time).toEqual({ elapsedSec: 0, waitingSec: 0, loggedSec: 0 });
    expect(cases[0]).toMatchObject({ elapsedSec: null, waitingSec: null });
  });

  it('keeps the waiting seconds apart from the hands-on seconds, per result and per run case', async () => {
    const res = await tom.put(`${P}/run-cases/${cases[0]!.id}/result`, {
      status: 'ok',
      elapsedSec: 120,
      waitingSec: 300,
    });
    expect(expectBody<RunCaseDTO>(res, 200)).toMatchObject({ elapsedSec: 120, waitingSec: 300 });
    const detail = expectBody<{ history: { waitingSec: number | null }[] }>(
      await tom.get(`${P}/run-cases/${cases[0]!.id}`),
      200,
    );
    expect(detail.history[0]!.waitingSec).toBe(300);
    // A later result without the field keeps it; null clears it.
    const again = await tom.put(`${P}/run-cases/${cases[0]!.id}/result`, {
      status: 'ng',
      actualResult: 'Broken',
    });
    expect(expectBody<RunCaseDTO>(again, 200).waitingSec).toBe(300);
    const cleared = await tom.put(`${P}/run-cases/${cases[0]!.id}/result`, {
      status: 'ng',
      waitingSec: null,
    });
    expect(expectBody<RunCaseDTO>(cleared, 200).waitingSec).toBeNull();
  });

  it('rejects a negative or absurd waiting time', async () => {
    for (const waitingSec of [-1, 864_001, 1.5]) {
      const res = await tom.put(`${P}/run-cases/${cases[1]!.id}/result`, {
        status: 'ok',
        waitingSec,
      });
      expect(res.status).toBe(400);
    }
  });
});

describe('time entries', () => {
  it('logs minutes for today and lists them with the author', async () => {
    const created = expectBody<TimeEntryDTO>(
      await log(tom, { kind: 'setup', minutes: 30, note: 'Flash the units' }),
      201,
    );
    expect(created).toMatchObject({
      runId: run.id,
      kind: 'setup',
      seconds: 1800,
      note: 'Flash the units',
      user: { username: 'tom' },
    });
    expect(created.date).toBe(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }));
    expect(await entries()).toHaveLength(1);
  });

  it('takes a day given by the person and lists the newest day first', async () => {
    const old = expectBody<TimeEntryDTO>(
      await log(ann, { kind: 'other', minutes: 5, date: '2026-01-02' }),
      201,
    );
    expect(old).toMatchObject({ date: '2026-01-02', note: null, user: { username: 'ann' } });
    const list = await entries();
    expect(list.map((e) => e.date)).toEqual([list[0]!.date, '2026-01-02']);
  });

  it('adds the logged time to the run and the plan totals next to the case time', async () => {
    await tom.put(`${P}/run-cases/${cases[0]!.id}/result`, {
      status: 'ok',
      elapsedSec: 60,
      waitingSec: 20,
    });
    expect((await runNow()).time).toEqual({ elapsedSec: 60, waitingSec: 20, loggedSec: 2100 });
    const p = expectBody<PlanDTO>(await tom.get(`${P}/plans/${plan.id}`), 200);
    expect(p.time).toEqual({ elapsedSec: 60, waitingSec: 20, loggedSec: 2100 });
    expect(p.runs[0]!.time).toEqual({ elapsedSec: 60, waitingSec: 20, loggedSec: 2100 });
  });

  it('validates the body', async () => {
    for (const body of [
      { kind: 'setup', minutes: 0 },
      { kind: 'setup', minutes: 1441 },
      { kind: 'setup', minutes: 1.5 },
      { kind: 'nap', minutes: 5 },
      { kind: 'setup', minutes: 5, date: '07-12-2026' },
      { kind: 'setup', minutes: 5, note: 'x'.repeat(501) },
      { minutes: 5 },
    ]) {
      expect((await log(tom, body)).status).toBe(400);
    }
  });

  it('is read by viewers but written only by people who execute tests', async () => {
    expect((await entries(viewer)).length).toBe(2);
    expect((await log(viewer, { kind: 'setup', minutes: 5 })).status).toBe(403);
  });

  it('answers 404 for a run of another project or an unknown entry', async () => {
    expect((await tom.get(`${P}/runs/999999/time-entries`)).status).toBe(404);
    const res = await tom.delete(`${P}/runs/${run.id}/time-entries/999999`);
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ error: { code: 'TIME_ENTRY_NOT_FOUND' } });
  });

  it('lets the author or a lead remove an entry, not another tester', async () => {
    const [newest, oldest] = await entries();
    const refused = await tom.delete(`${P}/runs/${run.id}/time-entries/${oldest!.id}`);
    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({ error: { code: 'NOT_ENTRY_AUTHOR' } });
    expect((await tom.delete(`${P}/runs/${run.id}/time-entries/${newest!.id}`)).status).toBe(204);
    expect((await lead.delete(`${P}/runs/${run.id}/time-entries/${oldest!.id}`)).status).toBe(204);
    expect(await entries()).toEqual([]);
    expect((await runNow()).time.loggedSec).toBe(0);
  });

  it('writes the activity log', async () => {
    const created = expectBody<TimeEntryDTO>(await log(tom, { kind: 'other', minutes: 10 }), 201);
    await tom.delete(`${P}/runs/${run.id}/time-entries/${created.id}`);
    const actions = (
      await t.prisma.db.activityLog.findMany({
        where: { entityType: 'run', entityId: run.id },
        select: { action: true },
      })
    ).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(['time_logged', 'time_removed']));
  });

  it('is closed on a completed plan', async () => {
    const keep = expectBody<TimeEntryDTO>(await log(tom, { kind: 'setup', minutes: 5 }), 201);
    expectBody(await tom.post(`${P}/plans/${plan.id}/complete`), 200);
    const res = await log(tom, { kind: 'setup', minutes: 5 });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'PLAN_LOCKED' } });
    expect((await tom.delete(`${P}/runs/${run.id}/time-entries/${keep.id}`)).status).toBe(409);
    expect((await entries()).length).toBe(1);
  });
});
