/**
 * The app version a release tests: it follows the release and its rights, is kept unless it is
 * sent, and a retired version is not newly chosen (catalog round 5a).
 */
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import type { AppVersionDTO, DashboardDTO, ReleaseDTO } from '@tmt/shared';
import { ActivityService } from '../src/modules/activity/activity.service.js';
import {
  NO_ID,
  PAST,
  setupAppCatalog,
  type Account,
  type AppCatalog,
} from './catalog-app-helpers.js';
import { expectRefused, queued } from './catalog-helpers.js';
import { errorCode, expectBody } from './helpers.js';

let c: AppCatalog;
let version: AppVersionDTO;
let retired: AppVersionDTO;
let url: string;

beforeAll(async () => {
  c = await setupAppCatalog();
  version = await c.addVersion('1.1');
  retired = await c.addVersion('1.0', { releasedOn: PAST });
  expectBody(await c.as.lead.post(`/app-versions/${retired.id}/retire`), 200);
  url = `/projects/${c.projectId}/releases`;
});
afterAll(() => c.t.close());

const refused = (write: Parameters<typeof expectRefused>[1], status: number, code: string) =>
  expectRefused(c.t, write, status, code);

let releaseNo = 0;
const addRelease = async (more: object = {}) =>
  expectBody<ReleaseDTO>(
    await c.as.lead.post(url, { name: `Release ${releaseNo++}`, ...more }),
    201,
  );
const release = async (id: number) =>
  expectBody<ReleaseDTO[]>(await c.as.lead.get(url), 200).find((r) => r.id === id)!;

it('saves it, keeps it when it is not sent and clears it with null', async () => {
  expect((await addRelease()).appVersionId).toBeNull();
  const made = await addRelease({ appVersionId: version.id });
  expect(made.appVersionId).toBe(version.id);
  const renamed = expectBody<ReleaseDTO>(
    await c.as.lead.patch(`${url}/${made.id}`, { description: 'Only this' }),
    200,
  );
  expect(renamed.appVersionId).toBe(version.id);
  const cleared = expectBody<ReleaseDTO>(
    await c.as.lead.patch(`${url}/${made.id}`, { appVersionId: null }),
    200,
  );
  expect(cleared.appVersionId).toBeNull();
  expect((await release(made.id)).appVersionId).toBeNull();
});

it('keeps the version that another person set while the form was open', async () => {
  const made = await addRelease();
  expectBody(await c.as.admin.patch(`${url}/${made.id}`, { appVersionId: version.id }), 200);
  expectBody(await c.as.lead.patch(`${url}/${made.id}`, { description: 'Saved later' }), 200);
  expect((await release(made.id)).appVersionId).toBe(version.id);
});

it('shows it on the dashboard of the project', async () => {
  const made = await addRelease({ appVersionId: version.id });
  const dashboard = expectBody<DashboardDTO>(
    await c.as.lead.get(`/projects/${c.projectId}/dashboard?releaseId=${made.id}`),
    200,
  );
  expect(dashboard.release?.appVersionId).toBe(version.id);
});

describe('a version that cannot be taken', () => {
  it('refuses one that does not exist', async () => {
    const made = await addRelease();
    await refused(
      () => c.as.lead.post(url, { name: 'x', appVersionId: NO_ID }),
      422,
      'BAD_APP_VERSION',
    );
    await refused(
      () => c.as.lead.patch(`${url}/${made.id}`, { appVersionId: NO_ID, name: 'Changed' }),
      422,
      'BAD_APP_VERSION',
    );
  });

  it('does not newly take a retired one, and keeps a linked one', async () => {
    const made = await addRelease();
    await refused(
      () => c.as.lead.post(url, { name: 'x', appVersionId: retired.id }),
      422,
      'CATALOG_VERSION_RETIRED',
    );
    await refused(
      () => c.as.lead.patch(`${url}/${made.id}`, { appVersionId: retired.id }),
      422,
      'CATALOG_VERSION_RETIRED',
    );
    const v = await c.addVersion('1.2');
    const linked = await addRelease({ appVersionId: v.id });
    expectBody(await c.as.lead.post(`/app-versions/${v.id}/retire`), 200);
    const saved = expectBody<ReleaseDTO>(
      await c.as.lead.patch(`${url}/${linked.id}`, { appVersionId: v.id, name: 'Same link' }),
      200,
    );
    expect(saved.appVersionId).toBe(v.id);
  });

  it('refuses one that was retired while the save waited', async () => {
    const v = await c.addVersion('1.3');
    const made = await addRelease();
    const replies = await queued(
      c.t,
      (tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_app_versions'))`,
      [
        () => c.as.manager.post(`/app-versions/${v.id}/retire`),
        () => c.as.lead.patch(`${url}/${made.id}`, { appVersionId: v.id }),
      ],
    );
    expect(replies.map((r) => [r.status, errorCode(r)])).toEqual([
      [200, undefined],
      [422, 'CATALOG_VERSION_RETIRED'],
    ]);
  });

  it('answers 404 for an unknown release before it looks at the version', async () => {
    await refused(
      () => c.as.lead.patch(`${url}/${NO_ID}`, { appVersionId: NO_ID }),
      404,
      'RELEASE_NOT_FOUND',
    );
  });
});

it('changes nothing when the save fails', async () => {
  const made = await addRelease();
  const log = jest.spyOn(c.t.app.get(ActivityService), 'log');
  try {
    log.mockRejectedValueOnce(new Error('log failed'));
    await refused(
      () => c.as.lead.patch(`${url}/${made.id}`, { appVersionId: version.id }),
      500,
      'INTERNAL_ERROR',
    );
  } finally {
    log.mockRestore();
  }
});

describe('rights', () => {
  const statusOf = async (name: Account) => {
    const made = await addRelease();
    const patched = await c.as[name].patch(`${url}/${made.id}`, { appVersionId: version.id });
    const posted = await c.as[name].post(url, { name: `By ${name}`, appVersionId: version.id });
    return [name, patched.status, posted.status];
  };

  it('lets an admin, a lead and a manager of the project set it', async () => {
    for (const name of ['admin', 'lead', 'manager'] as const) {
      expect(await statusOf(name)).toEqual([name, 200, 201]);
    }
  });

  it('refuses the other members with 403 and everybody else with 404', async () => {
    for (const name of ['developer', 'tester', 'viewer'] as const) {
      expect(await statusOf(name)).toEqual([name, 403, 403]);
    }
    for (const name of ['outsider', 'serverteam', 'otherlead', 'archlead'] as const) {
      expect(await statusOf(name)).toEqual([name, 404, 404]);
    }
    for (const name of ['tech', 'techlead'] as const) {
      expect(await statusOf(name)).toEqual([name, 403, 403]);
    }
  });

  it('lets a lead of another project change app support although the release is refused', async () => {
    const model = await c.addModel('MGR**A');
    const body = await c.planBody([model.id], 'planned', version.id);
    expectBody(await c.as.otherlead.put('/catalog/app-support', body), 200);
    const made = await addRelease();
    await refused(
      () => c.as.otherlead.patch(`${url}/${made.id}`, { appVersionId: version.id }),
      404,
      'PROJECT_NOT_FOUND',
    );
  });
});
