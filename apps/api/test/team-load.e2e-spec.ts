/**
 * Team page: runs held per person (workload), what the topics answer says about the whole run in a
 * person's view, people who left the project, and taking back a run nobody holds.
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type {
  AssignRunResultDTO,
  PlanDTO,
  ReleaseDTO,
  RunCaseDTO,
  RunDTO,
  TopicRunDTO,
  TopicsDTO,
  WorkloadRowDTO,
} from '@tmt/shared';
import { runNeedsTester } from '@tmt/shared';
import type { Suite } from '@tmt/database';
import {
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
let P: string;
let projectId: number;
let lead: Client;
let manager: Client;
let tom: Client;
let ann: Client;
const id: Record<string, number> = {};
const rel: Record<string, ReleaseDTO> = {};
const plan: Record<string, PlanDTO> = {};
const run: Record<string, RunDTO> = {};

const topics = async (query = '', client = manager) =>
  expectBody<TopicsDTO>(await client.get(`${P}/topics${query}`), 200);
const runsOf = (dto: TopicsDTO): TopicRunDTO[] =>
  dto.topics.flatMap((g) => g.suites.flatMap((s) => s.runs));
const codes = (dto: TopicsDTO) =>
  runsOf(dto)
    .map((r) => r.code)
    .toSorted();
const load = async (query = '') => {
  const rows = expectBody<WorkloadRowDTO[]>(
    await manager.get(`${P}/reports/workload${query}`),
    200,
  );
  return Object.fromEntries(
    rows.map((r) => [r.user?.username ?? 'nobody', [r.runs, r.unfinishedRuns, r.runCases]]),
  );
};
const casesOf = async (code: string) =>
  expectBody<RunCaseDTO[]>(await lead.get(`${P}/runs/${run[code]!.id}/cases`), 200);
const record = async (code: string, index: number) => {
  const cases = await casesOf(code);
  expectBody(await lead.put(`${P}/run-cases/${cases[index]!.id}/result`, { status: 'ok' }), 200);
};
const giveCases = async (code: string, indexes: number[], assigneeId: number) => {
  const cases = await casesOf(code);
  expectBody(
    await lead.post(`${P}/runs/${run[code]!.id}/assign`, {
      runCaseIds: indexes.map((i) => cases[i]!.id),
      assigneeId,
    }),
    200,
  );
};
const entries = (runId: number) =>
  t.prisma.db.activityLog.findMany({
    where: { entityType: 'run', entityId: runId },
    orderBy: { id: 'desc' },
  });

beforeAll(async () => {
  t = await createTestApp();
  for (const name of ['lead', 'mgr', 'tom', 'ann', 'former', 'stranger']) {
    id[name] = (await createUser(t.prisma, name)).id;
  }
  id.boss = (await createUser(t.prisma, 'boss', { isAdmin: true })).id;
  projectId = (
    await createProject(t.prisma, 'LOAD', [
      { userId: id.lead!, role: 'lead' },
      { userId: id.mgr!, role: 'manager' },
      { userId: id.tom!, role: 'tester' },
      { userId: id.ann!, role: 'tester' },
      { userId: id.former!, role: 'tester' },
    ])
  ).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'lead');
  manager = await login(t, 'mgr');
  tom = await login(t, 'tom');
  ann = await login(t, 'ann');

  rel.A = expectBody<ReleaseDTO>(
    await lead.post(`${P}/releases`, { name: 'A', status: 'active' }),
    201,
  );
  rel.B = expectBody<ReleaseDTO>(await lead.post(`${P}/releases`, { name: 'B' }), 201);
  const suites: Suite[] = [];
  for (const [name, prefix] of [
    ['Alpha', 'AL'],
    ['Beta', 'BE'],
    ['Never run', 'NR'],
  ] as const) {
    const suite = await createSuite(t, projectId, { name, prefix });
    const section = await createSection(t, suite.id, 'All');
    for (const title of ['One', 'Two']) {
      await createCase(t, suite, id.lead!, { title, sectionId: section.id, estimateMinutes: 10 });
    }
    suites.push(suite);
  }
  for (const [name, release] of [
    ['open', rel.A],
    ['closed', rel.A],
    ['other', rel.B],
  ] as const) {
    plan[name] = expectBody<PlanDTO>(
      await lead.post(`${P}/plans`, { docNo: name, title: name, releaseId: release!.id }),
      201,
    );
  }
  const add = async (
    code: string,
    planName: string,
    testerId: number | null,
    extra: { dueDate?: string } = {},
  ) => {
    run[code] = expectBody<RunDTO>(
      await lead.post(`${P}/plans/${plan[planName]!.id}/runs`, {
        suiteId: suites[code.startsWith('B') ? 1 : 0]!.id,
        code,
        testerId,
        ...extra,
      }),
      201,
    );
  };
  // Tom tests SHARED but every case is Ann's: one run, two people.
  await add('SHARED', 'open', id.tom!, { dueDate: '2026-01-05' });
  await giveCases('SHARED', [0, 1], id.ann!);
  await record('SHARED', 0);
  // Nobody tests FREE; Ann has one of its cases, and that case is done.
  await add('FREE', 'open', null, { dueDate: '2026-01-05' });
  await giveCases('FREE', [0], id.ann!);
  await record('FREE', 0);
  await add('BDONE', 'open', null);
  await record('BDONE', 0);
  await record('BDONE', 1);
  await add('BFORMER', 'open', id.former!);
  await add('BADMIN', 'open', id.boss!);
  // A completed plan: one run of Tom, one nobody took.
  await add('CTOM', 'closed', id.tom!);
  await add('CFREE', 'closed', null);
  await add('OTHER', 'other', id.tom!);
  await record('OTHER', 0);
  await record('OTHER', 1);
  expectBody(await lead.post(`${P}/plans/${plan.closed!.id}/complete`), 200);
  await t.prisma.db.projectMember.delete({
    where: { projectId_userId: { projectId, userId: id.former! } },
  });
});
afterAll(() => t.close());

describe('runs per person in the workload', () => {
  it('counts the runs a person holds in open plans and how many are not finished', async () => {
    // [runs, unfinished runs, run cases]
    expect(await load(`?releaseId=${rel.A!.id}`)).toEqual({
      // Tester of SHARED without a case of his own; CTOM is in a completed plan.
      tom: [1, 1, 0],
      // Two runs through single cases; her case in FREE is done, the run is not.
      ann: [2, 2, 3],
      former: [1, 1, 2],
      boss: [1, 1, 2],
      // FREE and BDONE; CFREE is in a completed plan.
      nobody: [2, 1, 3],
    });
  });

  it('covers the whole project without a release, one plan with a plan', async () => {
    expect((await load()).tom).toEqual([2, 1, 2]);
    expect(await load(`?planId=${plan.other!.id}`)).toEqual({ tom: [1, 0, 2] });
    expect(await load(`?planId=${plan.closed!.id}`)).toEqual({});
  });

  it('counts a run without cases as not finished', async () => {
    const empty = await t.prisma.db.testRun.create({
      data: {
        planId: plan.other!.id,
        suiteId: run.OTHER!.suite.id,
        code: 'EMPTY',
        testerId: id.ann!,
      },
    });
    expect((await load(`?releaseId=${rel.B!.id}`)).ann).toEqual([1, 1, 0]);
    const hers = runsOf(await topics(`?releaseId=${rel.B!.id}&userId=${id.ann}`));
    expect(hers).toMatchObject([{ code: 'EMPTY', state: 'not_started', runTotal: 0 }]);
    // Beside the finished run OTHER: the suite and the topic are not done.
    const [topic] = (await topics(`?releaseId=${rel.B!.id}`)).topics;
    expect([topic!.state, topic!.suites[0]!.state]).toEqual(['in_progress', 'in_progress']);
    await t.prisma.db.testRun.delete({ where: { id: empty.id } });
  });
});

describe('the topics answer', () => {
  it('counts every run of the open plans once, with the runs still to hand out', async () => {
    const all = await topics();
    expect(all.openRuns).toEqual({ runs: 5, unfinishedRuns: 4, toHandOut: 1 });
    // The rows on the page say the same as the number.
    expect(
      runsOf(all)
        .filter(runNeedsTester)
        .map((r) => r.code),
    ).toEqual(['FREE']);
    // The same numbers with a person, a topic or a suite chosen.
    for (const query of [`?userId=${id.tom}`, '?topic=beta']) {
      expect((await topics(query)).openRuns).toEqual(all.openRuns);
    }
    expect((await topics(`?releaseId=${rel.B!.id}`)).openRuns).toEqual({
      runs: 1,
      unfinishedRuns: 0,
      toHandOut: 0,
    });
  });

  it('says the same about the run and the person’s cases in the whole list', async () => {
    const free = runsOf(await topics()).find((r) => r.code === 'FREE')!;
    expect(free).toMatchObject({ total: 2, runTotal: 2, state: 'in_progress', overdue: true });
    expect(free.runCounts).toEqual(free.counts);
  });

  it('takes state, due date and overdue of a person’s runs from the whole run', async () => {
    const hers = await topics(`?userId=${id.ann}`);
    expect(codes(hers)).toEqual(['FREE', 'SHARED']);
    const free = runsOf(hers).find((r) => r.code === 'FREE')!;
    // Her one case is done; the run is not, and it is late.
    expect(free).toMatchObject({
      tester: null,
      total: 1,
      remainingEstimateMinutes: 0,
      runTotal: 2,
      state: 'in_progress',
      overdue: true,
    });
    expect(free.counts).toMatchObject({ ok: 1, untested: 0 });
    expect(free.runCounts).toMatchObject({ ok: 1, untested: 1 });
    expect(runsOf(hers).find((r) => r.code === 'SHARED')!.tester?.id).toBe(id.tom);
    const [topic] = hers.topics;
    expect(topic).toMatchObject({ total: 3, runTotal: 4, state: 'in_progress' });
    expect(topic!.suites[0]).toMatchObject({
      total: 3,
      runTotal: 4,
      state: 'in_progress',
      dueDate: '2026-01-05',
      overdue: true,
    });
    expect(topic!.suites[0]!.runCounts).toMatchObject({ ok: 2, untested: 2 });
  });

  it('lists every run a person tests, also when all its cases are someone else’s', async () => {
    const his = await topics(`?userId=${id.tom}`);
    expect(codes(his)).toEqual(['CTOM', 'SHARED']);
    expect(runsOf(his).find((r) => r.code === 'SHARED')).toMatchObject({ total: 0, runTotal: 2 });
    expect(runsOf(his).find((r) => r.code === 'CTOM')).toMatchObject({ planStatus: 'completed' });
  });

  it('keeps the suites without a run in a person’s view for managers and leads', async () => {
    const names = async (query: string, client = manager) =>
      (await topics(query, client)).suitesWithoutRuns.map((s) => s.name);
    expect(await names('')).toEqual(['Never run']);
    expect(await names(`?userId=${id.tom}`)).toEqual(['Never run']);
    expect(await names(`?releaseId=${rel.B!.id}`)).toEqual(['Beta', 'Never run']);
    // A tester sees his own list only, without what the team still has to do.
    const own = await topics(`?userId=${id.tom}`, tom);
    expect(own.suitesWithoutRuns).toEqual([]);
    expect(own.openRuns).toBeNull();
    expect(codes(own)).toEqual(['CTOM', 'SHARED']);
  });
});

describe('people who are no member of the project', () => {
  it('opens the runs and the work of a former member and of an admin without a role', async () => {
    for (const [name, code] of [
      ['former', 'BFORMER'],
      ['boss', 'BADMIN'],
    ] as const) {
      const seen = await topics(`?userId=${id[name]}`);
      expect(seen.user?.username).toBe(name);
      expect(codes(seen)).toEqual([code]);
      const work = await lead.get(`${P}/my-work?userId=${id[name]}`);
      expectBody(work, 200);
      // Their work is in release A; release B just has none of it.
      expect(codes(await topics(`?releaseId=${rel.B!.id}&userId=${id[name]}`))).toEqual([]);
    }
  });

  it('still refuses someone without work here, and other people for testers', async () => {
    for (const path of ['topics', 'my-work']) {
      const res = await manager.get(`${P}/${path}?userId=${id.stranger}`);
      expect(res.status).toBe(422);
      expect(errorCode(res)).toBe('BAD_USER');
      expect((await ann.get(`${P}/${path}?userId=${id.former}`)).status).toBe(403);
    }
  });

  it('does not take work in another project for work in this one', async () => {
    const other = (
      await createProject(t.prisma, 'ELSE', [
        { userId: id.lead!, role: 'lead' },
        { userId: id.stranger!, role: 'tester' },
      ])
    ).id;
    const suite = await createSuite(t, other, { name: 'Else', prefix: 'EL' });
    const section = await createSection(t, suite.id, 'All');
    await createCase(t, suite, id.lead!, { title: 'One', sectionId: section.id });
    const p = expectBody<PlanDTO>(
      await lead.post(`/projects/${other}/plans`, { docNo: 'E', title: 'E' }),
      201,
    );
    expectBody(
      await lead.post(`/projects/${other}/plans/${p.id}/runs`, {
        suiteId: suite.id,
        code: 'E1',
        testerId: id.stranger,
      }),
      201,
    );
    expect(errorCode(await manager.get(`${P}/topics?userId=${id.stranger}`))).toBe('BAD_USER');
  });
});

describe('taking back a run nobody holds', () => {
  const give = async (body: object) =>
    expectBody<AssignRunResultDTO>(await manager.post(`${P}/topics/assign-run`, body), 200);

  it('changes nothing and writes no log entry', async () => {
    const runId = run.FREE!.id;
    const before = await entries(runId);
    expect(await give({ runId, testerId: null })).toEqual({
      runId,
      testerId: null,
      dueDate: '2026-01-05',
    });
    expect(await give({ runId, testerId: null, dueDate: '2026-01-05' })).toMatchObject({
      dueDate: '2026-01-05',
    });
    expect(await entries(runId)).toHaveLength(before.length);
  });

  it('logs only the date when only the date changes', async () => {
    const runId = run.FREE!.id;
    expect((await give({ runId, testerId: null, dueDate: '2026-02-01' })).dueDate).toBe(
      '2026-02-01',
    );
    const [last] = await entries(runId);
    expect(last).toMatchObject({
      action: 'updated',
      summary: 'Changed the due date of run FREE in open',
    });
  });

  it('changes only the date of a run whose tester stays, also when they left the project', async () => {
    const runId = run.BFORMER!.id;
    expect(await give({ runId, testerId: id.former, dueDate: '2026-02-02' })).toEqual({
      runId,
      testerId: id.former,
      dueDate: '2026-02-02',
    });
    const [last, ...before] = await entries(runId);
    expect(last!.summary).toBe('Changed the due date of run BFORMER in open');
    // The same again changes nothing.
    await give({ runId, testerId: id.former, dueDate: '2026-02-02' });
    expect(await entries(runId)).toHaveLength(before.length + 1);
    // Somebody else's run cannot be given to a person who left.
    const res = await manager.post(`${P}/topics/assign-run`, {
      runId: run.SHARED!.id,
      testerId: id.former,
    });
    expect(errorCode(res)).toBe('UNKNOWN_USER');
  });

  it('still logs a run really taken back', async () => {
    const runId = run.SHARED!.id;
    expect((await give({ runId, testerId: null })).testerId).toBeNull();
    expect((await entries(runId))[0]!.summary).toBe('Took run SHARED in open away from its tester');
    expect((await topics()).openRuns).toMatchObject({ toHandOut: 2 });
  });
});
