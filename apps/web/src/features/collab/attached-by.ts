import type { AttachmentDTO, UserRef } from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';
import { formatDateTime } from '@/lib/format';

/**
 * The person a file is shown with: a file copied into a defect keeps the name of who attached the
 * original. Who may delete it is another question: that is `createdBy`.
 */
export const attachedBy = (a: AttachmentDTO): UserRef | null => a.originalBy ?? a.createdBy;

/** Who and when, in full; a copy also says who copied it, because the time is that of the copy. */
export function attachedText(a: AttachmentDTO, t: TFunction): string {
  const who = attachedBy(a)?.displayName ?? t('Unknown');
  const at = formatDateTime(a.createdAt);
  return a.originalBy
    ? `${who} · ${t('Copied by {who}, {at}', { who: a.createdBy?.displayName ?? t('Unknown'), at })}`
    : `${who} · ${at}`;
}
