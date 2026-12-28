/**
 * App versions: who may read and change them, their names, when they are released, retired and
 * deleted, and their history (catalog round 5a).
 */
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import type { AppVersionDTO, CatalogHistoryEntryDTO } from '@tmt/shared';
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
  TOO_BIG_ID,
  type AppCatalog,
} from './catalog-app-helpers.js';
import { details, expectRefused, queued, statuses } from './catalog-helpers.js';
import { anon, API, errorCode, expectBody } from './helpers.js';

let c: AppCatalog;

beforeAll(async () => {
  c = await setupAppCatalog();
});
afterAll(() => c.t.close());

const refused = (write: Parameters<typeof expectRefused>[1], status: number, code: string) =>
  expectRefused(c.t, write, status, code);

/** `PATCH` with the `updatedAt` the version has now. */
const patch = async (id: number, change: object) =>
  c.as.lead.patch(`/app-versions/${id}`, {
    ...change,
    updatedAt: (await c.version(id)).updatedAt,
  });

/** The rows of a version, oldest first, as `[action, before, after, reason]`. */
const rowsOf = async (id: number) =>
  (await c.history(`entityType=app_version&entityId=${id}`))
    .toReversed()
    .map((r: CatalogHistoryEntryDTO) => [r.action, r.before, r.after, r.reason]);

const activity = () =>
  c.t.prisma.db.activityLog.findMany({ where: { entityType: 'catalog_app_version' } });

describe('rights', () => {
  let id: number;
  beforeAll(async () => {
    id = (await c.addVersion('9.0')).id;
  });

  const writes = () =>
    [
      ['post', '/app-versions', { name: '9.9', targetOn: TARGET }],
      ['patch', `/app-versions/${id}`, { note: 'x', updatedAt: new Date().toISOString() }],
      ['delete', `/app-versions/${id}`, undefined],
      ['post', `/app-versions/${id}/retire`, undefined],
      ['post', `/app-versions/${id}/restore`, undefined],
    ] as const;

  it('lets everybody but technicians read the list and its history', async () => {
    for (const name of [...EDITORS, ...READERS]) {
      expect([name, (await c.as[name].get('/app-versions')).status]).toEqual([name, 200]);
      const history = await c.as[name].get('/catalog/history?entityType=app_version');
      expect([name, history.status]).toEqual([name, 200]);
    }
    for (const name of TECHNICIANS) {
      expect([name, (await c.as[name].get('/app-versions')).status]).toEqual([name, 403]);
    }
    expect((await anon(c.t).get(`${API}/app-versions`)).status).toBe(401);
  });

  it('refuses every write of a reader and of a technician', async () => {
    for (const name of [...READERS, ...TECHNICIANS]) {
      for (const [method, url, body] of writes()) {
        const res = await refused(() => c.as[name][method](url, body), 403, refusalOf(name));
        expect([name, method, url, res.status]).toEqual([name, method, url, 403]);
      }
    }
  });

  it('lets an admin, a lead and a manager of any project write', async () => {
    let n = 0;
    for (const name of EDITORS) {
      const made = expectBody<AppVersionDTO>(
        await c.as[name].post('/app-versions', { name: `8.${n++}`, targetOn: TARGET }),
        201,
      );
      const url = `/app-versions/${made.id}`;
      expectBody(await c.as[name].patch(url, { note: 'n', updatedAt: made.updatedAt }), 200);
      expectBody(await c.as[name].post(`${url}/retire`), 200);
      expectBody(await c.as[name].post(`${url}/restore`), 200);
      expectBody(await c.as[name].delete(url), 204);
    }
  });

  it('answers 404 for a version that is not there', async () => {
    for (const bad of [NO_ID, TOO_BIG_ID]) {
      const replies = [
        await c.as.lead.patch(`/app-versions/${bad}`, {
          note: 'x',
          updatedAt: new Date().toISOString(),
        }),
        await c.as.lead.delete(`/app-versions/${bad}`),
        await c.as.lead.post(`/app-versions/${bad}/retire`),
        await c.as.lead.post(`/app-versions/${bad}/restore`),
      ];
      if (bad === TOO_BIG_ID) expect(statuses(...replies)).toEqual([400, 400, 400, 400]);
      else {
        expect(replies.map((r) => [r.status, errorCode(r)])).toEqual(
          replies.map(() => [404, 'CATALOG_VERSION_NOT_FOUND']),
        );
      }
    }
  });
});

describe('names and order', () => {
  it('stores the name without its v and orders by the numbers', async () => {
    const ten = await c.addVersion(' v1.1.10 ');
    expect(ten).toEqual({
      id: expect.any(Number),
      name: '1.1.10',
      targetOn: TARGET,
      releasedOn: null,
      retired: false,
      retiredAt: null,
      note: null,
      supportedModels: 0,
      plannedModels: 0,
      serverModels: 0,
      releases: 0,
      used: false,
      updatedAt: expect.any(String),
    });
    await c.addVersion('1.1.9');
    await c.addVersion('1.1');
    const names = (await c.versions()).map((v) => v.name).filter((n) => n.startsWith('1.1'));
    expect(names).toEqual(['1.1', '1.1.9', '1.1.10']);
  });

  it('refuses the same version written another way and names the one there is', async () => {
    const eight = await c.addVersion('1.1.8');
    const res = await refused(
      () => c.as.lead.post('/app-versions', { name: '1.1.08', targetOn: TARGET }),
      409,
      'CATALOG_VERSION_TAKEN',
    );
    expect(details(res)).toEqual({ id: eight.id, name: '1.1.8', retired: false });

    const two = await c.addVersion('2.2');
    expectBody(await c.as.lead.post(`/app-versions/${two.id}/retire`), 200);
    const again = await refused(
      () => c.as.lead.post('/app-versions', { name: '2.2.0', targetOn: TARGET }),
      409,
      'CATALOG_VERSION_TAKEN',
    );
    expect(details(again)).toEqual({ id: two.id, name: '2.2', retired: true });
    expect((again.body as { error: { message: string } }).error.message).toContain('restore');
  });

  it('refuses a build name and anything that is not numbers with dots', async () => {
    for (const name of ['1.1.7(2.0.0)', 'FW 2.4.0', '1.2.0-beta', 'next']) {
      await refused(
        () => c.as.lead.post('/app-versions', { name, targetOn: TARGET }),
        400,
        'VALIDATION_ERROR',
      );
    }
  });

  it('takes two posts of one version at the same time once', async () => {
    const post = () => c.as.lead.post('/app-versions', { name: '3.3', targetOn: TARGET });
    const replies = await queued(c.t, lockVersions, [post, post]);
    expect(replies.map((r) => r.status)).toEqual([201, 409]);
    expect((await c.versions()).filter((v) => v.name === '3.3')).toHaveLength(1);
  });

  it('renames a version and keeps its own name in another writing', async () => {
    const v = await c.addVersion('4.1');
    const other = await c.addVersion('4.2');
    const model = await c.addModel('RNM**A');
    await c.plan([model.id], 'planned', v.id);

    expectBody(await patch(v.id, { name: '4.1.0' }), 200);
    const taken = await refused(() => patch(v.id, { name: '4.2.0' }), 409, 'CATALOG_VERSION_TAKEN');
    expect(details(taken)).toEqual({ id: other.id, name: '4.2', retired: false });
    const renamed = expectBody<AppVersionDTO>(await patch(v.id, { name: '4.3' }), 200);
    expect([renamed.name, renamed.plannedModels]).toEqual(['4.3', 1]);
    expect((await c.model(model.id)).appSupport?.version).toMatchObject({ id: v.id, name: '4.3' });
    expect((await rowsOf(v.id)).slice(1)).toEqual([
      ['updated', { versionName: '4.1' }, { versionName: '4.1.0' }, null],
      ['updated', { versionName: '4.1.0' }, { versionName: '4.3' }, null],
    ]);
  });
});

describe('release date', () => {
  it('refuses a release date in the future', async () => {
    const date = '2999-01-01';
    await refused(
      () => c.as.lead.post('/app-versions', { name: '5.0', targetOn: TARGET, releasedOn: date }),
      400,
      'VALIDATION_ERROR',
    );
    const v = await c.addVersion('5.0');
    await refused(() => patch(v.id, { releasedOn: date }), 400, 'VALIDATION_ERROR');
  });

  it('changes no model when a version is released', async () => {
    const v = await c.addVersion('5.1');
    const model = await c.addModel('REL**A');
    await c.plan([model.id], 'planned', v.id);
    const before = (await c.model(model.id)).appSupport;

    const released = expectBody<AppVersionDTO>(await patch(v.id, { releasedOn: PAST }), 200);
    expect([released.releasedOn, released.plannedModels, released.supportedModels]).toEqual([
      PAST,
      1,
      0,
    ]);
    const after = (await c.model(model.id)).appSupport;
    expect(after).toEqual({ ...before, version: { ...before!.version, releasedOn: PAST } });
    // Planned models only: the date may be cleared again.
    expectBody(await patch(v.id, { releasedOn: null }), 200);
  });

  it('keeps the date while models are supported since it, retired ones included', async () => {
    const v = await c.addVersion('5.2', { releasedOn: PAST });
    const first = await c.addModel('CLR**A');
    const second = await c.addModel('CLR**B');
    await c.plan([first.id, second.id], 'supported', v.id);
    expectBody(await c.as.lead.post(`/catalog/models/${second.id}/retire`), 200);

    const res = await refused(
      () => patch(v.id, { releasedOn: null }),
      409,
      'CATALOG_VERSION_SUPPORTED',
    );
    expect(details(res)).toEqual({
      models: [
        { id: first.id, code: 'CLR**A', retired: false },
        { id: second.id, code: 'CLR**B', retired: true },
      ],
    });
    expectBody(await patch(v.id, { releasedOn: '2026-01-09' }), 200);

    expectBody(await c.as.lead.post(`/catalog/models/${second.id}/restore`), 200);
    await c.plan([first.id, second.id], 'not_set', null, 'Entered by mistake');
    expectBody(await patch(v.id, { releasedOn: null }), 200);
  });
});

describe('editing', () => {
  it('writes one history row for each changed value, with the reason on each', async () => {
    const v = await c.addVersion('6.0');
    const res = await patch(v.id, {
      name: '6.0',
      targetOn: '2027-04-14',
      releasedOn: PAST,
      note: 'Second store review',
      reason: 'The review took longer.',
    });
    expectBody(res, 200);
    const rows = await c.history(`entityType=app_version&entityId=${v.id}`);
    expect(await rowsOf(v.id)).toEqual([
      [
        'created',
        null,
        { versionName: '6.0', targetOn: TARGET, releasedOn: null, note: null },
        null,
      ],
      ...[
        ['targetOn', TARGET, '2027-04-14'],
        ['releasedOn', null, PAST],
        ['note', null, 'Second store review'],
      ].map(([key, before, after]) => [
        'updated',
        { versionName: '6.0', [key!]: before },
        { versionName: '6.0', [key!]: after },
        'The review took longer.',
      ]),
    ]);
    expect(rows.every((r) => r.modelId === null && r.user?.username === 'lead')).toBe(true);
    expect(new Set(rows.slice(0, 3).map((r) => r.operationId)).size).toBe(1);
  });

  it('needs a reason for a new planned date, also of a released version', async () => {
    const open = await c.addVersion('6.5');
    const out = await c.addVersion('6.6', { releasedOn: PAST });
    for (const v of [open, out]) {
      for (const reason of [undefined, '', '   ']) {
        const res = await refused(
          () => patch(v.id, { targetOn: '2027-04-14', note: 'not saved', reason }),
          422,
          'CATALOG_REASON_REQUIRED',
        );
        expect((res.body as { error: { message: string } }).error.message).toBe(
          'A new planned release date needs a reason',
        );
      }
      expect(await c.version(v.id)).toEqual(v);
      // The rest is changed without one, also beside the same planned date.
      for (const change of [{ name: `${v.name}.0` }, { releasedOn: PAST }, { note: 'n' }]) {
        expectBody(await patch(v.id, { ...change, targetOn: TARGET }), 200);
      }
      const moved = expectBody<AppVersionDTO>(
        await patch(v.id, { targetOn: '2027-04-14', reason: 'Store review' }),
        200,
      );
      expect(moved.targetOn).toBe('2027-04-14');
      expect((await rowsOf(v.id)).at(-1)?.[3]).toBe('Store review');
    }
  });

  it('asks for the reason after every other refusal', async () => {
    const targetOn = '2027-04-14';
    await c.addVersion('6.8');
    const v = await c.addVersion('6.7', { releasedOn: PAST });
    const model = await c.addModel('RSN**A');
    await c.plan([model.id], 'supported', v.id);
    const stale = { targetOn, updatedAt: '2026-01-01T00:00:00.000Z' };
    await refused(() => c.as.lead.patch(`/app-versions/${v.id}`, stale), 409, 'CATALOG_CHANGED');
    await refused(() => patch(v.id, { targetOn, name: '6.8.0' }), 409, 'CATALOG_VERSION_TAKEN');
    await refused(
      () => patch(v.id, { targetOn, releasedOn: null }),
      409,
      'CATALOG_VERSION_SUPPORTED',
    );
    expectBody(await c.as.lead.post(`/app-versions/${v.id}/retire`), 200);
    await refused(() => patch(v.id, { targetOn }), 422, 'CATALOG_VERSION_RETIRED');
  });

  it('writes nothing when nothing changes', async () => {
    const v = await c.addVersion('6.1');
    const before = await rowsOf(v.id);
    const same = expectBody<AppVersionDTO>(
      await patch(v.id, { name: 'v6.1', targetOn: TARGET, note: '', reason: 'No change' }),
      200,
    );
    expect(same).toEqual(v);
    expect(await rowsOf(v.id)).toEqual(before);
  });

  it('refuses an old updatedAt with who changed it and when', async () => {
    const v = await c.addVersion('6.2');
    expectBody(
      await c.as.manager.patch(`/app-versions/${v.id}`, { note: 'a', updatedAt: v.updatedAt }),
      200,
    );
    const res = await refused(
      () => c.as.lead.patch(`/app-versions/${v.id}`, { note: 'b', updatedAt: v.updatedAt }),
      409,
      'CATALOG_CHANGED',
    );
    expect(details(res)).toEqual({
      changedBy: { id: c.userId.manager, username: 'manager', displayName: 'Manager' },
      changedAt: (await c.version(v.id)).updatedAt,
    });
  });

  it('lets one of two edits of one version through', async () => {
    const v = await c.addVersion('6.3');
    const send = (note: string) => () =>
      c.as.lead.patch(`/app-versions/${v.id}`, { note, updatedAt: v.updatedAt });
    const replies = await queued(c.t, lockVersions, [send('first'), send('second')]);
    expect(replies.map((r) => r.status)).toEqual([200, 409]);
    expect((await c.version(v.id)).note).toBe('first');
  });

  it('refuses a body with nothing to change', async () => {
    const v = await c.addVersion('6.4');
    await refused(
      () => c.as.lead.patch(`/app-versions/${v.id}`, { updatedAt: v.updatedAt }),
      400,
      'VALIDATION_ERROR',
    );
  });
});

describe('retire and restore', () => {
  it('keeps the plan of its models and is not edited until restored', async () => {
    const v = await c.addVersion('7.0');
    const model = await c.addModel('RET**A');
    await c.plan([model.id], 'planned', v.id);

    const retired = expectBody<AppVersionDTO>(
      await c.as.manager.post(`/app-versions/${v.id}/retire`),
      200,
    );
    expect([retired.retired, retired.retiredAt, retired.plannedModels]).toEqual([
      true,
      expect.any(String),
      1,
    ]);
    expect((await c.model(model.id)).appSupport).toMatchObject({
      status: 'planned',
      version: { id: v.id, retired: true },
    });
    await refused(() => patch(v.id, { releasedOn: PAST }), 422, 'CATALOG_VERSION_RETIRED');
    // Somebody who saw it before it was retired is told that it changed.
    await refused(
      () => c.as.lead.patch(`/app-versions/${v.id}`, { note: 'x', updatedAt: v.updatedAt }),
      409,
      'CATALOG_CHANGED',
    );
    // Retiring twice writes nothing.
    const again = expectBody<AppVersionDTO>(
      await c.as.lead.post(`/app-versions/${v.id}/retire`),
      200,
    );
    expect(again).toEqual(retired);

    expectBody(await c.as.lead.post(`/app-versions/${v.id}/restore`), 200);
    expectBody(await patch(v.id, { releasedOn: PAST }), 200);
    expect((await rowsOf(v.id)).slice(1, 3)).toEqual([
      [
        'retired',
        { versionName: '7.0', retired: false },
        { versionName: '7.0', retired: true },
        null,
      ],
      [
        'restored',
        { versionName: '7.0', retired: true },
        { versionName: '7.0', retired: false },
        null,
      ],
    ]);
  });
});

describe('delete', () => {
  it('refuses a version that anything uses, and names the models', async () => {
    const v = await c.addVersion('7.1', { releasedOn: PAST });
    const retiredModel = await c.addModel('DEL**A');
    await c.plan([retiredModel.id], 'supported', v.id);
    expectBody(await c.as.lead.post(`/catalog/models/${retiredModel.id}/retire`), 200);
    expect(await c.version(v.id)).toMatchObject({ supportedModels: 0, used: true });

    const res = await refused(
      () => c.as.lead.delete(`/app-versions/${v.id}`),
      409,
      'CATALOG_IN_USE',
    );
    expect(details(res)).toEqual({
      count: 1,
      models: [{ id: retiredModel.id, code: 'DEL**A', retired: true }],
      serverModels: [],
      releases: 0,
    });

    const linked = await c.addVersion('7.2');
    expectBody(
      await c.as.lead.post(`/projects/${c.projectId}/releases`, {
        name: 'R72',
        appVersionId: linked.id,
      }),
      201,
    );
    expect(await c.version(linked.id)).toMatchObject({ releases: 1, used: true });
    const byRelease = await refused(
      () => c.as.lead.delete(`/app-versions/${linked.id}`),
      409,
      'CATALOG_IN_USE',
    );
    expect(details(byRelease)).toEqual({
      count: 1,
      models: [],
      serverModels: [],
      releases: 1,
    });
  });

  it('deletes an unused retired version; histories keep the name of their time', async () => {
    const v = await c.addVersion('7.3');
    const model = await c.addModel('DEL**B');
    await c.plan([model.id], 'planned', v.id);
    await c.plan([model.id], 'not_planned', null, 'Cancelled');
    expectBody(await c.as.lead.post(`/app-versions/${v.id}/retire`), 200);
    expectBody(await c.as.lead.delete(`/app-versions/${v.id}`), 204);

    expect((await c.versions()).some((x) => x.id === v.id)).toBe(false);
    const rows = await rowsOf(v.id);
    expect(rows.map((r) => r[0])).toEqual(['created', 'retired', 'deleted']);
    expect(rows.at(-1)).toEqual([
      'deleted',
      { versionName: '7.3', targetOn: TARGET, releasedOn: null, note: null },
      null,
      null,
    ]);
    const kept = await c.history(`modelId=${model.id}&entityType=app_support`);
    expect(kept.at(-1)!.after?.appVersion).toEqual({
      id: v.id,
      name: '7.3',
      sortKey: '0007.0003.0000.0000',
    });
  });

  it('refuses a delete that waited for a release to take the version', async () => {
    const v = await c.addVersion('7.4');
    const replies = await queued(c.t, lockVersions, [
      () =>
        c.as.lead.post(`/projects/${c.projectId}/releases`, { name: 'R74', appVersionId: v.id }),
      () => c.as.lead.delete(`/app-versions/${v.id}`),
    ]);
    expect(replies.map((r) => r.status)).toEqual([201, 409]);
  });

  it('refuses a release for a version that was deleted while it waited', async () => {
    const v = await c.addVersion('7.5');
    const replies = await queued(c.t, lockVersions, [
      () => c.as.lead.delete(`/app-versions/${v.id}`),
      () =>
        c.as.lead.post(`/projects/${c.projectId}/releases`, { name: 'R75', appVersionId: v.id }),
    ]);
    expect(replies.map((r) => [r.status, errorCode(r)])).toEqual([
      [204, undefined],
      [422, 'BAD_APP_VERSION'],
    ]);
  });
});

describe('a save that fails', () => {
  it('changes nothing', async () => {
    const v = await c.addVersion('7.6');
    const writes = [
      () => c.as.lead.post('/app-versions', { name: '7.7', targetOn: TARGET }),
      () => patch(v.id, { note: 'x' }),
      () => c.as.lead.post(`/app-versions/${v.id}/retire`),
      () => c.as.lead.delete(`/app-versions/${v.id}`),
    ];
    const logged = (await activity()).length;
    const log = jest.spyOn(c.t.app.get(ActivityService), 'log');
    try {
      for (const write of writes) {
        log.mockRejectedValueOnce(new Error('log failed'));
        await refused(write, 500, 'INTERNAL_ERROR');
      }
      expect(log).toHaveBeenCalledTimes(writes.length);
    } finally {
      log.mockRestore();
    }
    expect(await activity()).toHaveLength(logged);
  });
});

/** The lock every write of a version, of an app support and of a release with a version takes. */
function lockVersions(tx: Parameters<Parameters<typeof queued>[1]>[0]) {
  return tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_app_versions'))`;
}
