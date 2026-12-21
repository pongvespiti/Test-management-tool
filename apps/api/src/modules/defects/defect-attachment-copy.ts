import type { Attachment, RunCase } from '@tmt/database';
import type { AttachmentRole } from '@tmt/shared';
import { unprocessable } from '../../common/errors/app.exception.js';
import type { Db } from '../../prisma/prisma.service.js';

/** One file to copy into a new defect, with the role it plays there. */
export interface PlannedCopy {
  source: Attachment;
  role: AttachmentRole | null;
}

const isImage = (a: Attachment) => a.mimeType.startsWith('image/');

/**
 * Roles of the copied files, in the order of `chosen`: reference pictures of the test case are the
 * expected screen; the first picture taken at the failing step is the actual screen.
 */
export function planCopies(chosen: Attachment[], stepIndex: number | undefined): PlannedCopy[] {
  let actualTaken = false;
  return chosen.map((source) => {
    if (source.entityType === 'test_case' && isImage(source)) {
      return { source, role: 'expected_screen' as const };
    }
    const atStep =
      source.entityType === 'run_case' && stepIndex !== undefined && source.stepIndex === stepIndex;
    if (atStep && isImage(source) && !actualTaken) {
      actualTaken = true;
      return { source, role: 'actual_screen' as const };
    }
    return { source, role: null };
  });
}

/**
 * The files the tester ticked, in the order sent. Each must be a file of this run case (case or
 * step level) or of its test case, in this project (422 BAD_ATTACHMENT otherwise).
 */
export async function loadCopySources(
  db: Db,
  projectId: number,
  rc: Pick<RunCase, 'id' | 'testCaseId'>,
  ids: readonly string[],
): Promise<Attachment[]> {
  if (ids.length === 0) return [];
  const owners = [
    { entityType: 'run_case' as const, entityId: rc.id },
    ...(rc.testCaseId === null
      ? []
      : [{ entityType: 'test_case' as const, entityId: rc.testCaseId }]),
  ];
  const rows = await db.attachment.findMany({
    where: { id: { in: [...ids] }, projectId, OR: owners },
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  const ordered = ids.map((id) => byId.get(id));
  if (ordered.some((r) => !r)) {
    throw unprocessable(
      'BAD_ATTACHMENT',
      'Only files of the run case or its test case can be copied into the defect',
    );
  }
  return ordered as Attachment[];
}
