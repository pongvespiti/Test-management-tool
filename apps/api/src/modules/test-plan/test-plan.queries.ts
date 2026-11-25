import type { TestPlan } from '@tmt/database';
import {
  deviceTableText,
  resolvePrintSetup,
  shownValue,
  type DeviceTable,
  type AttachmentDTO,
  type TestPlanDocDTO,
  type TestPlanItemDTO,
} from '@tmt/shared';
import { loadUserRefs, refOf } from '../../common/users/user-refs.js';
import type { Db } from '../../prisma/prisma.service.js';
import { toAttachmentDTO } from '../collab/attachments.mapper.js';
import { generatedFor, loadGenerationContext } from './generated.js';

/**
 * A plan's own test plan table with numbering (from positions), generated values of linked rows
 * and pictures. Empty `topics` = the plan has no table yet (it is created on first open).
 */
export async function loadTestPlan(
  db: Db,
  plan: TestPlan,
  opts: { suites?: boolean } = {},
): Promise<TestPlanDocDTO> {
  const topics = await db.testPlanTopic.findMany({
    where: { planId: plan.id },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    include: { rows: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] } },
  });
  // Exports of plans without a table need nothing more.
  const printSetup = resolvePrintSetup(plan.printSetup);
  if (topics.length === 0 && !opts.suites) return { topics: [], suites: [], printSetup };
  const ctx = await loadGenerationContext(db, plan);
  const rowIds = topics.flatMap((t) => t.rows.map((r) => r.id));
  const files =
    rowIds.length === 0
      ? []
      : await db.attachment.findMany({
          where: {
            entityType: { in: ['plan_row_env', 'plan_row_device'] },
            entityId: { in: rowIds },
          },
          orderBy: { createdAt: 'asc' },
        });
  const users = await loadUserRefs(db, [
    ...files.map((f) => f.createdById),
    ...topics.flatMap((t) =>
      t.rows.flatMap((r) => [r.leadReviewedById, r.managerReviewedById, r.deviceTableById]),
    ),
  ]);
  const picturesOf = (rowId: number, type: 'plan_row_env' | 'plan_row_device'): AttachmentDTO[] =>
    files
      .filter((f) => f.entityId === rowId && f.entityType === type)
      .map((f) => toAttachmentDTO(f, users));

  const suites = new Map<number, { id: number; name: string; topic: string | null }>();
  for (const r of ctx.runs) {
    if (!suites.has(r.suite.id))
      suites.set(r.suite.id, { id: r.suite.id, name: r.suite.name, topic: r.suite.topic });
  }
  return {
    topics: topics.map((t, ti) => ({
      id: t.id,
      no: String(ti + 1),
      name: t.name,
      rows: t.rows.map((r, ri): TestPlanItemDTO => {
        const generated = generatedFor(ctx, r.suiteIds);
        // The stored table is written by the service after schema validation only.
        const deviceTable = (r.deviceTable as DeviceTable | null) ?? null;
        return {
          id: r.id,
          no: `${ti + 1}.${ri + 1}`,
          subTopic: r.subTopic,
          purpose: r.purpose,
          category: r.category,
          environment: r.environment,
          device: r.device,
          pic: r.pic,
          result: r.result,
          docNo: r.docNo,
          remark: r.remark,
          notTested: r.notTested,
          suiteIds: r.suiteIds,
          generated: {
            device: generated.device,
            pic: generated.pic,
            result: generated.result,
            docNo: generated.docNo,
          },
          shown: {
            device: deviceTable
              ? deviceTableText(deviceTable)
              : shownValue(r.device, generated.device),
            pic: shownValue(r.pic, generated.pic),
            result: shownValue(r.result, generated.result),
            docNo: shownValue(r.docNo, generated.docNo),
          },
          pictures: {
            environment: picturesOf(r.id, 'plan_row_env'),
            device: picturesOf(r.id, 'plan_row_device'),
          },
          runs: generated.runs,
          deviceTable,
          generatedDeviceTable: generated.deviceTable,
          deviceRuns: generated.deviceRuns,
          deviceTableEdited: r.deviceTableAt
            ? { by: refOf(users, r.deviceTableById), at: r.deviceTableAt.toISOString() }
            : null,
          leadReviewed: r.leadReviewedAt
            ? { by: refOf(users, r.leadReviewedById), at: r.leadReviewedAt.toISOString() }
            : null,
          managerReviewed: r.managerReviewedAt
            ? { by: refOf(users, r.managerReviewedById), at: r.managerReviewedAt.toISOString() }
            : null,
        };
      }),
    })),
    suites: [...suites.values()].sort((a, b) => a.name.localeCompare(b.name)),
    printSetup,
  };
}
