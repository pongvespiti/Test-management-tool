import { PLAN_REVIEW_TOPIC, topicKeyOf, type Message } from '@tmt/shared';
import type { Db } from '../../prisma/prisma.service.js';
import { notifyUsers } from '../notifications/notify.js';

/** Longest change note kept on a review. */
const NOTE_MAX = 300;

export interface ReviewChange {
  projectId: number;
  planId: number;
  actorId: number;
  /** What changed, e.g. `RA_01 · Child lock → NG`. Shown on the report and in the notification. */
  note: string;
  /** Runs that changed: their topic and sub-topic reports go back to review. */
  runIds?: readonly number[];
  /** Reports changed directly (topic names; the test plan document is always included). */
  topics?: readonly string[];
}

/** Name of a report in notifications: a topic report or the test plan document. */
export function reportName(topic: string, docNo: string): Message {
  return topic === PLAN_REVIEW_TOPIC
    ? { key: 'report_name_plan', vars: { docNo } }
    : { key: 'report_name_topic', vars: { topic, docNo } };
}

/** Link that opens a report (topic → Test report tab, `@plan` → Test plan tab). */
export function reportLink(projectId: number, planId: number, topic: string): string {
  return topic === PLAN_REVIEW_TOPIC
    ? `/projects/${projectId}/plans/${planId}/form`
    : `/projects/${projectId}/plans/${planId}/summary?topic=${encodeURIComponent(topic)}`;
}

/**
 * Sends approved reports touched by a change back to review ("Waiting for review") and tells
 * whoever approved them. Called inside the transaction of the change; does nothing when no
 * report of the plan is approved. The test plan document is touched by every change of the plan.
 */
export async function markReviewsChanged(tx: Db, change: ReviewChange): Promise<void> {
  const approved = await tx.reportReview.findMany({
    where: { planId: change.planId, status: 'approved' },
  });
  if (approved.length === 0) return;
  const keys = new Set<string>([PLAN_REVIEW_TOPIC, ...(change.topics ?? []).map(topicKeyOf)]);
  if (change.runIds && change.runIds.length > 0) {
    const runs = await tx.testRun.findMany({
      where: { id: { in: [...change.runIds] } },
      select: { suite: { select: { name: true, topic: true } } },
    });
    for (const r of runs) {
      keys.add(topicKeyOf(r.suite.name));
      if (r.suite.topic?.trim()) keys.add(topicKeyOf(r.suite.topic));
    }
  }
  const hit = approved.filter((r) => keys.has(r.topicKey));
  if (hit.length === 0) return;
  const now = new Date();
  const note = change.note.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);
  await tx.reportReview.updateMany({
    where: { id: { in: hit.map((r) => r.id) } },
    data: {
      status: 'draft',
      changedAfterApprovalAt: now,
      changedById: change.actorId,
      changeNote: note,
    },
  });
  const plan = await tx.testPlan.findUnique({
    where: { id: change.planId },
    select: { docNo: true },
  });
  await notifyUsers(
    tx,
    hit.map((r) => ({
      userId: r.approvedById,
      projectId: change.projectId,
      kind: 'report_changed' as const,
      message: {
        title: { key: 'report_changed', vars: { report: reportName(r.topic, plan?.docNo ?? '') } },
        body: note ? { key: 'text', vars: { text: note } } : null,
      },
      link: reportLink(change.projectId, change.planId, r.topic),
      dedupeKey: `report_changed:${r.id}:${now.getTime()}`,
    })),
    change.actorId,
  );
}
