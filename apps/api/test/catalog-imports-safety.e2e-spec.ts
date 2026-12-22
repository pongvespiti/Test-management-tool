/**
 * What keeps an import whole: the fingerprint compared under the lock, two confirms at once, a
 * failure in the middle, and a large file inside the time of the transaction.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import {
  CATALOG_SHEET_MODELS,
  type CatalogSheetGroup,
  type CatalogSheetMarks,
} from '@tmt/excel/testing';
import type {
  CatalogFunctionDTO,
  CatalogImportPreviewDTO,
  CatalogMergePreviewDTO,
  CatalogModelDetailDTO,
} from '@tmt/shared';
import {
  catalogSnapshot,
  details,
  expectRefused,
  statuses,
  waitForBlocked,
} from './catalog-helpers.js';
import {
  answerAll,
  emptyCatalog,
  importsAs,
  leaveOut,
  newsOf,
  NOTHING,
  workbook,
  type Decisions,
  type Imports,
} from './catalog-import-helpers.js';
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

let t: TestApp;
let lead: Client;
let manager: Client;
let imports: Imports;
/** The three models of the generator, imported before each test. */
let first: Buffer;
/** A change of nearly everything: a new model, a new code, a new set, a correction, new marks. */
let second: Buffer;
let missing: Decisions['missing'];

const [ACU, ACK, ACW] = CATALOG_SHEET_MODELS as [
  (typeof CATALOG_SHEET_MODELS)[number],
  (typeof CATALOG_SHEET_MODELS)[number],
  (typeof CATALOG_SHEET_MODELS)[number],
];

beforeAll(async () => {
  t = await createTestApp();
  const leadId = (await createUser(t.prisma, 'lead')).id;
  const managerId = (await createUser(t.prisma, 'manager')).id;
  await createProject(t.prisma, 'IMS', [
    { userId: leadId, role: 'lead' },
    { userId: managerId, role: 'manager' },
  ]);
  lead = await login(t, 'lead');
  manager = await login(t, 'manager');
  imports = importsAs(t, lead);
  first = await workbook([ACU, ACK, ACW]);
  second = await workbook(
    [
      { ...ACU, sw: 'SW-4121', gen: 'Gen 5', app: { Cool: 'X', Boost: 'O' } },
      { ...ACK, sw: 'SW-4131' },
      { ...ACW, code: 'ACV**H', sw: 'SW-4191' },
      { ...ACU, code: 'ACN**X', sw: 'SW-4200' },
    ],
    { groups: [{ group: 'Mode', functions: ['Cool', 'Dry', 'Boost'] }] },
  );
});
afterAll(() => t.close());

const fill = (code: string, size: number) =>
  ({ code, action: 'fill', size, addSize: true }) as const;

beforeEach(async () => {
  await emptyCatalog(t);
  await imports.run(first, answerAll([fill('ACU**X', 25), fill('ACK**D', 25), fill('ACW**H', 35)]));
  const { id } = await imports.modelByCode('ACW**H');
  missing = [{ modelId: id, action: 'rename', code: 'ACV**H' }];
});

const secondAnswers = (p: CatalogImportPreviewDTO): Decisions => ({
  ...answerAll([
    { code: 'ACU**X', action: 'new_set', validFrom: '2026-12-01' },
    { code: 'ACK**D', action: 'correct', reason: 'Typing mistake' },
    { code: 'ACV**H', action: 'new_set', validFrom: '2026-12-02' },
    fill('ACN**X', 50),
  ])(p),
  missing,
});

/** A preview of `second` with every answer, ready to confirm. */
async function ready() {
  const { fingerprint, ...p } = await imports.preview(second);
  const decisions = secondAnswers({ fingerprint, ...p });
  expect((await imports.preview(second, decisions)).problems).toEqual([]);
  return { fingerprint, confirm: () => imports.confirmRequest(second, fingerprint, decisions) };
}

describe('a change between preview and confirm', () => {
  const sizeId = async () =>
    (await t.prisma.db.catalogSize.findUniqueOrThrow({ where: { size: 35 } })).id;
  const model = (code = 'ACU**X') => imports.modelByCode(code);
  const functionNamed = async (name: string) =>
    expectBody<CatalogFunctionDTO[]>(await lead.get('/catalog/functions'), 200).find(
      (f) => f.name === name,
    )!;

  it.each<[string, () => Promise<{ status: number }>]>([
    [
      'of a model',
      async () => {
        const { id, updatedAt } = await model();
        return manager.patch(`/catalog/models/${id}`, { updatedAt, gen: 'Gen 9' });
      },
    ],
    ['of the size list', () => manager.post('/catalog/sizes', { size: 71 }).then((r) => r)],
    ['of a size', async () => manager.post(`/catalog/sizes/${await sizeId()}/retire`)],
    [
      'of the functions',
      () => manager.post('/catalog/functions', { groupName: 'Mode', name: 'Heat' }).then((r) => r),
    ],
    [
      'of the name of a function',
      async () => {
        const { id, updatedAt } = await functionNamed('Cool');
        return manager.patch(`/catalog/functions/${id}`, { updatedAt, name: 'Cooling' });
      },
    ],
    [
      'by a merge of functions',
      async () => {
        const [into, from] = [await functionNamed('Turbo'), await functionNamed('Dry')];
        const url = `/catalog/functions/${into.id}`;
        const { conflicts } = expectBody<CatalogMergePreviewDTO>(
          await manager.get(`${url}/merge-preview?from=${from.id}`),
          200,
        );
        const choices = conflicts.map((c) => ({
          modelId: c.modelId,
          controlPath: c.controlPath,
          value: c.duplicateValue,
        }));
        return manager.post(`${url}/merge`, { fromId: from.id, choices });
      },
    ],
    [
      'of the spec',
      async () => {
        const [{ id }, fn] = [await model(), await functionNamed('Turbo')];
        const specs = await t.prisma.db.catalogSpec.findFirst({
          where: { modelId: id, functionId: fn.id, controlPath: 'app' },
        });
        const seen = specs?.value ?? 'unknown';
        const value = seen === 'read_only' ? 'read_write' : 'read_only';
        const changes = [{ functionId: fn.id, controlPath: 'app', value, seen }];
        return manager.put(`/catalog/models/${id}/specs`, { changes });
      },
    ],
    [
      'of the IDs of a class',
      async () => {
        const { id, periods } = (await model()).classes[0]!;
        return manager.post(`/catalog/classes/${id}/configurations`, {
          swIndoor: 'SW-4999',
          swOutdoor: '',
          eepromIndoor: 'EE-2214',
          eepromOutdoor: '',
          label: 'final',
          validFrom: '2026-12-01',
          currentPeriodId: periods[0]!.id,
        });
      },
    ],
    [
      'of a class',
      async () => manager.post(`/catalog/classes/${(await model()).classes[0]!.id}/retire`),
    ],
    [
      'of the reference class',
      async () => {
        const { id, updatedAt } = (await model()).classes[0]!;
        return manager.patch(`/catalog/classes/${id}`, { updatedAt, isReference: false });
      },
    ],
    [
      'by another import that only remembers its file',
      async () => {
        const other = importsAs(t, manager);
        const file = await workbook([{ ...ACU, remark: '' }, ACK, ACW]);
        const { fingerprint } = await other.preview(file);
        return other.confirmRequest(file, fingerprint);
      },
    ],
  ])('%s gives 409 and names who made it', async (_, change) => {
    const { confirm } = await ready();
    expect((await change()).status).toBeLessThan(300);
    const res = await expectRefused(t, confirm, 409, 'CATALOG_IMPORT_CHANGED');
    expect(details(res)).toMatchObject({
      changedBy: { username: 'manager' },
      changedAt: expect.any(String),
    });
  });

  it('is seen when it is still being saved, and also with a lower history id', async () => {
    const { id, code } = await model();
    const other = await model('ACK**D');
    let save!: () => void;
    const saved = new Promise<void>((done) => {
      save = done;
    });
    let changed!: () => void;
    const written = new Promise<void>((done) => {
      changed = done;
    });
    // As a PATCH that takes long: the row of the model, then its history.
    const slow = t.prisma.db.$transaction(async (tx) => {
      await tx.catalogModel.update({ where: { id }, data: { gen: 'Gen 9' } });
      await tx.catalogChange.create({
        data: {
          operationId: '7d0c3f5e-4a6b-4c8e-9b1a-2f3e4d5c6b7a',
          entityType: 'model',
          entityId: id,
          modelId: id,
          modelCode: code,
          action: 'updated',
        },
      });
      changed();
      await saved;
    });
    await written;
    // Saved later, so with a higher id, but done before the slow one and before the preview.
    expectBody(
      await lead.patch(`/catalog/models/${other.id}`, { updatedAt: other.updatedAt, gen: 'Gen 8' }),
      200,
    );
    const { confirm } = await ready();
    const res = confirm().then((r) => r);
    await waitForBlocked(t);
    save();
    await slow;
    expect([(await res).status, errorCode(await res)]).toEqual([409, 'CATALOG_IMPORT_CHANGED']);
    expect(await t.prisma.db.catalogImport.count()).toBe(1);
  });

  it('is not what another file is: nobody is named', async () => {
    const { fingerprint } = await ready();
    const other = await workbook([ACU, ACK]);
    const res = await expectRefused(
      t,
      () => imports.confirmRequest(other, fingerprint),
      409,
      'CATALOG_IMPORT_CHANGED',
    );
    expect(details(res)).toMatchObject({ changedBy: null });
  });
});

describe('two confirms at once', () => {
  it('import a file once', async () => {
    const { confirm } = await ready();
    const both = await Promise.all([confirm(), confirm()]);
    expect(statuses(...both)).toEqual([201, 409]);
    expect(await t.prisma.db.catalogImport.count()).toBe(2);
    expect(newsOf(await imports.preview(second))).toEqual(NOTHING);
  });

  it('also when nothing of the file has a history', async () => {
    await emptyCatalog(t);
    const file = await workbook([{ ...ACU, sw: undefined, eeprom: undefined }]);
    await imports.run(file, leaveOut);
    const withIds = await workbook([ACU]);
    const { fingerprint } = await imports.preview(withIds);
    const ids = [{ code: 'ACU**X', action: 'leave_out' }] as const;
    const confirm = () => imports.confirmRequest(withIds, fingerprint, { ids: [...ids] });
    const changes = await t.prisma.db.catalogChange.count();
    expect(statuses(...(await Promise.all([confirm(), confirm()])))).toEqual([201, 409]);
    expect(await t.prisma.db.catalogChange.count()).toBe(changes);
    expect(await imports.modelByCode('ACU**X')).toMatchObject({ workbookSwId: 'SW-4120' });
  });
});

describe('a failure in the middle', () => {
  /** Makes the database refuse one kind of write while `run` runs. */
  async function broken(write: string, run: () => Promise<unknown>): Promise<void> {
    const { db } = t.prisma;
    await db.$executeRawUnsafe(`
      CREATE OR REPLACE FUNCTION test_break() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN RAISE EXCEPTION 'broken on purpose'; END $$`);
    await db.$executeRawUnsafe(
      `CREATE TRIGGER test_break BEFORE ${write} FOR EACH STATEMENT EXECUTE FUNCTION test_break()`,
    );
    try {
      await run();
    } finally {
      await db.$executeRawUnsafe('DROP FUNCTION test_break() CASCADE');
    }
  }

  // In the order of the writes; the last one is the very last statement.
  it.each([
    'INSERT ON catalog_functions',
    'INSERT ON catalog_models',
    'INSERT ON catalog_classes',
    'INSERT ON catalog_class_configurations',
    'INSERT ON catalog_specs',
    'INSERT ON catalog_changes',
    'INSERT ON activity_log',
    'UPDATE ON catalog_imports',
  ])('(%s) leaves nothing behind, and the same confirm works afterwards', async (write) => {
    const { confirm } = await ready();
    const before = await catalogSnapshot(t);
    await broken(write, async () => {
      expect((await confirm()).status).toBe(500);
    });
    expect(await catalogSnapshot(t)).toEqual(before);
    expect((await confirm()).status).toBe(201);

    const now = await imports.modelByCode('ACV**H');
    expect(now.classes.map((c) => [c.code, c.periods.length])).toEqual([['ACV35H', 2]]);
    const codes = await t.prisma.db.catalogModel.findMany({ orderBy: { id: 'asc' } });
    expect(codes.map((m) => m.code)).toEqual(['ACU**X', 'ACK**D', 'ACV**H', 'ACN**X']);
    expect(newsOf(await imports.preview(second))).toEqual(NOTHING);
  });
});

describe('a large file', () => {
  const COUNT = 200;
  const GROUPS: CatalogSheetGroup[] = [
    { group: 'Mode', functions: Array.from({ length: 20 }, (_, i) => `Mode ${i + 1}`) },
    { group: 'Special', functions: Array.from({ length: 17 }, (_, i) => `Special ${i + 1}`) },
  ];
  const marks = (shift: number): CatalogSheetMarks =>
    Object.fromEntries(
      GROUPS.flatMap((g) => g.functions).map((name, i) => [
        name,
        ['O', 'X', '△'][(i + shift) % 3]!,
      ]),
    );
  /** `turn` 2: other IDs and other marks in every row. */
  const large = (turn: 1 | 2) =>
    workbook(
      Array.from({ length: COUNT }, (_, i) => ({
        ...ACU,
        code: `ACL${i + 1}**X`,
        sw: `SW-${turn}${1000 + i}`,
        eeprom: `EE-${1000 + i}`,
        app: marks(i + turn),
        remote: marks(i + turn + 1),
      })),
      { groups: GROUPS },
    );
  const codes = Array.from({ length: COUNT }, (_, i) => `ACL${i + 1}**X`);

  /** Seconds a confirm takes; other catalog writes wait that long at most. */
  const timed = async (file: Buffer, ids: Decisions['ids']): Promise<number> => {
    const p = await imports.preview(file);
    const start = performance.now();
    const res = await imports.confirmRequest(file, p.fingerprint, answerAll(ids)(p));
    expect([res.status, errorCode(res)]).toEqual([201, undefined]);
    return (performance.now() - start) / 1000;
  };

  it(`of ${COUNT} models is imported, and changed in every row, well inside the time`, async () => {
    await emptyCatalog(t);
    const created = await timed(
      await large(1),
      codes.map((code) => fill(code, 25)),
    );
    expect(await t.prisma.db.catalogSpec.count()).toBe(COUNT * 37 * 2);
    expect(await t.prisma.db.catalogClassConfiguration.count()).toBe(COUNT);
    const changed = await timed(
      await large(2),
      codes.map((code) => ({ code, action: 'new_set', validFrom: '2026-12-01' })),
    );
    expect(await t.prisma.db.catalogClassConfiguration.count()).toBe(COUNT * 2);
    const specRows = await t.prisma.db.catalogChange.count({ where: { entityType: 'spec' } });
    expect(specRows).toBe(COUNT * 2);
    const model: CatalogModelDetailDTO = await imports.modelByCode('ACL200**X');
    expect(model.classes[0]!.periods).toHaveLength(2);
    // Far below the 120 s of the transaction, also on a slow machine.
    expect(Math.max(created, changed)).toBeLessThan(30);
  }, 120_000);
});
