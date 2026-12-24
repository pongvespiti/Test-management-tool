/** The checks of an app support save that read nothing: who is stale, what a change needs. */
import type { AppVersion } from '@tmt/database';
import {
  appSupportChange,
  appSupportNeedsReason,
  appSupportVersionError,
  CATALOG_ERRORS,
  type AppSupportChange,
  type AppSupportState,
  type SetAppSupportInput,
} from '@tmt/shared';
import { dateOnly } from '../../common/users/user-refs.js';
import type { SupportModel } from './app-support.queries.js';
import type { AppSupportRow } from './app-version.queries.js';
import {
  reasonRequired,
  versionNotReleased,
  versionReleased,
  versionRetired,
} from './catalog.errors.js';

export function supportState(s: AppSupportRow | null): AppSupportState {
  return s && { status: s.status, versionId: s.sinceVersionId ?? s.plannedVersionId };
}

/** The models whose app support is not the one the person saw (null = they saw Not set). */
export function staleModels(
  models: readonly SupportModel[],
  seen: SetAppSupportInput['models'],
): SupportModel[] {
  const seenAt = new Map(
    seen.map((s) => [s.modelId, s.updatedAt === null ? null : Date.parse(s.updatedAt)]),
  );
  return models.filter((m) => (m.appSupport?.updatedAt.getTime() ?? null) !== seenAt.get(m.id));
}

export interface PlannedChange {
  model: SupportModel;
  action: NonNullable<AppSupportChange['action']>;
}

/** The models a save changes, by id; one that is at the target already is not among them. */
export function plannedChanges(
  models: readonly SupportModel[],
  after: AppSupportState,
): PlannedChange[] {
  return models.flatMap((model) => {
    const { action } = appSupportChange(supportState(model.appSupport), after);
    return action ? [{ model, action }] : [];
  });
}

/** The refusals of a version, in the order they are reported. */
const VERSION_REFUSALS = [
  [CATALOG_ERRORS.versionRetired, versionRetired],
  [CATALOG_ERRORS.versionReleased, versionReleased],
  [CATALOG_ERRORS.versionNotReleased, versionNotReleased],
] as const;

/** Then the reason: both only for the models that change. */
export function assertAllowed(
  changes: readonly PlannedChange[],
  after: AppSupportState,
  version: AppVersion | null,
  reason: string | undefined,
): void {
  const befores = changes.map((c) => supportState(c.model.appSupport));
  if (version) {
    const facts = {
      releasedOn: dateOnly(version.releasedOn),
      retired: version.retiredAt !== null,
    };
    const errors = new Set(befores.map((before) => appSupportVersionError(before, after, facts)));
    const refusal = VERSION_REFUSALS.find(([code]) => errors.has(code));
    if (refusal) throw refusal[1](version.name);
  }
  if (!reason && appSupportNeedsReason(befores, after)) throw reasonRequired();
}
