/**
 * Defects "Stuck > N days" view (queue item 6): the `stuck` filter and count, the unassigned
 * assignee value and the oldest-first order, against a real database.
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { DefectFacetsDTO, DefectListItem, Paged } from '@tmt/shared';
import {
  createDefect,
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
let P: string;
let devId: number;

const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY);

const keys = async (query: string) =>
  expectBody<Paged<DefectListItem>>(await lead.get(`${P}/defects?${query}`), 200).items.map(
    (d) => d.key,
  );
const facets = async (query: string) =>
  expectBody<DefectFacetsDTO>(await lead.get(`${P}/defects/facets?${query}`), 200);

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'lead');
  const dev = await createUser(t.prisma, 'dev');
  devId = dev.id;
  const project = await createProject(t.prisma, 'STK', [
    { userId: l.id, role: 'lead' },
    { userId: dev.id, role: 'developer' },
  ]);
  P = `/projects/${project.id}`;
  lead = await login(t, 'lead');
  const id = project.id;
  // BUG-1 stuck (6 days, dev), BUG-2 stuck (4 days, nobody), BUG-3 fresh (1 day, dev),
  // BUG-4 closed long ago, BUG-5 rejected long ago, BUG-6 to verify for 5 days (dev).
  await createDefect(t, id, {
    title: 'A',
    status: 'assigned',
    assigneeId: devId,
    createdAt: daysAgo(6),
  });
  await createDefect(t, id, { title: 'B', status: 'open', createdAt: daysAgo(4) });
  await createDefect(t, id, {
    title: 'C',
    status: 'assigned',
    assigneeId: devId,
    createdAt: daysAgo(1),
  });
  await createDefect(t, id, {
    title: 'D',
    status: 'closed',
    assigneeId: devId,
    createdAt: daysAgo(20),
  });
  await createDefect(t, id, { title: 'E', status: 'rejected', createdAt: daysAgo(20) });
  await createDefect(t, id, {
    title: 'F',
    status: 'ready_for_verification',
    assigneeId: devId,
    createdAt: daysAgo(5),
  });
});

afterAll(async () => {
  await t.close();
});

describe('stuck defects', () => {
  it('keeps defects open longer than the project setting; Closed and Rejected never count', async () => {
    expect(await keys('stuck=1&sort=oldest')).toEqual(['BUG-1', 'BUG-6', 'BUG-2']);
    expect(await keys('stuck=true&status=open')).toEqual(['BUG-2']);
    expect((await keys('stuck=0')).length).toBe(6);
  });

  it('follows the stuck days the lead sets', async () => {
    await lead.patch(P, { defectStuckDays: 5 });
    expect(await keys('stuck=1&sort=oldest')).toEqual(['BUG-1', 'BUG-6']);
    await lead.patch(P, { defectStuckDays: 3 });
  });

  it('counts stuck defects; the status pills and holders keep their numbers while Stuck is on', async () => {
    const all = await facets('');
    expect(all.stuck).toBe(3);
    const pressed = await facets('stuck=1');
    expect(pressed.stuck).toBe(3);
    expect(pressed.status).toEqual(all.status);
    expect(pressed.status).toMatchObject({ assigned: 2, open: 1, closed: 1, rejected: 1 });
    // The holders strip keeps showing who holds all of them while Stuck is on.
    expect(pressed.assignee).toEqual(all.assignee);
    expect(pressed.assignee).toEqual({ [devId]: 4, none: 2 });
    // The Stuck count follows the other filters but not the status pills.
    expect((await facets(`status=closed&assigneeId=${devId}`)).stuck).toBe(2);
  });

  it('filters by no assignee', async () => {
    expect((await facets('')).assignee).toEqual({ [devId]: 4, none: 2 });
    expect(await keys('assigneeId=none&sort=oldest')).toEqual(['BUG-5', 'BUG-2']);
    expect((await keys(`assigneeId=none,${devId}`)).length).toBe(6);
    expect((await lead.get(`${P}/defects?assigneeId=nobody`)).status).toBe(400);
  });
});
