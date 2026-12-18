import type { AttachmentEntityType, CommentEntityType, TestPlan } from '@tmt/database';
import { PLAN_REVIEW_TOPIC, defectKey, displayId } from '@tmt/shared';
import { conflict, notFound, unprocessable } from '../../common/errors/app.exception.js';
import type { Db } from '../../prisma/prisma.service.js';
import { getDefectInProject } from '../defects/defects.queries.js';
import { getPlanInProject, getRunCaseInProject } from '../execution/execution.queries.js';
import { getCaseInProject } from '../library/library.queries.js';

/** What comment/attachment handling needs to know about the entity they belong to. */
export interface EntityInfo {
  /** Human label for activity entries, e.g. `MBS-036` or `BUG-12`. */
  label: string;
  /** The test plan that owns the entity (run cases and plans) — used for the PLAN_LOCKED guard. */
  plan: TestPlan | null;
  /**
   * Who may comment or add files: test reports (and files on their comments) are open to
   * managers too (`commentReports`), everything else needs `comment`.
   */
  permission: 'comment' | 'commentDefects' | 'commentReports' | 'editReports';
  /** Test report comments: the report's review row. */
  review?: { id: number; topic: string; planId: number };
  /** Run cases: number of steps (a file can be tied to one of them). */
  stepCount?: number;
}

/** Who may add to a comment thread (or put files on a comment) of this kind. */
function commentPermission(entityType: CommentEntityType): EntityInfo['permission'] {
  if (entityType === 'topic_report') return 'commentReports';
  return entityType === 'defect' ? 'commentDefects' : 'comment';
}

/**
 * Confirms that a comment/attachment target belongs to the project (404 with the entity's own
 * code otherwise, 422 BAD_ENTITY for types that take no files) and describes it.
 */
export async function resolveEntity(
  db: Db,
  projectId: number,
  entityType: AttachmentEntityType | CommentEntityType,
  entityId: number,
): Promise<EntityInfo> {
  switch (entityType) {
    case 'run_case': {
      const { rc, plan } = await getRunCaseInProject(db, projectId, entityId);
      const stepCount = Array.isArray(rc.steps) ? rc.steps.length : 0;
      return { label: rc.displayId, plan, permission: 'comment', stepCount };
    }
    case 'plan': {
      const plan = await getPlanInProject(db, projectId, entityId);
      return { label: plan.docNo, plan, permission: 'comment' };
    }
    case 'defect': {
      const d = await getDefectInProject(db, projectId, entityId);
      return { label: defectKey(d.seq), plan: null, permission: 'commentDefects' };
    }
    case 'test_case': {
      const { c, suite } = await getCaseInProject(db, projectId, entityId);
      return { label: displayId(suite.prefix, c.seq), plan: null, permission: 'comment' };
    }
    case 'comment': {
      const c = await db.comment.findFirst({
        where: { id: entityId, projectId },
        select: { id: true, entityType: true },
      });
      if (!c) throw notFound('Comment', 'COMMENT_NOT_FOUND');
      return {
        label: `comment #${c.id}`,
        plan: null,
        permission: commentPermission(c.entityType),
      };
    }
    case 'plan_row_env':
    case 'plan_row_device': {
      const row = await db.testPlanRow.findFirst({
        where: { id: entityId, plan: { projectId } },
        include: { plan: true },
      });
      if (!row) throw notFound('Test plan row', 'TEST_PLAN_ROW_NOT_FOUND');
      return {
        label: `${row.subTopic} of test plan ${row.plan.docNo}`,
        plan: row.plan,
        permission: 'editReports',
      };
    }
    case 'topic_report': {
      const r = await db.reportReview.findFirst({
        where: { id: entityId, projectId },
        include: { plan: true },
      });
      if (!r) throw notFound('Test report', 'REVIEW_NOT_FOUND');
      return {
        label:
          r.topic === PLAN_REVIEW_TOPIC
            ? `test plan ${r.plan.docNo}`
            : `${r.topic} report of ${r.plan.docNo}`,
        plan: r.plan,
        permission: 'commentReports',
        review: { id: r.id, topic: r.topic, planId: r.planId },
      };
    }
    default:
      throw unprocessable('BAD_ENTITY', `Files cannot be attached to ${entityType}`);
  }
}

/** Evidence on run cases and plans is part of the locked record of a completed plan. */
export function isLockedByPlan(entityType: string, info: EntityInfo): boolean {
  return (
    (entityType === 'run_case' ||
      entityType === 'plan' ||
      entityType === 'plan_row_env' ||
      entityType === 'plan_row_device') &&
    info.plan?.status === 'completed'
  );
}

/** 409 PLAN_LOCKED for evidence changes on a completed plan. */
export function evidenceLocked(docNo: string | undefined) {
  return conflict(
    'PLAN_LOCKED',
    `Test plan ${docNo ?? ''} is completed — reopen it to change its evidence`,
  );
}
