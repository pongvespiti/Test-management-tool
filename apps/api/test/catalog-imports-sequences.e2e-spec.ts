/**
 * Several files after each other with work in TMT between them, over the real API. After every step
 * the file of that moment is imported once more: it must change nothing and ask nothing.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import type {
  CatalogClassDTO,
  CatalogFunctionDTO,
  CatalogHistoryEntryDTO,
  CatalogModelDetailDTO,
  CatalogModelSpecsDTO,
  CatalogSetDetailDTO,
} from '@tmt/shared';
import { catalogSnapshot } from './catalog-helpers.js';
import {
  answerAll,
  emptyCatalog,
  importsAs,
  leaveOut,
  newsOf,
  NOTHING,
  workbook,
  type Imports,
  type SheetModel,
} from './catalog-import-helpers.js';
import {
  createProject,
  createTestApp,
  createUser,
  expectBody,
  login,
  type Client,
  type TestApp,
} from './helpers.js';

let t: TestApp;
let lead: Client;
let imports: Imports;

beforeAll(async () => {
  t = await createTestApp();
  await createProject(t.prisma, 'SEQ', [
    { userId: (await createUser(t.prisma, 'lead')).id, role: 'lead' },
  ]);
  lead = await login(t, 'lead');
  imports = importsAs(t, lead);
});
afterAll(() => t.close());
beforeEach(() => emptyCatalog(t));

// ---------------------------------------------------------------- what people do

const MARKS = { app: { Cool: 'O', Eco: 'X' }, remote: { Cool: 'O', Eco: '△' } };
const ACU: SheetModel = {
  code: 'ACU**X',
  sw: 'SW-4120',
  eeprom: 'EE-2214',
  gen: 'Gen 4',
  market: 'TH',
  status: 'CUR',
  ...MARKS,
};
const ACK: SheetModel = { ...ACU, code: 'ACK**D' };
const ACW: SheetModel = { ...ACU, code: 'ACW**H', sw: 'SW-4190', eeprom: 'EE-2290' };

const fill = (code: string, size: number) =>
  ({ code, action: 'fill', size, addSize: true }) as const;
const correct = (code: string) => ({ code, action: 'correct', reason: 'Typing mistake' }) as const;
const newSet = (code: string, validFrom: string) =>
  ({ code, action: 'new_set', validFrom }) as const;

const byId = async (id: number) =>
  expectBody<CatalogModelDetailDTO>(await lead.get(`/catalog/models/${id}`), 200);
const patch = async (id: number, body: object) => {
  const { updatedAt } = await byId(id);
  expectBody(await lead.patch(`/catalog/models/${id}`, { updatedAt, ...body }), 200);
};
const classOf = (model: CatalogModelDetailDTO, size: number) =>
  model.classes.find((c) => c.size === size)!;
const periodOf = (model: CatalogModelDetailDTO, size: number) =>
  classOf(model, size).periods.find((p) => p.validTo === null);
/** SW indoor, SW outdoor, EEPROM indoor, EEPROM outdoor, label. */
const setOf = (model: CatalogModelDetailDTO, size: number) => {
  const set = periodOf(model, size)?.set;
  return set && [set.swIndoor, set.swOutdoor, set.eepromIndoor, set.eepromOutdoor, set.label];
};
const record = async (id: number, size: number, ids: readonly string[], validFrom: string) => {
  const model = await byId(id);
  const [swIndoor, swOutdoor, eepromIndoor, eepromOutdoor] = ids;
  const body = { swIndoor, swOutdoor, eepromIndoor, eepromOutdoor, label: 'final', validFrom };
  const url = `/catalog/classes/${classOf(model, size).id}/configurations`;
  const currentPeriodId = periodOf(model, size)?.id ?? null;
  expectBody(await lead.post(url, { ...body, currentPeriodId }), 201);
};

const functionNamed = async (name: string) =>
  expectBody<CatalogFunctionDTO[]>(await lead.get('/catalog/functions'), 200).find(
    (f) => f.name === name,
  )!;
const specOf = async (id: number, name: string, controlPath = 'app') => {
  const { functions, specs } = expectBody<CatalogModelSpecsDTO>(
    await lead.get(`/catalog/models/${id}/specs`),
    200,
  );
  const fn = functions.find((f) => f.name === name);
  return specs.find((s) => s.functionId === fn?.id && s.controlPath === controlPath)?.value;
};
const post = async (url: string, body?: object, status = 200) =>
  expectBody<{ id: number }>(await lead.post(url, body), status);
const historyOf = async (id: number, importId: number) => {
  const url = `/catalog/history?modelId=${id}`;
  const rows = expectBody<CatalogHistoryEntryDTO[]>(await lead.get(url), 200);
  return rows.filter((r) => r.import?.id === importId).toReversed();
};

async function nothingNew(file: Buffer): Promise<void> {
  expect(newsOf(await imports.preview(file))).toEqual(NOTHING);
  const { imports: _, activity: __, ...before } = await catalogSnapshot(t);
  expect((await imports.run(file)).choiceCount).toBe(0);
  const { imports: ___, activity: ____, ...after } = await catalogSnapshot(t);
  expect(after).toEqual(before);
}

// ---------------------------------------------------------------- the stories

describe('IDs over four files', () => {
  it('outdoor IDs, labels and the other classes stay what people typed', async () => {
    // ACU and ACK share one set; the IDs of ACW are left out.
    const first = await workbook([ACU, ACK, ACW]);
    const leaveAcw = { code: 'ACW**H', action: 'leave_out' } as const;
    await imports.run(first, answerAll([fill('ACU**X', 25), fill('ACK**D', 25), leaveAcw]));
    const acu = (await imports.modelByCode('ACU**X')).id;
    const ack = (await imports.modelByCode('ACK**D')).id;
    await nothingNew(first);

    // Typed: outdoor IDs of ACU 25, another class with its own IDs, and a class of ACW.
    await record(acu, 25, ['SW-4120', 'SW-7700', 'EE-2214', 'EE-7700'], '2026-12-01');
    const size35 = (await post('/catalog/sizes', { size: 35 }, 201)).id;
    await post(`/catalog/models/${acu}/classes`, { sizeId: size35, marketStatus: null }, 201);
    await record(acu, 35, ['SW-4500', 'SW-7500', 'EE-2500', ''], '2026-12-01');
    await nothingNew(first);

    // The same new SW ID in both rows: a correction for one, a new set for the other.
    const second = await workbook([{ ...ACU, sw: 'SW-4121' }, { ...ACK, sw: 'SW-4121' }, ACW]);
    const done = await imports.run(
      second,
      answerAll([correct('ACU**X'), newSet('ACK**D', '2026-12-10')]),
    );
    expect(setOf(await byId(acu), 25)).toEqual([
      'SW-4121',
      'SW-7700',
      'EE-2214',
      'EE-7700',
      'final',
    ]);
    expect(setOf(await byId(acu), 35)).toEqual(['SW-4500', 'SW-7500', 'EE-2500', '', 'final']);
    // Not carried over: the new set starts without outdoor IDs.
    expect(setOf(await byId(ack), 25)).toEqual(['SW-4121', '', 'EE-2214', '', 'final']);
    // The set that ACU and ACK had is history of both, as it was.
    expect(classOf(await byId(acu), 25).periods[1]).toMatchObject({
      set: { swIndoor: 'SW-4120', swOutdoor: '' },
      validTo: '2026-12-01',
    });
    expect(classOf(await byId(ack), 25).periods[1]).toMatchObject({
      set: { swIndoor: 'SW-4120' },
      validTo: '2026-12-10',
    });
    expect(await historyOf(acu, done.id)).toMatchObject([
      { entityType: 'class', action: 'corrected', reason: 'Typing mistake' },
    ]);
    expect(await historyOf(ack, done.id)).toMatchObject([{ action: 'recorded', size: 25 }]);
    await nothingNew(second);

    // An SW ID that cannot be read and a new EEPROM ID: only the EEPROM ID counts.
    const third = await workbook([
      { ...ACU, sw: 'TBD', eeprom: 'EE-2215' },
      { ...ACK, sw: 'Not found' },
      ACW,
    ]);
    const p = await imports.preview(third);
    expect(p.ids).toMatchObject([
      { code: 'ACU**X', classes: [{ size: 25, changed: ['eepromIndoor'] }, { size: 35 }] },
    ]);
    expect(p.warnings.map((w) => w.kind).toSorted()).toEqual(['id_blank', 'id_unreadable']);
    await imports.run(third, { ids: [correct('ACU**X')] });
    expect(setOf(await byId(acu), 25)).toEqual([
      'SW-4121',
      'SW-7700',
      'EE-2215',
      'EE-7700',
      'final',
    ]);
    expect(setOf(await byId(ack), 25)).toEqual(['SW-4121', '', 'EE-2214', '', 'final']);
    await nothingNew(third);

    // Back to the first file: the IDs are asked for again, nothing goes back by itself.
    const back = await imports.preview(first);
    expect(back.ids.map((q) => [q.code, q.required])).toEqual([
      ['ACU**X', true],
      ['ACK**D', true],
    ]);
    expect(back.changes).toEqual([]);
    const other = answerAll([{ ...fill('ACU**X', 50) }, newSet('ACK**D', '2026-12-15')]);
    await imports.run(first, other);
    const now = await byId(acu);
    expect(now.classes.map((c) => [c.size, c.isReference])).toEqual([
      [25, false],
      [35, false],
      [50, true],
    ]);
    expect(setOf(now, 25)).toEqual(['SW-4121', 'SW-7700', 'EE-2215', 'EE-7700', 'final']);
    expect(setOf(now, 50)).toEqual(['SW-4120', '', 'EE-2214', '', 'final']);
    expect((await imports.modelByCode('ACW**H')).classes).toEqual([]);
    await nothingNew(first);
  });

  it('two corrections to one new set make it Final when one wrong set was', async () => {
    const draft: SheetModel = { ...ACK, sw: 'SW-4119', status: 'NEW' };
    const first = await workbook([draft, ACU]);
    await imports.run(first, answerAll([fill('ACK**D', 25), fill('ACU**X', 25)]));
    const id = async (code: string) => (await imports.modelByCode(code)).id;
    expect(setOf(await byId(await id('ACK**D')), 25)!.at(-1)).toBe('develop');

    const second = await workbook([
      { ...draft, sw: 'SW-4121' },
      { ...ACU, sw: 'SW-4121' },
    ]);
    await imports.run(second, { ids: [correct('ACK**D'), correct('ACU**X')] });
    for (const code of ['ACK**D', 'ACU**X']) {
      expect(setOf(await byId(await id(code)), 25)).toEqual([
        'SW-4121',
        '',
        'EE-2214',
        '',
        'final',
      ]);
    }
    const labels = await t.prisma.db.catalogConfiguration.findMany({
      orderBy: { swIndoor: 'asc' },
    });
    expect(labels.map((s) => [s.swIndoor, s.label])).toEqual([
      ['SW-4119', 'develop'],
      ['SW-4120', 'final'],
      ['SW-4121', 'final'],
    ]);
    await nothingNew(second);
  });

  it('a set corrected for one class stays for the classes that were not named', async () => {
    const first = await workbook([ACU, ACK]);
    await imports.run(first, answerAll([fill('ACU**X', 25), fill('ACK**D', 25)]));
    const second = await workbook([{ ...ACU, sw: 'SW-4121' }, ACK]);
    await imports.run(second, { ids: [correct('ACU**X')] });
    const ack = await imports.modelByCode('ACK**D');
    expect(setOf(ack, 25)).toEqual(['SW-4120', '', 'EE-2214', '', 'final']);
    await nothingNew(second);
  });
});

describe('corrections of reviewed sets', () => {
  /** The set of a class becomes Final with one change point. */
  async function finalise(cls: CatalogClassDTO, text: string): Promise<void> {
    const url = `/catalog/configurations/${cls.currentSet!.id}`;
    const set = expectBody<CatalogSetDetailDTO>(await lead.get(url), 200);
    const point = { text, decision: 'no_new_test', reason: 'Same air', functions: [] };
    const classIds = set.currentClasses.map((c) => c.id);
    const body = { points: [point], classIds, updatedAt: set.updatedAt };
    expectBody(await lead.post(`${url}/finalise`, body), 200);
  }
  const reviewOf = async (code: string) => {
    const [cls] = (await imports.modelByCode(code)).classes;
    const url = `/catalog/configurations/${cls!.currentSet!.id}`;
    const set = expectBody<CatalogSetDetailDTO>(await lead.get(url), 200);
    return [set.swIndoor, set.label, ...set.changePoints.map((p) => p.text)];
  };
  const draft = (code: string, sw: string): SheetModel => ({ ...ACU, code, sw, status: 'NEW' });

  it('take the change points along, also when another model records the new set first', async () => {
    // ACK comes first in the file and ends up with the same four IDs.
    const first = await workbook([draft('ACK**D', 'SW-1'), draft('ACU**X', 'SW-2')]);
    await imports.run(first, answerAll([fill('ACK**D', 25), fill('ACU**X', 25)]));
    await finalise((await imports.modelByCode('ACU**X')).classes[0]!, 'Fan speed');
    await nothingNew(first);

    const second = await workbook([draft('ACK**D', 'SW-3'), draft('ACU**X', 'SW-3')]);
    const news = { ...newSet('ACK**D', '2026-12-10'), label: 'final' } as const;
    await imports.run(second, { ids: [news, correct('ACU**X')] });
    expect(await reviewOf('ACU**X')).toEqual(['SW-3', 'final', 'Fan speed']);
    expect(await reviewOf('ACK**D')).toEqual(['SW-3', 'final', 'Fan speed']);
    await nothingNew(second);
  });

  it('can go back to the IDs before, whose own label does not come back', async () => {
    const codes = ['ACK**D', 'ACU**X'];
    const first = await workbook(codes.map((code) => draft(code, 'SW-1')));
    await imports.run(first, answerAll(codes.map((code) => fill(code, 25))));
    const second = await workbook(codes.map((code) => draft(code, 'SW-2')));
    await imports.run(second, { ids: codes.map(correct) });
    await finalise((await imports.modelByCode('ACU**X')).classes[0]!, 'Fan speed');
    // The first set is still stored as Develop; both corrections lead to it.
    await imports.run(first, { ids: codes.map(correct) });
    for (const code of codes) {
      expect(await reviewOf(code)).toEqual(['SW-1', 'final', 'Fan speed']);
    }
    await nothingNew(first);
  });
});

describe('names over four files', () => {
  it('models and functions with a new name in TMT are still found by the old one', async () => {
    const first = await workbook([ACU, ACK]);
    await imports.run(first, leaveOut);
    const { id } = await imports.modelByCode('ACU**X');
    const cool = await functionNamed('Cool');
    const eco = await functionNamed('Eco');

    await patch(id, { code: 'ACU**Y' });
    const cooling = { name: 'Cooling', nameTh: 'ทำความเย็น', updatedAt: cool.updatedAt };
    expectBody(await lead.patch(`/catalog/functions/${cool.id}`, cooling), 200);
    await nothingNew(first);

    // A merge into a function that people made.
    const saving = await post('/catalog/functions', { groupName: 'Special', name: 'Saving' }, 201);
    await post(`/catalog/functions/${saving.id}/merge`, { fromId: eco.id, choices: [] });
    await nothingNew(first);

    // The old names in a changed file.
    const second = await workbook([{ ...ACU, app: { Cool: 'X', Eco: 'O' } }, ACK]);
    const done = await imports.run(second);
    expect(done.stats).toMatchObject({ added: 0, changed: 1, missing: 0 });
    expect([await specOf(id, 'Cooling'), await specOf(id, 'Saving')]).toEqual([
      'not_supported',
      'read_write',
    ]);
    expect(await functionNamed('Cooling')).toMatchObject({ id: cool.id, nameTh: 'ทำความเย็น' });
    expect(await historyOf(id, done.id)).toMatchObject([
      {
        entityType: 'spec',
        before: { cells: [{ value: 'read_write' }, { value: 'not_supported' }] },
        after: {
          cells: [
            { name: 'Cooling', controlPath: 'app', value: 'not_supported' },
            { name: 'Saving', controlPath: 'app', value: 'read_write' },
          ],
        },
      },
    ]);
    await nothingNew(second);

    // The file takes the new name over, then goes back.
    const third = await workbook([{ ...ACU, code: 'ACU**Y', gen: 'Gen 5' }, ACK]);
    await imports.run(third);
    expect(await byId(id)).toMatchObject({ code: 'ACU**Y', gen: 'Gen 5', missingSince: null });
    await nothingNew(third);
    const p = await imports.preview(first);
    expect([p.stats.added, p.missing]).toMatchObject([1, [{ modelId: id, newCodes: ['ACU**X'] }]]);
    const missing = [{ modelId: id, action: 'rename', code: 'ACU**X' }] as const;
    await imports.run(first, { missing: [...missing], ids: [] });
    expect((await byId(id)).code).toBe('ACU**X');
    await nothingNew(first);
  });

  it('a model gets its new code and a corrected set in one file', async () => {
    const first = await workbook([ACU, ACK]);
    await imports.run(first, answerAll([fill('ACU**X', 25), fill('ACK**D', 25)]));
    const { id } = await imports.modelByCode('ACU**X');
    await record(id, 25, ['SW-4120', 'SW-7700', 'EE-2214', ''], '2026-12-01');

    // Another model takes the old code in the same file.
    const second = await workbook([
      { ...ACU, code: 'ACV**X', sw: 'SW-4125' },
      { ...ACW, code: 'ACN**X' },
      ACK,
    ]);
    const missing = [{ modelId: id, action: 'rename', code: 'ACV**X' }] as const;
    const done = await imports.run(second, {
      missing: [...missing],
      ids: [correct('ACV**X'), fill('ACN**X', 25)],
    });
    const now = await byId(id);
    expect([now.code, classOf(now, 25).code, setOf(now, 25)]).toEqual([
      'ACV**X',
      'ACV25X',
      ['SW-4125', 'SW-7700', 'EE-2214', '', 'final'],
    ]);
    expect(await historyOf(id, done.id)).toMatchObject([
      { entityType: 'model', before: { code: 'ACU**X' }, after: { code: 'ACV**X' } },
      { entityType: 'class', before: { code: 'ACU25X' }, after: { code: 'ACV25X' } },
      { action: 'corrected', modelCode: 'ACV**X' },
    ]);
    await nothingNew(second);

    // Renamed by hand afterwards, and the model that kept its set is not touched.
    await patch(id, { code: 'ACV**Z' });
    await nothingNew(second);
    expect(setOf(await imports.modelByCode('ACK**D'), 25)![0]).toBe('SW-4120');
  });
});

describe('retired things over three files', () => {
  it('are left alone, and are compared with the file after Restore', async () => {
    const first = await workbook([ACU, ACK]);
    await imports.run(first, answerAll([fill('ACU**X', 25), fill('ACK**D', 25)]));
    const { id } = await imports.modelByCode('ACU**X');
    const eco = await functionNamed('Eco');
    await patch(id, { gen: 'Gen 9', remark: 'Typed' });
    await post(`/catalog/models/${id}/retire`);
    await post(`/catalog/functions/${eco.id}/retire`);
    await nothingNew(first);

    const next = { sw: 'SW-4121', app: { Cool: 'X', Eco: 'O' } };
    const second = await workbook([{ ...ACU, ...next }, ACK]);
    const p = await imports.preview(second);
    expect([newsOf(p), p.warnings.map((w) => w.kind).toSorted()]).toEqual([
      NOTHING,
      ['function_retired', 'model_retired'],
    ]);
    await nothingNew(second);
    const kept = await byId(id);
    expect([kept.gen, setOf(kept, 25)![0]]).toEqual(['Gen 9', 'SW-4120']);

    // Restored: only now what the file has is news.
    await post(`/catalog/functions/${eco.id}/restore`);
    await post(`/catalog/models/${id}/restore`);
    const back = await imports.preview(second);
    expect(back.ids).toMatchObject([{ code: 'ACU**X', required: true }]);
    expect(back.changes.map((c) => c.kind)).toEqual(['spec', 'spec']);
    await imports.run(second, { ids: [newSet('ACU**X', '2026-12-05')] });
    expect(await byId(id)).toMatchObject({ gen: 'Gen 9', remark: 'Typed' });
    expect(await specOf(id, 'Eco')).toBe('read_write');
    await nothingNew(second);

    // Gone from the third file and back: flagged, and nothing else.
    const before = await byId(id);
    const third = await workbook([ACK]);
    await imports.run(third);
    await nothingNew(third);
    expect({ ...(await byId(id)), missingSince: null }).toEqual(before);
    await imports.run(second);
    expect(await byId(id)).toEqual(before);
    await nothingNew(second);
  });
});

describe('a column that was empty in the first file', () => {
  it('is asked about when it gets marks, although it was ignored before', async () => {
    const first = await workbook([ACU]);
    // Turbo has no mark in this file, so `leaveOut` ignores it.
    await imports.run(first, leaveOut);
    await nothingNew(first);

    const second = await workbook([{ ...ACU, app: { ...MARKS.app, Turbo: 'O' } }]);
    expect((await imports.preview(second)).headers).toMatchObject([
      { name: 'Turbo', markCount: 1, suggestion: 'add' },
    ]);
    await imports.run(second, leaveOut);
    expect(await specOf((await imports.modelByCode('ACU**X')).id, 'Turbo')).toBe('read_write');
    await nothingNew(second);
  });
});
