import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { Paged, PlanDTO, RunDTO, RunFacetsDTO, RunGroupsDTO } from '@tmt/shared';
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
let outsider: Client;
let P: string;
let suite: Suite;
let planA: PlanDTO;
let planB: PlanDTO;
let testerId: number;
let leadId: number;
let runs: Record<string, RunDTO>;

const list = async (query = ''): Promise<Paged<RunDTO>> =>
  expectBody<Paged<RunDTO>>(await lead.get(`${P}/runs${query}`), 200);
const codes = (page: Paged<RunDTO>): string[] => page.items.map((r) => r.code).sort();

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'lead');
  const tester = await createUser(t.prisma, 'tester');
  testerId = tester.id;
  leadId = l.id;
  await createUser(t.prisma, 'outsider');
  const projectId = (
    await createProject(t.prisma, 'RUNS', [
      { userId: l.id, role: 'lead' },
      { userId: tester.id, role: 'tester' },
    ])
  ).id;
  const otherId = (await createProject(t.prisma, 'OTHER', [{ userId: l.id, role: 'lead' }])).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'lead');
  outsider = await login(t, 'outsider');
  suite = await createSuite(t, projectId, { name: 'Adapter operation test', prefix: 'AO' });
  const section = await createSection(t, suite.id, 'All');
  await createCase(t, suite, l.id, { title: 'Pair', sectionId: section.id });
  planA = expectBody<PlanDTO>(
    await lead.post(`${P}/plans`, { docNo: 'PL-ALPHA', title: 'Install step' }),
    201,
  );
  planB = expectBody<PlanDTO>(
    await lead.post(`${P}/plans`, { docNo: 'PL-BETA', title: 'Update step' }),
    201,
  );
  const make = async (plan: PlanDTO, code: string, extra: Record<string, unknown> = {}) =>
    expectBody<RunDTO>(
      await lead.post(`${P}/plans/${plan.id}/runs`, { suiteId: suite.id, code, ...extra }),
      201,
    );
  runs = {
    a1: await make(planA, 'A1', { testerId, dueDate: '2026-12-02' }),
    a2: await make(planA, 'A2', { dueDate: '2026-12-20' }),
    b1: await make(planB, 'B1', { testerId, scenario: 'Cold start' }),
  };
  // A run of another project must never show up here.
  const otherSuite = await createSuite(t, otherId, { name: 'Other', prefix: 'OT' });
  const otherSection = await createSection(t, otherSuite.id, 'All');
  await createCase(t, otherSuite, l.id, { title: 'Other case', sectionId: otherSection.id });
  const otherPlan = expectBody<PlanDTO>(
    await lead.post(`/projects/${otherId}/plans`, { docNo: 'PL-OTHER', title: 'Elsewhere' }),
    201,
  );
  expectBody<RunDTO>(
    await lead.post(`/projects/${otherId}/plans/${otherPlan.id}/runs`, {
      suiteId: otherSuite.id,
      code: 'X1',
    }),
    201,
  );
});
afterAll(() => t.close());

describe('GET /projects/:id/runs', () => {
  it('lists the runs of every plan of the project only, with plan and counts', async () => {
    const page = await list();
    expect(page).toMatchObject({ total: 3, page: 1 });
    expect(codes(page)).toEqual(['A1', 'A2', 'B1']);
    const b1 = page.items.find((r) => r.code === 'B1')!;
    expect(b1).toMatchObject({
      planDocNo: 'PL-BETA',
      planTitle: 'Update step',
      planStatus: 'draft',
    });
    expect(b1.counts.untested).toBe(1);
    expect(b1.tester?.id).toBe(testerId);
  });

  it('puts the most recently changed run first', async () => {
    await lead.patch(`${P}/runs/${runs.a2!.id}`, { remark: 'touched' });
    expect((await list()).items[0]!.code).toBe('A2');
  });

  it('lists the run created last first with order=newest, whatever was changed since', async () => {
    // A2 was changed by the test before, so it leads the default order.
    expect((await list('?order=newest')).items.map((r) => r.code)).toEqual(['B1', 'A2', 'A1']);
  });

  it('pages the list', async () => {
    const first = await list('?pageSize=2');
    expect(first).toMatchObject({ total: 3, page: 1, pageSize: 2 });
    expect(first.items).toHaveLength(2);
    const second = await list('?pageSize=2&page=2');
    expect(second.items).toHaveLength(1);
    expect(codes(first).concat(codes(second)).sort()).toEqual(['A1', 'A2', 'B1']);
  });

  it('pages in group order with group=topic, one list that can be cut anywhere', async () => {
    const all = await list('?group=topic');
    expect(all.items.map((r) => r.suite.id)).toEqual([suite.id, suite.id, suite.id]);
    // Inside one sub topic the most recently changed run is first (A2 was touched above).
    expect(all.items[0]!.code).toBe('A2');
    const first = await list('?group=topic&pageSize=2');
    const second = await list('?group=topic&pageSize=2&page=2');
    expect(first.total).toBe(3);
    expect([...first.items, ...second.items].map((r) => r.code)).toEqual(
      all.items.map((r) => r.code),
    );
    expect((await lead.get(`${P}/runs?group=nope`)).status).toBe(400);
  });

  it('searches run code, scenario, plan number and plan title', async () => {
    expect(codes(await list('?q=cold'))).toEqual(['B1']);
    expect(codes(await list('?q=PL-ALPHA'))).toEqual(['A1', 'A2']);
    expect(codes(await list('?q=update'))).toEqual(['B1']);
    expect(codes(await list('?q=a2'))).toEqual(['A2']);
    expect((await list('?q=%25')).total).toBe(0);
  });

  it('filters by plan, tester, plan status and dates', async () => {
    expect(codes(await list(`?testerId=${testerId}`))).toEqual(['A1', 'B1']);
    expect(codes(await list(`?planId=${planA.id}`))).toEqual(['A1', 'A2']);
    expect(codes(await list(`?planId=${planA.id},${planB.id}`))).toEqual(['A1', 'A2', 'B1']);
    expect((await lead.get(`${P}/runs?planId=abc`)).status).toBe(400);
    expect(codes(await list('?planStatus=draft'))).toEqual(['A1', 'A2', 'B1']);
    expect((await list('?planStatus=completed')).total).toBe(0);
    expect(codes(await list('?from=2026-12-01&to=2026-12-05'))).toEqual(['A1']);
    expect(codes(await list('?from=2026-12-10'))).toEqual(['A2']);
  });

  it('filters by topic and by sub-topic (suite)', async () => {
    const projectId = Number(P.split('/')[2]);
    const system = await createSuite(t, projectId, {
      name: 'Unit operation',
      prefix: 'UO',
      topic: 'System test',
    });
    const section = await createSection(t, system.id, 'All');
    await createCase(t, system, leadId, { title: 'Run it', sectionId: section.id });
    expectBody<RunDTO>(
      await lead.post(`${P}/plans/${planB.id}/runs`, { suiteId: system.id, code: 'S1' }),
      201,
    );
    try {
      // The suite topic, whatever the case of the typed value.
      expect(codes(await list('?topic=system%20test'))).toEqual(['S1']);
      expect(codes(await list(`?suiteId=${system.id}`))).toEqual(['S1']);
      // A suite without a topic stands for its own name.
      expect(codes(await list('?topic=Adapter%20operation%20test'))).toEqual(['A1', 'A2', 'B1']);
      expect(codes(await list(`?suiteId=${suite.id}`))).toEqual(['A1', 'A2', 'B1']);
      expect((await list(`?topic=System%20test&suiteId=${suite.id}`)).total).toBe(0);
    } finally {
      await t.prisma.db.testRun.deleteMany({ where: { code: 'S1' } });
    }
  });

  it('refuses a range that ends before it starts', async () => {
    expect((await lead.get(`${P}/runs?from=2026-12-10&to=2026-12-01`)).status).toBe(400);
  });

  it('is closed to people outside the project', async () => {
    expect((await outsider.get(`${P}/runs`)).status).toBe(404);
  });
});

describe('GET /projects/:id/runs/groups', () => {
  const groups = async (query = ''): Promise<RunGroupsDTO> =>
    expectBody<RunGroupsDTO>(await lead.get(`${P}/runs/groups${query}`), 200);

  it('counts every run of the project once, by topic and sub topic, with results summed', async () => {
    const out = await groups();
    expect(out.total).toBe(3);
    expect(out.topics).toHaveLength(1);
    const [topic] = out.topics;
    // A suite without a topic stands for its own name.
    expect(topic).toMatchObject({ topic: 'Adapter operation test', count: 3 });
    expect(topic!.suites).toEqual([
      expect.objectContaining({ suiteId: suite.id, name: 'Adapter operation test', count: 3 }),
    ]);
    expect(topic!.counts.untested).toBe(3);
  });

  it('follows the same filters as the list and ignores paging', async () => {
    expect((await groups(`?testerId=${testerId}`)).total).toBe(2);
    expect((await groups(`?planId=${planA.id}&pageSize=1`)).total).toBe(2);
    expect((await groups('?q=cold')).topics[0]!.suites[0]!.count).toBe(1);
    expect(await groups('?planStatus=completed')).toEqual({ total: 0, topics: [] });
  });

  it('refuses a range that ends before it starts and people outside the project', async () => {
    expect((await lead.get(`${P}/runs/groups?from=2026-12-10&to=2026-12-01`)).status).toBe(400);
    expect((await outsider.get(`${P}/runs/groups`)).status).toBe(404);
  });
});

describe('GET /projects/:id/runs/facets', () => {
  const facets = async (query = ''): Promise<RunFacetsDTO> =>
    expectBody<RunFacetsDTO>(await lead.get(`${P}/runs/facets${query}`), 200);

  it('counts the runs of each value, each menu leaving its own filter out', async () => {
    const all = await facets();
    expect(all.plan).toEqual({ [planA.id]: 2, [planB.id]: 1 });
    expect(all.tester).toEqual({ [testerId]: 2 });
    expect(all.planStatus).toEqual({ draft: 3 });
    expect(all.topic).toEqual({ 'adapter operation test': 3 });
    expect(all.suite).toEqual({ [suite.id]: 3 });
    const byPlan = await facets(`?planId=${planA.id}`);
    // The plan menu still shows both plans; the other menus count plan A's runs only.
    expect(byPlan.plan).toEqual({ [planA.id]: 2, [planB.id]: 1 });
    expect(byPlan.tester).toEqual({ [testerId]: 1 });
  });

  it('is closed to people outside the project', async () => {
    expect((await outsider.get(`${P}/runs/facets`)).status).toBe(404);
  });
});
