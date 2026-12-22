/**
 * The Excel import of AC models: preview, answers, what is written, the same file again, models
 * that a file misses, files that cannot be read, and rights. Every workbook is made up.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import { catalogWorkbook, quirkyCatalogWorkbook } from '@tmt/excel/testing';
import type {
  CatalogFunctionDTO,
  CatalogHistoryEntryDTO,
  CatalogImportDetailDTO,
  CatalogImportDTO,
  CatalogModelDetailDTO,
  CatalogModelSpecsDTO,
} from '@tmt/shared';
import { catalogSnapshot, details, expectRefused } from './catalog-helpers.js';
import {
  answerAll,
  emptyCatalog,
  IMPORTS,
  importsAs,
  leaveOut,
  newsOf,
  NOTHING,
  workbook,
  type Decisions,
  type Imports,
  type SheetModel,
} from './catalog-import-helpers.js';
import {
  createExtraTestApp,
  createProject,
  createTestApp,
  createUser,
  errorCode,
  expectBody,
  login,
  uploadAs,
  type Client,
  type TestApp,
} from './helpers.js';

const ROLES = ['lead', 'manager', 'developer', 'tester', 'viewer'] as const;

let t: TestApp;
let as: Record<(typeof ROLES)[number] | 'technician', Client>;
let lead: Client;
let imports: Imports;

beforeAll(async () => {
  t = await createTestApp();
  const members = [];
  for (const role of ROLES) members.push({ userId: (await createUser(t.prisma, role)).id, role });
  await createProject(t.prisma, 'IMP', members);
  await createUser(t.prisma, 'technician', { isTechnician: true });
  as = Object.fromEntries(
    await Promise.all([...ROLES, 'technician'].map(async (name) => [name, await login(t, name)])),
  ) as typeof as;
  lead = as.lead;
  imports = importsAs(t, lead);
});
afterAll(() => t.close());
beforeEach(() => emptyCatalog(t));

// ---------------------------------------------------------------- helpers

const ACU: SheetModel = {
  code: 'ACU**X',
  sw: 'SW-4120',
  eeprom: 'EE-2214',
  gen: 'Gen 4',
  market: 'TH',
  status: 'CUR',
  app: { Cool: 'O', Fan: '△', Eco: 'X' },
  remote: { Cool: 'O', Fan: 'O', Eco: 'O' },
};
const ACK: SheetModel = {
  ...ACU,
  code: 'ACK**D',
  sw: 'SW-4130',
  eeprom: 'EE-2230',
  status: 'NEW',
};

const fill = (code: string, size: number, addSize = true) =>
  ({ code, action: 'fill', size, addSize }) as const;

/** ACU**X with class 25 as reference class and the IDs of the file. */
const importAcu = (model: SheetModel = ACU) =>
  workbook([model]).then((file) => imports.run(file, answerAll([fill('ACU**X', 25)])));

const specOf = async (model: { id: number }, name: string, controlPath = 'app') => {
  const { functions, specs } = expectBody<CatalogModelSpecsDTO>(
    await lead.get(`/catalog/models/${model.id}/specs`),
    200,
  );
  const fn = functions.find((f) => f.name === name);
  return specs.find((s) => s.functionId === fn?.id && s.controlPath === controlPath)?.value;
};

const functions = async () =>
  expectBody<CatalogFunctionDTO[]>(await lead.get('/catalog/functions'), 200);
const functionNamed = async (name: string) => (await functions()).find((f) => f.name === name)!;

const saveSpec = async (
  model: { id: number },
  name: string,
  value: string,
  seen: string,
  controlPath = 'app',
) => {
  const { id: functionId } = await functionNamed(name);
  const changes = [{ functionId, controlPath, value, seen }];
  expectBody(await lead.put(`/catalog/models/${model.id}/specs`, { changes }), 200);
};

const patchModel = async (code: string, body: object) => {
  const { id, updatedAt } = await imports.modelByCode(code);
  return expectBody<CatalogModelDetailDTO>(
    await lead.patch(`/catalog/models/${id}`, { updatedAt, ...body }),
    200,
  );
};

const history = async (query: string) =>
  expectBody<CatalogHistoryEntryDTO[]>(await lead.get(`/catalog/history?${query}`), 200);

const currentSet = ({ classes }: CatalogModelDetailDTO, size: number) =>
  classes.find((c) => c.size === size)?.periods.find((p) => p.validTo === null);

/** The same file changes nothing, asks nothing and leaves no history; the import is listed. */
async function expectNothingNew(file: Buffer): Promise<void> {
  expect(newsOf(await imports.preview(file))).toEqual(NOTHING);
  const { imports: before, activity, ...rest } = await catalogSnapshot(t);
  const done = await imports.run(file);
  expect(done).toMatchObject({ changes: [], choiceCount: 0, stats: { added: 0, changed: 0 } });
  const { imports: after, activity: lines, ...now } = await catalogSnapshot(t);
  expect(now).toEqual(rest);
  expect([after.length, lines]).toEqual([before.length + 1, activity + 1]);
}

// ---------------------------------------------------------------- tests

describe('first import', () => {
  it('writes nothing in the preview and everything at confirm', async () => {
    const file = await catalogWorkbook();
    const before = await catalogSnapshot(t);
    const p = await imports.preview(file);
    expect(await catalogSnapshot(t)).toEqual(before);
    expect(p).toMatchObject({
      fileName: 'models.xlsx',
      sheet: 'Models',
      stats: { models: 3, added: 3, changed: 0, same: 0, missing: 0 },
    });
    expect(p).not.toHaveProperty('writes');
    expect(p.headers.map((h) => [h.name, h.suggestion])).toEqual([
      ['Cool', 'add'],
      ['Dry', 'add'],
      ['Fan', 'add'],
      ['Eco', 'add'],
      ['Turbo', 'add'],
    ]);
    expect(p.problems).toHaveLength(5 + 3);

    const ids: Decisions['ids'] = [
      fill('ACU**X', 25),
      { code: 'ACK**D', action: 'leave_out' },
      fill('ACW**H', 35),
    ];
    const answers = answerAll(ids)(p);
    const effect = await imports.preview(file, answers);
    expect([effect.problems, effect.fingerprint]).toEqual([[], p.fingerprint]);
    expect(await catalogSnapshot(t)).toEqual(before);

    const res = await imports.confirmRequest(file, p.fingerprint, answers);
    const done = expectBody<CatalogImportDetailDTO>(res, 201);
    expect(done).toMatchObject({
      fileName: 'models.xlsx',
      importedBy: { username: 'lead' },
      choiceCount: 8,
      stats: { models: 3, added: 3 },
    });

    const acu = await imports.modelByCode('ACU**X');
    expect(acu).toMatchObject({
      refNo: 'FAM-01',
      markets: ['TH'],
      marketStatus: 'current',
      gen: 'Gen 4',
      fitment: 'built_in',
      remark: 'Wall type',
      remoteCode: 'RC-01',
      workbookSwId: 'SW-4120',
      workbookEepromId: 'EE-2214',
      missingSince: null,
      classes: [{ code: 'ACU25X', size: 25, isReference: true }],
    });
    // The IDs of the file are the indoor ones; the outdoor ones are not recorded.
    expect(currentSet(acu, 25)).toMatchObject({
      set: {
        swIndoor: 'SW-4120',
        swOutdoor: '',
        eepromIndoor: 'EE-2214',
        eepromOutdoor: '',
        label: 'final',
      },
      validFrom: null,
      source: 'workbook',
      import: { id: done.id, fileName: 'models.xlsx' },
      recordedBy: { username: 'lead' },
    });
    expect(await specOf(acu, 'Fan')).toBe('read_only');
    expect(await specOf(acu, 'Eco')).toBe('not_supported');
    expect(await specOf(acu, 'Turbo')).toBeUndefined();

    // Left out, but remembered.
    const ack = await imports.modelByCode('ACK**D');
    expect(ack).toMatchObject({ marketStatus: 'new', classes: [], workbookSwId: 'SW-4130' });
    const acw = await imports.modelByCode('ACW**H');
    expect(currentSet(acw, 35)).toMatchObject({ set: { swIndoor: 'SW-4190', eepromIndoor: '' } });

    // Every line can be opened.
    const added = done.summary.find((l) => l.kind === 'models_added')!;
    expect(added).toEqual({
      kind: 'models_added',
      count: 3,
      where: [acu, ack, acw].map((m) => ({ text: m.code, modelId: m.id })),
    });
    expect(done.changes.find((c) => c.kind === 'added')).toMatchObject({ refNo: 'FAM-01' });
    expect(done.summary).toContainEqual({
      kind: 'sizes_added',
      count: 2,
      where: [
        { text: '25', modelId: null },
        { text: '35', modelId: null },
      ],
    });

    const list = expectBody<CatalogImportDTO[]>(await lead.get(IMPORTS), 200);
    expect(list).toHaveLength(1);
    expect(list[0]).not.toHaveProperty('changes');
    expect(done).toMatchObject(list[0]!);
    expect(expectBody(await as.viewer.get(`${IMPORTS}/${done.id}`), 200)).toEqual(done);
  });

  it('leaves one operation of history, with one spec row per model', async () => {
    const done = await importAcu();
    const { id } = await imports.modelByCode('ACU**X');
    const rows = await history(`modelId=${id}`);
    expect(rows.map((r) => [r.entityType, r.action]).toReversed()).toEqual([
      ['model', 'created'],
      ['class', 'created'],
      ['class', 'recorded'],
      ['spec', 'updated'],
    ]);
    expect(new Set(rows.map((r) => r.operationId)).size).toBe(1);
    for (const row of rows) {
      expect(row).toMatchObject({
        source: 'workbook',
        import: { id: done.id, fileName: 'models.xlsx' },
        user: { username: 'lead' },
      });
    }
    const [spec] = rows;
    const line = (c: { name: string; controlPath: string; value: string }) =>
      `${c.name} ${c.controlPath} ${c.value}`;
    expect(spec!.after!.cells!.map(line)).toEqual([
      'Cool app read_write',
      'Cool remote read_write',
      'Fan app read_only',
      'Fan remote read_write',
      'Eco app not_supported',
      'Eco remote read_write',
    ]);
    expect(new Set(spec!.before!.cells!.map((c) => c.value))).toEqual(new Set(['unknown']));

    const lines = await t.prisma.db.activityLog.findMany({
      where: { entityType: { startsWith: 'catalog_' } },
    });
    expect(lines).toMatchObject([
      {
        entityType: 'catalog_import',
        entityId: done.id,
        action: 'imported',
        summary: 'Imported AC models from models.xlsx',
      },
    ]);
  });

  it('gives models with the same IDs one set; its label is Final when one is not New', async () => {
    const twin = { ...ACK, sw: ACU.sw, eeprom: ACU.eeprom } as SheetModel;
    const file = await workbook([twin, ACU]);
    const p = await imports.preview(file);
    const labels = (a: 'develop' | 'final', b?: 'final') =>
      answerAll([
        { ...fill('ACK**D', 25), label: a },
        { ...fill('ACU**X', 25), label: b },
      ])(p);
    const res = await expectRefused(
      t,
      () => imports.confirmRequest(file, p.fingerprint, labels('develop', 'final')),
      422,
      'CATALOG_IMPORT_DECISIONS',
    );
    expect(details(res)).toMatchObject({
      problems: [{ list: 'ids', key: 'ACU**X', problem: 'label', label: 'develop' }],
    });
    await imports.run(file, answerAll([fill('ACK**D', 25), fill('ACU**X', 25)]));
    const sets = await t.prisma.db.catalogConfiguration.findMany();
    expect(sets).toMatchObject([{ swIndoor: 'SW-4120', label: 'final' }]);
    expect(await t.prisma.db.catalogClassConfiguration.count()).toBe(2);
  });

  it('copes with a workbook kept by hand', async () => {
    const file = await quirkyCatalogWorkbook();
    const p = await imports.preview(file);
    expect(p.headers.find((h) => h.name === 'Monitoring')).toMatchObject({ suggestion: 'ignore' });
    const done = await imports.run(file, leaveOut);
    expect(done.stats.added).toBe(p.models.length);
    expect(done.warnings).toEqual(p.warnings.map((w) => expect.objectContaining({ kind: w.kind })));
    const acu = await imports.modelByCode('ACU**X');
    expect(acu).toMatchObject({
      markets: ['TH', 'VN'],
      remark: 'Wall type',
      manualUrl: 'https://manuals.example/acu-gps.pdf',
      workbookSwId: '4120',
      workbookEepromId: '0000077',
    });
    await expectNothingNew(file);
  });
});

describe('the same file again', () => {
  it('changes and asks nothing after Fill, Add and Leave the IDs out', async () => {
    const file = await workbook([ACU, ACK]);
    await imports.run(
      file,
      answerAll([fill('ACU**X', 25), { code: 'ACK**D', action: 'leave_out' }]),
    );
    await expectNothingNew(file);
  });

  it('changes and asks nothing after Same as and Ignore', async () => {
    const old = expectBody<CatalogFunctionDTO>(
      await lead.post('/catalog/functions', { groupName: 'Comfort', name: 'Cooling' }),
      201,
    );
    const file = await workbook([ACU]);
    await imports.run(file, (p) => ({
      ...leaveOut(p),
      headers: p.headers.map(({ headerKey, name }) =>
        name === 'Cool'
          ? { headerKey, action: 'same_as', functionId: old.id }
          : { headerKey, action: name === 'Eco' ? 'ignore' : 'add' },
      ),
    }));
    const acu = await imports.modelByCode('ACU**X');
    expect(await specOf(acu, 'Cooling')).toBe('read_write');
    expect((await functions()).map((f) => f.name)).toEqual(['Cooling', 'Dry', 'Fan', 'Turbo']);
    await expectNothingNew(file);
  });

  it('keeps every value that was changed in TMT since', async () => {
    const file = await workbook([ACU]);
    await importAcu();
    const acu = await patchModel('ACU**X', {
      gen: 'Gen 5',
      markets: ['VN'],
      marketStatus: 'discontinued',
    });
    await saveSpec(acu, 'Eco', 'read_write', 'not_supported');
    await expectNothingNew(file);
    expect(await imports.modelByCode('ACU**X')).toMatchObject({ gen: 'Gen 5', markets: ['VN'] });
    expect(await specOf(acu, 'Eco')).toBe('read_write');
  });

  it('still finds the function after a merge', async () => {
    const file = await workbook([ACU]);
    await importAcu();
    const cool = await functionNamed('Cool');
    const cooling = expectBody<CatalogFunctionDTO>(
      await lead.post('/catalog/functions', { groupName: 'Comfort', name: 'Cooling' }),
      201,
    );
    expectBody(
      await lead.post(`/catalog/functions/${cooling.id}/merge`, { fromId: cool.id, choices: [] }),
      200,
    );
    await expectNothingNew(file);
    const next = await workbook([{ ...ACU, app: { ...ACU.app, Cool: 'X' } }]);
    await imports.run(next);
    expect(await specOf(await imports.modelByCode('ACU**X'), 'Cooling')).toBe('not_supported');
  });
});

describe('a new file', () => {
  it('keeps a known value over a blank cell, unless it is set to not known', async () => {
    await importAcu();
    const file = await workbook([{ ...ACU, app: { Cool: 'O' } }]);
    const fan = await functionNamed('Fan');
    const p = await imports.preview(file);
    expect(p.changes).toEqual([]);
    expect(p.warnings.map((w) => w.kind)).toEqual(['cell_blank', 'cell_blank']);
    await imports.run(file, {
      clearCells: [{ code: 'ACU**X', functionId: fan.id, controlPath: 'app' }],
    });
    const acu = await imports.modelByCode('ACU**X');
    expect(await specOf(acu, 'Fan')).toBeUndefined();
    expect(await specOf(acu, 'Eco')).toBe('not_supported');
    await expectNothingNew(file);
  });

  it('takes a new spec value also over a typed one, and shows both', async () => {
    await importAcu();
    const acu = await imports.modelByCode('ACU**X');
    await saveSpec(acu, 'Eco', 'read_only', 'not_supported');
    const file = await workbook([{ ...ACU, app: { ...ACU.app, Eco: 'O' } }]);
    const done = await imports.run(file);
    expect(done.changes).toMatchObject([
      { kind: 'spec', before: 'read_only', after: 'read_write', typedInTmt: true },
    ]);
    const [row] = await history(`modelId=${acu.id}&entityType=spec`);
    expect(row).toMatchObject({
      import: { id: done.id },
      before: { cells: [{ name: 'Eco', value: 'read_only' }] },
      after: { cells: [{ name: 'Eco', value: 'read_write' }] },
    });
  });

  it('adds markets, keeps Discontinued, and keeps typed values until told otherwise', async () => {
    await importAcu();
    await patchModel('ACU**X', { gen: 'Gen 5', remark: 'Mine', marketStatus: 'discontinued' });
    const file = await workbook([
      { ...ACU, gen: 'Gen 6', remark: 'Theirs', market: 'VN', status: 'NEW' },
    ]);
    const p = await imports.preview(file);
    expect(p.warnings.map((w) => w.kind).toSorted()).toEqual([
      'discontinued_kept',
      'field_kept',
      'field_kept',
    ]);
    await imports.run(file, { useFileFields: [{ code: 'ACU**X', field: 'gen' }] });
    expect(await imports.modelByCode('ACU**X')).toMatchObject({
      markets: ['TH', 'VN'],
      gen: 'Gen 6',
      remark: 'Mine',
      marketStatus: 'discontinued',
    });
    await expectNothingNew(file);
  });

  it('does not take the last file for an edit of the model', async () => {
    await importAcu();
    const { id, updatedAt, updatedBy } = await imports.modelByCode('ACU**X');
    await patchModel('ACU**X', { remark: 'Mine' });
    const open = await imports.modelByCode('ACU**X');
    // Only the last file value of the remark changes.
    await importsAs(t, as.manager).run(await workbook([{ ...ACU, remark: 'Theirs' }]));
    const now = await imports.modelByCode('ACU**X');
    expect([updatedAt, updatedBy?.username]).not.toEqual([now.updatedAt, now.updatedBy?.username]);
    expect(now).toMatchObject({ updatedAt: open.updatedAt, updatedBy: { username: 'lead' } });
    expectBody(
      await lead.patch(`/catalog/models/${id}`, { updatedAt: open.updatedAt, gen: 'Gen 5' }),
      200,
    );
  });
});

describe('IDs of a new file', () => {
  const next = { ...ACU, sw: 'SW-4121' };

  it('records a new set from a date; the old one ends', async () => {
    await importAcu();
    const file = await workbook([next]);
    const p = await imports.preview(file);
    expect(p.ids).toMatchObject([
      { code: 'ACU**X', required: true, classes: [{ actions: ['keep', 'new_set', 'correct'] }] },
    ]);
    const answer = { code: 'ACU**X', action: 'new_set', validFrom: '2026-12-01' } as const;
    const done = await imports.run(file, { ids: [answer] });
    const { periods } = (await imports.modelByCode('ACU**X')).classes[0]!;
    expect(periods).toMatchObject([
      {
        set: { swIndoor: 'SW-4121', eepromIndoor: 'EE-2214' },
        validFrom: '2026-12-01',
        validTo: null,
        import: { id: done.id },
      },
      { set: { swIndoor: 'SW-4120' }, validFrom: null, validTo: '2026-12-01' },
    ]);
    // The period that was only ended still names the import that recorded it.
    expect(periods[1]!.import!.id).toBeLessThan(done.id);
    await expectNothingNew(file);
  });

  it('refuses a date outside the range with the range', async () => {
    await importAcu();
    const file = await workbook([next]);
    const { fingerprint } = await imports.preview(file);
    const answer = (validFrom: string) =>
      ({ ids: [{ code: 'ACU**X', action: 'new_set', validFrom }] }) as Decisions;
    const first = expectBody<CatalogImportDetailDTO>(
      await imports.confirmRequest(file, fingerprint, answer('2026-12-01')),
      201,
    );
    expect(first.summary.map((l) => l.kind)).toEqual(['sets_recorded']);
    const older = await workbook([{ ...ACU, sw: 'SW-4122' }]);
    const p = await imports.preview(older);
    const res = await expectRefused(
      t,
      () => imports.confirmRequest(older, p.fingerprint, answer('2026-11-01')),
      422,
      'CATALOG_IMPORT_DECISIONS',
    );
    expect(details(res)).toMatchObject({
      problems: [{ problem: 'start', start: { earliestStart: '2026-12-01' } }],
    });
  });

  it('corrects a wrong set with a reason; the outdoor IDs stay', async () => {
    await importAcu();
    const cls = (await imports.modelByCode('ACU**X')).classes[0]!;
    const typed = {
      swIndoor: 'SW-4120',
      swOutdoor: 'SW-7700',
      eepromIndoor: 'EE-2214',
      eepromOutdoor: '',
    };
    expectBody(
      await lead.post(`/catalog/classes/${cls.id}/configurations`, {
        ...typed,
        label: 'final',
        validFrom: '2026-12-01',
        currentPeriodId: cls.periods[0]!.id,
      }),
      201,
    );
    const file = await workbook([next]);
    const reason = 'Typing mistake in the workbook';
    const done = await imports.run(file, { ids: [{ code: 'ACU**X', action: 'correct', reason }] });
    const acu = await imports.modelByCode('ACU**X');
    expect(acu.classes[0]!.periods).toMatchObject([
      {
        set: { swIndoor: 'SW-4121', swOutdoor: 'SW-7700' },
        validFrom: '2026-12-01',
        source: 'workbook',
      },
      { set: { swIndoor: 'SW-4120', swOutdoor: '' } },
    ]);
    const [row] = await history(`modelId=${acu.id}`);
    expect(row).toMatchObject({ action: 'corrected', reason, import: { id: done.id } });
    await expectNothingNew(file);
  });

  it('keeps a typed ID when the person says so, once and for all', async () => {
    const file = await workbook([ACU]);
    await imports.run(file, leaveOut);
    const acu = await imports.modelByCode('ACU**X');
    const size = expectBody<{ id: number }>(await lead.post('/catalog/sizes', { size: 25 }), 201);
    const cls = expectBody<{ id: number; updatedAt: string }>(
      await lead.post(`/catalog/models/${acu.id}/classes`, { sizeId: size.id, marketStatus: null }),
      201,
    );
    expectBody(
      await lead.post(`/catalog/classes/${cls.id}/configurations`, {
        swIndoor: 'SW-5000',
        swOutdoor: '',
        eepromIndoor: 'EE-2214',
        eepromOutdoor: '',
        label: 'final',
        validFrom: null,
        currentPeriodId: null,
      }),
      201,
    );
    // Still the file of the last time.
    expect(newsOf(await imports.preview(file))).toEqual(NOTHING);
    expectBody(
      await lead.patch(`/catalog/classes/${cls.id}`, {
        updatedAt: cls.updatedAt,
        isReference: true,
      }),
      200,
    );
    const p = await imports.preview(file);
    expect(p.ids).toMatchObject([
      { required: true, classes: [{ actions: ['keep', 'new_set', 'correct'] }] },
    ]);
    await imports.run(file, { ids: [{ code: 'ACU**X', action: 'keep' }] });
    expect(currentSet(await imports.modelByCode('ACU**X'), 25)).toMatchObject({
      set: { swIndoor: 'SW-5000' },
      source: 'manual',
    });
    await expectNothingNew(file);
  });

  it('can belong to another class, which becomes the reference class', async () => {
    await importAcu();
    const file = await workbook([next]);
    const done = await imports.run(file, answerAll([fill('ACU**X', 35)]));
    const acu = await imports.modelByCode('ACU**X');
    expect(acu.classes.map((c) => [c.size, c.isReference])).toEqual([
      [25, false],
      [35, true],
    ]);
    expect(currentSet(acu, 25)).toMatchObject({ set: { swIndoor: 'SW-4120' } });
    expect(currentSet(acu, 35)).toMatchObject({ set: { swIndoor: 'SW-4121' } });
    expect(acu.workbookSwId).toBe('SW-4121');
    const rows = (await history(`modelId=${acu.id}`)).filter((r) => r.import?.id === done.id);
    expect(rows.map((r) => [r.size, r.action]).toReversed()).toEqual([
      [25, 'updated'],
      [35, 'created'],
      [35, 'recorded'],
    ]);
    await expectNothingNew(file);
  });

  it('forgets an ID of the old reference class that the file does not state', async () => {
    await importAcu();
    const file = await workbook([{ ...next, eeprom: 'N/A' }]);
    const done = await imports.run(file, answerAll([fill('ACU**X', 35)]));
    expect(done.warnings.length).toBeGreaterThan(0);
    const acu = await imports.modelByCode('ACU**X');
    expect(acu).toMatchObject({ workbookSwId: 'SW-4121', workbookEepromId: null });
    expect(currentSet(acu, 35)).toMatchObject({ set: { eepromIndoor: '' } });
    // The EEPROM ID of class 25 is news for class 35.
    expect((await imports.preview(await workbook([next]))).ids).toMatchObject([
      { code: 'ACU**X', referenceSize: 35 },
    ]);
  });

  it('stops comparing with a retired reference class until it is restored', async () => {
    await importAcu();
    const cls = (await imports.modelByCode('ACU**X')).classes[0]!;
    expectBody(await lead.post(`/catalog/classes/${cls.id}/retire`), 200);
    const file = await workbook([next]);
    const p = await imports.preview(file);
    expect([p.ids, p.warnings.map((w) => w.kind)]).toEqual([[], ['reference_retired']]);
    await imports.run(file);
    expect(await imports.modelByCode('ACU**X')).toMatchObject({
      workbookSwId: 'SW-4120',
      classes: [{ isReference: true }],
    });
    expectBody(await lead.post(`/catalog/classes/${cls.id}/restore`), 200);
    expect((await imports.preview(file)).ids).toHaveLength(1);
  });
});

describe('models a file does not have', () => {
  it('are flagged until they return, and keep all their data', async () => {
    const both = await workbook([ACU, ACK]);
    await imports.run(both, answerAll([fill('ACU**X', 25), fill('ACK**D', 25)]));
    const before = await imports.modelByCode('ACK**D');

    const one = await workbook([ACU]);
    const p = await imports.preview(one);
    expect([p.stats.missing, p.missing]).toEqual([1, []]);
    const done = await imports.run(one);
    expect(done.summary).toEqual([
      { kind: 'models_missing', count: 1, where: [{ text: 'ACK**D', modelId: before.id }] },
    ]);
    const flagged = await imports.modelByCode('ACK**D');
    expect(flagged.missingSince).toEqual({
      id: done.id,
      fileName: 'models.xlsx',
      importedAt: done.importedAt,
    });
    expect({ ...flagged, missingSince: null }).toEqual(before);

    // Missing since the first file that did not have it.
    await imports.run(one);
    expect((await imports.modelByCode('ACK**D')).missingSince?.id).toBe(done.id);

    await imports.run(both);
    expect(await imports.modelByCode('ACK**D')).toEqual(before);
  });

  it('can be one of the new codes: the classes get their codes with it', async () => {
    await importAcu();
    const old = await imports.modelByCode('ACU**X');
    const file = await workbook([{ ...ACU, code: 'ACV**X', sw: 'SW-4125' }]);
    const p = await imports.preview(file);
    expect(p.missing).toMatchObject([{ modelId: old.id, newCodes: ['ACV**X'], suggestion: null }]);
    const missing = [{ modelId: old.id, action: 'rename', code: 'ACV**X' }] as const;
    const ids = [{ code: 'ACV**X', action: 'new_set', validFrom: '2026-12-02' }] as const;
    const done = await imports.run(file, { missing: [...missing], ids: [...ids] });
    const now = await imports.modelByCode('ACV**X');
    expect(now).toMatchObject({ id: old.id, refNo: old.refNo, classes: [{ code: 'ACV25X' }] });
    expect(currentSet(now, 25)).toMatchObject({ set: { swIndoor: 'SW-4125' } });
    const rows = (await history(`modelId=${old.id}`)).filter((r) => r.import?.id === done.id);
    expect(rows.toReversed()).toMatchObject([
      { entityType: 'model', before: { code: 'ACU**X' }, after: { code: 'ACV**X' } },
      { entityType: 'class', before: { code: 'ACU25X' }, after: { code: 'ACV25X' } },
      { action: 'recorded', modelCode: 'ACV**X' },
    ]);
    await expectNothingNew(file);
  });

  it('or another model, when the person says so', async () => {
    await importAcu();
    await imports.run(await workbook([ACK]), leaveOut);
    expect(await imports.modelByCode('ACU**X')).toMatchObject({ missingSince: { id: 2 } });
    expect(await imports.modelByCode('ACK**D')).toMatchObject({ missingSince: null });
  });
});

describe('answers', () => {
  it('must all be there, and fit what is asked', async () => {
    const file = await workbook([ACU]);
    const p = await imports.preview(file);
    const problems = async (decisions: Decisions) => {
      const res = await expectRefused(
        t,
        () => imports.confirmRequest(file, p.fingerprint, decisions),
        422,
        'CATALOG_IMPORT_DECISIONS',
      );
      return (details(res)!.problems as { problem: string }[]).map((x) => x.problem);
    };
    // The IDs and five functions; a suggestion is not an answer.
    expect(await problems({})).toEqual(Array(6).fill('missing'));
    const all = answerAll([fill('ACU**X', 25)])(p);
    expect(await problems({ ...all, ids: [] })).toEqual(['missing']);
    expect(await problems({ ...all, missing: [{ modelId: 99, action: 'keep' }] })).toEqual([
      'not_asked',
    ]);
    expect(await problems({ ...all, ids: [...all.ids!, fill('ACK**D', 25)] })).toEqual([
      'not_asked',
    ]);
    const keep = { ...fill('ACU**X', 25), action: 'keep' as const };
    expect(await problems({ ...all, ids: [keep] })).toEqual(['not_possible']);
  });

  it('are refused as a whole when they are no valid JSON', async () => {
    const file = { name: 'models.xlsx', content: await workbook([ACU]) };
    for (const [url, fields] of [
      [`${IMPORTS}/preview`, { decisions: '{' }],
      [IMPORTS, { decisions: '{}' }],
      [IMPORTS, { fingerprint: 'x', decisions: '{"ids":[{"code":"ACU"}]}' }],
    ] as const) {
      await expectRefused(
        t,
        () => uploadAs(t, lead, url, { file, fields: { ...fields } }),
        400,
        'VALIDATION_ERROR',
      );
    }
  });

  it('can be longer than 1 MB', async () => {
    const file = await workbook([ACU]);
    const reason = 'r'.repeat(500);
    const ids = Array.from({ length: 1900 }, (_, i) => ({
      code: `ACU${i}**X`,
      action: 'correct' as const,
      size: 25,
      reason,
    }));
    const { problems } = await imports.preview(file, { ids });
    expect(problems.filter((p) => p.problem === 'not_asked')).toHaveLength(ids.length);
  });
});

describe('files that cannot be imported', () => {
  const send = (url: string, name: string, content: Buffer | string) =>
    uploadAs(t, lead, url, {
      file: { name, content },
      fields: { fingerprint: 'x', decisions: '{}' },
    });

  it.each([`${IMPORTS}/preview`, IMPORTS])('%s says why and writes nothing', async (url) => {
    const refused = (request: () => ReturnType<typeof send>, status: number, code: string) =>
      expectRefused(t, request, status, code);
    const xlsx = await workbook([ACU]);
    await refused(
      () => uploadAs(t, lead, url, { fields: { fingerprint: 'x', decisions: '{}' } }),
      400,
      'FILE_REQUIRED',
    );
    await refused(() => send(url, 'models.xlsx', ''), 400, 'EMPTY_FILE');
    await refused(() => send(url, 'models.xls', xlsx), 415, 'UNSUPPORTED_FILE_TYPE');
    await refused(
      () => send(url, 'models.csv', 'Model code\nACU**X'),
      415,
      'UNSUPPORTED_FILE_TYPE',
    );
    await refused(() => send(url, 'models.xlsx', 'no workbook'), 422, 'CORRUPT_FILE');
    const other = await workbook([ACU], { headers: { code: 'Name' } });
    const res = await refused(
      () => send(url, 'models.xlsx', other),
      422,
      'CATALOG_IMPORT_NO_MODELS',
    );
    expect(details(res)).toMatchObject({
      sheet: 'Models',
      headers: expect.arrayContaining(['Name', 'SW ID']),
    });
    // Would mark every model as missing.
    const empty = await workbook([]);
    await refused(() => send(url, 'models.xlsx', empty), 422, 'CATALOG_IMPORT_EMPTY');
  });

  it('has the size limit of the case import', async () => {
    const small = await createExtraTestApp({ maxUploadBytes: 1000 });
    try {
      const res = await uploadAs(small, await login(small, 'lead'), `${IMPORTS}/preview`, {
        file: { name: 'models.xlsx', content: await workbook([ACU]) },
      });
      expect([res.status, errorCode(res)]).toEqual([413, 'FILE_TOO_LARGE']);
    } finally {
      await small.close();
    }
  });
});

describe('rights', () => {
  it('lead and manager import; the others may only read past imports; technicians nothing', async () => {
    const file = await workbook([ACU]);
    const { id } = await imports.run(file, leaveOut);
    for (const [name, client] of Object.entries(as)) {
      const edits = name === 'lead' || name === 'manager';
      const own = importsAs(t, client);
      const asked = await own.previewRequest(file);
      expect([name, asked.status]).toEqual([name, edits ? 200 : 403]);
      const { fingerprint } = await imports.preview(file);
      const done = await own.confirmRequest(file, fingerprint);
      expect([name, done.status]).toEqual([name, edits ? 201 : 403]);
      const reads = name === 'technician' ? 403 : 200;
      expect([name, (await client.get(IMPORTS)).status]).toEqual([name, reads]);
      expect([name, (await client.get(`${IMPORTS}/${id}`)).status]).toEqual([name, reads]);
    }
    expect(await t.prisma.db.catalogImport.count()).toBe(3);
  });

  it('answers 404 for an import that is not there', async () => {
    const res = await lead.get(`${IMPORTS}/999`);
    expect([res.status, errorCode(res)]).toEqual([404, 'CATALOG_IMPORT_NOT_FOUND']);
  });
});
