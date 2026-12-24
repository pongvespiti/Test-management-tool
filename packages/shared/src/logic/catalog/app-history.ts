/** How versions and app supports are written into the catalog history, and read back. */
import type { CatalogHistoryEntryDTO, CatalogHistoryValues } from '../../dto';
import type { CatalogAppStatus } from '../../enums';
import { appSupportChange, type AppSupportState } from './app-support';
import { appVersionSortKey } from './app-versions';
import type { CatalogValueChange } from './history';

/** `before` or `after` of an `app_support` row; null = Not set. Copies the version of that time. */
export function appSupportHistoryValues(
  support: { status: CatalogAppStatus; version: { id: number; name: string } | null } | null,
): CatalogHistoryValues | null {
  if (!support) return null;
  const { status, version } = support;
  return {
    status,
    appVersion: version && {
      id: version.id,
      name: version.name,
      sortKey: appVersionSortKey(version.name),
    },
  };
}

export function appSupportStateOfHistory(values: CatalogHistoryValues | null): AppSupportState {
  if (!values?.status) return null;
  return { status: values.status, versionId: values.appVersion?.id ?? null };
}

/** What a history row of an app support reads. */
export type AppSupportWords =
  | 'first_plan'
  | 'planned_for'
  | 'set_supported'
  | 'set_not_planned'
  | 'confirmed'
  | 'moved_earlier'
  | 'moved_later'
  | 'plan_changed'
  | 'corrected'
  | 'cleared';

type Row = Pick<
  CatalogHistoryEntryDTO,
  'id' | 'at' | 'entityType' | 'entityId' | 'before' | 'after'
>;

/** `planned`: an earlier row of the model planned a version. */
function wordsOf({ before, after }: Row, planned: boolean): AppSupportWords | null {
  const next = appSupportStateOfHistory(after);
  switch (appSupportChange(appSupportStateOfHistory(before), next).kind) {
    case 'unchanged':
      return null;
    case 'confirm':
      return 'confirmed';
    case 'cleared':
      return 'cleared';
    case 'moved':
      return after!.appVersion!.sortKey < before!.appVersion!.sortKey
        ? 'moved_earlier'
        : 'moved_later';
    default:
      break;
  }
  if (next?.status === 'planned') return planned ? 'planned_for' : 'first_plan';
  if (!before) return next?.status === 'supported' ? 'set_supported' : 'set_not_planned';
  return before.status === 'planned' ? 'plan_changed' : 'corrected';
}

/**
 * The words of every `app_support` row, by row id. The oldest row of a model that plans a version is
 * its first plan, so give the whole history of each model; other rows are left out.
 */
export function appSupportHistoryWords(entries: readonly Row[]): Map<number, AppSupportWords> {
  const words = new Map<number, AppSupportWords>();
  const planned = new Set<number>();
  const oldestFirst = entries
    .filter((e) => e.entityType === 'app_support')
    .toSorted((a, b) => a.at.localeCompare(b.at) || a.id - b.id);
  for (const row of oldestFirst) {
    const found = wordsOf(row, planned.has(row.entityId));
    if (found) words.set(row.id, found);
    if (row.after?.status === 'planned') planned.add(row.entityId);
  }
  return words;
}

/** The values of a version that its history keeps. */
export interface AppVersionValues {
  name: string;
  targetOn: string;
  releasedOn: string | null;
  note: string | null;
}

/** All values of a `created` or `deleted` row. `versionName`, since `name` means "English name". */
export function appVersionHistoryValues({
  name,
  targetOn,
  releasedOn,
  note,
}: AppVersionValues): CatalogHistoryValues {
  return { versionName: name, targetOn, releasedOn, note };
}

const VALUE_KEYS = ['targetOn', 'releasedOn', 'note'] as const;

/**
 * One entry per value that `next` changes (undefined = not changed): the name, then target date,
 * release date and note. Each says which version it is; only the rename has two names.
 */
export function appVersionHistoryChanges(
  current: AppVersionValues,
  next: Partial<AppVersionValues>,
): CatalogValueChange[] {
  const versionName = next.name ?? current.name;
  const rename =
    versionName === current.name
      ? []
      : [{ before: { versionName: current.name }, after: { versionName } }];
  const others = VALUE_KEYS.filter(
    (key) => next[key] !== undefined && next[key] !== current[key],
  ).map((key) => ({
    before: { versionName, [key]: current[key] },
    after: { versionName, [key]: next[key] },
  }));
  return [...rename, ...others];
}

/** The entry of a `retired` or `restored` row. */
export function appVersionRetiredChange(versionName: string, retired: boolean): CatalogValueChange {
  return { before: { versionName, retired: !retired }, after: { versionName, retired } };
}
