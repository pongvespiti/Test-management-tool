/** Values of server features: what a save checks and writes, its history, and saves that meet. */
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { catalogWorkbook } from '@tmt/excel/testing';
import {
  MAX_CATALOG_SERVER_CHANGES,
  serverContext,
  serverEffect,
  serverMarketValues,
  serverSummary,
  type AppVersionRefDTO,
  type CatalogServerFeatureDTO,
  type CatalogServerValueDTO,
  type ServerChangeInput,
} from '@tmt/shared';
import type { Response } from 'supertest';
import { ActivityService } from '../src/modules/activity/activity.service.js';
import { NO_ID, PAST } from './catalog-app-helpers.js';
import { catalogSnapshot, details, expectRefused, queued } from './catalog-helpers.js';
import { answerAll, importsAs } from './catalog-import-helpers.js';
import {
  CLEAR,
  EVERY,
  FEATURES,
  from,
  OFF,
  setupServerCatalog,
  VALUES,
  type ServerCatalog,
  type ServerClass,
  type ServerModel,
  type Wanted,
} from './catalog-server-helpers.js';
import { errorCode, expectBody } from './helpers.js';

let c: ServerCatalog;
let feature: CatalogServerFeatureDTO;
let other: CatalogServerFeatureDTO;

beforeAll(async () => {
  c = await setupServerCatalog();
  feature = await c.addFeature('Air card');
  other = await c.addFeature('Energy monitoring');
});
afterAll(() => c.t.close());

const refused = (write: Parameters<typeof expectRefused>[1], status: number, code: string) =>
  expectRefused(c.t, write, status, code);
const put = (body: object) => c.as.serverteam.put(VALUES, body);

let modelNo = 0;
const addModel = (sizes: number[], markets?: string[]) =>
  c.addClasses(`V${modelNo++}A**Z`, sizes, markets);

const short = (values: CatalogServerValueDTO[]) =>
  values.map((v) => [v.classId, v.featureId, v.market, v.enabled, v.version?.name ?? null]);

const historyOf = async (model: ServerModel) =>
  (await c.history(`modelId=${model.id}`)).filter((r) => r.entityType === 'server_value');

const stateOf = async (model: ServerModel) => {
  const detail = await c.model(model.id);
  const versions = await c.versions();
  return serverSummary(detail, feature.id, await c.valuesOf(model.id), serverContext(versions))
    .state;
};

type Sql = { $executeRaw: (sql: TemplateStringsArray) => Promise<unknown> };
const lockFeatures = (tx: Sql) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_server_features'))`;
const lockVersions = (tx: Sql) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_app_versions'))`;

describe('a save', () => {
  it('writes values of classes and markets as one operation, with copies and a reason', async () => {
    const v = await c.addVersion('1.1.8');
    const model = await addModel([25, 35]);
    const [a, b] = model.classes as [ServerModel['classes'][0], ServerModel['classes'][0]];
    expect(await c.valuesOf(model.id)).toEqual([]);
    const answer = await c.save(
      [
        [a, feature, from(v)],
        [b, feature, EVERY],
        [b, feature, OFF, 'tw'],
      ],
      ' Asked by the lab ',
    );
    expect(short(answer)).toEqual([
      [a.id, feature.id, '', true, '1.1.8'],
      [b.id, feature.id, '', true, null],
      [b.id, feature.id, 'TW', false, null],
    ]);
    expect(answer[0]).toMatchObject({
      version: { id: v.id, releasedOn: null, retired: false },
      updatedBy: { username: 'serverteam' },
    });
    expect(await c.valuesOf(model.id)).toEqual(answer);

    const rows = await historyOf(model);
    expect(new Set(rows.map((r) => r.operationId)).size).toBe(1);
    expect(
      rows
        .toReversed()
        .map((r) => [r.action, r.entityId, r.classId, r.size, r.modelCode, r.reason, r.before]),
    ).toEqual(
      [a, b, b].map((cls) => [
        'created',
        feature.id,
        cls.id,
        cls.size,
        model.code,
        'Asked by the lab',
        null,
      ]),
    );
    expect(rows.at(-1)!.after).toEqual({
      featureName: 'Air card',
      size: 25,
      market: '',
      enabled: true,
      fromVersion: { id: v.id, name: '1.1.8', sortKey: '0001.0001.0008.0000' },
    });
    const log = await c.t.prisma.db.activityLog.findMany({
      where: { entityType: 'catalog_server_value' },
      orderBy: { id: 'desc' },
      take: 1,
    });
    expect(log).toMatchObject([{ summary: `Changed Air card of ${model.code}` }]);
  });

  it('leaves a value alone that is the wanted one', async () => {
    const model = await addModel([25, 35]);
    const [a, b] = model.classes;
    const [stored] = await c.save([[a!, feature, OFF]]);
    await c.save([
      [a!, feature, OFF],
      [b!, feature, OFF],
    ]);
    expect((await historyOf(model)).map((r) => r.classId)).toEqual([b!.id, a!.id]);
    expect((await c.valuesOf(model.id))[0]).toEqual(stored);

    const before = await catalogSnapshot(c.t);
    await c.save([
      [a!, feature, OFF],
      [b!, feature, CLEAR, 'TW'],
    ]);
    expect(await catalogSnapshot(c.t)).toEqual(before);
  });

  it('sets all 8 classes with one operation id and keeps the exceptions', async () => {
    const v = await c.addVersion('2.0', { releasedOn: PAST });
    const model = await addModel([18, 20, 22, 25, 35, 50, 60, 71]);
    await c.save([[model.classes[2]!, feature, OFF, 'TW']]);
    await c.save(model.classes.map((cls): Wanted => [cls, feature, from(v)]));
    const values = await c.valuesOf(model.id);
    expect(values.filter((x) => x.market === '')).toHaveLength(8);
    expect(values.filter((x) => x.market === 'TW')).toMatchObject([{ enabled: false }]);
    const rows = await historyOf(model);
    expect(new Set(rows.slice(0, 8).map((r) => r.operationId)).size).toBe(1);
    expect(rows).toHaveLength(9);
  });

  it('clears a value: Not recorded again, and a market follows all markets again', async () => {
    const v = await c.addVersion('2.1', { releasedOn: PAST });
    const model = await addModel([25]);
    const [cls] = model.classes;
    await c.save([
      [cls!, feature, from(v)],
      [cls!, feature, OFF, 'TW'],
    ]);
    expect(await stateOf(model)).toMatchObject({ kind: 'some_markets', only: ['TH'] });
    await c.save([[cls!, feature, CLEAR, 'TW']]);
    expect(await stateOf(model)).toMatchObject({ kind: 'on' });
    const [row] = await historyOf(model);
    expect(row).toMatchObject({
      action: 'deleted',
      before: { market: 'TW', enabled: false },
      after: null,
      size: 25,
    });
    await c.save([[cls!, feature, CLEAR]]);
    expect(await c.valuesOf(model.id)).toEqual([]);
    expect(await stateOf(model)).toMatchObject({ kind: 'not_recorded', off: null });
  });

  it('does what serverEffect said it would, when nobody else saved meanwhile', async () => {
    const [live, later] = [
      await c.addVersion('2.2', { releasedOn: PAST }),
      await c.addVersion('2.3'),
    ];
    const model = await addModel([25, 35, 50, 60]);
    const [a, b, d, e] = model.classes as [ServerClass, ServerClass, ServerClass, ServerClass];
    await c.save([
      [a, feature, from(live)],
      [a, feature, OFF, 'TW'],
      [b, feature, from(live)],
      [b, feature, OFF, 'TW'],
      [d, feature, OFF],
    ]);
    const wanted: Wanted[] = [
      [a, feature, from(later)],
      [a, feature, OFF, 'TW'],
      [b, feature, CLEAR, 'TW'],
      [d, feature, CLEAR],
      [e, feature, EVERY],
      [e, feature, from(later), 'TW'],
    ];
    const body = (await c.body(wanted)) as { changes: ServerChangeInput[] };
    // The list of models, as AC models and Function support have it.
    const listed = (await c.models()).find((m) => m.id === model.id)!;
    const versions = (await c.versions()).map(
      ({ id, name, targetOn, releasedOn, retired }): AppVersionRefDTO => ({
        id,
        name,
        targetOn,
        releasedOn,
        retired,
      }),
    );
    const context = serverContext(versions);
    const before = await c.valuesOf(model.id);
    const effect = serverEffect(listed, feature.id, before, body.changes, versions, context);
    expectBody(await put(body), 200);
    const after = await c.valuesOf(model.id);
    expect(serverSummary(listed, feature.id, before, context)).toEqual(effect.before);
    expect(serverSummary(listed, feature.id, after, context)).toEqual(effect.after);
    expect(serverMarketValues(listed, feature.id, after, context)).toEqual(effect.markets);
    expect(effect.changes).toHaveLength(5);
    expect(effect.after).not.toEqual(effect.before);
    expect(
      (await historyOf(model))
        .slice(0, 5)
        .map((r) => r.action)
        .toSorted(),
    ).toEqual(['created', 'created', 'deleted', 'deleted', 'updated']);
  });

  it('answers with every feature in use of the classes named', async () => {
    const model = await addModel([25, 35]);
    const [a, b] = model.classes;
    await c.save([
      [a!, other, OFF],
      [b!, other, OFF],
    ]);
    expect(short(await c.save([[a!, feature, OFF]]))).toEqual([
      [a!.id, feature.id, '', false, null],
      [a!.id, other.id, '', false, null],
    ]);
  });

  it('that fails at the end changes nothing', async () => {
    const model = await addModel([25]);
    const body = await c.body([[model.classes[0]!, feature, OFF]]);
    const log = jest
      .spyOn(c.t.app.get(ActivityService), 'log')
      .mockRejectedValueOnce(new Error('disk full'));
    await refused(() => put(body), 500, 'INTERNAL_ERROR');
    log.mockRestore();
  });

  it('takes as many changes as /options says, in one request', async () => {
    const { db } = c.t.prisma;
    const model = await addModel([]);
    // Classes made directly: more than the catalog would ever have.
    await db.catalogSize.createMany({
      data: Array.from({ length: 2500 }, (_, i) => ({ size: 1000 + i })),
    });
    const sizes = await db.catalogSize.findMany({ where: { size: { gte: 1000 } } });
    const classes = await db.catalogClass.createManyAndReturn({
      data: sizes.map(({ id, size }) => ({
        modelId: model.id,
        sizeId: id,
        code: `V${size}`,
        codeKey: `V${size}-BIG`,
      })),
    });
    const change = (classId: number, featureId: number) => ({
      classId,
      featureId,
      market: '',
      updatedAt: null,
      value: EVERY,
    });
    const changes = [feature.id, other.id].flatMap((id) => classes.map((k) => change(k.id, id)));
    expect(changes).toHaveLength(MAX_CATALOG_SERVER_CHANGES);
    await refused(
      () => put({ changes: [...changes, change(NO_ID, feature.id)] }),
      400,
      'VALIDATION_ERROR',
    );
    const saved = expectBody<CatalogServerValueDTO[]>(await put({ changes }), 200);
    expect(saved).toHaveLength(5000);
    // All stale now: the answer names each of them.
    const stale = await refused(() => put({ changes }), 409, 'CATALOG_CHANGED');
    expect(details(stale)!.serverValues).toHaveLength(5000);
    await db.catalogClass.deleteMany({ where: { modelId: model.id } });
  }, 120_000);
});

describe('what a save refuses', () => {
  let model: ServerModel;
  beforeAll(async () => {
    model = await addModel([25, 35]);
  });

  it('a body that is not complete', async () => {
    const [cls] = model.classes;
    const good = { classId: cls!.id, featureId: feature.id, market: '', updatedAt: null };
    const bad = [
      { ...good, value: { state: 'on' } },
      { ...good, value: { state: 'not_recorded' } },
      { classId: cls!.id, featureId: feature.id, market: '', value: OFF },
      { ...good, market: 'T-H', value: OFF },
    ];
    for (const change of bad) {
      await refused(() => put({ changes: [change] }), 400, 'VALIDATION_ERROR');
    }
    const twice = ['tw', 'TW'].map((market) => ({ ...good, market, value: OFF }));
    await refused(() => put({ changes: twice }), 400, 'VALIDATION_ERROR');
    await refused(() => put({ changes: [] }), 400, 'VALIDATION_ERROR');
  });

  it('what does not exist, by name, before anything else', async () => {
    const [a, b] = model.classes as [ServerModel['classes'][0], ServerModel['classes'][0]];
    const gone = (id: number) => ({ id, code: '', size: 0 });
    await c.save([[a, feature, OFF]]);
    const stale: Wanted = [a, feature, EVERY];
    const body = (await c.body([
      stale,
      [gone(NO_ID), feature, OFF],
      [gone(NO_ID + 1), { id: NO_ID }, OFF],
      [b, feature, from({ id: NO_ID })],
    ])) as { changes: { updatedAt: string | null }[] };
    body.changes[0]!.updatedAt = null;
    const res = await refused(() => put(body), 404, 'CATALOG_CLASS_NOT_FOUND');
    expect(details(res)).toEqual({ classIds: [NO_ID, NO_ID + 1], featureIds: [NO_ID] });
    const noFeature = await c.body([[b, { id: NO_ID }, OFF]]);
    expect(
      details(await refused(() => put(noFeature), 404, 'CATALOG_SERVER_FEATURE_NOT_FOUND')),
    ).toEqual({ featureIds: [NO_ID] });
    const noVersion = { changes: [body.changes[0], body.changes[3]] };
    expect(details(await refused(() => put(noVersion), 422, 'BAD_APP_VERSION'))).toEqual({
      versionIds: [NO_ID],
    });
  });

  it('a market that the model does not have, but one left over can be removed', async () => {
    const own = await addModel([25, 35]);
    const [a, b] = own.classes;
    await c.save([
      [a!, feature, EVERY],
      [b!, feature, EVERY],
      [a!, feature, OFF, 'TW'],
    ]);
    const res = await refused(() => put({ changes: vn.changes }), 422, 'CATALOG_SERVER_MARKET');
    expect(details(res)).toEqual({ markets: [{ classId: vn.classId, market: 'VN' }] });

    const setMarkets = async (markets: string[]) =>
      expectBody(
        await c.as.lead.patch(`/catalog/models/${own.id}`, {
          markets,
          updatedAt: (await c.model(own.id)).updatedAt,
        }),
        200,
      );
    await setMarkets(['TH']);
    // It counts nowhere, but it is still there; when the market comes back it counts again.
    expect(await stateOf(own)).toMatchObject({ kind: 'on' });
    expect(await c.valuesOf(own.id)).toHaveLength(3);
    await setMarkets(['TH', 'TW']);
    expect(await stateOf(own)).toMatchObject({ kind: 'some_markets' });
    await setMarkets(['TH']);
    await refused(
      async () => put(await c.body([[a!, feature, EVERY, 'TW']])),
      422,
      'CATALOG_SERVER_MARKET',
    );
    await c.save([[a!, feature, CLEAR, 'TW']]);
    expect(await c.valuesOf(own.id)).toHaveLength(2);
  });
  let vn: { classId: number; changes: object[] };
  beforeAll(() => {
    const classId = model.classes[1]!.id;
    const value = { featureId: feature.id, updatedAt: null, value: OFF };
    vn = { classId, changes: [{ classId, market: 'VN', ...value }] };
  });

  it('a retired version that is newly chosen; one that has it keeps it', async () => {
    const v = await c.addVersion('3.0');
    const own = await addModel([25, 35]);
    const [a, b] = own.classes;
    await c.save([[a!, feature, from(v)]]);
    expectBody(await c.as.lead.post(`/app-versions/${v.id}/retire`), 200);
    await c.save([
      [a!, feature, from(v)],
      [b!, feature, OFF],
    ]);
    const res = await refused(
      async () => put(await c.body([[b!, feature, from(v)]])),
      422,
      'CATALOG_VERSION_RETIRED',
    );
    expect(details(res)).toEqual({ versionIds: [v.id] });
  });

  it('retired models, classes and features; the values come back with them', async () => {
    const own = await addModel([25, 35]);
    const [a, b] = own.classes;
    const gone = await c.addFeature('Retired one');
    await c.save([
      [a!, feature, EVERY],
      [b!, feature, EVERY],
    ]);
    const post = async (url: string) => expectBody(await c.as.lead.post(url), 200);
    const send = async (...wanted: Wanted[]) => put(await c.body(wanted));

    await post(`/catalog/classes/${a!.id}/retire`);
    expect(
      details(
        await refused(
          () => send([a!, feature, OFF], [b!, feature, OFF]),
          422,
          'CATALOG_CLASS_RETIRED',
        ),
      ),
    ).toEqual({ classIds: [a!.id] });
    await post(`/catalog/classes/${a!.id}/restore`);

    await post(`${FEATURES}/${gone.id}/retire`);
    expect(
      details(await refused(() => send([a!, gone, OFF]), 422, 'CATALOG_SERVER_FEATURE_RETIRED')),
    ).toEqual({ featureIds: [gone.id] });

    await post(`/catalog/models/${own.id}/retire`);
    expect(
      details(await refused(() => send([a!, feature, CLEAR]), 422, 'CATALOG_MODEL_RETIRED')),
    ).toEqual({ classIds: [a!.id] });
    // What changes nothing is not refused.
    expect((await send([a!, feature, EVERY])).status).toBe(200);
    await post(`/catalog/models/${own.id}/restore`);
    expect(await c.valuesOf(own.id)).toHaveLength(2);
  });
});

describe('classes and models that change', () => {
  it('a new class turns On into a part; retiring turns it back, restoring brings values', async () => {
    const model = await addModel([25, 35]);
    await c.save(model.classes.map((cls): Wanted => [cls, feature, EVERY]));
    expect(await stateOf(model)).toMatchObject({ kind: 'on' });
    const added = await c.addClass(model, 50);
    expect(await stateOf(model)).toMatchObject({ kind: 'some_classes', on: 2, total: 3 });
    await c.save([[added, feature, OFF]]);
    expectBody(await c.as.lead.post(`/catalog/classes/${added.id}/retire`), 200);
    expect(await stateOf(model)).toMatchObject({ kind: 'on' });
    expectBody(await c.as.lead.post(`/catalog/classes/${added.id}/restore`), 200);
    expect(await stateOf(model)).toMatchObject({ kind: 'some_classes', on: 2, total: 3 });
    expect(await c.valuesOf(model.id)).toHaveLength(3);
  });

  it('a class and a model take their values with them; the history keeps the size', async () => {
    const model = await addModel([25, 35]);
    const [a, b] = model.classes;
    await c.save([
      [a!, feature, OFF],
      [b!, feature, OFF],
    ]);
    expect((await c.as.lead.delete(`/catalog/classes/${a!.id}`)).status).toBe(204);
    expect(short(await c.valuesOf(model.id))).toEqual([[b!.id, feature.id, '', false, null]]);
    const rows = await historyOf(model);
    expect(rows.map((r) => r.size).toSorted()).toEqual([25, 35]);
    expect((await c.as.lead.delete(`/catalog/models/${model.id}`)).status).toBe(204);
    const left = (await c.history(`entityType=server_value&entityId=${feature.id}`)).filter(
      (r) => r.modelCode === model.code,
    );
    expect(left.map((r) => [r.modelId, r.size]).toSorted()).toEqual([
      [null, 25],
      [null, 35],
    ]);
  });

  it('a later rename of feature or model code does not change the history', async () => {
    const own = await c.addFeature('Before');
    const model = await addModel([25]);
    await c.save([[model.classes[0]!, own, OFF]]);
    expectBody(
      await c.as.serverteam.patch(`${FEATURES}/${own.id}`, {
        name: 'After',
        updatedAt: own.updatedAt,
      }),
      200,
    );
    const [row] = await historyOf(model);
    expect(row).toMatchObject({ after: { featureName: 'Before' }, modelCode: model.code });
  });
});

describe('two people', () => {
  it('the second gets 409 with who and when, also for a value that was not there', async () => {
    const model = await addModel([25, 35]);
    const [a, b] = model.classes;
    const first = await c.body([[a!, feature, OFF]]);
    const second = await c.body([
      [a!, feature, EVERY],
      [b!, feature, EVERY],
    ]);
    expectBody(await c.as.manager.put(VALUES, first), 200);
    // A third person changes another class of the feature later: that is not who changed this one.
    expectBody(await c.as.admin.put(VALUES, await c.body([[b!, feature, OFF, 'TW']])), 200);
    const res = await refused(() => put(second), 409, 'CATALOG_CHANGED');
    const [stored] = await c.valuesOf(model.id);
    const at = stored!.updatedAt;
    const { changedAt, changedBy, serverValues } = details(res) as {
      changedAt: string;
      changedBy: object;
      serverValues: { changedAt: string }[];
    };
    expect(serverValues).toEqual([
      {
        classId: a!.id,
        classCode: a!.code,
        featureId: feature.id,
        featureName: 'Air card',
        market: '',
        value: stored,
        changedBy: expect.objectContaining({ username: 'manager' }),
        changedAt: expect.any(String),
      },
    ]);
    expect(Math.abs(Date.parse(changedAt) - Date.parse(at))).toBeLessThan(5000);
    expect(changedBy).toMatchObject({ username: 'manager' });
  });

  it('says who cleared a value, also of one market', async () => {
    const model = await addModel([25]);
    const [cls] = model.classes;
    await c.save([
      [cls!, feature, EVERY],
      [cls!, feature, OFF, 'TW'],
    ]);
    const mine = await c.body([[cls!, feature, EVERY, 'TW']]);
    expectBody(await c.as.lead.put(VALUES, await c.body([[cls!, feature, CLEAR, 'TW']])), 200);
    await c.save([[cls!, feature, OFF]]);
    const res = await refused(() => put(mine), 409, 'CATALOG_CHANGED');
    expect(details(res)).toMatchObject({
      serverValues: [{ market: 'TW', value: null, changedBy: { username: 'lead' } }],
    });
  });

  it('one stale value of many saves nothing, then "keep mine" saves', async () => {
    const model = await addModel([25, 35, 50]);
    const wanted = model.classes.map((cls): Wanted => [cls, feature, EVERY]);
    const body = await c.body(wanted);
    await c.save([[model.classes[1]!, feature, OFF]]);
    await refused(() => put(body), 409, 'CATALOG_CHANGED');
    expect(await c.save(wanted)).toHaveLength(3);
  });

  it('two saves of one value at the same time: the first one wins', async () => {
    const model = await addModel([25]);
    const body = await c.body([[model.classes[0]!, feature, OFF]]);
    const replies = await queued(c.t, lockFeatures, [() => put(body), () => put(body)]);
    expect(replies.map((r) => r.status)).toEqual([200, 409]);
  });
});

describe('a save while something it names goes away', () => {
  let model: ServerModel;
  beforeAll(async () => {
    model = await addModel([25]);
  });
  /** Both orders: what happens to the save, and to the other request. */
  const both = async (
    hold: (tx: Sql) => Promise<unknown>,
    save: () => PromiseLike<Response>,
    remove: () => PromiseLike<Response>,
    saveFirst: boolean,
  ) => {
    const sends = saveFirst ? [save, remove] : [remove, save];
    const replies = await queued(c.t, hold, sends);
    return replies.map((r) => [r.status, errorCode(r)]);
  };

  it.each([
    [
      'retire',
      true,
      [
        [200, undefined],
        [200, undefined],
      ],
    ],
    [
      'retire',
      false,
      [
        [200, undefined],
        [422, 'CATALOG_SERVER_FEATURE_RETIRED'],
      ],
    ],
    [
      'delete',
      true,
      [
        [200, undefined],
        [409, 'CATALOG_IN_USE'],
      ],
    ],
    [
      'delete',
      false,
      [
        [204, undefined],
        [404, 'CATALOG_SERVER_FEATURE_NOT_FOUND'],
      ],
    ],
  ] as const)('feature: %s, save first: %s', async (how, saveFirst, expected) => {
    const own = await c.addFeature(`Race ${how} ${saveFirst}`);
    const body = await c.body([[model.classes[0]!, own, OFF]]);
    const url = `${FEATURES}/${own.id}`;
    const remove = () =>
      how === 'delete' ? c.as.lead.delete(url) : c.as.lead.post(`${url}/retire`);
    expect(await both(lockFeatures, () => put(body), remove, saveFirst)).toEqual(expected);
  });

  it.each([
    [
      'retire',
      true,
      [
        [200, undefined],
        [200, undefined],
      ],
    ],
    [
      'retire',
      false,
      [
        [200, undefined],
        [422, 'CATALOG_VERSION_RETIRED'],
      ],
    ],
    [
      'delete',
      true,
      [
        [200, undefined],
        [409, 'CATALOG_IN_USE'],
      ],
    ],
    [
      'delete',
      false,
      [
        [204, undefined],
        [422, 'BAD_APP_VERSION'],
      ],
    ],
  ] as const)('version: %s, save first: %s', async (how, saveFirst, expected) => {
    const v = await c.addVersion(`70.${how === 'delete' ? 1 : 2}.${saveFirst ? 1 : 2}`);
    const body = await c.body([[model.classes[0]!, feature, from(v)]]);
    const url = `/app-versions/${v.id}`;
    const remove = () =>
      how === 'delete' ? c.as.lead.delete(url) : c.as.lead.post(`${url}/retire`);
    expect(await both(lockVersions, () => put(body), remove, saveFirst)).toEqual(expected);
  });

  it.each([
    [
      'retire',
      true,
      [
        [200, undefined],
        [200, undefined],
      ],
    ],
    [
      'retire',
      false,
      [
        [200, undefined],
        [422, 'CATALOG_CLASS_RETIRED'],
      ],
    ],
    [
      'delete',
      true,
      [
        [200, undefined],
        [204, undefined],
      ],
    ],
    [
      'delete',
      false,
      [
        [204, undefined],
        [404, 'CATALOG_CLASS_NOT_FOUND'],
      ],
    ],
  ] as const)('class: %s, save first: %s', async (how, saveFirst, expected) => {
    const own = await addModel([25, 35]);
    const [cls] = own.classes;
    const body = await c.body([[cls!, feature, OFF]]);
    const url = `/catalog/classes/${cls!.id}`;
    const remove = () =>
      how === 'delete' ? c.as.lead.delete(url) : c.as.lead.post(`${url}/retire`);
    const hold = (tx: Sql) => tx.$executeRaw`SELECT id FROM catalog_models ORDER BY id FOR UPDATE`;
    expect(await both(hold, () => put(body), remove, saveFirst)).toEqual(expected);
  });
});

describe('other work that is open meanwhile', () => {
  it('"Edit details" of the model and of a class still saves', async () => {
    const model = await addModel([25]);
    const [cls] = model.classes;
    const open = await c.model(model.id);
    await c.save([[cls!, feature, EVERY]]);
    expectBody(
      await c.as.lead.patch(`/catalog/models/${model.id}`, {
        gen: 'G2',
        updatedAt: open.updatedAt,
      }),
      200,
    );
    expectBody(
      await c.as.lead.patch(`/catalog/classes/${cls!.id}`, {
        marketStatus: 'new',
        updatedAt: open.classes[0]!.updatedAt,
      }),
      200,
    );
  });

  it('an open import preview can still be confirmed', async () => {
    const model = await addModel([25]);
    const imports = importsAs(c.t, c.as.lead);
    const file = await catalogWorkbook({ models: [{ code: 'IMP**A' }] });
    const preview = await imports.preview(file);
    await c.save([[model.classes[0]!, feature, EVERY]]);
    await c.addFeature('Added meanwhile');
    const res = await imports.confirmRequest(file, preview.fingerprint, answerAll()(preview));
    expect([res.status, errorCode(res)]).toEqual([201, undefined]);
  });
});
