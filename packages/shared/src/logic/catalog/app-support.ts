/**
 * The app support of a model: what a change of it is, what it needs and what can be chosen. The
 * only place that decides it; the API and the web use it.
 */
import { CATALOG_ERRORS } from '../../constants';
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
  const has = (status: CatalogAppStatus, v: V) =>
    current?.status === status && current.versionId === v.id;
  const sorted = versions.toSorted(compareAppVersions);
  return {
    planned: sorted.filter((v) => has('planned', v) || (v.releasedOn === null && !v.retired)),
    supported: sorted.filter(
      (v) => has('supported', v) || (v.releasedOn !== null && (!v.retired || has('planned', v))),
    ),
  };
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
