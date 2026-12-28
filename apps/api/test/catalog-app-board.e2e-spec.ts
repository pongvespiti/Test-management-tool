/**
 * The App support plan on the answers of the API: which columns it has after a rename, a retire and
 * a move, and that a confirm saves only the models the person saw (catalog round 5b).
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import {
  appBoard,
  appBoardViewCounts,
  CATALOG_LIMITS,
  catalogModelTotals,
  DEFAULT_APP_BOARD_FILTER,
  type AppVersionDTO,
} from '@tmt/shared';
import { PAST, setupAppCatalog, type AppCatalog } from './catalog-app-helpers.js';
import { expectRefused } from './catalog-helpers.js';
import { expectBody } from './helpers.js';

let c: AppCatalog;

beforeAll(async () => {
  c = await setupAppCatalog();
});
afterAll(() => c.t.close());

/** The columns as `[name, model codes]`, from the two lists the web reads. */
const board = async () => {
  const columns = appBoard(await c.models(), await c.versions(), DEFAULT_APP_BOARD_FILTER, null);
  return columns.map((column) => [
    column.kind === 'version' ? column.version.name : column.kind,
    column.models.map((m) => m.code),
  ]);
};
const patch = async (id: number, change: object) =>
  expectBody<AppVersionDTO>(
    await c.as.lead.patch(`/app-versions/${id}`, {
      ...change,
      updatedAt: (await c.version(id)).updatedAt,
    }),
    200,
  );
const columnOf = async (id: number) => {
  const columns = appBoard(await c.models(), await c.versions(), DEFAULT_APP_BOARD_FILTER, null);
  return columns.find((column) => column.kind === 'version' && column.version.id === id);
};

describe('the columns of the App support plan', () => {
  it('follow a rename, keep a retired version with plans and drop it after the last move', async () => {
    const [first, second] = [await c.addVersion('1.1'), await c.addVersion('1.2')];
    const [a, b] = [await c.addModel('BRD**A'), await c.addModel('BRD**B')];
    await c.plan([a.id, b.id], 'planned', first.id);
    expect(await board()).toEqual([
      ['supported', []],
      ['1.1', ['BRD**A', 'BRD**B']],
      ['1.2', []],
      ['not_planned', []],
      ['not_set', []],
    ]);

    await patch(first.id, { name: '1.10' });
    expect((await board()).slice(1, 3)).toEqual([
      ['1.2', []],
      ['1.10', ['BRD**A', 'BRD**B']],
    ]);

    expectBody(await c.as.lead.post(`/app-versions/${first.id}/retire`), 200);
    await c.plan([a.id], 'planned', second.id, 'The version was dropped');
    expect((await board()).slice(1, 3)).toEqual([
      ['1.2', ['BRD**A']],
      ['1.10', ['BRD**B']],
    ]);
    expect(await columnOf(first.id)).toMatchObject({ version: { retired: true }, confirmed: null });

    // A retired model stands in no column, so it keeps none either.
    expectBody(await c.as.lead.post(`/catalog/models/${b.id}/retire`), 200);
    expect(await columnOf(first.id)).toBeUndefined();
    expectBody(await c.as.lead.post(`/catalog/models/${b.id}/restore`), 200);
    expect(await columnOf(first.id)).toBeDefined();
    await c.plan([b.id], 'planned', second.id, 'The version was dropped');
    expect(await board()).toEqual([
      ['supported', []],
      ['1.2', ['BRD**A', 'BRD**B']],
      ['not_planned', []],
      ['not_set', []],
    ]);
  });

  it('counts the same as the strip of AC models', async () => {
    const models = await c.models();
    expect({ all: models.length, ...catalogModelTotals(models).appSupport }).toEqual(
      appBoardViewCounts(models, DEFAULT_APP_BOARD_FILTER),
    );
  });
});

describe('confirm after a release', () => {
  it('confirms the two models the person saw and leaves one planned meanwhile', async () => {
    const v = await c.addVersion('2.0');
    const models = [];
    for (const code of ['CNF**A', 'CNF**B', 'CNF**C']) models.push(await c.addModel(code));
    const [a, b, late] = models.map((m) => m.id) as [number, number, number];
    await c.plan([a, b], 'planned', v.id);
    const seen = await c.planBody([a, b], 'supported', v.id);

    // Another person plans the third one, then the version comes out.
    const third = await c.planBody([late], 'planned', v.id);
    expectBody(await c.as.manager.put('/catalog/app-support', third), 200);
    await patch(v.id, { releasedOn: PAST });
    expect(await columnOf(v.id)).toMatchObject({ confirmed: { done: 0, total: 3 } });

    expectBody(await c.as.lead.put('/catalog/app-support', seen), 200);
    expect(await columnOf(v.id)).toMatchObject({
      models: [{ code: 'CNF**C' }],
      confirmed: { done: 2, total: 3 },
    });
    const rows = (await c.history('entityType=app_support')).filter(
      (r) => r.action === 'confirmed',
    );
    expect(rows.map((r) => r.modelCode).toSorted()).toEqual(['CNF**A', 'CNF**B']);
    expect(new Set(rows.map((r) => r.operationId)).size).toBe(1);

    await c.plan([late], 'supported', v.id);
    expect(await columnOf(v.id)).toBeUndefined();
  });

  it('confirms none when one of them was moved meanwhile, and names it', async () => {
    const [v, next] = [await c.addVersion('2.1'), await c.addVersion('2.2')];
    const [a, b] = [await c.addModel('CNG**A'), await c.addModel('CNG**B')];
    await c.plan([a.id, b.id], 'planned', v.id);
    await patch(v.id, { releasedOn: PAST });
    const seen = await c.planBody([a.id, b.id], 'supported', v.id);
    await c.plan([b.id], 'planned', next.id, 'Missed it');
    const res = await expectRefused(
      c.t,
      () => c.as.lead.put('/catalog/app-support', seen),
      409,
      'CATALOG_CHANGED',
    );
    expect(res.body).toMatchObject({
      error: { details: { appSupports: [{ modelId: b.id, code: 'CNG**B' }] } },
    });
  });

  it('confirms as many models at once as the limit says, and not one more', async () => {
    const { maxAppSupportModels: most } = CATALOG_LIMITS;
    const v = await c.addVersion('2.3', { releasedOn: PAST });
    const made = await c.t.prisma.db.catalogModel.createManyAndReturn({
      data: Array.from({ length: most + 1 }, (_, i) => ({
        code: `BIG${i}**X`,
        codeKey: `BIG${i}**X`,
        marketStatus: 'current' as const,
        gen: 'G1',
      })),
    });
    const ids = made.map((m) => m.id);
    await c.t.prisma.db.catalogAppSupport.createMany({
      data: ids.map((modelId) => ({ modelId, status: 'planned' as const, plannedVersionId: v.id })),
    });
    const tooMany = await c.planBody(ids, 'supported', v.id);
    await expectRefused(
      c.t,
      () => c.as.lead.put('/catalog/app-support', tooMany),
      400,
      'VALIDATION_ERROR',
    );
    expect(await c.plan(ids.slice(0, most), 'supported', v.id)).toHaveLength(most);
    expect(await columnOf(v.id)).toMatchObject({ confirmed: { done: most, total: most + 1 } });
  });
});
