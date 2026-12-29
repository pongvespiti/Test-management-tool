import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { ExcelJS } from '@tmt/excel';
import type {
  BuildDTO,
  PlanDTO,
  ProjectDTO,
  ReleaseDTO,
  ReleaseSummaryDTO,
  RunCaseDTO,
  RunDTO,
} from '@tmt/shared';
import {
  binary,
  createCase,
  createDefect,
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
let outsider: Client;
let projectId: number;
let P: string;
let releaseId: number;
let otherRelease: ReleaseDTO;
const build: Record<string, BuildDTO> = {};
const run: Record<string, RunDTO> = {};

async function record(r: RunDTO, statuses: Record<string, string>): Promise<RunCaseDTO[]> {
  const cases = expectBody<RunCaseDTO[]>(await lead.get(`${P}/runs/${r.id}/cases`), 200);
  for (const [title, status] of Object.entries(statuses)) {
    const c = cases.find((x) => x.title === title)!;
    expectBody(
      await lead.post(`${P}/runs/${r.id}/results/bulk`, {
        runCaseIds: [c.id],
        status,
        ...(status === 'ng' && { actualResult: 'Broken' }),
      }),
      200,
    );
  }
  return cases;
}

async function defect(input: {
  severity: 'critical' | 'major' | 'minor' | 'trivial';
  status: 'open' | 'closed' | 'rejected';
  found: string | null;
  fixed?: string;
  runCaseId?: number;
}) {
  const d = await createDefect(t, projectId, {
    title: 'D',
    severity: input.severity,
    status: input.status,
    releaseId,
    runCaseId: input.runCaseId,
  });
  await t.prisma.db.defect.update({
    where: { id: d.id },
    data: {
      foundInBuildId: input.found ? build[input.found]!.id : null,
      fixedInBuildId: input.fixed ? build[input.fixed]!.id : null,
    },
  });
}

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'lead');
  const te = await createUser(t.prisma, 'tester');
  const v = await createUser(t.prisma, 'viewer');
  await createUser(t.prisma, 'outsider');
  projectId = (
    await createProject(t.prisma, 'RSM', [
      { userId: l.id, role: 'lead' },
      { userId: te.id, role: 'tester' },
      { userId: v.id, role: 'viewer' },
    ])
  ).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'lead');
  tester = await login(t, 'tester');
  viewer = await login(t, 'viewer');
  outsider = await login(t, 'outsider');
  const other = (await createProject(t.prisma, 'OTR', [{ userId: l.id, role: 'lead' }])).id;
  otherRelease = expectBody<ReleaseDTO>(
    await lead.post(`/projects/${other}/releases`, { name: 'X' }),
    201,
  );

  const suite = await createSuite(t, projectId, { name: 'Unit operation', prefix: 'UO' });
  const mode = await createSection(t, suite.id, 'Mode');
  for (const title of ['Power on', 'Power off']) {
    await createCase(t, suite, l.id, { title, sectionId: mode.id });
  }
  const release = expectBody<ReleaseDTO>(await lead.post(`${P}/releases`, { name: '1.1.7' }), 201);
  releaseId = release.id;
  // Created out of date order on purpose: the summary orders by built date.
  for (const [name, builtDate] of [
    ['B2', '2026-11-17'],
    ['B1', '2026-11-03'],
  ] as const) {
    build[name] = expectBody<BuildDTO>(
      await lead.post(`${P}/releases/${release.id}/builds`, { name, builtDate }),
      201,
    );
  }
  const plan = expectBody<PlanDTO>(
    await lead.post(`${P}/plans`, { docNo: 'D-1', title: 'T', releaseId }),
    201,
  );
  for (const [code, b] of [
    ['R1', 'B1'],
    ['R2', 'B2'],
  ] as const) {
    run[code] = expectBody<RunDTO>(
      await lead.post(`${P}/plans/${plan.id}/runs`, {
        suiteId: suite.id,
        code,
        buildId: build[b]!.id,
      }),
      201,
    );
  }
  const r1 = await record(run.R1!, { 'Power on': 'ok', 'Power off': 'ng' });
  await record(run.R2!, { 'Power on': 'ok', 'Power off': 'ok' });

  await defect({
    severity: 'critical',
    status: 'closed',
    found: 'B1',
    fixed: 'B2',
    runCaseId: r1[1]!.id,
  });
  await defect({ severity: 'major', status: 'open', found: 'B1', runCaseId: r1[1]!.id });
  await defect({ severity: 'minor', status: 'open', found: 'B2' });
  await defect({ severity: 'trivial', status: 'rejected', found: 'B2' });
  await defect({ severity: 'minor', status: 'open', found: null });
});
afterAll(() => t.close());

describe('GET reports/release-summary', () => {
  it('summarises gate, progress, defects per build and by source', async () => {
    const r = expectBody<ReleaseSummaryDTO>(
      await viewer.get(`${P}/reports/release-summary?releaseId=${releaseId}`),
      200,
    );
    expect(r.release.name).toBe('1.1.7');
    expect(r.builds.map((b) => [b.name, b.builtDate])).toEqual([
      ['B1', '2026-11-03'],
      ['B2', '2026-11-17'],
    ]);
    expect(r.lastBuild?.name).toBe('B2');
    expect(r.notCounted).toEqual(['rejected']);
    expect(r.progress).toMatchObject({ total: 4, executed: 4, passRate: 0.75 });
    expect(r.defects).toMatchObject({
      found: 4,
      buildsWithDefects: 2,
      openCritical: 0,
      openMajor: 1,
      closed: 1,
      notLinked: 2,
      noBuild: 1,
      excluded: 1,
    });
    expect(r.perBuild.map((b) => [b.name, b.found, b.closed, b.stillOpen, b.passRate])).toEqual([
      ['B1', 2, 0, 2, 0.5],
      ['B2', 1, 1, 2, 1],
    ]);
    expect(r.bySource).toEqual([{ suite: 'Unit operation', section: 'Mode', closed: 1, open: 1 }]);
    expect(r.gate.settings).toEqual({
      maxOpenCritical: 0,
      maxOpenMajor: 2,
      minExecutedPct: 95,
      minPassRatePct: 95,
    });
    expect(r.gate.criteria.map((c) => c.passed)).toEqual([true, true, true, false]);
    expect(r.gate.ready).toBe(false);
  });

  it('limits to chosen builds and counts every status when asked', async () => {
    const q = new URLSearchParams({
      releaseId: String(releaseId),
      builds: String(build.B2!.id),
      exclude: 'none',
    });
    const r = expectBody<ReleaseSummaryDTO>(
      await viewer.get(`${P}/reports/release-summary?${q}`),
      200,
    );
    expect(r.selectedBuildIds).toEqual([build.B2!.id]);
    expect(r.perBuild.map((b) => b.name)).toEqual(['B2']);
    expect(r.notCounted).toEqual([]);
    expect(r.defects).toMatchObject({ found: 2, excluded: 0, noBuild: 0 });
    expect(r.progress).toMatchObject({ total: 2, passRate: 1 });
  });

  it('uses the gate the lead saved in the project settings', async () => {
    const gate = { maxOpenCritical: 0, maxOpenMajor: 2, minExecutedPct: 90, minPassRatePct: 70 };
    expect((await tester.patch(P, { releaseGate: gate })).status).toBe(403);
    expect((await lead.patch(P, { releaseGate: { ...gate, minPassRatePct: 101 } })).status).toBe(
      400,
    );
    const project = expectBody<ProjectDTO>(await lead.patch(P, { releaseGate: gate }), 200);
    expect(project.releaseGate).toEqual(gate);
    const r = expectBody<ReleaseSummaryDTO>(
      await viewer.get(`${P}/reports/release-summary?releaseId=${releaseId}`),
      200,
    );
    expect(r.gate).toMatchObject({ ready: true, met: 4 });
    // An unreadable stored value falls back to the defaults.
    await t.prisma.db.project.update({ where: { id: projectId }, data: { releaseGate: { x: 1 } } });
    expect(expectBody<ProjectDTO>(await viewer.get(P), 200).releaseGate.minPassRatePct).toBe(95);
  });

  it('refuses a missing or foreign release, a foreign build and non-members', async () => {
    expect((await viewer.get(`${P}/reports/release-summary`)).status).toBe(400);
    expect(
      errorCode(await viewer.get(`${P}/reports/release-summary?releaseId=${otherRelease.id}`)),
    ).toBe('BAD_RELEASE');
    expect(
      errorCode(
        await viewer.get(`${P}/reports/release-summary?releaseId=${releaseId}&builds=999999`),
      ),
    ).toBe('BUILD_NOT_FOUND');
    expect(
      errorCode(await outsider.get(`${P}/reports/release-summary?releaseId=${releaseId}`)),
    ).toBe('PROJECT_NOT_FOUND');
  });
});

describe('GET reports/release-summary.xlsx', () => {
  it('downloads the workbook with the three tables', async () => {
    const res = await binary(
      viewer.get(`${P}/reports/release-summary.xlsx?releaseId=${releaseId}`),
    );
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('spreadsheetml');
    expect(String(res.headers['content-disposition'])).toContain('release%20summary.xlsx');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.body as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      'Summary',
      'Per build',
      'By suite › section',
    ]);
  });
});
