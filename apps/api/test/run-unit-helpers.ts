/** Plans, runs with cases and readings that the tests of the unit of a run share. */
import type {
  CatalogIds,
  EnvEntryDTO,
  RunCaseDTO,
  RunDTO,
  RunUnitDTO,
  RunUnitInput,
} from '@tmt/shared';
import type { Response } from 'supertest';
import { setupProposals, type ProposalCatalog } from './catalog-proposal-helpers.js';
import type { ServerClass } from './catalog-server-helpers.js';
import { createCase, createSuite, expectBody, type Client } from './helpers.js';

type Caller = Omit<Client, 'cookie'>;

/** What a person types beside the four IDs. */
export type Answers = Partial<
  Pick<RunUnitInput, 'configurationId' | 'label' | 'kind' | 'wrongConfigurationId' | 'note'>
>;

export interface UnitPlan {
  id: number;
  projectId: number;
  suiteId: number;
  /** `/projects/1`. */
  P: string;
}

export interface RunOptions {
  plan?: UnitPlan;
  testedDate?: string | null;
  environment?: Record<string, string>;
  unit?: object;
}

export interface RunUnits extends ProposalCatalog {
  /** The plan of project CAT where runs are made unless a test says so. */
  units: UnitPlan;
  /** A plan of the project OTH, where only `othertester` and `othermanager` are. */
  otherPlan: UnitPlan;
  addPlan(projectId?: number): Promise<UnitPlan>;
  createRun(code: string, options?: RunOptions, who?: Caller): PromiseLike<Response>;
  /** A run with two cases, made by the tester of its project. */
  makeRun(code: string, options?: RunOptions): Promise<number>;
  unitUrl(runId: number): Promise<string>;
  unit(runId: number, who?: Caller): Promise<RunUnitDTO>;
  /** `PUT` with the `updatedAt` the unit has now. */
  put(runId: number, unit: object, who?: Caller): Promise<Response>;
  /** Saves what was read from the unit; it must succeed. */
  read(
    runId: number,
    cls: ServerClass,
    ids: CatalogIds,
    answers?: Answers,
    who?: Caller,
  ): Promise<RunUnitDTO>;
  remove(runId: number, who?: Caller): Promise<RunUnitDTO>;
  environment(runId: number): Promise<EnvEntryDTO[]>;
  /** Records OK for the first case. */
  addResult(runId: number): Promise<void>;
  setTestDate(runId: number, testedDate: string | null): Promise<void>;
  complete(plan: UnitPlan): Promise<void>;
}

export const NOT_READ: CatalogIds = {
  swIndoor: '',
  swOutdoor: '',
  eepromIndoor: '',
  eepromOutdoor: '',
};

const entries = (rows: Record<string, string>): EnvEntryDTO[] =>
  Object.entries(rows).map(([label, value]) => ({ label, value }));

export async function setupRunUnits(): Promise<RunUnits> {
  const c = await setupProposals();
  const { db } = c.t.prisma;
  const suites = new Map<number, number>();
  const suiteOf = async (projectId: number) => {
    if (!suites.has(projectId)) {
      const suite = await createSuite(c.t, projectId, { name: 'Unit tests', prefix: 'UT' });
      for (const title of ['Power on', 'Set temperature'])
        await createCase(c.t, suite, c.userId.tester, { title });
      suites.set(projectId, suite.id);
    }
    return suites.get(projectId)!;
  };
  let plans = 0;
  const addPlan: RunUnits['addPlan'] = async (projectId = c.projectId) => {
    const plan = await db.testPlan.create({
      data: { projectId, docNo: `UNIT-${++plans}`, title: 'Units' },
    });
    const suiteId = await suiteOf(projectId);
    return { id: plan.id, projectId, suiteId, P: `/projects/${projectId}` };
  };
  const units = await addPlan();
  const oth = await db.project.findFirstOrThrow({ where: { key: 'OTH' } });
  const otherPlan = await addPlan(oth.id);

  const projectOf = async (runId: number) => {
    const run = await db.testRun.findUniqueOrThrow({
      where: { id: runId },
      select: { plan: { select: { projectId: true } } },
    });
    return run.plan.projectId;
  };
  const testerOf = (projectId: number): Client =>
    projectId === oth.id ? c.other.othertester : c.as.tester;

  const createRun: RunUnits['createRun'] = (code, options = {}, who) => {
    const { plan: of = units, environment = {}, ...body } = options;
    return (who ?? testerOf(of.projectId)).post(`${of.P}/plans/${of.id}/runs`, {
      suiteId: of.suiteId,
      code,
      environment: entries(environment),
      ...body,
    });
  };
  const unitUrl = async (runId: number) =>
    `/projects/${await projectOf(runId)}/runs/${runId}/configuration`;
  const unit: RunUnits['unit'] = async (runId, who) =>
    expectBody<RunUnitDTO>(
      await (who ?? testerOf(await projectOf(runId))).get(await unitUrl(runId)),
      200,
    );
  const put: RunUnits['put'] = async (runId, wanted, who) =>
    (who ?? testerOf(await projectOf(runId))).put(await unitUrl(runId), {
      unit: wanted,
      updatedAt: (await unit(runId)).updatedAt,
    });

  return {
    ...c,
    units,
    otherPlan,
    addPlan,
    createRun,
    makeRun: async (code, options) =>
      expectBody<RunDTO>(await createRun(code, { testedDate: '2026-12-20', ...options }), 201).id,
    unitUrl,
    unit,
    put,
    read: async (runId, cls, ids, answers = {}, who) =>
      expectBody<RunUnitDTO>(await put(runId, { ...ids, classId: cls.id, ...answers }, who), 200),
    remove: async (runId, who) => {
      const { updatedAt } = await unit(runId);
      const url = `${await unitUrl(runId)}?updatedAt=${updatedAt}`;
      return expectBody<RunUnitDTO>(
        await (who ?? testerOf(await projectOf(runId))).delete(url),
        200,
      );
    },
    environment: async (runId) =>
      (await db.testRun.findUniqueOrThrow({ where: { id: runId } }))
        .environment as unknown as EnvEntryDTO[],
    addResult: async (runId) => {
      const projectId = await projectOf(runId);
      const who = testerOf(projectId);
      const [first] = expectBody<RunCaseDTO[]>(
        await who.get(`/projects/${projectId}/runs/${runId}/cases`),
        200,
      );
      expectBody(
        await who.put(`/projects/${projectId}/run-cases/${first!.id}/result`, { status: 'ok' }),
        200,
      );
    },
    setTestDate: async (runId, testedDate) => {
      const projectId = await projectOf(runId);
      expectBody(
        await testerOf(projectId).patch(`/projects/${projectId}/runs/${runId}`, { testedDate }),
        200,
      );
    },
    complete: async (of) => {
      expectBody(await testerOf(of.projectId).post(`${of.P}/plans/${of.id}/complete`), 200);
    },
  };
}
