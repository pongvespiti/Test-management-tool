/** Classes, sets, runs and requests that the tests of requests to change model data share. */
import type {
  CatalogClassDTO,
  CatalogIds,
  CatalogModelDetailDTO,
  CatalogProposalDetailDTO,
  CatalogProposalDTO,
  CatalogProposalListDTO,
  CatalogSetLabel,
} from '@tmt/shared';
import { catalogIdsOf } from '@tmt/shared';
import type { Response } from 'supertest';
import { parseDateOnly } from '../src/common/users/user-refs.js';
import {
  setupServerCatalog,
  type ServerCatalog,
  type ServerClass,
} from './catalog-server-helpers.js';
import {
  createSuite,
  createUser,
  expectBody,
  login,
  setDisplayName,
  type Client,
} from './helpers.js';

export const PROPOSALS = '/catalog/proposals';

/** Texts that appear in no answer to a person who may not see them. */
export const HIDDEN = {
  sender: 'Hidden Sender',
  note: 'Hidden note: two digits were swapped.',
  reason: 'Hidden reason: read it again.',
  projectKey: 'HIDKEY',
  docNo: '26TR-HIDDEN-01',
  wifi: 'Hidden adapter',
} as const;

export const VERSION = '1.18';

export const ids = (sw: string, eeprom: string): CatalogIds => ({
  swIndoor: sw,
  swOutdoor: 'SW-3301',
  eepromIndoor: eeprom,
  eepromOutdoor: 'EE-1180',
});

type Person = Pick<Client, 'get' | 'post'>;

export interface ProposalCatalog extends ServerCatalog {
  /** A tester and a manager of the project OTH, where no run is unless a test makes one. */
  other: Record<'othertester' | 'othermanager', Client>;
  /** Leaves no model, set, request, history or notification; runs stay. */
  reset(): Promise<void>;
  /** Records a set of the class; the newest one is the current one. */
  record(
    cls: ServerClass,
    set: CatalogIds,
    more?: { label?: CatalogSetLabel; validFrom?: string | null },
  ): Promise<CatalogClassDTO>;
  /** The class as `who` (the lead when left out) reads it. */
  cls(cls: ServerClass, who?: Person): Promise<CatalogClassDTO>;
  /** A run in project CAT, tested on that day, with a Wi-Fi adapter in its environment. */
  addRun(code: string, testedOn?: string | null, projectId?: number): Promise<number>;
  /** The body of a request with the values the class has now. */
  sendBody(cls: ServerClass, runId: number, ask: Ask): Promise<object>;
  /** Sends a request as the tester. */
  send(cls: ServerClass, runId: number, ask: Ask, who?: Person): Promise<CatalogProposalDTO>;
  proposal(id: number, who?: Person): Promise<CatalogProposalDetailDTO>;
  list(query?: string, who?: Person): Promise<CatalogProposalListDTO>;
  /** What an approval sends when nothing is edited, with `edits`. */
  approveBody(id: number, edits?: object): Promise<object>;
  /** Approves as the lead. */
  approve(id: number, edits?: object): Promise<CatalogProposalDTO>;
  reject(id: number, note?: string): Promise<CatalogProposalDTO>;
}

export type Ask = { ids: CatalogIds; label?: CatalogSetLabel; note?: string } & (
  { kind: 'new_configuration' } | { kind: 'id_correction'; wrongId?: number }
);

export async function setupProposals(): Promise<ProposalCatalog> {
  const c = await setupServerCatalog();
  const { t, projectId, userId } = c;
  const { db } = t.prisma;
  await setDisplayName(t, userId.tester, HIDDEN.sender);
  await db.project.update({ where: { id: projectId }, data: { key: HIDDEN.projectKey } });

  const oth = await db.project.findFirstOrThrow({ where: { key: 'OTH' } });
  const other = {} as ProposalCatalog['other'];
  for (const [name, role] of [
    ['othertester', 'tester'],
    ['othermanager', 'manager'],
  ] as const) {
    const { id } = await createUser(t.prisma, name);
    await db.projectMember.create({ data: { projectId: oth.id, userId: id, role } });
    other[name] = await login(t, name);
  }

  const version = await c.addVersion(VERSION, { releasedOn: '2026-06-01' });
  const plans = new Map<number, { planId: number; suiteId: number }>();
  const planOf = async (project: number) => {
    const known = plans.get(project);
    if (known) return known;
    const suite = await createSuite(t, project, { name: 'Remote', prefix: 'RM' });
    const release = await db.release.create({
      data: { projectId: project, name: 'R1', appVersionId: version.id },
    });
    const plan = await db.testPlan.create({
      data: { projectId: project, releaseId: release.id, docNo: HIDDEN.docNo, title: 'Plan' },
    });
    const made = { planId: plan.id, suiteId: suite.id };
    plans.set(project, made);
    return made;
  };

  const cls: ProposalCatalog['cls'] = async ({ id }, who = c.as.lead) => {
    const { modelId } = await db.catalogClass.findUniqueOrThrow({ where: { id } });
    const model = expectBody<CatalogModelDetailDTO>(
      await who.get(`/catalog/models/${modelId}`),
      200,
    );
    return model.classes.find((x) => x.id === id)!;
  };
  const currentPeriodId = (x: CatalogClassDTO) =>
    x.periods.find((p) => p.validTo === null)?.id ?? null;

  const sendBody: ProposalCatalog['sendBody'] = async (target, runId, ask) => {
    const now = await cls(target);
    return {
      classId: target.id,
      runId,
      kind: ask.kind,
      ...ask.ids,
      label: ask.label ?? 'develop',
      note: ask.note ?? HIDDEN.note,
      currentPeriodId: currentPeriodId(now),
      ...(ask.kind === 'id_correction' && {
        wrongConfigurationId: ask.wrongId ?? now.currentSet?.id,
      }),
    };
  };
  const proposal: ProposalCatalog['proposal'] = async (id, who = c.as.lead) =>
    expectBody<CatalogProposalDetailDTO>(await who.get(`${PROPOSALS}/${id}`), 200);
  const approveBody: ProposalCatalog['approveBody'] = async (id, edits = {}) => {
    const p = await proposal(id);
    return {
      updatedAt: p.updatedAt,
      currentPeriodId: p.currentPeriodId,
      kind: p.kind,
      wrongConfigurationId: p.kind === 'id_correction' ? p.wrongSet!.id : null,
      ...catalogIdsOf(p.ids),
      label: p.label,
      ...(p.kind === 'new_configuration' && { validFrom: p.validFrom }),
      ...edits,
    };
  };

  return {
    ...c,
    other,
    reset: async () => {
      await db.notification.deleteMany();
      await db.runConfiguration.deleteMany();
      await db.catalogProposal.deleteMany();
      await db.catalogClassConfiguration.deleteMany();
      await db.catalogClass.deleteMany();
      await db.catalogModel.deleteMany();
      await db.catalogConfiguration.deleteMany();
      await db.catalogChange.deleteMany();
    },
    cls,
    sendBody,
    proposal,
    approveBody,
    record: async (target, set, { label = 'develop', validFrom = null } = {}) =>
      expectBody<CatalogClassDTO>(
        await c.as.lead.post(`/catalog/classes/${target.id}/configurations`, {
          ...set,
          label,
          validFrom,
          currentPeriodId: currentPeriodId(await cls(target)),
        }),
        201,
      ),
    addRun: async (code, testedOn = '2026-05-20', project = projectId) => {
      const { planId, suiteId } = await planOf(project);
      const run = await db.testRun.create({
        data: {
          planId,
          suiteId,
          code,
          testedDate: parseDateOnly(testedOn),
          environment: [
            { label: 'Wi-Fi adapter', value: HIDDEN.wifi },
            { label: 'Router', value: '' },
          ],
        },
      });
      return run.id;
    },
    send: async (target, runId, ask, who = c.as.tester) =>
      expectBody<CatalogProposalDTO>(
        await who.post(PROPOSALS, await sendBody(target, runId, ask)),
        201,
      ),
    list: async (query = '', who = c.as.lead) =>
      expectBody<CatalogProposalListDTO>(await who.get(`${PROPOSALS}?${query}`), 200),
    approve: async (id, edits) =>
      expectBody<CatalogProposalDTO>(
        await c.as.lead.post(`${PROPOSALS}/${id}/approve`, await approveBody(id, edits)),
        200,
      ),
    reject: async (id, note = HIDDEN.reason) =>
      expectBody<CatalogProposalDTO>(
        await c.as.lead.post(`${PROPOSALS}/${id}/reject`, {
          updatedAt: (await proposal(id)).updatedAt,
          note,
        }),
        200,
      ),
  };
}

/** The hidden texts that the body of an answer holds. */
export const shownOf = (body: unknown, keys = Object.keys(HIDDEN)): string[] => {
  const text = JSON.stringify(body);
  return keys.filter((key) => text.includes(HIDDEN[key as keyof typeof HIDDEN]));
};

export const codes = (...replies: Response[]) =>
  replies.map((r) => (r.body as { error?: { code?: string } }).error?.code ?? r.status);
