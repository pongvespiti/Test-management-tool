/** What the forms of App versions hold, send and say. The rules are in `@tmt/shared`. */
import {
  appVersionEditNeedsReason,
  calendarDaysBetween,
  parseAppVersionName,
  updateAppVersionSchema,
  type AppVersionDTO,
  type UpdateAppVersionInput,
} from '@tmt/shared';
import { formatDate, pluralize } from '@/lib/format';
import { schemaErrors, type FlatErrors } from '@/lib/form-errors';
import type { TFunction } from '@/lib/i18n';

/** The fields of the editor as typed. */
export interface VersionValues {
  name: string;
  targetOn: string | null;
  /** Null = not released. */
  releasedOn: string | null;
  note: string;
  reason: string;
}

export type VersionChanges = Pick<
  UpdateAppVersionInput,
  'name' | 'targetOn' | 'releasedOn' | 'note'
>;

export const versionValues = (version: AppVersionDTO): VersionValues => ({
  name: version.name,
  targetOn: version.targetOn,
  releasedOn: version.releasedOn,
  note: version.note ?? '',
  reason: '',
});

/** The name as it is stored; a name that is refused stays as typed. */
function storedName(text: string): string {
  const read = parseAppVersionName(text);
  return read.ok ? read.name : text.trim();
}

/** What the editor changes of the record it started from, in the form the server stores. */
export function versionChanges(base: AppVersionDTO, values: VersionValues): VersionChanges {
  const name = storedName(values.name);
  const note = values.note.trim() || null;
  const { targetOn, releasedOn } = values;
  return {
    ...(name !== base.name && { name }),
    ...(targetOn !== null && targetOn !== base.targetOn && { targetOn }),
    ...(releasedOn !== base.releasedOn && { releasedOn }),
    ...(note !== base.note && { note }),
  };
}

/** Whether the values must have a reason: they move the planned release of `base`. */
export const needsReason = (base: AppVersionDTO, { targetOn }: VersionValues): boolean =>
  appVersionEditNeedsReason(base.targetOn, targetOn ?? undefined);

export const lacksReason = (base: AppVersionDTO, values: VersionValues): boolean =>
  needsReason(base, values) && values.reason.trim() === '';

/** The body of the save, which holds only what changed. */
export const versionBody = (base: AppVersionDTO, values: VersionValues): UpdateAppVersionInput => ({
  ...versionChanges(base, values),
  updatedAt: base.updatedAt,
  ...(values.reason.trim() && { reason: values.reason.trim() }),
});

export const versionErrors = (base: AppVersionDTO, values: VersionValues): FlatErrors =>
  schemaErrors(updateAppVersionSchema, versionBody(base, values));

/** "Apply mine again": the person's own changes on top of the newest record. */
export function applyMyVersion(
  base: AppVersionDTO,
  fresh: AppVersionDTO,
  values: VersionValues,
): VersionValues {
  const mine = versionChanges(base, values);
  const theirs = versionValues(fresh);
  return {
    name: mine.name === undefined ? theirs.name : values.name,
    targetOn: mine.targetOn ?? theirs.targetOn,
    releasedOn: mine.releasedOn === undefined ? theirs.releasedOn : mine.releasedOn,
    note: mine.note === undefined ? theirs.note : values.note,
    reason: values.reason,
  };
}

/** Label and value of what somebody else saved. */
export function versionChangedByOthers(base: AppVersionDTO, fresh: AppVersionDTO, t: TFunction) {
  const theirs = versionChanges(base, versionValues(fresh));
  return [
    ...(theirs.name === undefined ? [] : [{ label: t('Version'), value: fresh.name }]),
    ...(theirs.targetOn === undefined
      ? []
      : [{ label: t('Planned release'), value: formatDate(fresh.targetOn) }]),
    ...(theirs.releasedOn === undefined
      ? []
      : [
          {
            label: t('Released on'),
            value: fresh.releasedOn ? formatDate(fresh.releasedOn) : t('Not yet|released'),
          },
        ]),
    ...(theirs.note === undefined ? [] : [{ label: t('Note'), value: fresh.note ?? '—' }]),
    ...(fresh.retired ? [{ label: t('Status'), value: t('Retired') }] : []),
  ];
}

/** "14 days later than Jan 20, 2027. …": what a new planned date does; null while it is the same. */
export function newDateText(
  base: AppVersionDTO,
  targetOn: string | null,
  t: TFunction,
): string | null {
  if (!targetOn || !appVersionEditNeedsReason(base.targetOn, targetOn)) return null;
  const days = calendarDaysBetween(base.targetOn, targetOn);
  const values = { days: pluralize(Math.abs(days), 'day'), date: formatDate(base.targetOn) };
  const shift =
    days > 0 ? t('{days} later than {date}.', values) : t('{days} earlier than {date}.', values);
  // The models of a version that is out wait for a confirm: its planned date moves nothing.
  if (base.plannedModels === 0 || base.releasedOn) return shift;
  const moved =
    base.plannedModels === 1
      ? t('The new date moves the model planned for {version}.', { version: base.name })
      : t('The new date moves all {n} models planned for {version}.', {
          n: base.plannedModels,
          version: base.name,
        });
  return `${shift} ${moved}`;
}
