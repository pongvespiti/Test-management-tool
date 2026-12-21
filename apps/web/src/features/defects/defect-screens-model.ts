import type { AttachmentDTO, AttachmentRole, DefectDTO, DefectLinkDTO } from '@tmt/shared';
import { parseStepText } from './failing-step';

/** The first picture of a defect that plays `role` (a file that is not an image never does). */
export function screenOf(
  attachments: readonly AttachmentDTO[],
  role: AttachmentRole,
): AttachmentDTO | null {
  return attachments.find((a) => a.role === role && a.mimeType.startsWith('image/')) ?? null;
}

/** True when the defect has at least one expected or actual screen picture. */
export function hasScreens(attachments: readonly AttachmentDTO[]): boolean {
  return (
    screenOf(attachments, 'expected_screen') !== null ||
    screenOf(attachments, 'actual_screen') !== null
  );
}

/**
 * The linked result the defect was logged from: the first link made from a step, else the first
 * link that still points at a run case. Null when the run case was deleted or nothing is linked.
 */
export function sourceLink(defect: Pick<DefectDTO, 'links'>): DefectLinkDTO | null {
  const live = defect.links.filter((l) => l.runId !== null && l.runCaseId !== null);
  return live.find((l) => l.sourceStepIndex !== null) ?? live[0] ?? null;
}

/** The failing line of a steps text, with its marker, so `FailingStepText` can draw it; null = none. */
export function failingLineText(steps: string | null): string | null {
  if (!steps) return null;
  const lines = steps.split('\n');
  const parsed = parseStepText(steps);
  const i = parsed.findIndex((l) => l.failed);
  return i === -1 ? null : (lines[i] ?? null);
}
