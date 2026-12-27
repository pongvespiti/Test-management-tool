/**
 * App support of a model: who may set it, which change needs what, all or nothing, two people at
 * once, its history and what it leaves alone (catalog round 5a).
 */
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import type {
  AppVersionDTO,
  CatalogHistoryEntryDTO,
  CatalogModelDetailDTO,
  CatalogModelDTO,
} from '@tmt/shared';
import { appSupportHistoryWords, CSRF_HEADER, CSRF_HEADER_VALUE } from '@tmt/shared';
import { ActivityService } from '../src/modules/activity/activity.service.js';
import {
  EDITORS,
  NO_ID,
  PAST,
  READERS,
  refusalOf,
  setupAppCatalog,
  TARGET,
  TECHNICIANS,
  type AppCatalog,
} from './catalog-app-helpers.js';
import { details, expectRefused, queued } from './catalog-helpers.js';
import { importsAs, leaveOut, workbook } from './catalog-import-helpers.js';
import { anon, API, errorCode, expectBody } from './helpers.js';

let c: AppCatalog;
/** 1.0 released; 1.1 and 1.2 not. */
let released: AppVersionDTO;
let next: AppVersionDTO;
let later: AppVersionDTO;

beforeAll(async () => {
  c = await setupAppCatalog();
  released = await c.addVersion('1.0', { releasedOn: PAST });
  next = await c.addVersion('1.1');
  later = await c.addVersion('1.2');
});
afterAll(() => c.t.close());

const refused = (write: Parameters<typeof expectRefused>[1], status: number, code: string) =>
  expectRefused(c.t, write, status, code);

let modelNo = 0;
const letter = (n: number) => String.fromCharCode(65 + (n % 26));
const addModel = () => {
  const n = modelNo++;
  return c.addModel(`SUP**${letter(Math.floor(n / 26))}${letter(n)}`);
};
const addModels = async (count: number) => {
  const models: CatalogModelDetailDTO[] = [];
  for (let i = 0; i < count; i++) models.push(await addModel());
  return models.map((m) => m.id);
};

const put = (body: object) => () => c.as.lead.put('/catalog/app-support', body);

/** Saves what is there now, which must be refused. */
const refusedPlan = async (
  status: number,
  code: string,
  ...args: Parameters<AppCatalog['planBody']>
) => refused(put(await c.planBody(...args)), status, code);

const rowsOf = async (modelId: number) =>
  (await c.history(`entityType=app_support&entityId=${modelId}`)).toReversed();
const support = async (id: number) => (await c.model(id)).appSupport;

const lockVersions = (tx: Parameters<Parameters<typeof queued>[1]>[0]) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_app_versions'))`;

describe('rights', () => {
  it('lets an editor set it, and refuses readers, technicians and strangers', async () => {
    const [id] = await addModels(1);
    const body = await c.planBody([id!], 'planned', next.id);
    for (const name of [...READERS, ...TECHNICIANS]) {
      await refused(() => c.as[name].put('/catalog/app-support', body), 403, refusalOf(name));
    }
    const noLogin = anon(c.t).put(`${API}/catalog/app-support`).set(CSRF_HEADER, CSRF_HEADER_VALUE);
    expect((await noLogin.send(body)).status).toBe(401);
    for (const name of EDITORS) {
      const fresh = await c.planBody(await addModels(1), 'planned', next.id);
      expectBody(await c.as[name].put('/catalog/app-support', fresh), 200);
    }
  });

  it('shows it to everybody but technicians', async () => {
    const [id] = await addModels(1);
    await c.plan([id!], 'supported', released.id);
    for (const name of [...EDITORS, ...READERS]) {
      const list = expectBody<CatalogModelDTO[]>(await c.as[name].get('/catalog/models'), 200);
      expect(list.find((m) => m.id === id)!.appSupport?.status).toBe('supported');
      expectBody(await c.as[name].get(`/catalog/models/${id}`), 200);
    }
    for (const name of TECHNICIANS) {
      expect((await c.as[name].get('/catalog/models')).status).toBe(403);
      expect((await c.as[name].get(`/catalog/models/${id}`)).status).toBe(403);
      expect((await c.as[name].get('/catalog/history?entityType=app_support')).status).toBe(403);
    }
  });
});

describe('the values of a model', () => {
  it('is null for Not set and names the version of the other statuses', async () => {
    const [id] = await addModels(1);
    expect(await support(id!)).toBeNull();
    const [answer] = await c.plan([id!], 'planned', next.id);
    expect(answer!.appSupport).toEqual({
      status: 'planned',
      updatedAt: expect.any(String),
      version: { id: next.id, name: '1.1', targetOn: TARGET, releasedOn: null, retired: false },
    });
    expect(await support(id!)).toEqual(answer!.appSupport);
    expect((await c.models()).find((m) => m.id === id)).toEqual(answer);

    const [no] = await c.plan([id!], 'not_planned', null, 'Cancelled');
    expect(no!.appSupport).toEqual({
      status: 'not_planned',
      updatedAt: expect.any(String),
      version: null,
    });
    const [cleared] = await c.plan([id!], 'not_set', null, 'Not decided');
    expect(cleared!.appSupport).toBeNull();
    expect(await c.t.prisma.db.catalogAppSupport.count({ where: { modelId: id } })).toBe(0);
  });

  it('refuses a body that names a version for the wrong status, or a model twice', async () => {
    const [id] = await addModels(1);
    const one = { modelId: id, updatedAt: null };
    for (const body of [
      { models: [one], status: 'planned', versionId: null },
      { models: [one], status: 'not_planned', versionId: next.id },
      { models: [one, one], status: 'planned', versionId: next.id },
      { models: [], status: 'planned', versionId: next.id },
      { models: [{ modelId: id }], status: 'planned', versionId: next.id },
    ]) {
      await refused(put(body), 400, 'VALIDATION_ERROR');
    }
  });

  it('takes a Current model that is planned, and asks a reason for every change but two', async () => {
    const [id] = await addModels(1);
    await c.plan([id!], 'not_planned');
    await refusedPlan(422, 'CATALOG_REASON_REQUIRED', [id!], 'planned', next.id);
    await refusedPlan(422, 'CATALOG_REASON_REQUIRED', [id!], 'planned', next.id, '   ');
    await c.plan([id!], 'planned', next.id, 'The product team asked');
    await refusedPlan(422, 'CATALOG_REASON_REQUIRED', [id!], 'planned', later.id);
    await c.plan([id!], 'planned', later.id, 'Not finished in time');
    await c.plan([id!], 'planned', next.id, 'Ready earlier');
    await refusedPlan(422, 'CATALOG_REASON_REQUIRED', [id!], 'not_planned');
    await refusedPlan(422, 'CATALOG_REASON_REQUIRED', [id!], 'not_set');
    await refusedPlan(422, 'CATALOG_REASON_REQUIRED', [id!], 'supported', released.id);
    await c.plan([id!], 'not_set', null, 'Open again');
    const [model] = await c.plan([id!], 'planned', next.id);
    expect([model!.marketStatus, model!.appSupport?.status]).toEqual(['current', 'planned']);

    const rows = await rowsOf(id!);
    const words = appSupportHistoryWords(rows);
    expect(rows.map((r) => [r.action, words.get(r.id), r.reason])).toEqual([
      ['created', 'set_not_planned', null],
      ['updated', 'first_plan', 'The product team asked'],
      ['updated', 'moved_later', 'Not finished in time'],
      ['updated', 'moved_earlier', 'Ready earlier'],
      ['deleted', 'cleared', 'Open again'],
      ['created', 'planned_for', null],
    ]);
    expect(rows[2]).toMatchObject({
      modelId: id,
      modelCode: expect.stringContaining('SUP**'),
      classId: null,
      entityId: id,
      user: { username: 'lead' },
      before: {
        status: 'planned',
        appVersion: { id: next.id, name: '1.1', sortKey: '0001.0001.0000.0000' },
      },
      after: {
        status: 'planned',
        appVersion: { id: later.id, name: '1.2', sortKey: '0001.0002.0000.0000' },
      },
    });
    expect([rows[0]!.before, rows[4]!.after]).toEqual([null, null]);
  });

  it('confirms without a reason, also for a version retired after its release', async () => {
    const v = await c.addVersion('2.0');
    const [id, other] = await addModels(2);
    await c.plan([id!], 'planned', v.id);
    const patch = async () =>
      expectBody(
        await c.as.lead.patch(`/app-versions/${v.id}`, {
          releasedOn: PAST,
          updatedAt: (await c.version(v.id)).updatedAt,
        }),
        200,
      );
    await patch();
    expectBody(await c.as.lead.post(`/app-versions/${v.id}/retire`), 200);

    // Together with a model that was not planned for it, nothing is saved.
    await refusedPlan(422, 'CATALOG_VERSION_RETIRED', [id!, other!], 'supported', v.id);
    const [confirmed] = await c.plan([id!], 'supported', v.id);
    expect(confirmed!.appSupport).toMatchObject({ status: 'supported', version: { id: v.id } });
    expect((await rowsOf(id!)).at(-1)!.action).toBe('confirmed');
  });
});

describe('which version', () => {
  it('refuses a version that does not fit the status', async () => {
    const [id] = await addModels(1);
    await refusedPlan(422, 'CATALOG_VERSION_NOT_RELEASED', [id!], 'supported', next.id);
    await refusedPlan(422, 'CATALOG_VERSION_RELEASED', [id!], 'planned', released.id);
    const retired = await c.addVersion('2.1');
    expectBody(await c.as.lead.post(`/app-versions/${retired.id}/retire`), 200);
    await refusedPlan(422, 'CATALOG_VERSION_RETIRED', [id!], 'planned', retired.id);
    await refusedPlan(422, 'BAD_APP_VERSION', [id!], 'planned', NO_ID);
  });

  it('leaves a model that is at the target alone, whatever happened to the version', async () => {
    const v = await c.addVersion('2.2');
    const [id, fresh] = await addModels(2);
    await c.plan([id!], 'planned', v.id);
    const before = await support(id!);
    expectBody(await c.as.lead.post(`/app-versions/${v.id}/retire`), 200);
    const rows = await rowsOf(id!);
    const [same] = await c.plan([id!], 'planned', v.id);
    expect(same!.appSupport).toEqual({
      ...before,
      version: { ...before!.version, retired: true },
    });
    expect(await rowsOf(id!)).toEqual(rows);
    await refusedPlan(422, 'CATALOG_VERSION_RETIRED', [id!, fresh!], 'planned', v.id);
  });
});

describe('all or nothing', () => {
  it('saves five models as one operation, without the unchanged ones', async () => {
    const ids = await addModels(5);
    await c.plan([ids[0]!], 'planned', next.id);
    const answer = await c.plan(ids, 'planned', next.id);
    expect(answer.map((m) => [m.id, m.appSupport?.status])).toEqual(
      ids.map((id) => [id, 'planned']),
    );
    const rows = (await c.history('entityType=app_support')).filter((r) =>
      ids.slice(1).includes(r.entityId),
    );
    expect(rows).toHaveLength(4);
    expect(new Set(rows.map((r) => r.operationId)).size).toBe(1);
    expect(await rowsOf(ids[0]!)).toHaveLength(1);
  });

  it('shares the reason and changes models of different states together', async () => {
    const [planned, supported, unset] = await addModels(3);
    await c.plan([planned!], 'planned', next.id);
    await c.plan([supported!], 'supported', released.id);
    const answer = await c.plan(
      [planned!, supported!, unset!],
      'planned',
      later.id,
      'One release later',
    );
    expect(answer.map((m) => m.appSupport?.version?.id)).toEqual(Array(3).fill(later.id));
    const rows: CatalogHistoryEntryDTO[] = [];
    for (const id of [planned!, supported!, unset!]) rows.push((await rowsOf(id)).at(-1)!);
    expect(rows.map((r) => [r.action, r.reason])).toEqual([
      ['updated', 'One release later'],
      ['updated', 'One release later'],
      ['created', 'One release later'],
    ]);
    expect(new Set(rows.map((r) => r.operationId)).size).toBe(1);
  });

  it('saves none when one of five is stale', async () => {
    const ids = await addModels(5);
    const body = await c.planBody(ids, 'planned', next.id);
    await c.plan([ids[3]!], 'not_planned');
    const res = await refused(put(body), 409, 'CATALOG_CHANGED');
    const [row] = await rowsOf(ids[3]!);
    const who = { id: c.userId.lead, username: 'lead', displayName: 'Lead' };
    expect(details(res)).toEqual({
      changedBy: who,
      changedAt: row!.at,
      appSupports: [
        {
          modelId: ids[3],
          code: (await c.model(ids[3]!)).code,
          changedBy: who,
          changedAt: row!.at,
        },
      ],
    });
  });

  it('saves none when one of five is retired or gone', async () => {
    const ids = await addModels(5);
    const body = await c.planBody(ids, 'planned', next.id);
    expectBody(await c.as.lead.post(`/catalog/models/${ids[4]}/retire`), 200);
    await refused(put(body), 422, 'CATALOG_MODEL_RETIRED');
    await refused(
      put({
        models: [
          { modelId: ids[0], updatedAt: null },
          { modelId: NO_ID, updatedAt: null },
        ],
        status: 'planned',
        versionId: next.id,
      }),
      404,
      'CATALOG_MODEL_NOT_FOUND',
    );
  });

  it('checks in the documented order', async () => {
    const [retired, stale] = await addModels(2);
    await c.plan([stale!], 'planned', next.id);
    expectBody(await c.as.lead.post(`/catalog/models/${retired}/retire`), 200);
    const old = new Date(0).toISOString();
    const models = (...ids: number[]) =>
      ids.map((modelId) => ({ modelId, updatedAt: modelId === stale ? old : null }));
    const send = (list: ReturnType<typeof models>, versionId: number) =>
      put({ models: list, status: 'supported', versionId });
    // A model that is gone, then the version, then stale, then retired, then version and reason.
    await refused(send(models(NO_ID, stale!), NO_ID), 404, 'CATALOG_MODEL_NOT_FOUND');
    await refused(send(models(stale!, retired!), NO_ID), 422, 'BAD_APP_VERSION');
    await refused(send(models(stale!, retired!), next.id), 409, 'CATALOG_CHANGED');
    await refused(send(models(retired!), next.id), 422, 'CATALOG_MODEL_RETIRED');
  });

  it('changes nothing when the save fails on the way', async () => {
    const ids = await addModels(3);
    await c.plan([ids[0]!], 'planned', next.id);
    await c.plan([ids[1]!], 'supported', released.id);
    const log = jest.spyOn(c.t.app.get(ActivityService), 'log');
    try {
      for (const [status, versionId] of [
        ['planned', later.id],
        ['not_set', null],
      ] as const) {
        const body = await c.planBody(ids, status, versionId, 'Why');
        log.mockRejectedValueOnce(new Error('log failed'));
        await refused(put(body), 500, 'INTERNAL_ERROR');
      }
      expect(log).toHaveBeenCalledTimes(2);
    } finally {
      log.mockRestore();
    }
  });

  it('logs one line of activity for a save and none without a change', async () => {
    const ids = await addModels(2);
    const count = () =>
      c.t.prisma.db.activityLog.count({ where: { entityType: 'catalog_app_support' } });
    const before = await count();
    await c.plan(ids, 'planned', next.id);
    await c.plan(ids, 'planned', next.id);
    expect(await count()).toBe(before + 1);
  });
});

describe('two people at once', () => {
  it('refuses the second of two first sets, who can then apply it again', async () => {
    const [id] = await addModels(1);
    const mine = await c.planBody([id!], 'planned', next.id);
    const theirs = await c.planBody([id!], 'not_planned');
    const replies = await queued(c.t, lockVersions, [
      () => c.as.manager.put('/catalog/app-support', theirs),
      put(mine),
    ]);
    expect(replies.map((r) => [r.status, errorCode(r)])).toEqual([
      [200, undefined],
      [409, 'CATALOG_CHANGED'],
    ]);
    expect(details(replies[1]!)).toMatchObject({
      changedBy: { username: 'manager' },
      appSupports: [{ modelId: id, changedBy: { username: 'manager' } }],
    });
    // Their value is shown, and mine is applied over it with a reason.
    await c.plan([id!], 'planned', next.id, 'Apply mine again');
    expect((await support(id!))!.status).toBe('planned');
  });

  it('refuses an old updatedAt of a model that was changed or cleared meanwhile', async () => {
    const [id] = await addModels(1);
    await c.plan([id!], 'planned', next.id);
    const open = await c.planBody([id!], 'planned', later.id, 'Mine');
    await c.plan([id!], 'planned', later.id, 'Theirs');
    await refused(put(open), 409, 'CATALOG_CHANGED');

    const again = await c.planBody([id!], 'planned', next.id, 'Mine');
    await c.plan([id!], 'not_set', null, 'Cleared');
    const res = await refused(put(again), 409, 'CATALOG_CHANGED');
    expect(details(res)).toMatchObject({
      changedBy: { username: 'lead' },
      changedAt: (await rowsOf(id!)).at(-1)!.at,
    });
  });

  it('answers 409 for an updatedAt that never was', async () => {
    const [id] = await addModels(1);
    const res = await refused(
      put({
        models: [{ modelId: id, updatedAt: new Date(0).toISOString() }],
        status: 'planned',
        versionId: next.id,
      }),
      409,
      'CATALOG_CHANGED',
    );
    expect(details(res)).toMatchObject({ appSupports: [{ modelId: id, changedBy: null }] });
  });

  it('refuses a version that was released or retired while the panel was open', async () => {
    const v = await c.addVersion('3.0');
    const [id] = await addModels(1);
    const planned = await c.planBody([id!], 'planned', v.id);
    const releasing = await queued(c.t, lockVersions, [
      () =>
        c.as.manager.patch(`/app-versions/${v.id}`, { releasedOn: PAST, updatedAt: v.updatedAt }),
      put(planned),
    ]);
    expect(releasing.map((r) => [r.status, errorCode(r)])).toEqual([
      [200, undefined],
      [422, 'CATALOG_VERSION_RELEASED'],
    ]);
    const supported = await c.planBody([id!], 'supported', v.id);
    const retired = await queued(c.t, lockVersions, [
      () => c.as.manager.post(`/app-versions/${v.id}/retire`),
      put(supported),
    ]);
    expect(retired.map((r) => [r.status, errorCode(r)])).toEqual([
      [200, undefined],
      [422, 'CATALOG_VERSION_RETIRED'],
    ]);
    expect(await support(id!)).toBeNull();
  });

  it('keeps the release date of a version that got a supported model meanwhile', async () => {
    const v = await c.addVersion('3.1', { releasedOn: PAST });
    const [id] = await addModels(1);
    const replies = await queued(c.t, lockVersions, [
      put(await c.planBody([id!], 'supported', v.id)),
      () => c.as.lead.patch(`/app-versions/${v.id}`, { releasedOn: null, updatedAt: v.updatedAt }),
    ]);
    expect(replies.map((r) => [r.status, errorCode(r)])).toEqual([
      [200, undefined],
      [409, 'CATALOG_VERSION_SUPPORTED'],
    ]);
  });

  it('serialises with a delete of the model', async () => {
    const [id] = await addModels(1);
    const body = await c.planBody([id!], 'planned', next.id);
    const replies = await queued(
      c.t,
      (tx) => tx.$queryRaw`SELECT id FROM catalog_models WHERE id = ${id} FOR UPDATE`,
      [() => c.as.lead.delete(`/catalog/models/${id}`), put(body)],
    );
    expect(replies.map((r) => r.status)).toEqual([204, 404]);
  });
});

describe('what a change leaves alone', () => {
  it('keeps the updatedAt of the model, so an open Edit details still saves', async () => {
    const [id] = await addModels(1);
    const open = await c.model(id!);
    await c.plan([id!], 'planned', next.id);
    expect((await c.model(id!)).updatedAt).toBe(open.updatedAt);
    expectBody(
      await c.as.lead.patch(`/catalog/models/${id}`, { gen: 'G2', updatedAt: open.updatedAt }),
      200,
    );
  });

  it('writes no row of a model when a target date changes', async () => {
    const v = await c.addVersion('3.2');
    const [id] = await addModels(1);
    await c.plan([id!], 'planned', v.id);
    const rows = await c.history(`modelId=${id}`);
    expectBody(
      await c.as.lead.patch(`/app-versions/${v.id}`, {
        targetOn: '2027-06-30',
        reason: 'The store review takes longer',
        updatedAt: v.updatedAt,
      }),
      200,
    );
    expect(await c.history(`modelId=${id}`)).toEqual(rows);
    expect((await support(id!))!.version!.targetOn).toBe('2027-06-30');
  });

  it('deletes a model with its app support and keeps the earlier rows', async () => {
    const [id] = await addModels(1);
    await c.plan([id!], 'planned', next.id);
    const { code } = await c.model(id!);
    expectBody(await c.as.lead.delete(`/catalog/models/${id}`), 204);
    expect(await c.t.prisma.db.catalogAppSupport.count({ where: { modelId: id } })).toBe(0);
    const rows = await rowsOf(id!);
    expect(rows.map((r) => [r.action, r.modelCode])).toEqual([['created', code]]);
  });

  it('keeps an open import preview after a change of app support and of a version', async () => {
    const imports = importsAs(c.t, c.as.lead);
    const file = await workbook([
      {
        code: 'IMP**A',
        sw: 'SW-4120',
        eeprom: 'EE-2214',
        gen: 'Gen 4',
        market: 'TH',
        status: 'CUR',
      },
    ]);
    const [id, other] = await addModels(2);
    const open = await imports.preview(file);
    // The models of the other tests are not in the file: they are kept.
    const confirm = (fingerprint: string) =>
      imports.confirmRequest(file, fingerprint, leaveOut(open));
    await c.plan([id!], 'planned', next.id);
    await c.addVersion('3.3');
    expectBody(await confirm(open.fingerprint), 201);

    // A change of a model itself still makes a preview out of date, and names who made it,
    // also when the app plan was changed after it.
    const second = await imports.preview(file);
    expectBody(await c.as.manager.post(`/catalog/models/${other}/retire`), 200);
    await c.plan([id!], 'not_planned', null, 'Cancelled');
    const res = await refused(() => confirm(second.fingerprint), 409, 'CATALOG_IMPORT_CHANGED');
    expect(details(res)).toMatchObject({ changedBy: { username: 'manager' } });
  });
});
