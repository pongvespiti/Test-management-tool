import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { createDefectRequestSchema, createDefectSchema, DEFECT_STATUS_LABELS } from '@tmt/shared';
import {
  attachmentRow,
  authUser,
  defectRow,
  planRow,
  projectCtx,
  projectRow,
  runCaseRow,
  runRow,
} from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import type { ActivityService } from '../activity/activity.service.js';
import type { StorageService } from '../storage/storage.service.js';
import { allocateDefectSeq, DefectsService } from './defects.service.js';

describe('DefectsService', () => {
  const me = authUser({ id: 1 });
  const ctx = projectCtx({ id: 10 });
  let mock: PrismaMock;
  let activity: { log: jest.Mock<ActivityService['log']> };
  let storage: {
    removeMany: jest.Mock<StorageService['removeMany']>;
    exists: jest.Mock<StorageService['exists']>;
    copy: jest.Mock<StorageService['copy']>;
  };
  let service: DefectsService;

  const logged = () => activity.log.mock.calls.map((c) => c[1]);

  beforeEach(() => {
    mock = createPrismaMock();
    activity = { log: jest.fn<ActivityService['log']>().mockResolvedValue(undefined) };
    storage = {
      removeMany: jest.fn<StorageService['removeMany']>().mockResolvedValue(undefined),
      exists: jest.fn<StorageService['exists']>().mockResolvedValue(true),
      copy: jest.fn<StorageService['copy']>(),
    };
    service = new DefectsService(
      mock.prisma,
      activity as unknown as ActivityService,
      storage as unknown as StorageService,
    );
    // Reads of the DTO builders (links, attachments, users, releases).
    mock.db.defectLink.findMany.mockResolvedValue([]);
    mock.db.attachment.findMany.mockResolvedValue([]);
    mock.db.user.findMany.mockResolvedValue([]);
    mock.db.release.findMany.mockResolvedValue([]);
    mock.db.defectTeam.findMany.mockResolvedValue([]);
    mock.db.user.count.mockResolvedValue(1);
    mock.db.release.count.mockResolvedValue(1);
    mock.db.project.findUnique.mockResolvedValue(projectRow({ defectStuckDays: 4 }) as never);
  });

  it('lists one page, most recently changed first, with the total', async () => {
    mock.db.defect.count.mockResolvedValue(3);
    mock.db.defect.findMany.mockResolvedValue([defectRow()]);
    const page = await service.list(10, { page: 2, pageSize: 2, status: ['new'] });
    expect(page).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect(page.items.map((d) => d.key)).toEqual(['BUG-12']);
    expect(mock.db.defect.findMany.mock.calls[0]![0]).toMatchObject({
      where: { projectId: 10, status: { in: ['new'] } },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      skip: 2,
      take: 2,
    });
  });

  it('filters stuck defects with the project setting', async () => {
    mock.db.defect.count.mockResolvedValue(0);
    mock.db.defect.findMany.mockResolvedValue([]);
    const before = Date.now();
    await service.list(10, { page: 1, pageSize: 25, stuck: true });
    const where = mock.db.defect.count.mock.calls[0]![0]!.where as {
      AND: { createdAt: { lt: Date } }[];
    };
    const cutoff = where.AND[0]!.createdAt.lt.getTime();
    expect(cutoff).toBeGreaterThanOrEqual(before - 4 * 86_400_000);
    expect(cutoff).toBeLessThanOrEqual(Date.now() - 4 * 86_400_000);
  });

  it('counts the facets and the stuck defects with the status pills left out', async () => {
    mock.db.defect.count.mockResolvedValue(2);
    mock.db.defect.findMany.mockResolvedValue([]);
    const counts = await service.facets(10, { status: ['open'], stuck: true });
    expect(counts.stuck).toBe(2);
    expect(counts.assignee).toEqual({});
    const stuckWhere = mock.db.defect.count.mock.calls[0]![0]!.where as Record<string, unknown>;
    expect(stuckWhere.status).toBeUndefined();
    expect(stuckWhere.AND).toHaveLength(1);
  });

  it('answers 404 when the project is gone', async () => {
    mock.db.project.findUnique.mockResolvedValue(null as never);
    await expect(service.list(10, { page: 1, pageSize: 25 })).rejects.toMatchObject({
      code: 'PROJECT_NOT_FOUND',
    });
  });

  it('orders by severity when asked', async () => {
    mock.db.defect.count.mockResolvedValue(0);
    mock.db.defect.findMany.mockResolvedValue([]);
    await service.list(10, { page: 1, pageSize: 25, sort: 'severity' });
    expect(mock.db.defect.findMany.mock.calls[0]![0]).toMatchObject({
      orderBy: [{ severity: 'asc' }, { updatedAt: 'desc' }, { id: 'desc' }],
    });
  });

  it('allocates numbers atomically and refuses an unknown project', async () => {
    mock.db.$queryRaw.mockResolvedValue([{ seq: 7 }]);
    await expect(allocateDefectSeq(mock.db, 10)).resolves.toBe(7);
    mock.db.$queryRaw.mockResolvedValue([]);
    await expect(allocateDefectSeq(mock.db, 10)).rejects.toMatchObject({
      code: 'PROJECT_NOT_FOUND',
    });
  });

  it('reports a defect from a run case: prefill, link and activity', async () => {
    const rc = runCaseRow({ id: 50, testCaseId: 100, procedure: 'Do it' });
    mock.db.runCase.findFirst.mockResolvedValue({
      ...rc,
      run: { ...runRow({ code: 'KR_01' }), plan: planRow({ releaseId: 4 }) },
    } as never);
    mock.db.$queryRaw.mockResolvedValue([{ seq: 12 }]);
    mock.db.defect.create.mockResolvedValue(defectRow({ id: 30, seq: 12, title: 'Broken' }));
    const dto = await service.create(
      ctx,
      me,
      createDefectSchema.parse({ title: 'Broken', runCaseId: 50, assigneeId: 2 }),
    );
    expect(dto.key).toBe('BUG-12');
    expect(mock.db.user.count).toHaveBeenCalledWith({ where: { id: 2, isActive: true } });
    expect(mock.db.defect.create.mock.calls[0]![0].data).toMatchObject({
      projectId: 10,
      seq: 12,
      steps: 'Do it',
      releaseId: 4,
      reporterId: 1,
    });
    expect(mock.db.defectLink.create).toHaveBeenCalledWith({
      data: { defectId: 30, runCaseId: 50, testCaseId: 100, sourceStepIndex: null },
    });
    expect(logged()).toEqual([
      expect.objectContaining({
        action: 'created',
        entityType: 'defect',
        entityId: 30,
        summary: 'Reported BUG-12 Broken from MBS-036 in run KR_01',
      }),
    ]);
  });

  describe('from a step with copied files', () => {
    const stepRunCase = () => {
      const rc = runCaseRow({ id: 50, testCaseId: 100, steps: [{}, {}] as never });
      mock.db.runCase.findFirst.mockResolvedValue({
        ...rc,
        run: { ...runRow({ code: 'KR_01' }), plan: planRow() },
      } as never);
      mock.db.$queryRaw.mockResolvedValue([{ seq: 12 }]);
      mock.db.defect.create.mockResolvedValue(defectRow({ id: 30, seq: 12 }));
    };
    const body = (extra: object = {}) =>
      createDefectRequestSchema.parse({ title: 'Broken', runCaseId: 50, stepIndex: 1, ...extra });

    it('stores the step on the link and copies each file to its own stored file', async () => {
      stepRunCase();
      mock.db.attachment.findMany.mockResolvedValueOnce([
        attachmentRow({
          id: '00000000-0000-4000-8000-000000000001',
          entityType: 'test_case',
          entityId: 100,
          storageKey: 'files/ref',
        }),
        attachmentRow({
          id: '00000000-0000-4000-8000-000000000002',
          entityType: 'run_case',
          entityId: 50,
          stepIndex: 1,
          storageKey: 'files/shot',
          createdById: 7,
        }),
      ]);
      storage.copy.mockResolvedValueOnce('files/new1').mockResolvedValueOnce('files/new2');
      await service.create(
        ctx,
        me,
        body({
          copyAttachmentIds: [
            '00000000-0000-4000-8000-000000000001',
            '00000000-0000-4000-8000-000000000002',
          ],
        }),
      );
      expect(mock.db.defectLink.create).toHaveBeenCalledWith({
        data: { defectId: 30, runCaseId: 50, testCaseId: 100, sourceStepIndex: 1 },
      });
      const rows = mock.db.attachment.createMany.mock.calls[0]![0]!.data as {
        role: string | null;
        storageKey: string;
        entityType: string;
        entityId: number;
        createdById: number;
        originalById: number;
      }[];
      expect(rows.map((r) => [r.role, r.storageKey])).toEqual([
        ['expected_screen', 'files/new1'],
        ['actual_screen', 'files/new2'],
      ]);
      expect(rows.every((r) => r.entityType === 'defect' && r.entityId === 30)).toBe(true);
      expect(rows.every((r) => r.createdById === 1)).toBe(true);
      expect(rows[1]!.originalById).toBe(7);
      expect(storage.removeMany).not.toHaveBeenCalled();
    });

    it('refuses a step the run case does not have', async () => {
      stepRunCase();
      await expect(service.create(ctx, me, body({ stepIndex: 2 }))).rejects.toMatchObject({
        code: 'BAD_STEP',
      });
      expect(mock.db.defect.create).not.toHaveBeenCalled();
    });

    it('refuses a file of another run case before copying anything', async () => {
      stepRunCase();
      mock.db.attachment.findMany.mockResolvedValueOnce([]);
      await expect(
        service.create(
          ctx,
          me,
          body({ copyAttachmentIds: ['00000000-0000-4000-8000-000000000009'] }),
        ),
      ).rejects.toMatchObject({ code: 'BAD_ATTACHMENT' });
      expect(storage.copy).not.toHaveBeenCalled();
    });

    it('removes the copied files when the defect cannot be saved', async () => {
      stepRunCase();
      mock.db.attachment.findMany.mockResolvedValueOnce([
        attachmentRow({
          id: '00000000-0000-4000-8000-000000000001',
          entityType: 'run_case',
          entityId: 50,
        }),
      ]);
      storage.copy.mockResolvedValueOnce('files/new1');
      mock.db.defect.create.mockRejectedValue(new Error('db down'));
      await expect(
        service.create(
          ctx,
          me,
          body({ copyAttachmentIds: ['00000000-0000-4000-8000-000000000001'] }),
        ),
      ).rejects.toThrow('db down');
      expect(storage.removeMany).toHaveBeenCalledWith(['files/new1']);
    });

    it('refuses a source file that has lost its stored file and cleans up', async () => {
      stepRunCase();
      mock.db.attachment.findMany.mockResolvedValueOnce([
        attachmentRow({
          id: '00000000-0000-4000-8000-000000000001',
          entityType: 'run_case',
          entityId: 50,
        }),
        attachmentRow({
          id: '00000000-0000-4000-8000-000000000002',
          entityType: 'run_case',
          entityId: 50,
          storageKey: 'files/gone',
        }),
      ]);
      storage.exists.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
      storage.copy.mockResolvedValueOnce('files/new1');
      await expect(
        service.create(
          ctx,
          me,
          body({
            copyAttachmentIds: [
              '00000000-0000-4000-8000-000000000001',
              '00000000-0000-4000-8000-000000000002',
            ],
          }),
        ),
      ).rejects.toMatchObject({ code: 'FILE_MISSING' });
      expect(storage.removeMany).toHaveBeenCalledWith(['files/new1']);
    });
  });

  it('reports a standalone defect and validates references first', async () => {
    mock.db.$queryRaw.mockResolvedValue([{ seq: 1 }]);
    mock.db.defect.create.mockResolvedValue(defectRow({ seq: 1, title: 'Typo' }));
    await service.create(ctx, me, createDefectSchema.parse({ title: 'Typo' }));
    expect(mock.db.defectLink.create).not.toHaveBeenCalled();
    expect(logged()[0]!.summary).toBe('Reported BUG-1 Typo');

    mock.db.user.count.mockResolvedValue(0);
    await expect(
      service.create(ctx, me, createDefectSchema.parse({ title: 'x', assigneeId: 9 })),
    ).rejects.toMatchObject({ code: 'UNKNOWN_USER' });
    mock.db.user.count.mockResolvedValue(1);
    mock.db.release.count.mockResolvedValue(0);
    await expect(
      service.create(ctx, me, createDefectSchema.parse({ title: 'x', releaseId: 9 })),
    ).rejects.toMatchObject({ code: 'BAD_RELEASE' });
    mock.db.release.count.mockResolvedValue(1);
    mock.db.runCase.findFirst.mockResolvedValue(null);
    await expect(
      service.create(ctx, me, createDefectSchema.parse({ title: 'x', runCaseId: 9 })),
    ).rejects.toMatchObject({ code: 'RUN_CASE_NOT_FOUND' });
  });

  it('updates only the sent fields and logs them', async () => {
    mock.db.defect.findFirst.mockResolvedValue(defectRow());
    mock.db.defect.update.mockResolvedValue(defectRow({ priority: 'high' }));
    await service.update(ctx, me, 30, { priority: 'high', fixedIn: '1.1.7' });
    const call = mock.db.defect.update.mock.calls[0]![0];
    expect(call.where).toEqual({ id: 30 });
    expect(call.data).toMatchObject({ priority: 'high', fixedIn: '1.1.7' });
    expect(call.data.updatedAt).toBeInstanceOf(Date);
    expect(logged()[0]).toMatchObject({
      action: 'updated',
      summary: 'Updated BUG-12 App shows wrong temperature',
      data: { priority: 'high', fixedIn: '1.1.7' },
    });
    mock.db.defect.findFirst.mockResolvedValue(null);
    await expect(service.update(ctx, me, 31, {})).rejects.toMatchObject({
      code: 'DEFECT_NOT_FOUND',
    });
  });

  describe('assignee and status', () => {
    it('moves a New defect to Assigned when an assignee is chosen', async () => {
      mock.db.defect.findFirst.mockResolvedValue(defectRow({ status: 'new' }));
      mock.db.defect.update.mockResolvedValue(defectRow({ status: 'assigned', assigneeId: 2 }));
      await service.update(ctx, me, 30, { assigneeId: 2 });
      expect(mock.db.defect.update.mock.calls[0]![0].data).toMatchObject({
        assigneeId: 2,
        status: 'assigned',
        closedAt: null,
      });
      expect(logged()[0]).toMatchObject({
        summary: `Updated BUG-12 App shows wrong temperature (${DEFECT_STATUS_LABELS.new} → ${DEFECT_STATUS_LABELS.assigned})`,
        data: { assigneeId: 2, status: 'assigned' },
      });
    });

    it('sends an Assigned defect back to Open when the assignee is removed', async () => {
      mock.db.defect.findFirst.mockResolvedValue(defectRow({ status: 'assigned', assigneeId: 2 }));
      mock.db.defect.update.mockResolvedValue(defectRow({ status: 'open', assigneeId: null }));
      await service.update(ctx, me, 30, { assigneeId: null });
      expect(mock.db.defect.update.mock.calls[0]![0].data).toMatchObject({
        assigneeId: null,
        status: 'open',
      });
    });

    it('keeps the status of a defect that is already being worked on', async () => {
      mock.db.defect.findFirst.mockResolvedValue(defectRow({ status: 'in_progress' }));
      mock.db.defect.update.mockResolvedValue(defectRow({ status: 'in_progress', assigneeId: 3 }));
      await service.update(ctx, me, 30, { assigneeId: 3 });
      expect(mock.db.defect.update.mock.calls[0]![0].data).not.toHaveProperty('status');
    });
  });

  describe('fixing team', () => {
    it('assigns the team lead when a defect is sent to the team', async () => {
      mock.db.defect.findFirst.mockResolvedValue(defectRow({ status: 'new' }));
      mock.db.defectTeam.findFirst.mockResolvedValue({ id: 5, projectId: 10, leadId: 7 } as never);
      mock.db.defect.update.mockResolvedValue(
        defectRow({ status: 'assigned', assigneeId: 7, fixingTeamId: 5 }),
      );
      await service.update(ctx, me, 30, { fixingTeamId: 5 });
      expect(mock.db.defect.update.mock.calls[0]![0].data).toMatchObject({
        fixingTeamId: 5,
        assigneeId: 7,
        status: 'assigned',
      });
    });

    it('keeps an assignee chosen in the same request', async () => {
      mock.db.defect.findFirst.mockResolvedValue(defectRow({ status: 'new' }));
      mock.db.defectTeam.findFirst.mockResolvedValue({ id: 5, projectId: 10, leadId: 7 } as never);
      mock.db.defect.update.mockResolvedValue(defectRow({ assigneeId: 3, fixingTeamId: 5 }));
      await service.update(ctx, me, 30, { fixingTeamId: 5, assigneeId: 3 });
      expect(mock.db.defect.update.mock.calls[0]![0].data).toMatchObject({ assigneeId: 3 });
    });

    it('leaves the assignee when the team has no lead or the team is cleared', async () => {
      mock.db.defect.findFirst.mockResolvedValue(defectRow({ status: 'open' }));
      mock.db.defectTeam.findFirst.mockResolvedValue({
        id: 5,
        projectId: 10,
        leadId: null,
      } as never);
      mock.db.defect.update.mockResolvedValue(defectRow({ fixingTeamId: 5 }));
      await service.update(ctx, me, 30, { fixingTeamId: 5 });
      expect(mock.db.defect.update.mock.calls[0]![0].data).not.toHaveProperty('assigneeId');
      await service.update(ctx, me, 30, { fixingTeamId: null });
      expect(mock.db.defect.update.mock.calls[1]![0].data).toMatchObject({ fixingTeamId: null });
      expect(mock.db.defect.update.mock.calls[1]![0].data).not.toHaveProperty('assigneeId');
    });

    it('refuses a team of another project', async () => {
      mock.db.defect.findFirst.mockResolvedValue(defectRow());
      mock.db.defectTeam.findFirst.mockResolvedValue(null);
      await expect(service.update(ctx, me, 30, { fixingTeamId: 9 })).rejects.toMatchObject({
        code: 'BAD_TEAM',
      });
      expect(mock.db.defect.update).not.toHaveBeenCalled();
    });

    it('starts a new defect as Assigned to the lead of the chosen team', async () => {
      mock.db.$queryRaw.mockResolvedValue([{ seq: 1 }]);
      mock.db.defectTeam.findFirst.mockResolvedValue({ id: 5, projectId: 10, leadId: 7 } as never);
      mock.db.defect.create.mockResolvedValue(
        defectRow({ status: 'assigned', assigneeId: 7, fixingTeamId: 5 }),
      );
      await service.create(ctx, me, createDefectSchema.parse({ title: 'x', fixingTeamId: 5 }));
      expect(mock.db.defect.create.mock.calls[0]![0].data).toMatchObject({
        assigneeId: 7,
        fixingTeamId: 5,
        status: 'assigned',
      });
    });
  });

  describe('ready for verification', () => {
    const resolved = (over = {}) => defectRow({ status: 'resolved', ...over });

    it('needs the build with the fix', async () => {
      mock.db.defect.findFirst.mockResolvedValue(resolved());
      await expect(
        service.transition(ctx, me, 30, { to: 'ready_for_verification' }),
      ).rejects.toMatchObject({ code: 'FIXED_IN_BUILD_REQUIRED' });
      expect(mock.db.defect.updateMany).not.toHaveBeenCalled();
    });

    it('takes the fix build sent with the move and tells the reporter', async () => {
      mock.db.defect.findFirst.mockResolvedValue(resolved({ reporterId: 5 }));
      mock.db.build.count.mockResolvedValue(1);
      mock.db.build.findMany.mockResolvedValue([{ id: 8, name: '1.0.0(2.0.0)' }] as never);
      mock.db.defect.updateMany.mockResolvedValue({ count: 1 });
      mock.db.defect.findUniqueOrThrow.mockResolvedValue(
        defectRow({ status: 'ready_for_verification', fixedInBuildId: 8, reporterId: 5 }),
      );
      await service.transition(ctx, me, 30, { to: 'ready_for_verification', fixedInBuildId: 8 });
      expect(mock.db.defect.updateMany.mock.calls[0]![0]!.data).toMatchObject({
        status: 'ready_for_verification',
        fixedInBuildId: 8,
        closedAt: null,
      });
      expect(mock.db.notification.createMany).toHaveBeenCalled();
    });

    it('uses the fix build the defect already has', async () => {
      mock.db.defect.findFirst.mockResolvedValue(resolved({ fixedInBuildId: 5 }));
      mock.db.build.count.mockResolvedValue(1);
      mock.db.build.findMany.mockResolvedValue([{ id: 8, name: '1.0.0(2.0.0)' }] as never);
      mock.db.defect.updateMany.mockResolvedValue({ count: 1 });
      mock.db.defect.findUniqueOrThrow.mockResolvedValue(
        defectRow({ status: 'ready_for_verification', fixedInBuildId: 5 }),
      );
      await service.transition(ctx, me, 30, { to: 'ready_for_verification' });
      expect(mock.db.defect.updateMany.mock.calls[0]![0]!.data).toMatchObject({
        fixedInBuildId: 5,
      });
    });

    it('closes only from ready for verification', async () => {
      mock.db.defect.findFirst.mockResolvedValue(resolved());
      await expect(service.transition(ctx, me, 30, { to: 'closed' })).rejects.toMatchObject({
        code: 'INVALID_TRANSITION',
      });
    });
  });

  describe('transition', () => {
    beforeEach(() => {
      mock.db.defect.findFirst.mockResolvedValue(defectRow({ status: 'new' }));
    });

    it('refuses moves outside the workflow with the allowed targets', async () => {
      await expect(service.transition(ctx, me, 30, { to: 'closed' })).rejects.toMatchObject({
        code: 'INVALID_TRANSITION',
        message: `BUG-12 cannot move from ${DEFECT_STATUS_LABELS.new} to ${DEFECT_STATUS_LABELS.closed}`,
        details: { from: 'new', to: 'closed', allowed: ['open', 'assigned', 'rejected'] },
      });
      expect(mock.db.defect.updateMany).not.toHaveBeenCalled();
    });

    it('moves with a status check, stores the comment and logs the move', async () => {
      mock.db.defect.updateMany.mockResolvedValue({ count: 1 });
      mock.db.defect.findUniqueOrThrow.mockResolvedValue(defectRow({ status: 'rejected' }));
      const dto = await service.transition(ctx, me, 30, { to: 'rejected', comment: 'Works' });
      expect(dto.status).toBe('rejected');
      const call = mock.db.defect.updateMany.mock.calls[0]![0]!;
      expect(call.where).toEqual({ id: 30, status: 'new' });
      expect(call.data).toMatchObject({ status: 'rejected', closedAt: expect.any(Date) });
      expect(mock.db.comment.create).toHaveBeenCalledWith({
        data: { projectId: 10, entityType: 'defect', entityId: 30, body: 'Works', authorId: 1 },
      });
      expect(logged()[0]).toMatchObject({
        action: 'transitioned',
        summary: `BUG-12: ${DEFECT_STATUS_LABELS.new} → ${DEFECT_STATUS_LABELS.rejected}`,
        data: { from: 'new', to: 'rejected' },
      });
    });

    it('answers 409 DEFECT_CHANGED when someone moved it meanwhile', async () => {
      mock.db.defect.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.transition(ctx, me, 30, { to: 'open' })).rejects.toMatchObject({
        code: 'DEFECT_CHANGED',
      });
      expect(mock.db.comment.create).not.toHaveBeenCalled();
      expect(activity.log).not.toHaveBeenCalled();
    });
  });

  it('links results idempotently', async () => {
    mock.db.defect.findFirst.mockResolvedValue(defectRow());
    mock.db.runCase.findFirst.mockResolvedValue({
      ...runCaseRow({ id: 51, testCaseId: null, displayId: 'OPS-2' }),
      run: { ...runRow({ code: 'KR_01' }), plan: planRow() },
    } as never);
    mock.db.defectLink.createMany.mockResolvedValue({ count: 1 });
    await service.link(ctx, me, 30, 51);
    expect(mock.db.defectLink.createMany).toHaveBeenCalledWith({
      data: [{ defectId: 30, runCaseId: 51, testCaseId: null }],
      skipDuplicates: true,
    });
    expect(logged()[0]).toMatchObject({
      action: 'linked',
      summary: 'Linked BUG-12 to OPS-2 in run KR_01',
    });

    mock.db.defectLink.createMany.mockResolvedValue({ count: 0 });
    mock.db.defect.update.mockClear();
    await service.link(ctx, me, 30, 51);
    expect(mock.db.defect.update).not.toHaveBeenCalled();
    expect(activity.log).toHaveBeenCalledTimes(1);
  });

  it('unlinks results of this defect only', async () => {
    mock.db.defect.findFirst.mockResolvedValue(defectRow());
    mock.db.defectLink.deleteMany.mockResolvedValue({ count: 0 });
    await expect(service.unlink(ctx, me, 30, 999)).rejects.toMatchObject({
      code: 'LINK_NOT_FOUND',
      message: 'Defect link not found',
    });
    expect(mock.db.defectLink.deleteMany).toHaveBeenCalledWith({
      where: { id: 999, defectId: 30 },
    });
    mock.db.defectLink.deleteMany.mockResolvedValue({ count: 1 });
    await service.unlink(ctx, me, 30, 5);
    expect(logged()[0]).toMatchObject({
      action: 'unlinked',
      summary: 'Removed a result link from BUG-12',
    });
  });

  it('deletes the defect with its comments and files', async () => {
    mock.db.defect.findFirst.mockResolvedValue(defectRow());
    mock.db.comment.findMany.mockResolvedValue([{ id: 4 }] as never);
    mock.db.attachment.findMany
      .mockResolvedValueOnce([{ storageKey: 'files/c' }] as never)
      .mockResolvedValueOnce([{ storageKey: 'files/d' }] as never);
    await service.remove(ctx, me, 30);
    expect(mock.db.defect.delete).toHaveBeenCalledWith({ where: { id: 30 } });
    expect(logged()[0]).toMatchObject({
      action: 'deleted',
      summary: 'Deleted BUG-12 App shows wrong temperature',
    });
    expect(storage.removeMany).toHaveBeenCalledWith(['files/c', 'files/d']);
  });
});
