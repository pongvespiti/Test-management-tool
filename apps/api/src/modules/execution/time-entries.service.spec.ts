import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { authUser, planRow, projectCtx, runRow } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import type { AppConfig } from '../../config/app-config.js';
import type { ActivityService } from '../activity/activity.service.js';
import { TimeEntriesService } from './time-entries.service.js';

const NOW = new Date('2026-12-07T18:30:00Z'); // 01:30 on the 8th in Bangkok

describe('TimeEntriesService', () => {
  const me = authUser({ id: 5 });
  const lead = projectCtx({ role: 'lead' });
  const tester = projectCtx({ role: 'tester' });
  let mock: PrismaMock;
  let activity: { log: jest.Mock<ActivityService['log']> };
  let service: TimeEntriesService;

  beforeEach(() => {
    mock = createPrismaMock();
    activity = { log: jest.fn<ActivityService['log']>().mockResolvedValue(undefined) };
    service = new TimeEntriesService(
      mock.prisma,
      { reportTimezone: 'Asia/Bangkok' } as AppConfig,
      activity as unknown as ActivityService,
    );
    mock.db.testRun.findFirst.mockResolvedValue({ ...runRow(), plan: planRow() } as never);
    mock.db.testPlan.findUnique.mockResolvedValue(planRow());
    mock.db.user.findMany.mockResolvedValue([
      { id: 5, username: 'tom', displayName: 'Tom' },
    ] as never);
  });

  const entry = (over: Record<string, unknown> = {}) => ({
    id: 8,
    runId: 3,
    userId: 5,
    kind: 'setup',
    seconds: 1800,
    note: null,
    workedOn: new Date('2026-12-08T00:00:00Z'),
    createdAt: NOW,
    ...over,
  });

  it('lists the entries of a run of the project, newest day first', async () => {
    mock.db.runTimeEntry.findMany.mockResolvedValue([entry()] as never);
    const list = await service.list(10, 3);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: 8, kind: 'setup', seconds: 1800, date: '2026-12-08' });
    expect(mock.db.runTimeEntry.findMany.mock.calls[0]![0]).toMatchObject({
      where: { runId: 3 },
      orderBy: [{ workedOn: 'desc' }, { id: 'desc' }],
    });
    expect(mock.db.testRun.findFirst.mock.calls[0]![0]!.where).toEqual({
      id: 3,
      plan: { projectId: 10 },
    });
  });

  it('refuses a run of another project', async () => {
    mock.db.testRun.findFirst.mockResolvedValue(null);
    await expect(service.list(10, 99)).rejects.toMatchObject({ code: 'RUN_NOT_FOUND' });
  });

  it('logs minutes as seconds for today in the report time zone and writes the activity', async () => {
    mock.db.runTimeEntry.create.mockResolvedValue(entry() as never);
    const dto = await service.create(lead, me, 3, { kind: 'setup', minutes: 30 }, NOW);
    expect(mock.db.runTimeEntry.create.mock.calls[0]![0]!.data).toEqual({
      runId: 3,
      userId: 5,
      kind: 'setup',
      seconds: 1800,
      note: null,
      workedOn: new Date('2026-12-08T00:00:00Z'),
    });
    expect(dto.user).toMatchObject({ id: 5 });
    expect(activity.log.mock.calls[0]![1]).toEqual(
      expect.objectContaining({ action: 'time_logged', entityType: 'run', entityId: 3 }),
    );
  });

  it('keeps the day and note the person gave', async () => {
    mock.db.runTimeEntry.create.mockResolvedValue(entry() as never);
    await service.create(
      lead,
      me,
      3,
      { kind: 'other', minutes: 5, note: 'Cable swap', date: '2026-12-01' },
      NOW,
    );
    expect(mock.db.runTimeEntry.create.mock.calls[0]![0]!.data).toMatchObject({
      kind: 'other',
      seconds: 300,
      note: 'Cable swap',
      workedOn: new Date('2026-12-01T00:00:00Z'),
    });
  });

  it('refuses to log time on a completed plan', async () => {
    mock.db.testRun.findFirst.mockResolvedValue({
      ...runRow(),
      plan: planRow({ status: 'completed' }),
    } as never);
    await expect(
      service.create(lead, me, 3, { kind: 'setup', minutes: 5 }, NOW),
    ).rejects.toMatchObject({ code: 'PLAN_LOCKED' });
    expect(mock.db.runTimeEntry.create).not.toHaveBeenCalled();
  });

  it('lets the author remove their entry and records it', async () => {
    mock.db.runTimeEntry.findFirst.mockResolvedValue(entry() as never);
    await service.remove(tester, me, 3, 8);
    expect(mock.db.runTimeEntry.delete).toHaveBeenCalledWith({ where: { id: 8 } });
    expect(activity.log.mock.calls[0]![1]).toEqual(
      expect.objectContaining({ action: 'time_removed' }),
    );
  });

  it('lets a lead remove someone else’s entry but not another tester', async () => {
    mock.db.runTimeEntry.findFirst.mockResolvedValue(entry({ userId: 9 }) as never);
    await expect(service.remove(tester, me, 3, 8)).rejects.toMatchObject({
      code: 'NOT_ENTRY_AUTHOR',
    });
    expect(mock.db.runTimeEntry.delete).not.toHaveBeenCalled();
    await service.remove(lead, me, 3, 8);
    expect(mock.db.runTimeEntry.delete).toHaveBeenCalledTimes(1);
  });

  it('answers 404 for an entry of another run', async () => {
    mock.db.runTimeEntry.findFirst.mockResolvedValue(null);
    await expect(service.remove(lead, me, 3, 8)).rejects.toMatchObject({
      code: 'TIME_ENTRY_NOT_FOUND',
    });
  });
});
