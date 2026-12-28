import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type {
  AssignRunResultDTO,
  PlanDTO,
  ReleaseDTO,
  RunCaseDTO,
  RunDTO,
  TopicsDTO,
} from '@tmt/shared';
import type { Suite } from '@tmt/database';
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
let manager: Client;
let tom: Client;
let ann: Client;
let viewer: Client;
let tomId: number;
let annId: number;
let viewerId: number;
let P: string;
let release: ReleaseDTO;
let plan: PlanDTO;
let suites: Suite[];
let runs: RunDTO[];

const topics = async (client: Client, query = '') =>
  expectBody<TopicsDTO>(await client.get(`${P}/topics${query}`), 200);

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'lead');
  const m = await createUser(t.prisma, 'mgr');
  const a = await createUser(t.prisma, 'tom');
  const b = await createUser(t.prisma, 'ann');
  const v = await createUser(t.prisma, 'viewer');
  tomId = a.id;
  annId = b.id;
  viewerId = v.id;
  const projectId = (
    await createProject(t.prisma, 'TOP', [
      { userId: l.id, role: 'lead' },
      { userId: m.id, role: 'manager' },
      { userId: a.id, role: 'tester' },
      { userId: b.id, role: 'tester' },
      { userId: v.id, role: 'viewer' },
    ])
  ).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'lead');
  manager = await login(t, 'mgr');
  tom = await login(t, 'tom');
  ann = await login(t, 'ann');
  viewer = await login(t, 'viewer');

  release = expectBody<ReleaseDTO>(await lead.post(`${P}/releases`, { name: 'Step 1.1.7' }), 201);
  plan = expectBody<PlanDTO>(
    await lead.post(`${P}/plans`, { docNo: 'T-1', title: 'Topics', releaseId: release.id }),
    201,
  );
  // Two suites of one topic (one per unit model), one suite of another topic, one never run.
  const defs = [
    { name: 'Adapter Model A', prefix: 'A35', topic: 'Adapter operation test' },
    { name: 'Adapter Model B', prefix: 'A50', topic: 'Adapter operation test' },
    { name: 'Unit operation test', prefix: 'UO', topic: '' },
    { name: 'Modbus system test', prefix: 'MB', topic: '' },
  ];
  suites = [];
  for (const def of defs) {
    const suite = await createSuite(t, projectId, { name: def.name, prefix: def.prefix });
    if (def.topic) {
      expectBody(await lead.patch(`${P}/suites/${suite.id}`, { topic: def.topic }), 200);
    }
    const section = await createSection(t, suite.id, 'All');
    for (const title of ['One', 'Two']) {
      await createCase(t, suite, l.id, { title, sectionId: section.id, estimateMinutes: 10 });
    }
    suites.push(suite);
  }
  runs = [];
  for (const [i, suite] of suites.slice(0, 3).entries()) {
    runs.push(
      expectBody<RunDTO>(
        await lead.post(`${P}/plans/${plan.id}/runs`, { suiteId: suite.id, code: `R${i + 1}` }),
        201,
      ),
    );
  }
});
afterAll(() => t.close());

describe('topics', () => {
  it('lists topics with suites, runs and the suites nobody has run yet', async () => {
    const all = await topics(manager);
    expect(all.release?.name).toBe('Step 1.1.7');
    expect(all.topics.map((g) => [g.topic, g.suites.length])).toEqual([
      ['Adapter operation test', 2],
      ['Unit operation test', 1],
    ]);
    expect(all.topics[0]).toMatchObject({ total: 4, state: 'not_started' });
    expect(all.topics[0]!.suites[0]!.runs[0]).toMatchObject({ tester: null, state: 'not_started' });
    expect(all.suitesWithoutRuns).toEqual([
      { id: suites[3]!.id, name: 'Modbus system test', topic: 'Modbus system test' },
    ]);
  });

  it('filters by topic or sub-topic and still offers every choice', async () => {
    const byTopic = await topics(manager, '?topic=adapter%20operation%20test');
    expect(byTopic.topics.map((g) => [g.topic, g.suites.length])).toEqual([
      ['Adapter operation test', 2],
    ]);
    const bySuite = await topics(manager, `?suiteId=${suites[1]!.id}`);
    expect(
      bySuite.topics.map((g) => [g.topic, g.suites.map((s) => s.suite.name), g.total]),
    ).toEqual([['Adapter operation test', ['Adapter Model B'], 2]]);
    // The choices do not shrink with the filter (a suite without a topic stands for itself).
    const expected = [
      { topic: 'Adapter operation test', suites: ['Adapter Model A', 'Adapter Model B'] },
      { topic: 'Unit operation test', suites: ['Unit operation test'] },
    ];
    for (const result of [await topics(manager), byTopic, bySuite]) {
      expect(
        result.filterOptions.map((o) => ({ topic: o.topic, suites: o.suites.map((s) => s.name) })),
      ).toEqual(expected);
    }
    expect((await topics(manager, '?topic=nothing')).topics).toEqual([]);
  });

  const give = (client: Client, runId: number, testerId: number | null, dueDate?: string) =>
    client.post(`${P}/topics/assign-run`, {
      runId,
      testerId,
      ...(dueDate !== undefined && { dueDate }),
    });

  it('gives runs to people, a manager or a lead, with an optional due date', async () => {
    const first = expectBody<AssignRunResultDTO>(
      await give(manager, runs[0]!.id, tomId, '2026-11-20'),
      200,
    );
    expect(first).toEqual({ runId: runs[0]!.id, testerId: tomId, dueDate: '2026-11-20' });
    expectBody(await give(manager, runs[2]!.id, tomId, '2026-11-20'), 200);
    const second = expectBody<AssignRunResultDTO>(await give(lead, runs[1]!.id, annId), 200);
    // No due date sent: the run keeps what it had (none).
    expect(second).toEqual({ runId: runs[1]!.id, testerId: annId, dueDate: null });

    const adapter = (await topics(lead)).topics[0]!;
    expect(adapter.suites[0]!.runs[0]).toMatchObject({
      tester: { id: tomId },
      dueDate: '2026-11-20',
    });
    expect(adapter.suites[1]!.runs[0]).toMatchObject({ tester: { id: annId }, dueDate: null });
  });

  it('keeps the due date when none is sent, and takes the run back with null', async () => {
    const kept = expectBody<AssignRunResultDTO>(await give(manager, runs[0]!.id, annId), 200);
    expect(kept).toEqual({ runId: runs[0]!.id, testerId: annId, dueDate: '2026-11-20' });
    const back = expectBody<AssignRunResultDTO>(await give(manager, runs[0]!.id, null), 200);
    expect(back).toEqual({ runId: runs[0]!.id, testerId: null, dueDate: '2026-11-20' });
    // Put it back as the next tests expect.
    expectBody(await give(manager, runs[0]!.id, tomId, '2026-11-20'), 200);
  });

  it('shows one person only their runs, with their own progress', async () => {
    const cases = expectBody<RunCaseDTO[]>(await tom.get(`${P}/runs/${runs[0]!.id}/cases`), 200);
    expectBody(await tom.put(`${P}/run-cases/${cases[0]!.id}/result`, { status: 'ok' }), 200);
    const mine = await topics(tom, `?userId=${tomId}`);
    expect(mine.user?.id).toBe(tomId);
    expect(mine.suitesWithoutRuns).toEqual([]);
    expect(mine.topics.map((g) => g.topic)).toEqual([
      'Adapter operation test',
      'Unit operation test',
    ]);
    const run = mine.topics[0]!.suites[0]!.runs[0]!;
    expect(run).toMatchObject({ total: 2, state: 'in_progress', remainingEstimateMinutes: 10 });
    expect(run.counts.ok).toBe(1);
    // Ann only has the other adapter suite.
    const hers = await topics(manager, `?userId=${annId}`);
    expect(hers.topics.map((g) => [g.topic, g.suites.map((s) => s.suite.name)])).toEqual([
      ['Adapter operation test', ['Adapter Model B']],
    ]);
    // A case assigned to Ann inside Tom's run moves out of Tom's count into hers.
    expectBody(
      await lead.post(`${P}/runs/${runs[0]!.id}/assign`, {
        runCaseIds: [cases[1]!.id],
        assigneeId: annId,
      }),
      200,
    );
    const tomNow = (await topics(tom, `?userId=${tomId}`)).topics[0]!.suites[0]!.runs[0]!;
    // His own case is done; the state is that of the whole run, where Ann's case is open.
    expect(tomNow).toMatchObject({ total: 1, runTotal: 2, state: 'in_progress' });
    expect(tomNow.counts.untested).toBe(0);
    const annNow = await topics(ann, `?userId=${annId}`);
    expect(annNow.topics[0]!.suites.map((s) => s.suite.name)).toEqual([
      'Adapter Model A',
      'Adapter Model B',
    ]);
  });

  it('keeps the team view and assigning to managers and leads', async () => {
    for (const client of [tom, viewer]) {
      expect((await client.get(`${P}/topics`)).status).toBe(403);
      expect((await client.get(`${P}/topics?userId=${annId}`)).status).toBe(403);
      expect((await give(client, runs[0]!.id, tomId)).status).toBe(403);
    }
    // Everyone sees their own list.
    expect((await topics(viewer, `?userId=${viewerId}`)).topics).toEqual([]);
  });

  it('validates the run, the person and the date', async () => {
    const bad = (body: object) => manager.post(`${P}/topics/assign-run`, body);
    const ok = { runId: runs[0]!.id, testerId: tomId };
    expect((await bad({ ...ok, runId: 99999 })).status).toBe(404);
    // A viewer cannot be given work; neither can a manager.
    expect((await bad({ ...ok, testerId: viewerId })).status).toBe(422);
    expect((await bad({ testerId: tomId })).status).toBe(400);
    expect((await bad({ ...ok, dueDate: '20-11-2026' })).status).toBe(400);
    expect((await manager.get(`${P}/topics?userId=${viewerId + 1000}`)).status).toBe(422);
  });

  it('clears the due date; a run of a completed plan stays as it is (409)', async () => {
    const cleared = expectBody<AssignRunResultDTO>(await give(manager, runs[0]!.id, null, ''), 200);
    expect(cleared).toEqual({ runId: runs[0]!.id, testerId: null, dueDate: null });
    const run = (await topics(lead)).topics[0]!.suites[0]!.runs[0]!;
    expect(run).toMatchObject({ tester: null, dueDate: null });

    expectBody(await lead.post(`${P}/plans/${plan.id}/complete`), 200);
    expect((await give(manager, runs[0]!.id, tomId)).status).toBe(409);
  });
});
