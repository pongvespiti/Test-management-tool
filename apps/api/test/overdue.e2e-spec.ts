/**
 * A completed plan's runs are not overdue: Team (topics), dashboard, schedule and the reminder sweep
 * follow the same rule, and reopening the plan brings overdue back.
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type {
  DashboardDTO,
  NotificationListDTO,
  PlanDTO,
  ReleaseDTO,
  RunDTO,
  ScheduleDTO,
  TopicsDTO,
} from '@tmt/shared';
import { RemindersService } from '../src/modules/notifications/reminders.service.js';
import {
  createCase,
  createProject,
  createSection,
  createSuite,
  createTestApp,
  createUser,
  expectBody,
  login,
  type Client,
  type TestApp,
} from './helpers.js';

const DUE = '2026-01-05';

let t: TestApp;
let lead: Client;
let tom: Client;
let P: string;
let plan: PlanDTO;
let release: ReleaseDTO;

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'lead');
  const a = await createUser(t.prisma, 'tom');
  const projectId = (
    await createProject(t.prisma, 'OVD', [
      { userId: l.id, role: 'lead' },
      { userId: a.id, role: 'tester' },
    ])
  ).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'lead');
  tom = await login(t, 'tom');
  const suite = await createSuite(t, projectId, { name: 'Unit operation', prefix: 'UNT' });
  const section = await createSection(t, suite.id, 'Basic');
  await createCase(t, suite, l.id, { sectionId: section.id, title: 'Power on' });
  release = expectBody<ReleaseDTO>(await lead.post(`${P}/releases`, { name: 'R1' }), 201);
  plan = expectBody<PlanDTO>(
    await lead.post(`${P}/plans`, { releaseId: release.id, docNo: 'OVD-1', title: 'Plan 1' }),
    201,
  );
  expectBody<RunDTO>(
    await lead.post(`${P}/plans/${plan.id}/runs`, {
      suiteId: suite.id,
      code: 'UNT_01',
      testerId: a.id,
      dueDate: DUE,
    }),
    201,
  );
});
afterAll(() => t.close());

/** What each screen says about the one run. */
async function screens() {
  const topics = expectBody<TopicsDTO>(await lead.get(`${P}/topics`), 200);
  const dashboard = expectBody<DashboardDTO>(await lead.get(`${P}/dashboard`), 200);
  const schedule = expectBody<ScheduleDTO>(await lead.get(`${P}/reports/schedule`), 200);
  const suite = topics.topics[0]!.suites[0]!;
  return {
    run: suite.runs[0]!.overdue,
    suite: [suite.dueDate, suite.overdue],
    topic: [dashboard.topics[0]!.dueDate, dashboard.topics[0]!.overdue],
    dueRuns: dashboard.dueRuns.total,
    schedule: schedule.items[0]!.planStatus,
  };
}

const overdueNotices = async () =>
  expectBody<NotificationListDTO>(await tom.get(`${P}/notifications`), 200).items.filter(
    (n) => n.kind === 'overdue',
  ).length;

describe('overdue and the plan status', () => {
  it('leaves a completed plan out everywhere and brings it back on reopen', async () => {
    expectBody(await lead.post(`${P}/plans/${plan.id}/complete`), 200);
    expect(await screens()).toEqual({
      run: false,
      suite: [null, false],
      topic: [null, false],
      dueRuns: 0,
      schedule: 'completed',
    });
    // Nobody looked at the bell before: the sweep of a completed plan tells nobody.
    await t.app.get(RemindersService).sweepAll();
    expect(await overdueNotices()).toBe(0);

    expectBody(await lead.post(`${P}/plans/${plan.id}/reopen`), 200);
    expect(await screens()).toEqual({
      run: true,
      suite: [DUE, true],
      topic: [DUE, true],
      dueRuns: 1,
      schedule: 'in_progress',
    });
    await t.app.get(RemindersService).sweepAll();
    expect(await overdueNotices()).toBe(1);
  });
});
