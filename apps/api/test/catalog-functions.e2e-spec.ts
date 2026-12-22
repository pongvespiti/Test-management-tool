/**
 * Unit functions and the declared spec: names and order, saving the spec with the values that were
 * seen, retiring, deleting and merging, the matrix, and the history of each.
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type {
  CatalogFunctionDTO,
  CatalogFunctionMatrixDTO,
  CatalogHistoryEntryDTO,
  CatalogMergePreviewDTO,
  CatalogModelDetailDTO,
  CatalogModelSpecsDTO,
  CatalogSpecValue,
  CatalogControlPath,
} from '@tmt/shared';
import type { Response } from 'supertest';
import { details, expectRefused, statuses, waitForBlocked } from './catalog-helpers.js';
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

beforeAll(async () => {
  t = await createTestApp();
  const leadId = (await createUser(t.prisma, 'lead')).id;
  const managerId = (await createUser(t.prisma, 'manager')).id;
  await createProject(t.prisma, 'FUN', [
    { userId: leadId, role: 'lead' },
    { userId: managerId, role: 'manager' },
  ]);
  lead = await login(t, 'lead');
  manager = await login(t, 'manager');
});
afterAll(() => t.close());

// ---------------------------------------------------------------- helpers

let no = 0;
/** A group or model code no other test uses. */
const unique = (stem: string) =>
  `${stem}${String.fromCharCode(65 + Math.floor(no / 26), 65 + (no++ % 26))}`;

const addFunction = async (groupName: string, name: string) =>
  expectBody<CatalogFunctionDTO>(await lead.post('/catalog/functions', { groupName, name }), 201);

const addModel = async (code = `${unique('ACU')}**X`) =>
  expectBody<CatalogModelDetailDTO>(
    await lead.post('/catalog/models', {
      code,
      markets: ['TH'],
      marketStatus: 'current',
      gen: 'G1',
      sizeIds: [],
    }),
    201,
  );

const functions = async () =>
  expectBody<CatalogFunctionDTO[]>(await lead.get('/catalog/functions'), 200);
const functionById = async (id: number) => (await functions()).find((f) => f.id === id);
const inGroup = async (groupName: string) =>
  (await functions()).filter((f) => f.groupName === groupName).map((f) => f.name);

const specs = async (modelId: number) =>
  expectBody<CatalogModelSpecsDTO>(await lead.get(`/catalog/models/${modelId}/specs`), 200);

const cell = (
  { id }: CatalogFunctionDTO,
  controlPath: CatalogControlPath,
  value: CatalogSpecValue,
  seen: CatalogSpecValue = 'unknown',
) => ({ functionId: id, controlPath, value, seen });

const save = (modelId: number, ...changes: ReturnType<typeof cell>[]) =>
  lead.put(`/catalog/models/${modelId}/specs`, { changes });

/** The stored cells of a model for these functions, as short lines. */
async function storedCells(modelId: number): Promise<string[]> {
  const rows = await t.prisma.db.catalogSpec.findMany({
    where: { modelId },
    orderBy: [{ functionId: 'asc' }, { controlPath: 'asc' }],
  });
  return rows.map((r) => `${r.functionId} ${r.controlPath} ${r.value}`);
}

const history = async (query: string) =>
  expectBody<CatalogHistoryEntryDTO[]>(await lead.get(`/catalog/history?${query}`), 200);

const patch = (f: CatalogFunctionDTO, body: object) =>
  lead.patch(`/catalog/functions/${f.id}`, { updatedAt: f.updatedAt, ...body });

const refused = (write: () => PromiseLike<Response>, status: number, code: string) =>
  expectRefused(t, write, status, code);

// ---------------------------------------------------------------- tests

describe('functions', () => {
  it('go to the end of their group; names are tidied and unique without case', async () => {
    const group = unique('Group ');
    const eco = await addFunction(group, '  Eco   mode ');
    expect(eco).toMatchObject({
      name: 'Eco mode',
      nameTh: null,
      sortOrder: 1,
      modelCount: 0,
      deletable: true,
      retiredAt: null,
    });
    const fan = await addFunction(group.toUpperCase(), 'Fan');
    expect(fan).toMatchObject({ groupName: group, groupOrder: eco.groupOrder, sortOrder: 2 });
    const next = await addFunction(unique('Group '), 'Eco mode');
    expect(next.groupOrder).toBe(eco.groupOrder + 1);

    const res = await refused(
      () => lead.post('/catalog/functions', { groupName: group, name: 'ECO MODE' }),
      409,
      'CATALOG_FUNCTION_NAME_TAKEN',
    );
    expect(details(res)).toEqual({
      functionId: eco.id,
      groupName: group,
      name: 'Eco mode',
      retired: false,
    });
    await refused(() => patch(fan, { name: 'eco mode' }), 409, 'CATALOG_FUNCTION_NAME_TAKEN');
    expect(expectBody(await patch(fan, { name: 'FAN', nameTh: 'thai' }), 200)).toMatchObject({
      name: 'FAN',
      nameTh: 'thai',
    });
  });

  it('move up and down inside their group, past retired ones, with one history row', async () => {
    const group = unique('Group ');
    const a = await addFunction(group, 'A');
    const b = await addFunction(group, 'B');
    const c = await addFunction(group, 'C');
    expectBody(await lead.post(`/catalog/functions/${b.id}/retire`), 200);

    expectBody(await patch(c, { move: 'up' }), 200);
    expect(await inGroup(group)).toEqual(['C', 'B', 'A']);
    const rows = await history(`entityType=function&entityId=${c.id}`);
    expect(rows.filter((r) => r.action === 'updated')).toMatchObject([
      { before: { sortOrder: 3 }, after: { sortOrder: 1 } },
    ]);
    // The other one was renumbered, so its old updatedAt is refused.
    await refused(() => patch(a, { move: 'up' }), 409, 'CATALOG_CHANGED');

    const top = (await functionById(c.id))!;
    const before = await history(`entityType=function&entityId=${c.id}`);
    expectBody(await patch(top, { move: 'up' }), 200);
    expect(await history(`entityType=function&entityId=${c.id}`)).toEqual(before);
  });

  it('refuses bad input and unknown functions', async () => {
    const f = await addFunction(unique('Group '), 'A');
    for (const [body, url] of [
      [{ groupName: ' ', name: 'A' }, '/catalog/functions'],
      [{ groupName: 'G', name: 'x'.repeat(81) }, '/catalog/functions'],
    ] as const) {
      await refused(() => lead.post(url, body), 400, 'VALIDATION_ERROR');
    }
    await refused(() => patch(f, {}), 400, 'VALIDATION_ERROR');
    await refused(
      () => patch({ ...f, id: NO_ID }, { name: 'B' }),
      404,
      'CATALOG_FUNCTION_NOT_FOUND',
    );
    for (const action of ['retire', 'restore']) {
      await refused(
        () => lead.post(`/catalog/functions/${NO_ID}/${action}`),
        404,
        'CATALOG_FUNCTION_NOT_FOUND',
      );
    }
    await refused(
      () => lead.delete(`/catalog/functions/${NO_ID}`),
      404,
      'CATALOG_FUNCTION_NOT_FOUND',
    );
  });
});

describe('declared spec', () => {
  it('saves the changed values with one history row for the save', async () => {
    const group = unique('Group ');
    const eco = await addFunction(group, 'Eco');
    const fan = await addFunction(group, 'Fan');
    const model = await addModel();
    expect(await specs(model.id)).toMatchObject({ modelId: model.id, specs: [] });

    expectBody(await save(model.id, cell(eco, 'app', 'read_write')), 200);
    const saved = expectBody<CatalogModelSpecsDTO>(
      await save(
        model.id,
        cell(fan, 'remote', 'not_supported'),
        cell(eco, 'app', 'read_only', 'read_write'),
        cell(eco, 'remote', 'unknown'),
      ),
      200,
    );
    expect(saved.specs.filter((s) => s.functionId === eco.id)).toEqual([
      { functionId: eco.id, controlPath: 'app', value: 'read_only' },
    ]);
    expect(await storedCells(model.id)).toEqual([
      `${eco.id} app read_only`,
      `${fan.id} remote not_supported`,
    ]);

    const rows = (await history(`modelId=${model.id}`)).filter((r) => r.entityType === 'spec');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      action: 'updated',
      entityId: model.id,
      modelCode: model.code,
      before: {
        cells: [
          { name: 'Eco', controlPath: 'app', value: 'read_write' },
          { name: 'Fan', controlPath: 'remote', value: 'unknown' },
        ],
      },
      after: {
        cells: [
          { name: 'Eco', controlPath: 'app', value: 'read_only' },
          { name: 'Fan', controlPath: 'remote', value: 'not_supported' },
        ],
      },
    });
    expect((await functionById(eco.id))!.modelCount).toBe(1);

    // The same values again write nothing.
    expectBody(await save(model.id, cell(eco, 'app', 'read_only', 'read_only')), 200);
    expect(await history(`modelId=${model.id}&entityType=spec`)).toHaveLength(2);
  });

  it('saves nothing when one value is not the one that was seen', async () => {
    const group = unique('Group ');
    const eco = await addFunction(group, 'Eco');
    const fan = await addFunction(group, 'Fan');
    const model = await addModel();
    expectBody(await save(model.id, cell(eco, 'app', 'read_write')), 200);
    const res = await refused(
      () => save(model.id, cell(fan, 'app', 'read_only'), cell(eco, 'app', 'not_supported')),
      409,
      'CATALOG_CHANGED',
    );
    expect(details(res)).toMatchObject({
      changedBy: { username: 'lead' },
      cells: [{ functionId: eco.id, controlPath: 'app', value: 'read_write' }],
    });
    // Also a cell that nobody saved.
    await refused(
      () => save(model.id, cell(fan, 'app', 'read_only', 'read_write')),
      409,
      'CATALOG_CHANGED',
    );
  });

  it('lets one of two saves that saw the same value win', async () => {
    const eco = await addFunction(unique('Group '), 'Eco');
    const model = await addModel();
    const [a, b] = await Promise.all([
      save(model.id, cell(eco, 'app', 'read_write')),
      manager.put(`/catalog/models/${model.id}/specs`, {
        changes: [cell(eco, 'app', 'read_only')],
      }),
    ]);
    expect(statuses(a, b)).toEqual([200, 409]);
    const winner = a.status === 200 ? 'read_write' : 'read_only';
    expect(await storedCells(model.id)).toEqual([`${eco.id} app ${winner}`]);
    expect(await history(`modelId=${model.id}&entityType=spec`)).toHaveLength(1);
  });

  it('waits for a retire and then refuses the function', async () => {
    const eco = await addFunction(unique('Group '), 'Eco');
    const model = await addModel();
    let saving: Promise<Response>;
    await t.prisma.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_functions'))`;
      saving = Promise.resolve(save(model.id, cell(eco, 'app', 'read_write')));
      await waitForBlocked(t);
      await tx.catalogFunction.update({ where: { id: eco.id }, data: { retiredAt: new Date() } });
    });
    const res = await saving!;
    expect([res.status, errorCode(res)]).toEqual([422, 'CATALOG_FUNCTION_RETIRED']);
    expect(await storedCells(model.id)).toEqual([]);
  });

  it('refuses unknown functions, models and input', async () => {
    const eco = await addFunction(unique('Group '), 'Eco');
    const model = await addModel();
    const change = cell(eco, 'app', 'read_write');
    await refused(
      () => save(model.id, { ...change, functionId: NO_ID }),
      422,
      'BAD_CATALOG_FUNCTION',
    );
    await refused(() => save(NO_ID, change), 404, 'CATALOG_MODEL_NOT_FOUND');
    await refused(() => save(model.id, change, change), 400, 'VALIDATION_ERROR');
    await refused(() => save(model.id), 400, 'VALIDATION_ERROR');
    expect((await lead.get(`/catalog/models/${NO_ID}/specs`)).status).toBe(404);
  });
});

describe('retire and delete', () => {
  it('hides a retired function with its values, which Restore brings back', async () => {
    const eco = await addFunction(unique('Group '), 'Eco');
    const model = await addModel();
    expectBody(await save(model.id, cell(eco, 'app', 'read_write')), 200);
    const matrix = async () => {
      const body = expectBody<CatalogFunctionMatrixDTO>(
        await lead.get('/catalog/function-matrix'),
        200,
      );
      return {
        listed: body.functions.some((f) => f.id === eco.id),
        specs: body.models.find((m) => m.id === model.id)?.specs,
      };
    };
    const shown = [{ functionId: eco.id, controlPath: 'app', value: 'read_write' }];
    expect(await matrix()).toEqual({ listed: true, specs: shown });

    expectBody(await lead.post(`/catalog/functions/${eco.id}/retire`), 200);
    expect(await matrix()).toEqual({ listed: false, specs: [] });
    const hidden = await specs(model.id);
    expect(hidden.specs).toEqual([]);
    expect(hidden.functions.some((f) => f.id === eco.id)).toBe(false);
    expect((await functionById(eco.id))!.retiredAt).not.toBeNull();
    await refused(
      () => save(model.id, cell(eco, 'app', 'read_only', 'read_write')),
      422,
      'CATALOG_FUNCTION_RETIRED',
    );

    expectBody(await lead.post(`/catalog/functions/${eco.id}/restore`), 200);
    expect(await matrix()).toEqual({ listed: true, specs: shown });
  });

  it('leaves retired models out of the matrix', async () => {
    const model = await addModel();
    expectBody(await lead.post(`/catalog/models/${model.id}/retire`), 200);
    const { models } = expectBody<CatalogFunctionMatrixDTO>(
      await lead.get('/catalog/function-matrix'),
      200,
    );
    expect(models.some((m) => m.id === model.id)).toBe(false);
  });

  it('deletes only a function without a value and without a header', async () => {
    const group = unique('Group ');
    const used = await addFunction(group, 'Used');
    const header = await addFunction(group, 'Header');
    const emptied = await addFunction(group, 'Emptied');
    const model = await addModel();
    expectBody(
      await save(model.id, cell(used, 'app', 'read_write'), cell(emptied, 'app', 'read_only')),
      200,
    );
    expectBody(await save(model.id, cell(emptied, 'app', 'unknown', 'read_only')), 200);
    await t.prisma.db.catalogFunctionHeader.create({
      data: { headerKey: `${group}\tx`, functionId: header.id },
    });

    await refused(() => lead.delete(`/catalog/functions/${used.id}`), 409, 'CATALOG_IN_USE');
    await refused(() => lead.delete(`/catalog/functions/${header.id}`), 409, 'CATALOG_IN_USE');
    expect((await lead.delete(`/catalog/functions/${emptied.id}`)).status).toBe(204);
    expect(await inGroup(group)).toEqual(['Used', 'Header']);
    expect((await history(`entityType=function&entityId=${emptied.id}`))[0]).toMatchObject({
      action: 'deleted',
      before: { name: 'Emptied', groupName: group },
      after: null,
    });
    // The spec history keeps the name.
    const [newest] = await history(`modelId=${model.id}&entityType=spec`);
    expect(newest!.before!.cells![0]).toMatchObject({ name: 'Emptied' });
  });

  it('lets a model with spec values be deleted; they go with it', async () => {
    const eco = await addFunction(unique('Group '), 'Eco');
    const model = await addModel();
    expectBody(await save(model.id, cell(eco, 'app', 'read_write')), 200);
    expect((await lead.delete(`/catalog/models/${model.id}`)).status).toBe(204);
    expect(await storedCells(model.id)).toEqual([]);
    expect((await functionById(eco.id))!.deletable).toBe(true);
  });
});

describe('merge', () => {
  async function pair() {
    const group = unique('Group ');
    const target = await addFunction(group, 'Eco');
    const duplicate = await addFunction(group, 'Eco mode');
    const same = await addModel();
    const differs = await addModel();
    expectBody(await save(same.id, cell(duplicate, 'app', 'read_only')), 200);
    expectBody(await save(same.id, cell(target, 'remote', 'read_write')), 200);
    expectBody(await save(differs.id, cell(target, 'app', 'read_write')), 200);
    expectBody(await save(differs.id, cell(duplicate, 'app', 'not_supported')), 200);
    await t.prisma.db.catalogFunctionHeader.createMany({
      data: [
        { headerKey: `${group}\told`, functionId: duplicate.id },
        // Its own name, ignored by an import before.
        { headerKey: `${group.toLowerCase()}\teco mode`, functionId: null },
      ],
    });
    const merge = (choices: object[] = []) =>
      lead.post(`/catalog/functions/${target.id}/merge`, { fromId: duplicate.id, choices });
    return { group, target, duplicate, same, differs, merge };
  }

  it('asks for the value where both have one, and changes nothing until then', async () => {
    const { target, duplicate, differs, merge } = await pair();
    const conflict = {
      modelId: differs.id,
      modelCode: differs.code,
      controlPath: 'app',
      targetValue: 'read_write',
      duplicateValue: 'not_supported',
    };
    const preview = expectBody<CatalogMergePreviewDTO>(
      await lead.get(`/catalog/functions/${target.id}/merge-preview?from=${duplicate.id}`),
      200,
    );
    expect(preview).toMatchObject({
      target: { id: target.id },
      duplicate: { id: duplicate.id, modelCount: 2 },
      movedCount: 1,
    });
    expect(preview.conflicts).toEqual([conflict]);

    for (const choices of [
      [],
      // Neither of the two values.
      [{ modelId: differs.id, controlPath: 'app', value: 'read_only' }],
    ]) {
      const res = await refused(() => merge(choices), 422, 'CATALOG_MERGE_CHOICES');
      expect(details(res)).toEqual({ conflicts: [conflict] });
    }
  });

  it('moves values and headers, removes the duplicate and keeps every old value', async () => {
    const { group, target, same, differs, merge } = await pair();
    const merged = expectBody<CatalogFunctionDTO>(
      await merge([{ modelId: differs.id, controlPath: 'app', value: 'not_supported' }]),
      200,
    );
    expect(merged).toMatchObject({ id: target.id, modelCount: 2, deletable: false });
    expect(await inGroup(group)).toEqual(['Eco']);
    expect(await storedCells(same.id)).toEqual([
      `${target.id} app read_only`,
      `${target.id} remote read_write`,
    ]);
    expect(await storedCells(differs.id)).toEqual([`${target.id} app not_supported`]);
    // The old headers, and the old name of the duplicate, keep working.
    const headers = await t.prisma.db.catalogFunctionHeader.findMany({
      where: { headerKey: { startsWith: group, mode: 'insensitive' } },
      orderBy: { headerKey: 'asc' },
    });
    expect(headers.map((h) => h.functionId)).toEqual([target.id, target.id]);
    expect((await history(`entityType=function&entityId=${target.id}`))[0]).toMatchObject({
      action: 'merged',
      before: { name: 'Eco mode', groupName: group },
      after: { name: 'Eco', groupName: group },
    });
    // The history of the model tells what the merge did, with the value that was not kept.
    expect((await history(`modelId=${differs.id}`))[0]).toMatchObject({
      entityType: 'spec',
      before: {
        cells: [
          { name: 'Eco', controlPath: 'app', value: 'read_write' },
          { name: 'Eco mode', controlPath: 'app', value: 'not_supported' },
        ],
      },
      after: {
        cells: [
          { name: 'Eco', controlPath: 'app', value: 'not_supported' },
          { name: 'Eco mode', controlPath: 'app', value: 'unknown' },
        ],
      },
    });
  });

  it('refuses itself, unknown functions and a retired target', async () => {
    const { target, duplicate } = await pair();
    const merge = (into: number, fromId: number) =>
      lead.post(`/catalog/functions/${into}/merge`, { fromId });
    await refused(() => merge(target.id, target.id), 422, 'CATALOG_MERGE_SELF');
    await refused(() => merge(target.id, NO_ID), 422, 'BAD_CATALOG_FUNCTION');
    await refused(() => merge(NO_ID, duplicate.id), 404, 'CATALOG_FUNCTION_NOT_FOUND');
    expectBody(await lead.post(`/catalog/functions/${target.id}/retire`), 200);
    await refused(() => merge(target.id, duplicate.id), 422, 'CATALOG_FUNCTION_RETIRED');
  });
});
