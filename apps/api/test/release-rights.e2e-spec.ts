/** Who may create, edit and delete the releases of a project and their builds, for every role. */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { BuildDTO, ReleaseDTO } from '@tmt/shared';
import { setupAppCatalog, type Account, type AppCatalog } from './catalog-app-helpers.js';
import { anon, API, createProject, createUser, errorCode, expectBody, login } from './helpers.js';
import type { Client } from './helpers.js';

let c: AppCatalog;
let url: string;
let othermanager: Client;

/** Everybody who is not in the project, whatever they may do elsewhere. */
const OUTSIDE = ['outsider', 'serverteam', 'otherlead', 'archlead', 'othermanager'] as const;
type Person = Account | 'othermanager';

const client = (name: Person) => (name === 'othermanager' ? othermanager : c.as[name]);

beforeAll(async () => {
  c = await setupAppCatalog();
  const { id } = await createUser(c.t.prisma, 'othermanager');
  await createProject(c.t.prisma, 'OT2', [{ userId: id, role: 'manager' }]);
  othermanager = await login(c.t, 'othermanager');
  url = `/projects/${c.projectId}`;
});
afterAll(() => c.t.close());

const stored = {
  releases: () => c.t.prisma.db.release.findMany({ orderBy: { id: 'asc' } }),
  builds: () => c.t.prisma.db.build.findMany({ orderBy: { id: 'asc' } }),
};

const addRelease = async (name: string) =>
  expectBody<ReleaseDTO>(await c.as.lead.post(`${url}/releases`, { name }), 201);

const everyField = {
  description: 'What it tests',
  startDate: '2027-01-04',
  endDate: '2027-01-29',
  status: 'completed',
};

describe('releases', () => {
  it.each(['admin', 'lead', 'manager'] as const)(
    'lets a %s create, edit every field and delete',
    async (name) => {
      const version = await c.addVersion(`1.${['admin', 'lead', 'manager'].indexOf(name)}`);
      const fields = { ...everyField, appVersionId: version.id };
      const made = expectBody<ReleaseDTO>(
        await client(name).post(`${url}/releases`, { name: `By ${name}`, ...fields }),
        201,
      );
      expect(made).toMatchObject({ name: `By ${name}`, ...fields });
      const change = {
        name: `Changed by ${name}`,
        description: 'Changed',
        startDate: '2027-02-01',
        endDate: '2027-02-26',
        status: 'active',
        appVersionId: null,
      };
      const one = `${url}/releases/${made.id}`;
      expect(expectBody<ReleaseDTO>(await client(name).patch(one, change), 200)).toMatchObject(
        change,
      );
      expectBody(await client(name).delete(one), 204);
    },
  );

  it.each([
    ...(['developer', 'tester', 'viewer', 'tech', 'techlead'] as const).map(
      (name) => [name, 403] as const,
    ),
    ...OUTSIDE.map((name) => [name, 404] as const),
  ])('refuses every write of %s with %i', async (name, status) => {
    const { id } = await addRelease(`Kept from ${name}`);
    const before = await stored.releases();
    const replies = [
      await client(name).post(`${url}/releases`, { name: 'x' }),
      await client(name).patch(`${url}/releases/${id}`, { name: 'x' }),
      await client(name).delete(`${url}/releases/${id}`),
    ];
    expect(replies.map((r) => r.status)).toEqual([status, status, status]);
    expect(await stored.releases()).toEqual(before);
  });

  it('names both roles in the refusal', async () => {
    const res = await c.as.tester.post(`${url}/releases`, { name: 'x' });
    expect(errorCode(res)).toBe('FORBIDDEN');
    expect((res.body as { error: { message: string } }).error.message).toBe(
      'This action needs the manager or lead role in project CAT',
    );
  });

  it('refuses somebody who is not signed in', async () => {
    expect((await anon(c.t).get(`${API}${url}/releases`)).status).toBe(401);
  });
});

describe('builds', () => {
  it.each(['admin', 'lead', 'manager', 'tester'] as const)(
    'lets a %s create, edit and delete',
    async (name) => {
      const release = await addRelease(`Builds of ${name}`);
      const made = expectBody<BuildDTO>(
        await client(name).post(`${url}/releases/${release.id}/builds`, { name: '1.1.7(1.0.0)' }),
        201,
      );
      const one = `${url}/builds/${made.id}`;
      const change = { name: '1.1.7(2.0.0)', notes: 'Second', builtDate: '2026-11-08' };
      expect(expectBody<BuildDTO>(await client(name).patch(one, change), 200)).toMatchObject(
        change,
      );
      expectBody(await client(name).delete(one), 204);
    },
  );

  it.each([
    ...(['developer', 'viewer', 'tech', 'techlead'] as const).map((name) => [name, 403] as const),
    ...OUTSIDE.map((name) => [name, 404] as const),
  ])('refuses every write of %s with %i', async (name, status) => {
    const release = await addRelease(`Builds kept from ${name}`);
    const builds = `${url}/releases/${release.id}/builds`;
    const { id } = expectBody<BuildDTO>(await c.as.lead.post(builds, { name: '1.0' }), 201);
    const before = await stored.builds();
    const replies = [
      await client(name).post(builds, { name: 'x' }),
      await client(name).patch(`${url}/builds/${id}`, { name: 'x' }),
      await client(name).delete(`${url}/builds/${id}`),
    ];
    expect(replies.map((r) => r.status)).toEqual([status, status, status]);
    expect(await stored.builds()).toEqual(before);
  });
});
