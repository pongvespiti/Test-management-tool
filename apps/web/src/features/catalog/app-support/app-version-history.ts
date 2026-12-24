/** One line for a changed value of an app version, for the history of that list. */
import type { CatalogHistoryEntryDTO } from '@tmt/shared';
import { formatDate } from '@/lib/format';
import type { TFunction } from '@/lib/i18n';

/** Null for every other row (added, retired …), which the sentences of all lists word. */
export function versionSentence(
  { entityType, action, before, after }: CatalogHistoryEntryDTO,
  t: TFunction,
): string | null {
  if (entityType !== 'app_version' || action !== 'updated') return null;
  const name = after?.versionName ?? '';
  if (before?.versionName !== name)
    return t('{old} renamed to {name}', { old: before?.versionName, name });
  if (after?.targetOn !== undefined)
    return t('Planned release of {name}: {before} to {after}', {
      name,
      before: formatDate(before.targetOn),
      after: formatDate(after.targetOn),
    });
  if (after?.releasedOn === undefined) return t('Note of {name} changed', { name });
  if (after.releasedOn === null) return t('Release date of {name} cleared', { name });
  if (!before.releasedOn)
    return t('{name} marked as released on {date}', { name, date: formatDate(after.releasedOn) });
  return t('Release date of {name}: {before} to {after}', {
    name,
    before: formatDate(before.releasedOn),
    after: formatDate(after.releasedOn),
  });
}
