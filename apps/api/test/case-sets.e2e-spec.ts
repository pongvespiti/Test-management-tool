/** Case sets: CRUD, permissions, and filling runs from a set (`caseSetId`). */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type {
  CaseSetDetailDTO,
  CaseSetDTO,
  PlanDTO,
  ReleaseDTO,
  RunCaseDTO,
  RunDTO,
} from '@tmt/shared';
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
let tester: Client;
let viewer: Client;
let outsider: Client;
let P: string;
let suiteId: number;
let otherSuiteId: number;
let otherCaseId: number;
let planId: number;
const ids: Record<string, number> = {};

beforeAll(async () => {
  t = await createTestApp();
  const tr = await createUser(t.prisma, 'tester');
  const v = await createUser(t.prisma, 'viewer');
  const o = await createUser(t.prisma, 'outsider');
  const projectId = (
    await createProject(t.prisma, 'CS', [
      { userId: tr.id, role: 'tester' },
      { userId: v.id, role: 'viewer' },
    ])
  ).id;
  await createProject(t.prisma, 'CSX', [{ userId: o.id, role: 'lead' }]);
  P = `/projects/${projectId}`;
  tester = await login(t, 'tester');
  viewer = await login(t, 'viewer');
  outsider = await login(t, 'outsider');
  const suite = await createSuite(t, projectId, { name: 'Unit operation', prefix: 'UO' });
  suiteId = suite.id;
  const a = await createSection(t, suite.id, 'A');
  const b = await createSection(t, suite.id, 'B');
  for (const [title, sectionId] of [
    ['Timer', b.id],
    ['Power on', a.id],
    ['Power off', a.id],
    ['Fan speed', b.id],
  ] as const) {
    ids[title] = (await createCase(t, suite, tr.id, { title, sectionId })).id;
  }
  const other = await createSuite(t, projectId, { name: 'Adapter', prefix: 'AD' });
  otherSuiteId = other.id;
  otherCaseId = (await createCase(t, other, tr.id, { title: 'Pair' })).id;
  const lead = await createUser(t.prisma, 'lead');
  await t.prisma.db.projectMember.create({ data: { projectId, userId: lead.id, role: 'lead' } });
  const leadClient = await login(t, 'lead');
  const rel = expectBody<ReleaseDTO>(
    await leadClient.post(`${P}/releases`, { name: 'Step 1' }),
    201,
  );
  planId = expectBody<PlanDTO>(
    await leadClient.post(`${P}/plans`, { docNo: 'D-1', title: 'T', releaseId: rel.id }),
    201,
  ).id;
});
afterAll(() => t.close());

describe('case sets', () => {
  let smoke: CaseSetDTO;

  it('creates a set from live cases of one suite and lists it', async () => {
    smoke = expectBody<CaseSetDTO>(
      await tester.post(`${P}/case-sets`, {
        suiteId,
        name: 'Smoke',
        description: 'Quick check',
        caseIds: [ids['Fan speed'], ids['Power on'], ids['Power on']],
      }),
      201,
    );
    expect(smoke).toMatchObject({ name: 'Smoke', suiteName: 'Unit operation', caseCount: 2 });
    expect(smoke.createdBy?.username).toBe('tester');

    const list = expectBody<CaseSetDTO[]>(
      await viewer.get(`${P}/case-sets?suiteId=${suiteId}`),
      200,
    );
    expect(list.map((s) => s.name)).toEqual(['Smoke']);
    expect(
      expectBody<CaseSetDTO[]>(await viewer.get(`${P}/case-sets?suiteId=${otherSuiteId}`), 200),
    ).toEqual([]);
  });

  it('refuses cases of another suite, a duplicate name, viewers and outsiders', async () => {
    const bad = await tester.post(`${P}/case-sets`, { suiteId, name: 'X', caseIds: [otherCaseId] });
    expect(bad.status).toBe(422);
    expect(errorCode(bad)).toBe('BAD_CASE');
    const dup = await tester.post(`${P}/case-sets`, { suiteId, name: 'Smoke' });
    expect(dup.status).toBe(409);
    expect(errorCode(dup)).toBe('CASE_SET_NAME_TAKEN');
    expect((await viewer.post(`${P}/case-sets`, { suiteId, name: 'V' })).status).toBe(403);
    expect((await outsider.get(`${P}/case-sets`)).status).toBe(404);
    // The same name is fine in another suite.
    expectBody(await tester.post(`${P}/case-sets`, { suiteId: otherSuiteId, name: 'Smoke' }), 201);
  });

  it('adds, removes and lists the cases in library order; deleted cases are flagged', async () => {
    let set = expectBody<CaseSetDTO>(
      await tester.post(`${P}/case-sets/${smoke.id}/cases`, {
        caseIds: [ids['Timer'], ids['Power on']],
      }),
      200,
    );
    expect(set.caseCount).toBe(3);
    await t.prisma.db.testCase.update({ where: { id: ids['Timer'] }, data: { isDeleted: true } });
    const detail = expectBody<CaseSetDetailDTO>(
      await viewer.get(`${P}/case-sets/${smoke.id}`),
      200,
    );
    expect(detail.caseCount).toBe(2);
    expect(detail.cases.map((c) => [c.title, c.deleted])).toEqual([
      ['Power on', false],
      ['Timer', true],
      ['Fan speed', false],
    ]);
    expect(detail.cases[0]!.displayId).toMatch(/^UO-\d+$/);
    set = expectBody<CaseSetDTO>(
      await tester.post(`${P}/case-sets/${smoke.id}/cases/remove`, { caseIds: [ids['Timer']] }),
      200,
    );
    expect(set.caseCount).toBe(2);
  });

  it('renames, and refuses an unknown set', async () => {
    const renamed = expectBody<CaseSetDTO>(
      await tester.patch(`${P}/case-sets/${smoke.id}`, { name: 'Smoke set', description: null }),
      200,
    );
    expect(renamed).toMatchObject({ name: 'Smoke set', description: null });
    const missing = await viewer.get(`${P}/case-sets/999999`);
    expect(missing.status).toBe(404);
    expect(errorCode(missing)).toBe('CASE_SET_NOT_FOUND');
  });

  it('fills a new run and an existing run from the set', async () => {
    const lead = await login(t, 'lead');
    const r = expectBody<RunDTO>(
      await lead.post(`${P}/plans/${planId}/runs`, { suiteId, code: 'R1', caseSetId: smoke.id }),
      201,
    );
    const cases = expectBody<RunCaseDTO[]>(await lead.get(`${P}/runs/${r.id}/cases`), 200);
    expect(cases.map((c) => c.title)).toEqual(['Power on', 'Fan speed']);

    const empty = expectBody<RunDTO>(
      await lead.post(`${P}/plans/${planId}/runs`, {
        suiteId,
        code: 'R2',
        caseIds: [ids['Power off']],
      }),
      201,
    );
    const added = expectBody<{ added: number }>(
      await lead.post(`${P}/runs/${empty.id}/cases`, { caseSetId: smoke.id }),
      200,
    );
    expect(added.added).toBe(2);

    const otherSet = expectBody<CaseSetDTO[]>(
      await viewer.get(`${P}/case-sets?suiteId=${otherSuiteId}`),
      200,
    )[0]!;
    const wrong = await lead.post(`${P}/runs/${empty.id}/cases`, { caseSetId: otherSet.id });
    expect(wrong.status).toBe(422);
    expect(errorCode(wrong)).toBe('BAD_CASE_SET');
  });

  it('deletes a set and keeps the cases', async () => {
    expect((await tester.delete(`${P}/case-sets/${smoke.id}`)).status).toBe(204);
    expect((await viewer.get(`${P}/case-sets/${smoke.id}`)).status).toBe(404);
    expect(await t.prisma.db.testCase.count({ where: { id: ids['Power on'] } })).toBe(1);
  });
});
