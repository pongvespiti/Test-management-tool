/** What New plan offers and what its button says. The rules are in `@tmt/shared`. */
import {
  appSupportChange,
  appSupportChoices,
  calendarDaysBetween,
  CATALOG_APP_NOT_SET,
  type AppSupportState,
  type AppVersionDTO,
  type CatalogAppStatus,
  type CatalogAppSupportDTO,
} from '@tmt/shared';
import { formatDate, pluralize } from '@/lib/format';
import type { TFunction } from '@/lib/i18n';

export interface PlanChoice {
  /** Value of the select, e.g. `planned:8`. */
  value: string;
  /** What the model has after saving it; null = Not set. */
  state: AppSupportState;
  version: AppVersionDTO | null;
}

export const supportState = (support: CatalogAppSupportDTO | null): AppSupportState =>
  support && { status: support.status, versionId: support.version?.id ?? null };

/**
 * Planned for each open version, Supported since each released one, Not planned, and Not set when
 * there is a value to clear. `current` = the value of the one model, which may stay; null = none.
 */
export function planChoices(
  current: AppSupportState,
  versions: readonly AppVersionDTO[],
  statuses: readonly CatalogAppStatus[],
  canClear: boolean,
): PlanChoice[] {
  const open = appSupportChoices(current, versions);
  const withVersion = (status: 'planned' | 'supported') =>
    statuses.includes(status)
      ? open[status].map((version) => ({
          value: `${status}:${version.id}`,
          state: { status, versionId: version.id },
          version,
        }))
      : [];
  const choices: PlanChoice[] = [...withVersion('planned'), ...withVersion('supported')];
  if (statuses.includes('not_planned'))
    choices.push({
      value: 'not_planned',
      state: { status: 'not_planned', versionId: null },
      version: null,
    });
  if (canClear) choices.push({ value: CATALOG_APP_NOT_SET, state: null, version: null });
  return choices;
}

/** The words of a choice in the select. */
export function choiceText({ state, version }: PlanChoice, t: TFunction): string {
  if (!state) return t('Not set|app support');
  if (state.status === 'not_planned') return t('Not planned|app support');
  return state.status === 'planned'
    ? t('Planned for {version}', { version: version?.name })
    : t('Supported since {version}', { version: version?.name });
}

/** The button says what it does; "Save" while nothing would change. */
export function saveText(
  before: AppSupportState,
  choice: PlanChoice | undefined,
  t: TFunction,
): string {
  if (!choice) return t('Save');
  const version = choice.version?.name;
  switch (appSupportChange(before, choice.state).kind) {
    case 'unchanged':
      return t('Save');
    case 'moved':
      return t('Move to {version}', { version });
    case 'confirm':
      return t('Confirm support');
    case 'cleared':
      return t('Clear to Not set');
    default:
      break;
  }
  if (choice.state?.status === 'not_planned') return t('Set to Not planned');
  return choice.state?.status === 'planned'
    ? t('Plan for {version}', { version })
    : t('Set supported since {version}', { version });
}

/** "70 days later: …" of a move from one planned version to another; null for every other choice. */
export function moveText(
  support: CatalogAppSupportDTO | null,
  choice: PlanChoice | undefined,
  t: TFunction,
): string | null {
  if (!support?.version || !choice?.version) return null;
  if (appSupportChange(supportState(support), choice.state).kind !== 'moved') return null;
  const { targetOn } = support.version;
  const days = calendarDaysBetween(targetOn, choice.version.targetOn);
  const dates = { from: formatDate(targetOn), to: formatDate(choice.version.targetOn) };
  if (days === 0) return t('Same target date, {date}', { date: dates.to });
  const count = pluralize(Math.abs(days), 'day');
  return days > 0
    ? t('{days} later: {from} becomes {to}.', { days: count, ...dates })
    : t('{days} earlier: {from} becomes {to}.', { days: count, ...dates });
}
