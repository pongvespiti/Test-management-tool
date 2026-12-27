/**
 * Time-based reminders: one sweep notifies run testers, release leads and managers, stand booking testers and
 * device holders for what the calendar makes due, once per event, without anyone opening the app.
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { NotificationListDTO } from '@tmt/shared';
import { RemindersService } from '../src/modules/notifications/reminders.service.js';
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
let tom: Client;
let ann: Client;
let mia: Client;
let others: Client[];
let projectId: number;
let P: string;
let reminders: RemindersService;

const dayAt = (offset: number) =>
  new Date(
    `${new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)}T00:00:00.000Z`,
  );
const mine = async (client: Client) =>
  expectBody<NotificationListDTO>(await client.get(`${P}/notifications`), 200);
const kinds = async (client: Client) => (await mine(client)).items.map((n) => n.kind).sort();

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'lead');
  const a = await createUser(t.prisma, 'tom');
  const b = await createUser(t.prisma, 'ann');
  const m = await createUser(t.prisma, 'mia');
  const dev = await createUser(t.prisma, 'dev');
  const v = await createUser(t.prisma, 'view');
  projectId = (
    await createProject(t.prisma, 'REM', [
      { userId: l.id, role: 'lead' },
      { userId: a.id, role: 'tester' },
      { userId: b.id, role: 'tester' },
      { userId: m.id, role: 'manager' },
      { userId: dev.id, role: 'developer' },
      { userId: v.id, role: 'viewer' },
    ])
  ).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'lead');
  tom = await login(t, 'tom');
  ann = await login(t, 'ann');
  mia = await login(t, 'mia');
  others = [await login(t, 'dev'), await login(t, 'view')];
  reminders = t.app.get(RemindersService);

  const db = t.prisma.db;
  const release = await db.release.create({
    data: { projectId, name: 'R-END', endDate: dayAt(1), status: 'active' },
  });
  await db.testPlan.create({
    data: {
      projectId,
      releaseId: release.id,
      docNo: 'REM-1',
      title: 'Open plan',
      createdById: l.id,
    },
  });
  const zone = await db.standZone.create({ data: { name: 'Zone A' } });
  const stand = await db.stand.create({ data: { zoneId: zone.id, code: 'ST-01' } });
  await db.standBooking.create({
    data: {
      standId: stand.id,
      projectId,
      model: 'Unit A',
      startDate: dayAt(1),
      endDate: dayAt(5),
      testerId: a.id,
      createdById: l.id,
    },
  });
  await db.device.create({
    data: {
      projectId,
      kind: 'phone',
      name: 'Phone A',
      status: 'in_use',
      holderId: b.id,
      heldSince: new Date(Date.now() - 5 * 86_400_000),
    },
  });
  await db.device.create({
    data: {
      projectId,
      kind: 'phone',
      name: 'Phone B',
      status: 'in_use',
      holderId: b.id,
      heldSince: new Date(),
    },
  });
});
afterAll(() => t.close());

describe('time-based reminders', () => {
  it('notify nobody until a sweep runs', async () => {
    expect((await mine(tom)).unread).toBe(0);
  });

  it('tell each person what is due for them', async () => {
    await reminders.sweepAll();
    expect(await kinds(lead)).toEqual(['due_soon']);
    expect(await kinds(tom)).toEqual(['booking_soon']);
    expect(await kinds(ann)).toEqual(['device_held']);
    // Managers manage releases like leads, so they are told too.
    expect(await kinds(mia)).toEqual(['due_soon']);
    for (const other of others) expect(await kinds(other)).toEqual([]);
  });

  it('word each notification and link it', async () => {
    const [release] = (await mine(lead)).items;
    expect(release).toMatchObject({ title: 'Release R-END ends soon', link: `${P}/releases` });
    expect(release?.body).toContain('1 plan(s) not completed');
    const [booking] = (await mine(tom)).items;
    expect(booking?.title).toContain('ST-01');
    expect(booking?.link).toBe('/stands/code/ST-01');
    const held = (await mine(ann)).items;
    expect(held).toHaveLength(1);
    expect(held[0]?.title).toBe('Phone A has been with you for 5 days');
  });

  it('notify once per event, however often a sweep runs', async () => {
    await reminders.sweepAll();
    await reminders.sweepAll();
    expect((await mine(lead)).items).toHaveLength(1);
    expect((await mine(tom)).items).toHaveLength(1);
    expect((await mine(ann)).items).toHaveLength(1);
  });

  it('say overdue once the release end date has passed, and stop when its plans are done', async () => {
    const db = t.prisma.db;
    await db.release.updateMany({ where: { projectId }, data: { endDate: dayAt(-1) } });
    await reminders.sweepAll();
    expect(await kinds(lead)).toEqual(['due_soon', 'overdue']);
    expect(await kinds(mia)).toEqual(['due_soon', 'overdue']);
    await db.testPlan.updateMany({ where: { projectId }, data: { status: 'completed' } });
    await db.release.updateMany({ where: { projectId }, data: { endDate: dayAt(-2) } });
    await reminders.sweepAll();
    expect((await mine(lead)).items).toHaveLength(2);
  });
});
