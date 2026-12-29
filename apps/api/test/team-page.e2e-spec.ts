/**
 * Team page API: release choice, topics, runs, load per person, selection and handing runs out
 * (acceptance A1 to A12 of docs/superpowers/plans/2026-12-29-team-page.md).
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type {
  OptionsDTO,
  PlanDTO,
  ReleaseDTO,
  RunCaseDTO,
  RunDTO,
  TeamAssignRunsDTO,
  TeamLoadDTO,
  TeamRunsDTO,
  TeamSelectionDTO,
  TeamTopicsDTO,
} from '@tmt/shared';
import type { Suite } from '@tmt/database';
import {
  anon,
  API,
  createCase,
  createExtraTestApp,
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
const PAST = '2026-01-05';

let t: TestApp;
let P: string;
let projectId: number;
const clients: Record<string, Client> = {};
const id: Record<string, number> = {};
const rel: Record<string, ReleaseDTO> = {};
const plan: Record<string, PlanDTO> = {};
const run: Record<string, RunDTO> = {};
const suite: Record<string, Suite> = {};

const read = async <T>(url: string, who = 'mgr') =>
  expectBody<T>(await clients[who]!.get(`${P}/team/${url}`), 200);
const topics = (query = '') => read<TeamTopicsDTO>(`topics${query}`);
const teamRuns = (query = '') => read<TeamRunsDTO>(`runs?pageSize=100${query}`);
const load = (query = '') => read<TeamLoadDTO>(`load${query}`);
const rowOf = (dto: TeamLoadDTO, name: string | null) =>
  dto.rows.find((r) => (r.user?.username ?? null) === name)!;
const codes = (dto: { items: { code: string }[] }) => dto.items.map((r) => r.code).toSorted();

async function addRun(
  code: string,
  planName: string,
  suiteName: string,
  testerId: number | null,
  extra: { dueDate?: string } = {},
): Promise<RunDTO> {
  run[code] = expectBody<RunDTO>(
    await clients.lead!.post(`${P}/plans/${plan[planName]!.id}/runs`, {
      suiteId: suite[suiteName]!.id,
      code,
      testerId,
      ...extra,
    }),
    201,
  );
  return run[code];
}

const casesOf = async (code: string) =>
  expectBody<RunCaseDTO[]>(await clients.lead!.get(`${P}/runs/${run[code]!.id}/cases`), 200);

async function record(code: string, indexes: number[], status = 'ok') {
  const cases = await casesOf(code);
  for (const i of indexes) {
    expectBody(
      await clients.lead!.put(`${P}/run-cases/${cases[i]!.id}/result`, {
        status,
        ...(status === 'ng' && { actualResult: 'No response' }),
      }),
      200,
    );
  }
}

async function giveCases(code: string, indexes: number[], assigneeId: number) {
  const cases = await casesOf(code);
  expectBody(
    await clients.lead!.post(`${P}/runs/${run[code]!.id}/assign`, {
      runCaseIds: indexes.map((i) => cases[i]!.id),
      assigneeId,
    }),
    200,
  );
}

const stored = (code: string) =>
  t.prisma.db.testRun.findUniqueOrThrow({ where: { id: run[code]!.id } });

/** An item as the web would send it: the expected values are what is stored now. */
async function item(code: string, testerId: number | null, dueDate?: string) {
  const now = await stored(code);
  return {
    runId: run[code]!.id,
    expectedTesterId: now.testerId,
    expectedDueDate: now.dueDate?.toISOString().slice(0, 10) ?? null,
    testerId,
    ...(dueDate !== undefined && { dueDate }),
  };
}

const assign = async (items: object[], extra: object = {}, who = 'lead') =>
  expectBody<TeamAssignRunsDTO>(
    await clients[who]!.post(`${P}/team/assign-runs`, { items, ...extra }),
    200,
  ).results;
const outcomes = (results: TeamAssignRunsDTO['results']) => results.map((r) => r.outcome);

/** What happens to the activity log and the notifications from now on. */
async function watch() {
  const db = t.prisma.db;
  const [log, note] = await Promise.all([
    db.activityLog.aggregate({ _max: { id: true } }),
    db.notification.aggregate({ _max: { id: true } }),
  ]);
  return {
    entries: () =>
      db.activityLog.findMany({
        where: { id: { gt: log._max.id ?? 0 }, entityType: 'run' },
        orderBy: { id: 'asc' },
      }),
    messages: async (kind = 'assigned') => {
      const rows = await db.notification.findMany({
        where: { id: { gt: note._max.id ?? 0 } },
        orderBy: { id: 'asc' },
      });
      return rows
        .filter((n) => n.kind === kind)
        .map((n) => ({ userId: n.userId, title: n.title, body: n.body, link: n.link }));
    },
  };
}

const count = async (sql: string) =>
  (await t.prisma.db.$queryRawUnsafe<{ n: number }[]>(sql))[0]!.n;
const RUNS_SQL = `SELECT count(*)::int AS n FROM test_runs r
  JOIN test_plans p ON p.id = r.plan_id LEFT JOIN releases rl ON rl.id = p.release_id`;

beforeAll(async () => {
  t = await createTestApp();
  for (const name of ['lead', 'mgr', 'viewer', 'dev', 'tom', 'ann', 'kim', 'idle', 'former']) {
    id[name] = (await createUser(t.prisma, name)).id;
  }
  id.boss = (await createUser(t.prisma, 'boss', { isAdmin: true })).id;
  id.stranger = (await createUser(t.prisma, 'stranger')).id;
  const testers = ['tom', 'ann', 'kim', 'idle', 'former'];
  projectId = (
    await createProject(t.prisma, 'TEAM', [
      { userId: id.lead!, role: 'lead' },
      { userId: id.mgr!, role: 'manager' },
      { userId: id.viewer!, role: 'viewer' },
      { userId: id.dev!, role: 'developer' },
      ...testers.map((n) => ({ userId: id[n]!, role: 'tester' as const })),
    ])
  ).id;
  P = `/projects/${projectId}`;
  for (const name of ['lead', 'mgr', 'viewer', 'dev', 'tom', 'boss', 'stranger']) {
    clients[name] = await login(t, name);
  }

  for (const [name, status] of [
    ['A', 'active'],
    ['B', 'active'],
    ['F', 'completed'],
  ] as const) {
    rel[name] = expectBody<ReleaseDTO>(
      await clients.lead!.post(`${P}/releases`, { name, status }),
      201,
    );
  }
  for (const [name, release] of [
    ['pa', rel.A],
    ['pb', rel.B],
    ['pf', rel.F],
    ['pn', null],
    ['pc', rel.A],
  ] as const) {
    plan[name] = expectBody<PlanDTO>(
      await clients.lead!.post(`${P}/plans`, {
        docNo: name,
        title: name,
        releaseId: release?.id ?? null,
      }),
      201,
    );
  }
  for (const [name, prefix, topic, cases] of [
    ['Alpha', 'AL', 'Power', 2],
    ['Beta', 'BE', undefined, 2],
    ['Big', 'BI', 'Power', 20],
    ['Never', 'NR', undefined, 1],
  ] as const) {
    suite[name] = await createSuite(t, projectId, { name, prefix, topic });
    const section = await createSection(t, suite[name].id, 'All');
    for (let i = 0; i < cases; i++) {
      await createCase(t, suite[name], id.lead!, {
        title: `Case ${i}`,
        sectionId: section.id,
        estimateMinutes: 10,
      });
    }
  }

  await addRun('BIG', 'pa', 'Big', id.tom!, { dueDate: PAST });
  await record('BIG', [0, 1, 2, 3, 4, 5]);
  await record('BIG', [6], 'ng');
  await giveCases('BIG', [7, 8, 9, 10], id.kim!);
  await addRun('FREE', 'pa', 'Alpha', null);
  await addRun('BTOM', 'pb', 'Alpha', id.tom!);
  await addRun('NFORMER', 'pn', 'Beta', id.former!);
  await addRun('OLD', 'pf', 'Beta', id.tom!);
  await addRun('CTOM', 'pc', 'Alpha', id.tom!, { dueDate: PAST });
  await addRun('CFREE', 'pc', 'Alpha', null, { dueDate: PAST });
  expectBody(await clients.lead!.post(`${P}/plans/${plan.pc!.id}/complete`), 200);
  await t.prisma.db.projectMember.delete({
    where: { projectId_userId: { projectId, userId: id.former! } },
  });
});
afterAll(() => t.close());

describe('the reads', () => {
  it('A1: shows both active releases and releaseless runs, or what is asked for', async () => {
    const shown = await topics();
    expect(shown.release).toBe('active');
    const expected: [string, string][] = [
      ['', `rl.status = 'active' OR p.release_id IS NULL`],
      ['?release=all', 'true'],
      ['?release=none', 'p.release_id IS NULL'],
      [`?release=${rel.F!.id}`, `p.release_id = ${rel.F!.id}`],
      [`?release=${rel.A!.id}`, `p.release_id = ${rel.A!.id}`],
    ];
    for (const [query, where] of expected) {
      const n = await count(`${RUNS_SQL} WHERE p.project_id = ${projectId} AND (${where})`);
      expect((await topics(query)).totals.runs).toBe(n);
      expect((await teamRuns(query.replace('?', '&'))).total).toBe(n);
      expect((await load(query)).total.runs.all).toBe(n);
    }
    expect(shown.outside).toEqual({ runs: 1, releases: [{ id: rel.F!.id, name: 'F' }] });
    expect(shown.runsWithoutRelease).toBe(1);
    expect(shown.releases.map((r) => [r.name, r.runs]).toSorted()).toEqual([
      ['A', 4],
      ['B', 1],
      ['F', 1],
    ]);
  });

  it('refuses a release of another project and an unknown page size', async () => {
    for (const url of ['topics', 'runs', 'load', 'selection']) {
      const res = await clients.mgr!.get(`${P}/team/${url}?release=999999`);
      expect([res.status, errorCode(res)]).toEqual([422, 'BAD_RELEASE']);
    }
    const res = await clients.mgr!.get(`${P}/team/runs?pageSize=7`);
    expect([res.status, errorCode(res)]).toEqual([422, 'BAD_PAGE_SIZE']);
    expect((await read<TeamRunsDTO>('runs')).pageSize).toBe(25);
  });

  it('A2: sums the load rows to the total, with rows for no work and for a former member', async () => {
    const dto = await load();
    const left = await count(`SELECT count(*)::int AS n FROM run_cases rc
      JOIN test_runs r ON r.id = rc.run_id JOIN test_plans p ON p.id = r.plan_id
      LEFT JOIN releases rl ON rl.id = p.release_id
      WHERE p.project_id = ${projectId} AND p.status <> 'completed' AND rc.status = 'untested'
        AND (rl.status = 'active' OR p.release_id IS NULL)`);
    expect(dto.total.left.cases).toBe(left);
    expect(dto.rows.reduce((sum, r) => sum + r.left.cases, 0)).toBe(left);
    expect(dto.total.left.allActive).toBe(left);
    for (const row of [...dto.rows, dto.total]) {
      const { all, done, open, completedUnfinished } = row.runs;
      expect(all).toBe(done + open + completedUnfinished);
    }
    expect(dto.rows[0]!.user).toBeNull();
    expect(rowOf(dto, 'idle')).toMatchObject({
      canReceive: true,
      runs: { all: 0 },
      left: { cases: 0, byRelease: [] },
    });
    expect(rowOf(dto, 'former')).toMatchObject({ canReceive: false, runs: { all: 1, open: 1 } });
    expect(rowOf(dto, 'viewer')).toBeUndefined();
    expect(rowOf(dto, 'tom')).toMatchObject({
      runs: { all: 3, open: 2, done: 0, overdue: 1, completedUnfinished: 1 },
      // BIG without the four cases of Kim, plus BTOM and CTOM.
      cases: { total: 20, tested: 7, ng: 1, recent: 7 },
      left: { cases: 11, minutes: 110, withoutEstimate: 0, allActive: 11 },
    });
    expect(rowOf(dto, 'kim')).toMatchObject({
      runs: { all: 0 },
      inOthers: { runs: 1, cases: 4, casesLeft: 4 },
      left: { cases: 4 },
    });
    // One release shown: the same person has more over all active releases.
    const onlyB = rowOf(await load(`?release=${rel.B!.id}`), 'tom');
    expect(onlyB.left).toMatchObject({ cases: 2, allActive: 11 });
  });

  it('A3 and A4: moving cases leave out the cases of others; completed plans are quiet', async () => {
    const { items } = await teamRuns();
    const big = items.find((r) => r.code === 'BIG')!;
    expect(big).toMatchObject({
      total: 20,
      movingCases: 9,
      movingMinutes: 90,
      movingWithoutEstimate: 0,
      overdue: true,
      state: 'in_progress',
      tester: { username: 'tom' },
      others: [{ user: { username: 'kim' }, cases: 4 }],
    });
    expect(big.overdueDays).toBeGreaterThan(0);
    expect(items.find((r) => r.code === 'CFREE')).toMatchObject({ overdue: false, overdueDays: 0 });
    expect(codes(await teamRuns('&view=noTester'))).toEqual(['FREE']);
    expect(codes(await teamRuns('&view=overdue'))).toEqual(['BIG']);
    const selection = await read<TeamSelectionDTO>('selection');
    expect(selection.runs.map((r) => r.code).toSorted()).toEqual([
      'BIG',
      'BTOM',
      'FREE',
      'NFORMER',
    ]);
    const kept = [{ user: expect.objectContaining({ username: 'kim' }), cases: 4 }];
    expect(selection.runs.find((r) => r.code === 'BIG')!.staying).toEqual(kept);
    expect(big.staying).toEqual(kept);
    expect(selection.runs.find((r) => r.code === 'BIG')!.releaseId).toBe(big.release!.id);
  });

  it('groups by topic with the numbers of the whole group, filtered to matching runs', async () => {
    const all = await topics();
    expect(all.topics.map((g) => [g.topic, g.runs, g.matching])).toEqual([
      ['Power', 5, 5],
      ['Beta', 1, 1],
    ]);
    expect(all.viewCounts).toEqual({ all: 6, noTester: 1, overdue: 1, unfinished: 6 });
    expect(all.completedUntested).toBe(4);
    expect(all.suitesWithoutRuns.map((s) => s.name)).toEqual(['Never']);
    const late = await topics('?view=overdue');
    expect(late.viewCounts).toEqual(all.viewCounts);
    expect(late.topics).toHaveLength(1);
    expect(late.topics[0]).toMatchObject({ topic: 'Power', runs: 5, matching: 1, overdue: 1 });
    expect(late.topics[0]!.suites.map((s) => s.suite.name)).toEqual(['Big']);
  });

  it('lists the runs in the order of the topics, also under a filter', async () => {
    for (const query of ['', `&buildId=999999`, '&noDue=true', `&person=${id.former}`]) {
      const shown = await topics(query.replace('&', '?'));
      const { items } = await teamRuns(query);
      expect([...new Set(items.map((r) => r.topic))]).toEqual(shown.topics.map((g) => g.topic));
    }
    // BIG, the first suite of Power by runs, has a due date and is filtered out here.
    expect((await teamRuns('&noDue=true')).items.map((r) => r.topic)).toEqual([
      'Power',
      'Power',
      'Beta',
    ]);
  });

  it('applies the filters and takes % and _ literally', async () => {
    expect(codes(await teamRuns(`&person=${id.kim}`))).toEqual(['BIG']);
    expect(codes(await teamRuns('&q=power%20tom%20big'))).toEqual(['BIG']);
    expect((await teamRuns('&q=%25')).total).toBe(0);
    expect((await teamRuns('&q=_')).total).toBe(0);
    expect(codes(await teamRuns(`&topic=beta`))).toEqual(['NFORMER']);
    expect(codes(await teamRuns(`&suiteId=${suite.Big!.id}`))).toEqual(['BIG']);
    expect(codes(await teamRuns('&state=in_progress'))).toEqual(['BIG']);
    expect(codes(await teamRuns('&dueBefore=2026-02-01'))).toEqual(['BIG', 'CFREE', 'CTOM']);
    expect(codes(await teamRuns('&noDue=true'))).toEqual(['BTOM', 'FREE', 'NFORMER']);
    const byDue = await teamRuns('&sort=due');
    expect(byDue.items.slice(0, 3).map((r) => r.code)).toEqual(['BIG', 'CTOM', 'CFREE']);
  });
});

describe('rights (A11)', () => {
  const calls = (c: Client) => [
    ...['topics', 'runs', 'load', 'selection'].map((u) => () => c.get(`${P}/team/${u}`)),
    () =>
      c.post(`${P}/team/assign-runs`, {
        items: [{ runId: 999999, expectedTesterId: null, expectedDueDate: null, testerId: null }],
      }),
  ];

  it('refuses viewers, developers, testers and others', async () => {
    for (const who of ['viewer', 'dev', 'tom']) {
      for (const call of calls(clients[who]!)) expect((await call()).status).toBe(403);
    }
    // As on every project route, somebody outside the project is not told that it exists.
    for (const call of calls(clients.stranger!)) expect((await call()).status).toBe(404);
    for (const url of ['topics', 'runs', 'load', 'selection']) {
      expect((await anon(t).get(`${API}${P}/team/${url}`)).status).toBe(401);
    }
    const post = await anon(t)
      .post(`${API}${P}/team/assign-runs`)
      .set('x-requested-with', 'tmt')
      .send({});
    expect(post.status).toBe(401);
  });

  it('lets manager, lead and administrator in', async () => {
    for (const who of ['mgr', 'lead', 'boss']) {
      for (const call of calls(clients[who]!)) expect((await call()).status).toBe(200);
    }
  });
});

describe('the limit (A12)', () => {
  const many = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      runId: 100_000 + i,
      expectedTesterId: null,
      expectedDueDate: null,
      testerId: null,
    }));

  it('refuses more runs than TEAM_ASSIGN_MAX_RUNS and a run listed twice', async () => {
    const send = (items: object[]) => clients.lead!.post(`${P}/team/assign-runs`, { items });
    const over = await send(many(201));
    expect([over.status, errorCode(over)]).toEqual([422, 'TOO_MANY_RUNS']);
    expect((await send(many(200))).status).toBe(200);
    const twice = await send([...many(1), ...many(1)]);
    expect([twice.status, errorCode(twice)]).toEqual([422, 'DUPLICATE_RUN']);
    expect((await send([])).status).toBe(400);
  });

  it('takes the limit from the environment and publishes it', async () => {
    const small = await createExtraTestApp({ teamAssignMaxRuns: 2 });
    try {
      const c = await login(small, 'lead');
      const options = expectBody<OptionsDTO>(await c.get('/options'), 200);
      expect(options.team.assignMaxRuns).toBe(2);
      const res = await c.post(`${P}/team/assign-runs`, { items: many(3) });
      expect([res.status, errorCode(res)]).toEqual([422, 'TOO_MANY_RUNS']);
    } finally {
      await small.close();
    }
  });
});

describe('handing runs out', () => {
  it('A10: one message per person, one activity line per run, signatures cleared once', async () => {
    await addRun('A10a', 'pa', 'Alpha', id.tom!);
    await addRun('A10b', 'pa', 'Beta', id.ann!);
    await addRun('A10c', 'pb', 'Alpha', id.ann!);
    expect((await clients.tom!.put('/auth/me/signature', { image: PNG })).status).toBe(204);
    expectBody(
      await clients.tom!.post(`${P}/plans/${plan.pa!.id}/reviews/submit`, { topic: '@plan' }),
      201,
    );
    const seen = await watch();
    const results = await assign([
      await item('A10a', id.kim!),
      await item('A10b', id.kim!),
      await item('A10c', id.kim!),
    ]);
    expect(outcomes(results)).toEqual(['given', 'given', 'given']);
    expect(results[0]).toEqual({
      runId: run.A10a!.id,
      outcome: 'given',
      testerId: id.kim,
      dueDate: null,
    });
    expect(await seen.messages()).toEqual(
      expect.arrayContaining([
        {
          userId: id.kim,
          title: '3 runs were given to you',
          body: 'A10a, A10b, A10c',
          link: `/projects/${projectId}/my-work`,
        },
        expect.objectContaining({ userId: id.tom, title: 'Run A10a was given to somebody else' }),
        expect.objectContaining({
          userId: id.ann,
          title: '2 of your runs were given to somebody else',
        }),
      ]),
    );
    expect(await seen.messages()).toHaveLength(3);
    const entries = await seen.entries();
    expect(entries.map((e) => [e.action, (e.data as { from: number }).from])).toEqual([
      ['assigned', id.tom],
      ['assigned', id.ann],
      ['assigned', id.ann],
    ]);
    const review = await t.prisma.db.reportReview.findFirstOrThrow({
      where: { planId: plan.pa!.id },
    });
    expect(review.status).toBe('draft');
    expect(await seen.messages('report_changed')).toHaveLength(1);
  });

  it('A10: the single-run route does the same for its one run', async () => {
    await addRun('ONE', 'pa', 'Alpha', id.tom!);
    expectBody(
      await clients.tom!.post(`${P}/plans/${plan.pa!.id}/reviews/submit`, { topic: '@plan' }),
      201,
    );
    const seen = await watch();
    expectBody(
      await clients.lead!.post(`${P}/topics/assign-run`, {
        runId: run.ONE!.id,
        testerId: id.ann!,
      }),
      200,
    );
    expect(await seen.messages()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ userId: id.ann, title: 'Run ONE was given to you' }),
        expect.objectContaining({ userId: id.tom, title: 'Run ONE was given to somebody else' }),
      ]),
    );
    expect((await seen.entries())[0]!.data).toMatchObject({ testerId: id.ann, from: id.tom });
    expect(await seen.messages('report_changed')).toHaveLength(1);
    // A date only: logged as a change, nobody is told about an assignment.
    const later = await watch();
    expectBody(
      await clients.lead!.post(`${P}/topics/assign-run`, {
        runId: run.ONE!.id,
        testerId: id.ann!,
        dueDate: '2027-02-01',
      }),
      200,
    );
    expect((await later.entries()).map((e) => e.action)).toEqual(['updated']);
    expect(await later.messages()).toEqual([]);
  });

  it('A3: the third person keeps their cases after Give', async () => {
    await assign([await item('BIG', id.ann!)]);
    const big = (await teamRuns()).items.find((r) => r.code === 'BIG')!;
    expect(big.others).toEqual([{ user: expect.objectContaining({ username: 'kim' }), cases: 4 }]);
    const dto = await load();
    expect(rowOf(dto, 'kim').inOthers.casesLeft).toBe(4);
    expect(await t.prisma.db.runCase.count({ where: { assigneeId: id.kim! } })).toBe(4);
    await assign([await item('BIG', id.tom!)]);
  });

  it('A4 and A7: a completed plan or a finished run is refused, the others are given', async () => {
    await addRun('OPEN', 'pa', 'Alpha', null);
    await addRun('DONE', 'pa', 'Beta', null);
    const items = [
      await item('CFREE', id.ann!),
      await item('DONE', id.ann!),
      await item('OPEN', id.ann!),
      { runId: 999999, expectedTesterId: null, expectedDueDate: null, testerId: id.ann! },
    ];
    await record('DONE', [0, 1]);
    const results = await assign(items);
    expect(outcomes(results)).toEqual(['plan_locked', 'done', 'given', 'not_found']);
    expect((await stored('CFREE')).testerId).toBeNull();
    expect((await stored('DONE')).testerId).toBeNull();
    const single = await clients.lead!.post(`${P}/topics/assign-run`, {
      runId: run.CFREE!.id,
      testerId: id.ann!,
    });
    expect([single.status, errorCode(single)]).toEqual([409, 'PLAN_LOCKED']);
    // The single route keeps giving a finished run.
    expectBody(
      await clients.lead!.post(`${P}/topics/assign-run`, {
        runId: run.DONE!.id,
        testerId: id.ann!,
      }),
      200,
    );
  });

  it('A5: of two leads with the same view only one gets the run', async () => {
    await addRun('RACE', 'pa', 'Alpha', null);
    const first = await item('RACE', id.ann!);
    const second = { ...first, testerId: id.kim! };
    const both = await Promise.all([assign([first]), assign([second], {}, 'mgr')]);
    const flat = both.map((r) => r[0]!);
    expect(outcomes(flat).toSorted()).toEqual(['changed_by_other', 'given']);
    const winner = flat.find((r) => r.outcome === 'given')!;
    expect(flat.find((r) => r.outcome === 'changed_by_other')!.testerId).toBe(winner.testerId);
    expect(await assign([second])).toMatchObject(
      winner.testerId === id.kim ? [{ outcome: 'given' }] : [{ outcome: 'changed_by_other' }],
    );
  });

  it('takes the plans in one order whatever the order of the items', async () => {
    await addRun('L1', 'pa', 'Alpha', null);
    await addRun('L2', 'pb', 'Alpha', null);
    for (let i = 0; i < 4; i++) {
      const to = i % 2 === 0 ? id.ann! : id.kim!;
      const one = await item('L1', to);
      const two = await item('L2', to);
      const [x, y] = await Promise.all([assign([one, two]), assign([two, one], {}, 'mgr')]);
      expect(outcomes([...x!, ...y!])).toEqual(['given', 'given', 'given', 'given']);
    }
  });

  it('A6: the same request again writes, logs and sends nothing', async () => {
    await addRun('AGAIN', 'pa', 'Alpha', id.tom!);
    const body = [await item('AGAIN', id.ann!, '2027-03-01')];
    await assign(body);
    const seen = await watch();
    expect(await assign(body)).toEqual([
      {
        runId: run.AGAIN!.id,
        outcome: 'given',
        testerId: id.ann,
        dueDate: '2027-03-01',
        unchanged: true,
      },
    ]);
    expect(await seen.entries()).toEqual([]);
    expect(await seen.messages()).toEqual([]);
  });

  it('A8: undo leaves a run that was changed meanwhile, also only its date', async () => {
    await addRun('UNDO', 'pa', 'Alpha', id.tom!);
    await assign([await item('UNDO', id.ann!)]);
    const undo = await item('UNDO', id.tom!);
    await assign([await item('UNDO', id.ann!, '2027-04-01')], {}, 'mgr');
    const seen = await watch();
    expect(outcomes(await assign([undo], { undo: true }))).toEqual(['changed_by_other']);
    expect((await stored('UNDO')).testerId).toBe(id.ann);
    expect(await seen.entries()).toEqual([]);
  });

  it('A9: undo to a former member leaves nobody, also when sent again', async () => {
    await assign([await item('NFORMER', id.tom!, '2027-05-01')]);
    const undo = [await item('NFORMER', id.former!, '')];
    const seen = await watch();
    expect(await assign(undo, { undo: true })).toEqual([
      { runId: run.NFORMER!.id, outcome: 'tester_gone', testerId: null, dueDate: null },
    ]);
    expect((await seen.entries())[0]!.data).toMatchObject({ testerId: null, undo: true });
    expect(await seen.messages()).toEqual([
      expect.objectContaining({ userId: id.tom, title: 'Run NFORMER was taken back' }),
    ]);
    expect(await assign(undo, { undo: true })).toEqual([
      {
        runId: run.NFORMER!.id,
        outcome: 'tester_gone',
        testerId: null,
        dueDate: null,
        unchanged: true,
      },
    ]);
  });

  it('keeps a former member who still holds the run when only the date is undone', async () => {
    await addRun('STAYS', 'pa', 'Alpha', null);
    await t.prisma.db.testRun.update({
      where: { id: run.STAYS!.id },
      data: { testerId: id.former! },
    });
    await assign([await item('STAYS', id.former!, '2027-06-01')]);
    expect(await assign([await item('STAYS', id.former!, '')], { undo: true })).toEqual([
      { runId: run.STAYS!.id, outcome: 'given', testerId: id.former, dueDate: null },
    ]);
  });

  it('A9: refuses the whole request for a person who may not be given runs', async () => {
    await addRun('V1', 'pa', 'Alpha', null);
    await addRun('V2', 'pa', 'Alpha', null);
    const seen = await watch();
    for (const who of ['viewer', 'mgr', 'dev', 'former', 'stranger']) {
      const res = await clients.lead!.post(`${P}/team/assign-runs`, {
        items: [await item('V1', id.ann!), await item('V2', id[who]!)],
      });
      expect([res.status, errorCode(res)]).toEqual([422, 'UNKNOWN_USER']);
    }
    expect((await stored('V1')).testerId).toBeNull();
    expect(await seen.entries()).toEqual([]);
  });

  it('writes who had the run when the run editor changes its tester or date', async () => {
    await addRun('EDIT', 'pa', 'Alpha', id.tom!, { dueDate: '2027-07-01' });
    const seen = await watch();
    expectBody(
      await clients.lead!.patch(`${P}/runs/${run.EDIT!.id}`, {
        testerId: id.ann!,
        dueDate: '2027-07-02',
      }),
      200,
    );
    expect((await seen.entries())[0]!.data).toMatchObject({
      testerId: id.ann,
      from: id.tom,
      dueDate: '2027-07-02',
      fromDueDate: '2027-07-01',
    });
  });

  it('keeps one tester when a hand-out and a hand back arrive together', async () => {
    await addRun('BACK', 'pa', 'Alpha', id.tom!);
    const give = await item('BACK', id.ann!);
    const [results, back] = await Promise.all([
      assign([give]),
      clients.tom!.post(`${P}/runs/${run.BACK!.id}/hand-back`),
    ]);
    // Either the hand-out was first (not Tom's run any more) or the hand back was.
    if (results[0]!.outcome === 'given') {
      expect(back.status).toBe(403);
      expect((await stored('BACK')).testerId).toBe(id.ann);
    } else {
      expect(results[0]).toMatchObject({ outcome: 'changed_by_other', testerId: null });
      expect(back.status).toBe(200);
      expect((await stored('BACK')).testerId).toBeNull();
    }
  });

  it('shows and writes nothing of another project', async () => {
    const other = await createProject(t.prisma, 'OTHER', [{ userId: id.boss!, role: 'lead' }]);
    const theirs = await createSuite(t, other.id, { name: 'Theirs', prefix: 'TH' });
    const section = await createSection(t, theirs.id, 'All');
    await createCase(t, theirs, id.boss!, { title: 'Case', sectionId: section.id });
    const Q = `/projects/${other.id}`;
    const theirPlan = expectBody<PlanDTO>(
      await clients.boss!.post(`${Q}/plans`, { docNo: 'other', title: 'other' }),
      201,
    );
    const theirRun = expectBody<RunDTO>(
      await clients.boss!.post(`${Q}/plans/${theirPlan.id}/runs`, {
        suiteId: theirs.id,
        code: 'THEIRS',
      }),
      201,
    );
    expect((await topics(`?release=all&suiteId=${theirs.id}`)).topics).toEqual([]);
    expect((await teamRuns(`&release=all&suiteId=${theirs.id}`)).items).toEqual([]);
    expect((await read<TeamSelectionDTO>('selection?release=all&q=THEIRS')).runs).toEqual([]);
    await addRun('MINE', 'pa', 'Alpha', null);
    const results = await assign([
      { runId: theirRun.id, expectedTesterId: null, expectedDueDate: null, testerId: id.ann! },
      await item('MINE', id.ann!),
    ]);
    expect(results).toEqual([
      { runId: theirRun.id, outcome: 'not_found', testerId: null, dueDate: null },
      expect.objectContaining({ outcome: 'given' }),
    ]);
    const after = await t.prisma.db.testRun.findUniqueOrThrow({ where: { id: theirRun.id } });
    expect(after.testerId).toBeNull();
  });

  it('refuses an Undo in a plan completed meanwhile', async () => {
    expectBody(
      await clients.lead!.post(`${P}/plans`, { docNo: 'pz', title: 'pz', releaseId: rel.A!.id }),
      201,
    );
    plan.pz = (await t.prisma.db.testPlan.findFirstOrThrow({
      where: { projectId, docNo: 'pz' },
    })) as unknown as PlanDTO;
    await addRun('LATE', 'pz', 'Alpha', id.tom!);
    await assign([await item('LATE', id.ann!)]);
    const undo = [await item('LATE', id.tom!)];
    expectBody(await clients.lead!.post(`${P}/plans/${plan.pz.id}/complete`), 200);
    expect(outcomes(await assign(undo, { undo: true }))).toEqual(['plan_locked']);
    expect((await stored('LATE')).testerId).toBe(id.ann);
  });
});
