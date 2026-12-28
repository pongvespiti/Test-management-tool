/**
 * The app support of a model: what a change of it is, what it needs and what can be chosen. The
 * only place that decides it; the API and the web use it.
 */
import { CATALOG_APP_NOT_SET, CATALOG_ERRORS } from '../../constants';
import type { CatalogAction, CatalogAppStatus } from '../../enums';
import { compareAppVersions } from './app-versions';

/** `versionId`: since which version for `supported`, for which for `planned`, else null. */
export interface AppSupportValue {
  status: CatalogAppStatus;
  versionId: number | null;
}
/** Null = Not set (no record). */
export type AppSupportState = AppSupportValue | null;

export type AppSupportChangeKind =
  | 'unchanged'
  | 'first_set'
  | 'confirm'
  | 'moved'
  | 'new_plan'
  | 'plan_dropped'
  | 'correction'
  | 'cleared';

export interface AppSupportChange {
  kind: AppSupportChangeKind;
  needsReason: boolean;
  /** Action of the history row; null = nothing is written. */
  action: Extract<CatalogAction, 'created' | 'confirmed' | 'updated' | 'deleted'> | null;
}

const CHANGES: Record<AppSupportChangeKind, Omit<AppSupportChange, 'kind'>> = {
  unchanged: { needsReason: false, action: null },
  first_set: { needsReason: false, action: 'created' },
  confirm: { needsReason: false, action: 'confirmed' },
  moved: { needsReason: true, action: 'updated' },
  new_plan: { needsReason: true, action: 'updated' },
  plan_dropped: { needsReason: true, action: 'updated' },
  correction: { needsReason: true, action: 'updated' },
  cleared: { needsReason: true, action: 'deleted' },
};

function kindOf(before: AppSupportState, after: AppSupportState): AppSupportChangeKind {
  if (before?.status === after?.status && before?.versionId === after?.versionId) {
    return 'unchanged';
  }
  if (!before) return 'first_set';
  if (!after) return 'cleared';
  if (before.status === 'planned') {
    if (after.status === 'planned') return 'moved';
    const confirms = after.status === 'supported' && after.versionId === before.versionId;
    return confirms ? 'confirm' : 'plan_dropped';
  }
  return after.status === 'planned' ? 'new_plan' : 'correction';
}

export function appSupportChange(
  before: AppSupportState,
  after: AppSupportState,
): AppSupportChange {
  const kind = kindOf(before, after);
  return { kind, ...CHANGES[kind] };
}

/** One save of several models asks for a reason when one of them needs it. */
export function appSupportNeedsReason(
  befores: readonly AppSupportState[],
  after: AppSupportState,
): boolean {
  return befores.some((before) => appSupportChange(before, after).needsReason);
}

export type AppSupportVersionError =
  | typeof CATALOG_ERRORS.versionRetired
  | typeof CATALOG_ERRORS.versionReleased
  | typeof CATALOG_ERRORS.versionNotReleased;

/**
 * Why a model cannot go to the version of its new plan, else null. `version` is that of `after`
 * (null when `after` has none). A model that stays as it is is not checked, and confirming a
 * plan works for a retired version that had been released.
 */
export function appSupportVersionError(
  before: AppSupportState,
  after: AppSupportState,
  version: { releasedOn: string | null; retired: boolean } | null,
): AppSupportVersionError | null {
  const { kind } = appSupportChange(before, after);
  if (!version || !after || kind === 'unchanged') return null;
  if (version.retired && kind !== 'confirm') return CATALOG_ERRORS.versionRetired;
  const released = version.releasedOn !== null;
  if (after.status === 'planned') return released ? CATALOG_ERRORS.versionReleased : null;
  return released ? null : CATALOG_ERRORS.versionNotReleased;
}

interface ChoosableVersion {
  id: number;
  name: string;
  releasedOn: string | null;
  retired: boolean;
}

/**
 * The versions of a new plan, each list in version order: Planned for those not released and not
 * retired, Supported since those released and not retired. The value the model has may stay, and a
 * released planned version can be confirmed, retired or not.
 */
export function appSupportChoices<V extends ChoosableVersion>(
  current: AppSupportState,
  versions: readonly V[],
): { planned: V[]; supported: V[] } {
  return appSupportChoicesForAll([current], versions);
}

/** The same for several models that get one new plan: only what every one of them can take. */
export function appSupportChoicesForAll<V extends ChoosableVersion>(
  currents: readonly AppSupportState[],
  versions: readonly V[],
): { planned: V[]; supported: V[] } {
  const befores = currents.length > 0 ? currents : [null];
  const sorted = versions.toSorted(compareAppVersions);
  const fit = (status: 'planned' | 'supported') =>
    sorted.filter((v) =>
      befores.every(
        (before) => appSupportVersionError(before, { status, versionId: v.id }, v) === null,
      ),
    );
  return { planned: fit('planned'), supported: fit('supported') };
}

/** The place of a model in the plan: its status, or Not set. */
export type CatalogAppChoice = CatalogAppStatus | typeof CATALOG_APP_NOT_SET;

/** A plan for a version that is out is still `planned`. The filters, counts and columns use this. */
export function appSupportChoice(support: { status: CatalogAppStatus } | null): CatalogAppChoice {
  return support?.status ?? CATALOG_APP_NOT_SET;
}

/** How many of the models stand in each place of the plan. */
export function appSupportCounts(
  models: readonly { appSupport: { status: CatalogAppStatus } | null }[],
): Record<CatalogAppChoice, number> {
  const counts = { supported: 0, planned: 0, not_planned: 0, not_set: 0 };
  for (const m of models) counts[appSupportChoice(m.appSupport)] += 1;
  return counts;
}

/** The faces of the app support pill; `out` = planned for a version that is released. */
export type AppSupportFace = 'supported' | 'planned' | 'out' | 'not_planned' | 'not_set';

export function appSupportFace(
  support: { status: CatalogAppStatus; version: { releasedOn: string | null } | null } | null,
): AppSupportFace {
  if (!support) return 'not_set';
  if (support.status !== 'planned') return support.status;
  return support.version?.releasedOn ? 'out' : 'planned';
}
