/** Records and requests that the tests of the server features share. */
import type {
  CatalogServerFeatureDTO,
  CatalogServerSupportDTO,
  CatalogServerValueDTO,
  ServerValueInput,
} from '@tmt/shared';
import { setupAppCatalog, type AppCatalog } from './catalog-app-helpers.js';
import { API, anon, expectBody, type Client } from './helpers.js';

export const FEATURES = '/catalog/server-features';
export const SUPPORT = '/catalog/server-support';
export const VALUES = '/catalog/server-enablements';

export const OFF = { state: 'off' } as const;
export const CLEAR = { state: 'clear' } as const;
export const EVERY = { state: 'on', fromVersionId: null } as const;
export const from = (v: { id: number }) => ({ state: 'on', fromVersionId: v.id }) as const;

export interface ServerClass {
  id: number;
  code: string;
  size: number;
}
export interface ServerModel {
  id: number;
  code: string;
  classes: ServerClass[];
}

/** What a test wants to change: class, feature, value and market ('' when it is left out). */
export type Wanted = [ServerClass, { id: number }, ServerValueInput, string?];

export interface ServerCatalog extends AppCatalog {
  /** A model sold in TH and TW with classes of these sizes. */
  addClasses(code: string, sizes: number[], markets?: string[]): Promise<ServerModel>;
  addClass(model: ServerModel, size: number): Promise<ServerClass>;
  addFeature(name: string): Promise<CatalogServerFeatureDTO>;
  features(): Promise<CatalogServerFeatureDTO[]>;
  feature(id: number): Promise<CatalogServerFeatureDTO>;
  support(): Promise<CatalogServerSupportDTO>;
  valuesOf(modelId: number): Promise<CatalogServerValueDTO[]>;
  /** The body of a save with the `updatedAt` the values have now, to send it later. */
  body(wanted: Wanted[], reason?: string): Promise<object>;
  /** `PUT /catalog/server-enablements` by the server team. */
  save(wanted: Wanted[], reason?: string): Promise<CatalogServerValueDTO[]>;
}

export async function setupServerCatalog(): Promise<ServerCatalog> {
  const app = await setupAppCatalog();
  const { lead, serverteam } = app.as;
  const sizeIds = new Map<number, number>();
  const sizeId = async (size: number) => {
    if (!sizeIds.has(size)) {
      const { id } = expectBody<{ id: number }>(await lead.post('/catalog/sizes', { size }), 201);
      sizeIds.set(size, id);
    }
    return sizeIds.get(size)!;
  };
  const features = async () => expectBody<CatalogServerFeatureDTO[]>(await lead.get(FEATURES), 200);
  const support = async () => expectBody<CatalogServerSupportDTO>(await lead.get(SUPPORT), 200);
  const body: ServerCatalog['body'] = async (wanted, reason) => {
    const now = new Map(
      (await support()).models
        .flatMap((m) => m.values)
        .map((v) => [`${v.classId}:${v.featureId}:${v.market}`, v.updatedAt]),
    );
    return {
      changes: wanted.map(([cls, feature, value, market = '']) => ({
        classId: cls.id,
        featureId: feature.id,
        market,
        updatedAt: now.get(`${cls.id}:${feature.id}:${market}`) ?? null,
        value,
      })),
      ...(reason !== undefined && { reason }),
    };
  };

  return {
    ...app,
    features,
    support,
    body,
    feature: async (id) => (await features()).find((f) => f.id === id)!,
    valuesOf: async (modelId) =>
      (await support()).models.find((m) => m.modelId === modelId)!.values,
    save: async (wanted, reason) =>
      expectBody<CatalogServerValueDTO[]>(
        await serverteam.put(VALUES, await body(wanted, reason)),
        200,
      ),
    addFeature: async (name) =>
      expectBody<CatalogServerFeatureDTO>(await serverteam.post(FEATURES, { name }), 201),
    addClasses: async (code, sizes, markets = ['TH', 'TW']) => {
      const ids: number[] = [];
      for (const size of sizes) ids.push(await sizeId(size));
      return expectBody<ServerModel>(
        await lead.post('/catalog/models', {
          code,
          markets,
          marketStatus: 'current',
          gen: 'G1',
          sizeIds: ids,
        }),
        201,
      );
    },
    addClass: async (model, size) =>
      expectBody<ServerClass>(
        await lead.post(`/catalog/models/${model.id}/classes`, { sizeId: await sizeId(size) }),
        201,
      ),
  };
}

/** The `Authorization` header of a new API token of the account. */
export async function bearer(owner: Client): Promise<string> {
  const { token } = expectBody<{ token: string }>(
    await owner.post('/auth/tokens', { name: 'CI', expiresInDays: 30 }),
    201,
  );
  return `Bearer ${token}`;
}

/** The same requests with an API token of the account; no cookie, no CSRF header. */
export async function tokenClient(c: AppCatalog, owner: Client): Promise<Omit<Client, 'cookie'>> {
  const header = await bearer(owner);
  const as = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', url: string) =>
    anon(c.t)[method](`${API}${url}`).set('Authorization', header);
  return {
    get: (url) => as('get', url),
    post: (url, body) => as('post', url).send(body ?? {}),
    put: (url, body) => as('put', url).send(body ?? {}),
    patch: (url, body) => as('patch', url).send(body ?? {}),
    delete: (url) => as('delete', url),
  };
}
