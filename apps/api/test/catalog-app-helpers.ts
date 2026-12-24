/** Accounts and records that the app version and app support tests share. */
import type {
  AppVersionDTO,
  CatalogAppStatus,
  CatalogHistoryEntryDTO,
  CatalogModelDTO,
  CatalogModelDetailDTO,
} from '@tmt/shared';
import {
  createProject,
  createTestApp,
  createUser,
  expectBody,
  login,
  type Client,
  type TestApp,
} from './helpers.js';

/** The accounts of the rights table (the lists of `catalog.e2e-spec.ts`). */
export const EDITORS = ['admin', 'lead', 'manager', 'archlead'] as const;
export const READERS = ['developer', 'tester', 'viewer', 'outsider', 'serverteam'] as const;
export const TECHNICIANS = ['tech', 'techlead'] as const;
export type Account = (typeof EDITORS | typeof READERS | typeof TECHNICIANS)[number] | 'otherlead';

/** How a write of somebody without the right is refused. */
export const refusalOf = (name: Account) =>
  (TECHNICIANS as readonly Account[]).includes(name) ? 'TECHNICIAN_NOT_ALLOWED' : 'FORBIDDEN';

export const NO_ID = 2_000_000_000;
/** More than an id column of the database can hold. */
export const TOO_BIG_ID = 99_999_999_999;

/** A day that has passed, and one that has not come for a long time. */
export const PAST = '2026-01-10';
export const TARGET = '2027-03-31';

export interface AppCatalog {
  t: TestApp;
  as: Record<Account, Client>;
  userId: Record<Account, number>;
  projectId: number;
  addModel(code: string): Promise<CatalogModelDetailDTO>;
  /** A version that is not released unless `releasedOn` says so. */
  addVersion(
    name: string,
    more?: { releasedOn?: string; targetOn?: string },
  ): Promise<AppVersionDTO>;
  versions(): Promise<AppVersionDTO[]>;
  version(id: number): Promise<AppVersionDTO>;
  models(): Promise<CatalogModelDTO[]>;
  model(id: number): Promise<CatalogModelDetailDTO>;
  /** `PUT /catalog/app-support` with the `updatedAt` the models have now. */
  plan(
    modelIds: number[],
    status: CatalogAppStatus | 'not_set',
    versionId?: number | null,
    reason?: string,
  ): Promise<CatalogModelDTO[]>;
  /** The body of that save, to send it later or in another way. */
  planBody(
    modelIds: number[],
    status: CatalogAppStatus | 'not_set',
    versionId?: number | null,
    reason?: string,
  ): Promise<object>;
  history(query: string): Promise<CatalogHistoryEntryDTO[]>;
}

export async function setupAppCatalog(): Promise<AppCatalog> {
  const t = await createTestApp();
  const userId = {} as Record<Account, number>;
  const add = async (name: Account, opts = {}) => {
    userId[name] = (await createUser(t.prisma, name, opts)).id;
    return userId[name];
  };
  await add('admin', { isAdmin: true });
  await add('outsider');
  await add('serverteam', { isServerTeam: true });
  await add('tech', { isTechnician: true });
  const projectId = (
    await createProject(t.prisma, 'CAT', [
      { userId: await add('lead'), role: 'lead' },
      { userId: await add('manager'), role: 'manager' },
      { userId: await add('developer'), role: 'developer' },
      { userId: await add('tester'), role: 'tester' },
      { userId: await add('viewer'), role: 'viewer' },
      { userId: await add('techlead', { isTechnician: true }), role: 'lead' },
    ])
  ).id;
  await createProject(t.prisma, 'OTH', [{ userId: await add('otherlead'), role: 'lead' }]);
  const old = await createProject(t.prisma, 'OLD', [
    { userId: await add('archlead'), role: 'lead' },
  ]);
  await t.prisma.db.project.update({ where: { id: old.id }, data: { isArchived: true } });
  const as = {} as Record<Account, Client>;
  for (const name of Object.keys(userId) as Account[]) as[name] = await login(t, name);
  const lead = as.lead;

  const models = async () => expectBody<CatalogModelDTO[]>(await lead.get('/catalog/models'), 200);
  const versions = async () => expectBody<AppVersionDTO[]>(await lead.get('/app-versions'), 200);
  const planBody: AppCatalog['planBody'] = async (modelIds, status, versionId = null, reason) => {
    const now = new Map((await models()).map((m) => [m.id, m.appSupport?.updatedAt ?? null]));
    return {
      models: modelIds.map((modelId) => ({ modelId, updatedAt: now.get(modelId) ?? null })),
      status,
      versionId,
      ...(reason !== undefined && { reason }),
    };
  };

  return {
    t,
    as,
    userId,
    projectId,
    models,
    versions,
    planBody,
    addModel: async (code) =>
      expectBody<CatalogModelDetailDTO>(
        await lead.post('/catalog/models', {
          code,
          markets: ['TH'],
          marketStatus: 'current',
          gen: 'G1',
          sizeIds: [],
        }),
        201,
      ),
    addVersion: async (name, more = {}) =>
      expectBody<AppVersionDTO>(
        await lead.post('/app-versions', { name, targetOn: TARGET, ...more }),
        201,
      ),
    version: async (id) => (await versions()).find((v) => v.id === id)!,
    model: async (id) =>
      expectBody<CatalogModelDetailDTO>(await lead.get(`/catalog/models/${id}`), 200),
    plan: async (modelIds, status, versionId, reason) =>
      expectBody<CatalogModelDTO[]>(
        await lead.put('/catalog/app-support', await planBody(modelIds, status, versionId, reason)),
        200,
      ),
    history: async (query) =>
      expectBody<CatalogHistoryEntryDTO[]>(await lead.get(`/catalog/history?${query}`), 200),
  };
}
