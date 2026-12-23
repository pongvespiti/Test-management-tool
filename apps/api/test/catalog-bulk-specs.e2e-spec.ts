/**
 * The spec of several models in one save (`PUT /catalog/specs`): all cells or none, conflicts,
 * rights, one history operation with the reason, retired records and the limit.
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import {
  MAX_CATALOG_BULK_SPEC_CHANGES,
  type CatalogBulkSpecResultDTO,
  type CatalogControlPath,
  type CatalogFunctionDTO,
  type CatalogHistoryEntryDTO,
  type CatalogModelDetailDTO,
  type CatalogSpecValue,
} from '@tmt/shared';
import { details, expectRefused, statuses } from './catalog-helpers.js';
import {
  createProject,
  createTestApp,
  createUser,
  errorCode,
  expectBody,
  login,
  type Client,
  type TestApp,
} from './helpers.js';

const NO_ID = 2_000_000_000;

let t: TestApp;
let lead: Client;
let manager: Client;
let tester: Client;
let viewer: Client;
let technician: Client;

beforeAll(async () => {
  t = await createTestApp();
  const id = async (name: string, opts = {}) => (await createUser(t.prisma, name, opts)).id;
  await createProject(t.prisma, 'BLK', [
    { userId: await id('lead'), role: 'lead' },
    { userId: await id('manager'), role: 'manager' },
    { userId: await id('tester'), role: 'tester' },
    { userId: await id('viewer'), role: 'viewer' },
    { userId: await id('technician', { isTechnician: true }), role: 'lead' },
  ]);
  lead = await login(t, 'lead');
  manager = await login(t, 'manager');
  tester = await login(t, 'tester');
  viewer = await login(t, 'viewer');
  technician = await login(t, 'technician');
});
afterAll(() => t.close());

// ---------------------------------------------------------------- helpers

let no = 0;
const unique = (stem: string) =>
  `${stem}${String.fromCharCode(65 + Math.floor(no / 26), 65 + (no++ % 26))}`;

const addFunction = async (name = unique('F ')) =>
  expectBody<CatalogFunctionDTO>(
    await lead.post('/catalog/functions', { groupName: 'Bulk', name }),
    201,
  );

const addModel = async () =>
  expectBody<CatalogModelDetailDTO>(
    await lead.post('/catalog/models', {
      code: `${unique('ACU')}**X`,
      markets: ['TH'],
      marketStatus: 'current',
      gen: 'G1',
      sizeIds: [],
    }),
    201,
  );

const cell = (
  model: { id: number },
  fn: { id: number },
  value: CatalogSpecValue,
  seen: CatalogSpecValue = 'unknown',
  controlPath: CatalogControlPath = 'app',
) => ({ modelId: model.id, functionId: fn.id, controlPath, value, seen });

type Cells = ReturnType<typeof cell>[];
const save = (changes: Cells, reason?: string, as: Client = lead) =>
  as.put('/catalog/specs', { changes, ...(reason !== undefined && { reason }) });
const saved = async (changes: Cells, reason?: string) =>
  expectBody<CatalogBulkSpecResultDTO>(await save(changes, reason), 200);

const stored = async (...models: { id: number }[]) =>
  (
    await t.prisma.db.catalogSpec.findMany({
      where: { modelId: { in: models.map((m) => m.id) } },
      orderBy: [{ modelId: 'asc' }, { functionId: 'asc' }, { controlPath: 'asc' }],
    })
  ).map((s) => `${s.modelId} ${s.functionId} ${s.controlPath} ${s.value}`);

const specHistory = async (modelId: number) =>
  expectBody<CatalogHistoryEntryDTO[]>(
    await lead.get(`/catalog/history?modelId=${modelId}&entityType=spec`),
    200,
  );

// ---------------------------------------------------------------- tests

describe('spec of several models', () => {
  it('saves all models as one operation, with the reason in the history of each', async () => {
    const [eco, fan, a, b, c] = [
      await addFunction(),
      await addFunction(),
      await addModel(),
      await addModel(),
      await addModel(),
    ];
    await saved([cell(a, eco, 'read_write'), cell(c, eco, 'read_only')]);
    const result = await saved(
      [
        cell(b, eco, 'read_only'),
        cell(a, eco, 'read_only', 'read_write'),
        cell(a, fan, 'not_supported', 'unknown', 'remote'),
        // Already so: nothing for this model.
        cell(c, eco, 'read_only', 'read_only'),
      ],
      '  New unit software  ',
    );
    expect(result).toEqual({ models: 2, values: 3 });
    expect(await stored(a, b)).toEqual([
      `${a.id} ${eco.id} app read_only`,
      `${a.id} ${fan.id} remote not_supported`,
      `${b.id} ${eco.id} app read_only`,
    ]);

    const [newestA] = await specHistory(a.id);
    const [newestB] = await specHistory(b.id);
    expect(newestA).toMatchObject({
      reason: 'New unit software',
      before: { cells: [{ value: 'read_write' }, { value: 'unknown' }] },
      after: { cells: [{ value: 'read_only' }, { value: 'not_supported' }] },
    });
    expect(newestB!.reason).toBe('New unit software');
    expect(newestB!.operationId).toBe(newestA!.operationId);
    expect(await specHistory(c.id)).toHaveLength(1);
    expect(
      await t.prisma.db.activityLog.findMany({
        where: { data: { path: ['operationId'], equals: newestA!.operationId } },
      }),
    ).toMatchObject([{ summary: 'Changed the spec of 2 models' }]);

    // Back to "not known", without a reason.
    await saved([cell(b, eco, 'unknown', 'read_only')]);
    expect((await specHistory(b.id))[0]!.reason).toBeNull();
  });

  it('writes nothing when cells of two models changed, and names each', async () => {
    const [fn, a, b, c] = [
      await addFunction(),
      await addModel(),
      await addModel(),
      await addModel(),
    ];
    await saved([cell(a, fn, 'read_write')]);
    expectBody(await save([cell(b, fn, 'read_only')], undefined, manager), 200);
    const res = await expectRefused(
      t,
      () => save([cell(c, fn, 'read_only'), cell(b, fn, 'read_write'), cell(a, fn, 'read_only')]),
      409,
      'CATALOG_CHANGED',
    );
    const at = expect.any(String);
    expect(details(res)).toEqual({
      changedBy: expect.objectContaining({ username: 'manager' }),
      changedAt: at,
      modelCells: [
        {
          modelId: a.id,
          modelCode: a.code,
          functionId: fn.id,
          controlPath: 'app',
          value: 'read_write',
          changedBy: expect.objectContaining({ username: 'lead' }),
          changedAt: at,
        },
        {
          modelId: b.id,
          modelCode: b.code,
          functionId: fn.id,
          controlPath: 'app',
          value: 'read_only',
          changedBy: expect.objectContaining({ username: 'manager' }),
          changedAt: at,
        },
      ],
    });
  });

  it('lets one of two saves in the other order win', async () => {
    const [fn, a, b] = [await addFunction(), await addModel(), await addModel()];
    const replies = await Promise.all([
      save([cell(a, fn, 'read_write'), cell(b, fn, 'read_write')]),
      save([cell(b, fn, 'read_only'), cell(a, fn, 'read_only')]),
    ]);
    expect(statuses(...replies)).toEqual([200, 409]);
    expect(await specHistory(a.id)).toHaveLength(1);
  });

  it('is for people who edit the catalog', async () => {
    const [fn, a] = [await addFunction(), await addModel()];
    const changes = [cell(a, fn, 'read_write')];
    for (const as of [viewer, tester]) {
      await expectRefused(t, () => save(changes, '', as), 403, 'FORBIDDEN');
    }
    await expectRefused(t, () => save(changes, '', technician), 403, 'TECHNICIAN_NOT_ALLOWED');
    expectBody(await save(changes, '', manager), 200);
  });

  it('refuses retired and missing models and functions, and saves nothing else', async () => {
    const [fn, gone, a, old] = [
      await addFunction(),
      await addFunction(),
      await addModel(),
      await addModel(),
    ];
    expectBody(await lead.post(`/catalog/models/${old.id}/retire`), 200);
    expectBody(await lead.post(`/catalog/functions/${gone.id}/retire`), 200);
    const good = cell(a, fn, 'read_write');
    for (const [bad, status, code] of [
      [cell(old, fn, 'read_write'), 422, 'CATALOG_MODEL_RETIRED'],
      [cell({ id: NO_ID }, fn, 'read_write'), 404, 'CATALOG_MODEL_NOT_FOUND'],
      [cell(a, gone, 'read_write'), 422, 'CATALOG_FUNCTION_RETIRED'],
      [cell(a, { id: NO_ID }, 'read_write'), 422, 'BAD_CATALOG_FUNCTION'],
    ] as const) {
      await expectRefused(t, () => save([good, bad]), status, code);
    }
  });

  it('refuses bad input and more cells than the limit', async () => {
    const [fn, a] = [await addFunction(), await addModel()];
    const one = cell(a, fn, 'read_write');
    /** The longest a change can be in JSON: the body must still pass the parser. */
    const longest = (count: number) =>
      Array.from({ length: count }, (_, i) =>
        cell({ id: NO_ID - i }, { id: NO_ID }, 'not_supported', 'not_supported', 'remote'),
      );
    for (const [changes, reason] of [
      [[], ''],
      [[one, one], ''],
      [[one], 'x'.repeat(501)],
      [longest(MAX_CATALOG_BULK_SPEC_CHANGES + 1), ''],
    ] as const) {
      const res = await save([...changes], reason);
      expect([res.status, errorCode(res)]).toEqual([400, 'VALIDATION_ERROR']);
    }
    await expectRefused(
      t,
      () => save(longest(MAX_CATALOG_BULK_SPEC_CHANGES), 'x'.repeat(500)),
      404,
      'CATALOG_MODEL_NOT_FOUND',
    );
  });

  it('saves as many cells as the limit', async () => {
    const functions: CatalogFunctionDTO[] = [];
    for (let i = 0; i < 100; i++) functions.push(await addFunction());
    const models: CatalogModelDetailDTO[] = [];
    for (let i = 0; i < 50; i++) models.push(await addModel());
    const all = (value: CatalogSpecValue, seen: CatalogSpecValue) =>
      models.flatMap((m) =>
        functions.flatMap((f) =>
          (['app', 'remote'] as const).map((path) => cell(m, f, value, seen, path)),
        ),
      );
    const full = { models: 50, values: MAX_CATALOG_BULK_SPEC_CHANGES };
    expect(await saved(all('read_write', 'unknown'))).toEqual(full);
    expect(await saved(all('read_only', 'read_write'), 'All again')).toEqual(full);
    const res = await save(all('read_write', 'unknown'));
    expect(res.status).toBe(409);
    expect(details(res)!.modelCells).toHaveLength(MAX_CATALOG_BULK_SPEC_CHANGES);
  }, 120_000);
});
