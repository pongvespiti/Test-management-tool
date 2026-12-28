/** Server features: who may do what, the list of features, and what keeps one from being deleted. */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { AppVersionDTO, CatalogServerFeatureDTO, MeDTO } from '@tmt/shared';
import type { Response } from 'supertest';
import {
  EDITORS,
  NO_ID,
  PAST,
  READERS,
  refusalOf,
  TARGET,
  TECHNICIANS,
  TOO_BIG_ID,
  type Account,
} from './catalog-app-helpers.js';
import { catalogSnapshot, details, expectRefused, queued } from './catalog-helpers.js';
import {
  CLEAR,
  EVERY,
  FEATURES,
  from,
  OFF,
  setupServerCatalog,
  SUPPORT,
  bearer,
  tokenClient,
  VALUES,
  type ServerCatalog,
  type ServerModel,
} from './catalog-server-helpers.js';
import { anon, API, createUser, errorCode, expectBody, login, type Client } from './helpers.js';

let c: ServerCatalog;

beforeAll(async () => {
  c = await setupServerCatalog();
});
afterAll(() => c.t.close());

const refused = (write: Parameters<typeof expectRefused>[1], status: number, code: string) =>
  expectRefused(c.t, write, status, code);

const patch = async (id: number, change: object, client = c.as.serverteam) =>
  client.patch(`${FEATURES}/${id}`, { ...change, updatedAt: (await c.feature(id)).updatedAt });

const retire = async (id: number, body?: object) =>
  expectBody<CatalogServerFeatureDTO>(
    await c.as.serverteam.post(`${FEATURES}/${id}/retire`, body),
    200,
  );

/** The rows of a feature, oldest first, as `[action, before, after, reason]`. */
const rowsOf = async (id: number) =>
  (await c.history(`entityType=server_feature&entityId=${id}`))
    .toReversed()
    .map((r) => [r.action, r.before, r.after, r.reason]);

const lockFeatures = (tx: { $executeRaw: (sql: TemplateStringsArray) => Promise<unknown> }) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_server_features'))`;

/** Names no other test uses. */
let nameNo = 0;
const freshName = () => `Feature ${nameNo++}`;

// ---------------------------------------------------------------- rights

type Sender = Omit<Client, 'cookie'>;

describe('rights', () => {
  interface Target {
    model: ServerModel;
    unused: CatalogServerFeatureDTO;
    used: CatalogServerFeatureDTO;
  }
  const newTarget = async (): Promise<Target> => {
    const no = nameNo++;
    const model = await c.addClasses(`R${no}A**Z`, [25]);
    const used = await c.addFeature(freshName());
    await c.save([[model.classes[0]!, used, OFF]]);
    return { model, used, unused: await c.addFeature(freshName()) };
  };

  /** Every write of the rights table with what somebody with the right gets. */
  const WRITES: [string, number, (a: Sender, x: Target) => Promise<Response>][] = [
    ['add', 201, async (a) => a.post(FEATURES, { name: freshName() })],
    [
      'rename',
      200,
      async (a, { unused }) =>
        a.patch(`${FEATURES}/${unused.id}`, { nameTh: 'ก', updatedAt: unused.updatedAt }),
    ],
    ['retire', 200, async (a, { used }) => a.post(`${FEATURES}/${used.id}/retire`)],
    ['restore', 200, async (a, { used }) => a.post(`${FEATURES}/${used.id}/restore`)],
    ['delete an unused one', 204, async (a, { unused }) => a.delete(`${FEATURES}/${unused.id}`)],
    ['delete a used one', 409, async (a, { used }) => a.delete(`${FEATURES}/${used.id}`)],
    [
      'set a value',
      200,
      async (a, { model, unused }) =>
        a.put(VALUES, await c.body([[model.classes[0]!, unused, EVERY]])),
    ],
    [
      'change a value',
      200,
      async (a, { model, used }) => a.put(VALUES, await c.body([[model.classes[0]!, used, EVERY]])),
    ],
    [
      'clear a value',
      200,
      async (a, { model, used }) => a.put(VALUES, await c.body([[model.classes[0]!, used, CLEAR]])),
    ],
  ];
  const READ_URLS = [FEATURES, SUPPORT, '/catalog/history?entityType=server_value'];

  it('covers every write route of the server features', async () => {
    const doc = expectBody<{ paths: Record<string, object> }>(
      await c.as.admin.get('/openapi.json'),
      200,
    );
    const writes = Object.entries(doc.paths)
      .filter(([url]) => url.includes('/catalog/server-'))
      .flatMap(([url, methods]) =>
        Object.keys(methods)
          .filter((m) => m !== 'get')
          .map((m) => `${m} ${url.replace(/^.*\/catalog\//, '')}`),
      );
    expect(writes.toSorted()).toEqual([
      'delete server-features/{featureId}',
      'patch server-features/{featureId}',
      'post server-features',
      'post server-features/{featureId}/restore',
      'post server-features/{featureId}/retire',
      'put server-enablements',
    ]);
  });

  it('the API reference says who may write', async () => {
    type Op = { responses: Record<string, { description: string }> };
    const doc = expectBody<{ paths: Record<string, Record<string, Op>> }>(
      await c.as.admin.get('/openapi.json'),
      200,
    );
    expect(doc.paths[`${API}${VALUES}`]!.put!.responses['403']!.description).toBe(
      'Needs an administrator, a lead or manager of any project, or the server team',
    );
  });

  const reads = async (a: Sender, status: number, code?: string) => {
    for (const url of READ_URLS) {
      const res = await a.get(url);
      expect([url, res.status, errorCode(res)]).toEqual([url, status, code]);
    }
  };
  const writes = async (a: Sender) => {
    await reads(a, 200);
    for (const [what, status, write] of WRITES) {
      const res = await write(a, await newTarget());
      expect([what, res.status]).toEqual([what, status]);
    }
  };
  const cannotWrite = async (a: Sender, code: string) => {
    const target = await newTarget();
    const before = await catalogSnapshot(c.t);
    for (const [what, , write] of WRITES) {
      const res = await write(a, target);
      expect([what, res.status, errorCode(res)]).toEqual([what, 403, code]);
    }
    expect(await catalogSnapshot(c.t)).toEqual(before);
  };

  const WRITERS = [...EDITORS, 'serverteam'] as const;
  const ONLY_READ = READERS.filter((name) => name !== 'serverteam');

  describe.each(['session', 'API token'])('with a %s', (kind) => {
    const sender = async (name: Account): Promise<Sender> =>
      kind === 'session' ? c.as[name] : tokenClient(c, c.as[name]);

    it.each(WRITERS)('%s reads and edits server features', async (name) => {
      await writes(await sender(name));
    });

    it.each(ONLY_READ)('%s reads only', async (name) => {
      const a = await sender(name);
      await reads(a, 200);
      await cannotWrite(a, 'FORBIDDEN');
    });
  });

  it.each(TECHNICIANS)('%s gets 403 everywhere', async (name) => {
    await reads(c.as[name], 403, refusalOf(name));
    await cannotWrite(c.as[name], refusalOf(name));
  });

  it('a technician gets 403 with a token too, one made before the account became one', async () => {
    const { id } = await createUser(c.t.prisma, 'latertech', { isServerTeam: true });
    const token = await tokenClient(c, await login(c.t, 'latertech'));
    await reads(token, 200);
    await c.t.prisma.db.user.update({
      where: { id },
      data: { isServerTeam: false, isTechnician: true },
    });
    await reads(token, 403, 'TECHNICIAN_NOT_ALLOWED');
    await cannotWrite(token, 'TECHNICIAN_NOT_ALLOWED');
  });

  it('the server team writes nothing else of the catalog, also with a token', async () => {
    const v = await c.addVersion('90.1');
    const other: ((a: Sender) => PromiseLike<Response>)[] = [
      (a) => a.post('/catalog/models', {}),
      (a) => a.post('/app-versions', { name: '90.2', targetOn: TARGET }),
      (a) => a.patch(`/app-versions/${v.id}`, { note: 'x', updatedAt: v.updatedAt }),
      (a) => a.delete(`/app-versions/${v.id}`),
      (a) => a.post(`/app-versions/${v.id}/retire`),
      (a) => a.post(`/app-versions/${v.id}/restore`),
      (a) => a.put('/catalog/app-support', {}),
      (a) => a.post('/catalog/functions', {}),
      (a) => a.post('/catalog/sizes', { size: 5 }),
      (a) => a.put('/catalog/specs', {}),
      (a) => a.post('/catalog/imports/preview'),
      (a) => a.post('/catalog/imports'),
    ];
    const before = await catalogSnapshot(c.t);
    for (const a of [c.as.serverteam, await tokenClient(c, c.as.serverteam)]) {
      for (const send of other) {
        const res = await send(a);
        expect([res.status, errorCode(res)]).toEqual([403, 'FORBIDDEN']);
      }
    }
    expect(await catalogSnapshot(c.t)).toEqual(before);
  });

  it('the flag counts from the next request, for the session and the token', async () => {
    const senders = [c.as.outsider, await tokenClient(c, c.as.outsider)];
    const flag = async (isServerTeam: boolean) =>
      expectBody(await c.as.admin.patch(`/users/${c.userId.outsider}`, { isServerTeam }), 200);
    const tried = async () => {
      const codes = [];
      for (const a of senders) {
        const me = expectBody<MeDTO>(await a.get('/auth/me'), 200);
        const res = await a.post(FEATURES, { name: freshName() });
        codes.push([me.catalog.editServerFeatures, res.status]);
      }
      return codes;
    };
    await flag(true);
    expect(await tried()).toEqual([
      [true, 201],
      [true, 201],
    ]);
    await flag(false);
    expect(await tried()).toEqual([
      [false, 403],
      [false, 403],
    ]);
  });
});

// ---------------------------------------------------------------- the list

describe('the list of features', () => {
  it('adds a feature at the end, with its names in one form', async () => {
    const added = expectBody<CatalogServerFeatureDTO>(
      await c.as.serverteam.post(FEATURES, { name: '  Air   card ', nameTh: ' แอร์การ์ด ' }),
      201,
    );
    expect(added).toMatchObject({
      name: 'Air card',
      nameTh: 'แอร์การ์ด',
      retiredAt: null,
      modelCount: 0,
      deletable: true,
    });
    expect((await c.features()).at(-1)).toEqual(added);
    expect(await rowsOf(added.id)).toEqual([
      ['created', null, { featureName: 'Air card', featureNameTh: 'แอร์การ์ด' }, null],
    ]);
  });

  it('refuses a taken name in any letter case, and names a retired one', async () => {
    const feature = await c.addFeature('GPS Interlock');
    const add = () => c.as.serverteam.post(FEATURES, { name: 'gps  INTERLOCK' });
    const taken = await refused(add, 409, 'CATALOG_SERVER_FEATURE_TAKEN');
    expect(details(taken)).toEqual({ id: feature.id, name: 'GPS Interlock', retired: false });
    await retire(feature.id);
    const res = await refused(add, 409, 'CATALOG_SERVER_FEATURE_TAKEN');
    expect(details(res)).toMatchObject({ retired: true });
    expect((res.body as { error: { message: string } }).error.message).toContain('restore it');
    const other = await c.addFeature(freshName());
    await refused(
      () => patch(other.id, { name: 'Gps Interlock' }) as never,
      409,
      'CATALOG_SERVER_FEATURE_TAKEN',
    );
  });

  it('refuses names that cannot be saved, and an id that is none', async () => {
    const post = (body: object) => () => c.as.serverteam.post(FEATURES, body);
    for (const body of [{}, { name: ' ' }, { name: 'x'.repeat(81) }, { name: 'a\0b' }]) {
      await refused(post(body), 400, 'VALIDATION_ERROR');
    }
    for (const id of [NO_ID]) {
      const updatedAt = new Date().toISOString();
      const sends = [
        () => c.as.serverteam.patch(`${FEATURES}/${id}`, { name: 'X', updatedAt }),
        () => c.as.serverteam.delete(`${FEATURES}/${id}`),
        () => c.as.serverteam.post(`${FEATURES}/${id}/retire`),
        () => c.as.serverteam.post(`${FEATURES}/${id}/restore`),
      ];
      for (const send of sends) await refused(send, 404, 'CATALOG_SERVER_FEATURE_NOT_FOUND');
    }
    expect((await c.as.serverteam.delete(`${FEATURES}/${TOO_BIG_ID}`)).status).toBe(400);
  });

  it('renames with both names in the history, and refuses a stale rename', async () => {
    const feature = await c.addFeature('Service request');
    const stale = { name: 'Other', updatedAt: feature.updatedAt };
    expectBody(await patch(feature.id, { name: 'Service linkage', nameTh: 'บริการ' }), 200);
    const res = await refused(
      () => c.as.lead.patch(`${FEATURES}/${feature.id}`, stale),
      409,
      'CATALOG_CHANGED',
    );
    expect(details(res)).toMatchObject({ changedBy: { username: 'serverteam' } });
    expect((await rowsOf(feature.id)).slice(1)).toEqual([
      ['updated', { featureName: 'Service request' }, { featureName: 'Service linkage' }, null],
      [
        'updated',
        { featureName: 'Service linkage', featureNameTh: null },
        { featureName: 'Service linkage', featureNameTh: 'บริการ' },
        null,
      ],
    ]);
  });

  it('retires with a reason, is not renamed then, and comes back with its values', async () => {
    const model = await c.addClasses('KEP**A', [25]);
    const feature = await c.addFeature(freshName());
    await c.save([[model.classes[0]!, feature, EVERY]]);
    const retired = await retire(feature.id, { reason: ' Replaced ' });
    expect(retired).toMatchObject({ retiredAt: expect.any(String), modelCount: 1 });
    expect((await c.support()).features.map((f) => f.id)).not.toContain(feature.id);
    expect(await c.valuesOf(model.id)).toEqual([]);
    await refused(
      () => patch(feature.id, { name: 'New' }) as never,
      422,
      'CATALOG_SERVER_FEATURE_RETIRED',
    );
    // Again: nothing happens.
    const before = await catalogSnapshot(c.t);
    await retire(feature.id);
    expect(await catalogSnapshot(c.t)).toEqual(before);

    expectBody(await c.as.serverteam.post(`${FEATURES}/${feature.id}/restore`), 200);
    expect(await c.valuesOf(model.id)).toMatchObject([{ featureId: feature.id, enabled: true }]);
    const { name } = feature;
    expect((await rowsOf(feature.id)).slice(1)).toEqual([
      [
        'retired',
        { featureName: name, retired: false },
        { featureName: name, retired: true },
        'Replaced',
      ],
      [
        'restored',
        { featureName: name, retired: true },
        { featureName: name, retired: false },
        null,
      ],
    ]);
  });

  it('retires without a body, as the reason is optional', async () => {
    const feature = await c.addFeature(freshName());
    const header = await bearer(c.as.serverteam);
    const url = `${API}${FEATURES}/${feature.id}/retire`;
    const res = await anon(c.t).post(url).set('Authorization', header);
    expect(expectBody<CatalogServerFeatureDTO>(res, 200).retiredAt).not.toBeNull();
    expect((await rowsOf(feature.id)).at(-1)!.at(-1)).toBeNull();
  });

  it('deletes only what no value names, not even one of a retired model', async () => {
    const model = await c.addClasses('DEL**A', [25]);
    const [cls] = model.classes;
    const feature = await c.addFeature(freshName());
    const remove = () => c.as.serverteam.delete(`${FEATURES}/${feature.id}`);
    await c.save([[cls!, feature, OFF, 'TW']]);
    expect(details(await refused(remove, 409, 'CATALOG_IN_USE'))).toEqual({ count: 1 });

    expectBody(await c.as.lead.post(`/catalog/models/${model.id}/retire`), 200);
    expect(await c.feature(feature.id)).toMatchObject({ modelCount: 0, deletable: false });
    await refused(remove, 409, 'CATALOG_IN_USE');
    await retire(feature.id);
    await refused(remove, 409, 'CATALOG_IN_USE');

    expectBody(await c.as.lead.post(`/catalog/models/${model.id}/restore`), 200);
    expectBody(await c.as.serverteam.post(`${FEATURES}/${feature.id}/restore`), 200);
    await c.save([[cls!, feature, CLEAR, 'TW']]);
    // An unused one goes, also when it is retired; its history stays.
    await retire(feature.id);
    expect((await remove()).status).toBe(204);
    expect(await c.feature(feature.id)).toBeUndefined();
    expect((await rowsOf(feature.id)).at(-1)).toEqual([
      'deleted',
      { featureName: feature.name, featureNameTh: null },
      null,
      null,
    ]);
  });

  it('takes two posts of one name at the same time once', async () => {
    const name = freshName();
    const post = () => c.as.serverteam.post(FEATURES, { name });
    const replies = await queued(c.t, lockFeatures, [post, post]);
    expect(replies.map((r) => r.status)).toEqual([201, 409]);
  });
});

// ---------------------------------------------------------------- use of a version

describe('an app version that server features start in', () => {
  it('is not deleted, and says which models, also retired ones', async () => {
    const v = await c.addVersion('80.1');
    const feature = await c.addFeature(freshName());
    const [a, b] = [await c.addClasses('VER**A', [25, 35]), await c.addClasses('VER**B', [25])];
    await c.save([
      [a.classes[0]!, feature, from(v)],
      [a.classes[1]!, feature, from(v), 'TW'],
      [b.classes[0]!, feature, from(v)],
    ]);
    expectBody(await c.as.lead.post(`/catalog/models/${b.id}/retire`), 200);
    expect(await c.version(v.id)).toMatchObject({
      serverModels: 1,
      plannedModels: 0,
      supportedModels: 0,
      used: true,
    });
    // Planned for it too: that model counts once.
    await c.plan([a.id], 'planned', v.id);
    const res = await refused(
      () => c.as.lead.delete(`/app-versions/${v.id}`),
      409,
      'CATALOG_IN_USE',
    );
    const one = { id: a.id, code: a.code, retired: false };
    expect(details(res)).toEqual({
      count: 2,
      models: [one],
      serverModels: [one, { id: b.id, code: b.code, retired: true }],
      releases: 0,
    });
    expect((res.body as { error: { message: string } }).error.message).toContain(
      'the server features of 2 model(s)',
    );
  });

  it('may be renamed, released, retired and lose its release date; the values follow', async () => {
    const v = await c.addVersion('80.2');
    const feature = await c.addFeature(freshName());
    const model = await c.addClasses('VER**C', [25]);
    await c.save([[model.classes[0]!, feature, from(v)]]);
    const change = async (body: object) =>
      expectBody<AppVersionDTO>(
        await c.as.lead.patch(`/app-versions/${v.id}`, {
          ...body,
          updatedAt: (await c.version(v.id)).updatedAt,
        }),
        200,
      );
    const version = async () => (await c.valuesOf(model.id))[0]!.version;
    await change({ releasedOn: PAST });
    expect(await version()).toMatchObject({ name: '80.2', releasedOn: PAST });
    await change({ releasedOn: null, name: '80.3' });
    expect(await version()).toMatchObject({ name: '80.3', releasedOn: null, retired: false });
    expectBody(await c.as.lead.post(`/app-versions/${v.id}/retire`), 200);
    expect(await version()).toMatchObject({ id: v.id, retired: true });
    // The history says what it was called then.
    const [row] = await c.history(`entityType=server_value&entityId=${feature.id}`);
    expect(row!.after!.fromVersion).toMatchObject({ id: v.id, name: '80.2' });
  });
});
