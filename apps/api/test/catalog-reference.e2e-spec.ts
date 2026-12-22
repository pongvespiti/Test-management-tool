/**
 * The reference class of a model: the one the IDs of the workbook belong to. Setting, moving and
 * taking it away, and what retire and delete do to it.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import type {
  CatalogClassDTO,
  CatalogHistoryEntryDTO,
  CatalogModelDetailDTO,
  CatalogSizeDTO,
} from '@tmt/shared';
import { expectRefused, statuses } from './catalog-helpers.js';
import {
  emptyCatalog,
  importsAs,
  leaveOut,
  newsOf,
  NOTHING,
  workbook,
  type Imports,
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

const CODE = 'ACU**X';
const SIZES = [18, 25, 35];

let t: TestApp;
let lead: Client;
let imports: Imports;
let file: Buffer;
let modelId: number;

beforeAll(async () => {
  t = await createTestApp();
  const { id } = await createUser(t.prisma, 'lead');
  await createProject(t.prisma, 'REF', [{ userId: id, role: 'lead' }]);
  lead = await login(t, 'lead');
  imports = importsAs(t, lead);
  file = await workbook([{ code: CODE, sw: 'SW-4120', eeprom: 'EE-2214', market: 'TH' }]);
});
afterAll(() => t.close());

/** A model with classes 18, 25 and 35, whose IDs were left out of the last file. */
beforeEach(async () => {
  await emptyCatalog(t);
  await imports.run(file, leaveOut);
  modelId = (await model()).id;
  for (const size of SIZES) {
    const { id: sizeId } = expectBody<CatalogSizeDTO>(
      await lead.post('/catalog/sizes', { size }),
      201,
    );
    expectBody(
      await lead.post(`/catalog/models/${modelId}/classes`, { sizeId, marketStatus: null }),
      201,
    );
  }
});

const model = (): Promise<CatalogModelDetailDTO> => imports.modelByCode(CODE);
const classOf = async (size: number): Promise<CatalogClassDTO> =>
  (await model()).classes.find((c) => c.size === size)!;

const patch = async (size: number, body: object) => {
  const { id, updatedAt } = await classOf(size);
  return lead.patch(`/catalog/classes/${id}`, { updatedAt, ...body });
};
const setReference = async (size: number, isReference = true) =>
  expectBody<CatalogClassDTO>(await patch(size, { isReference }), 200);

/** Size of the reference class, and what the last file said. */
const state = async () => {
  const { classes, workbookSwId, workbookEepromId } = await model();
  return [classes.filter((c) => c.isReference).map((c) => c.size), workbookSwId, workbookEepromId];
};

/** The last file is remembered again. */
const remember = async () => {
  await imports.run(file, { ids: [{ code: CODE, action: 'leave_out' }] });
  expect((await state()).slice(1)).toEqual(['SW-4120', 'EE-2214']);
};

const lastOperation = async () => {
  const rows = expectBody<CatalogHistoryEntryDTO[]>(
    await lead.get(`/catalog/history?modelId=${modelId}`),
    200,
  );
  return rows
    .filter((r) => r.operationId === rows[0]!.operationId)
    .map((r) => [r.size, r.action, r.before?.isReference, r.after?.isReference])
    .toReversed();
};

describe('the reference class', () => {
  it('is set, and the file is compared anew', async () => {
    expect(await state()).toEqual([[], 'SW-4120', 'EE-2214']);
    expect(newsOf(await imports.preview(file))).toEqual(NOTHING);
    expect(await setReference(25)).toMatchObject({ size: 25, isReference: true });
    expect(await state()).toEqual([[25], null, null]);
    expect(await lastOperation()).toEqual([[25, 'updated', false, true]]);
    const p = await imports.preview(file);
    expect(p.ids).toMatchObject([{ code: CODE, required: false, referenceSize: 25 }]);
  });

  it('moves to another class; both changes are in the history', async () => {
    await setReference(25);
    await remember();
    await setReference(35);
    expect(await state()).toEqual([[35], null, null]);
    expect(await lastOperation()).toEqual([
      [35, 'updated', false, true],
      [25, 'updated', true, false],
    ]);
  });

  it('is taken away', async () => {
    await setReference(25);
    await remember();
    await setReference(25, false);
    expect(await state()).toEqual([[], null, null]);
    expect(await lastOperation()).toEqual([[25, 'updated', true, false]]);
  });

  it('is saved together with the market status, one history row for each', async () => {
    const saved = await patch(25, { isReference: true, marketStatus: 'new' });
    expect(expectBody(saved, 200)).toMatchObject({ isReference: true, marketStatus: 'new' });
    expect(await lastOperation()).toHaveLength(2);
  });

  it('does not change, and forgets nothing, when it is saved as it is', async () => {
    await setReference(25);
    await remember();
    const before = await model();
    await setReference(25);
    await setReference(35, false);
    expect(expectBody(await patch(25, { marketStatus: 'new' }), 200)).toMatchObject({
      isReference: true,
    });
    expect(await state()).toEqual([[25], 'SW-4120', 'EE-2214']);
    expect((await model()).updatedAt).toBe(before.updatedAt);
  });

  it('is refused for a retired class, and for an old version of a class', async () => {
    const old = await classOf(25);
    await setReference(25);
    await remember();
    expectBody(await lead.post(`/catalog/classes/${(await classOf(35)).id}/retire`), 200);
    const { id, updatedAt } = await classOf(35);
    const url = `/catalog/classes/${id}`;
    await expectRefused(
      t,
      () => lead.patch(url, { updatedAt, isReference: true }),
      422,
      'CATALOG_CLASS_RETIRED',
    );
    await expectRefused(
      t,
      () => lead.patch(`/catalog/classes/${old.id}`, { ...old, isReference: false }),
      409,
      'CATALOG_CHANGED',
    );
  });

  it('stays with a class that is retired, and can then be taken away', async () => {
    await setReference(25);
    await remember();
    expectBody(await lead.post(`/catalog/classes/${(await classOf(25)).id}/retire`), 200);
    expect(await state()).toEqual([[25], 'SW-4120', 'EE-2214']);
    await setReference(25, false);
    expect(await state()).toEqual([[], null, null]);
  });

  it('goes when its class is deleted; deleting another class changes nothing', async () => {
    await setReference(25);
    await remember();
    expect((await lead.delete(`/catalog/classes/${(await classOf(18)).id}`)).status).toBe(204);
    expect(await state()).toEqual([[25], 'SW-4120', 'EE-2214']);
    expect((await lead.delete(`/catalog/classes/${(await classOf(25)).id}`)).status).toBe(204);
    expect(await state()).toEqual([[], null, null]);
    expect(await lastOperation()).toEqual([[25, 'deleted', true, undefined]]);
  });

  it('is only one, also when two are chosen at once', async () => {
    const [a, b] = [await classOf(25), await classOf(35)];
    const choose = ({ id, updatedAt }: CatalogClassDTO) =>
      lead.patch(`/catalog/classes/${id}`, { updatedAt, isReference: true });
    const both = await Promise.all([choose(a), choose(b)]);
    // The second one wins, or was not seen by its person and is refused: never two.
    expect(statuses(...both)[0]).toBe(200);
    expect((await state())[0]).toHaveLength(1);
  });
});
