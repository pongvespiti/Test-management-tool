/** App versions: how a name is read and ordered, and what may be done with a version. */
import { CATALOG_ERRORS } from '../../constants';
import type { AppVersionInUseDetails, AppVersionModelRefDTO } from '../../dto-catalog-app';

/** One to four numbers of one to four digits, with dots between them. */
const NAME = /^\d{1,4}(\.\d{1,4}){0,3}$/;
/** A name followed by something in brackets, `1.1.7(2.0.0)`: a build of that version. */
const BUILD = /^(\d{1,4}(?:\.\d{1,4}){0,3})\s*\(.*\)$/;
const PARTS = 4;
const DIGITS = 4;

export type AppVersionNameCheck =
  | { ok: true; name: string; sortKey: string }
  | { ok: false; problem: 'build'; version: string }
  | { ok: false; problem: 'format' };

/** The key of a name that passed the check: all keys have one length, so text order is version order. */
function keyOf(name: string): string {
  const parts = name.split('.');
  return Array.from({ length: PARTS }, (_, i) => (parts[i] ?? '').padStart(DIGITS, '0')).join('.');
}

/** The only place that reads a version name. One leading `v` is dropped; the digits stay as typed. */
export function parseAppVersionName(text: string): AppVersionNameCheck {
  const name = text.trim().replace(/^v/i, '');
  if (NAME.test(name)) return { ok: true, name, sortKey: keyOf(name) };
  const build = BUILD.exec(name);
  if (build) return { ok: false, problem: 'build', version: build[1]! };
  return { ok: false, problem: 'format' };
}

/** `sort_key` of a stored version name; `1.1` and `1.1.0` have the same one. */
export function appVersionSortKey(name: string): string {
  const read = parseAppVersionName(name);
  if (!read.ok) throw new Error(`Not an app version: ${name}`);
  return read.sortKey;
}

/** Version order, the oldest first. */
export function compareAppVersions(a: { name: string }, b: { name: string }): number {
  const [left, right] = [appVersionSortKey(a.name), appVersionSortKey(b.name)];
  return left === right ? 0 : left < right ? -1 : 1;
}

/**
 * The offered version that the whole release name writes (`v1.1` = 1.1), else null. Nothing is
 * taken out of a longer text.
 */
export function appVersionForReleaseName<V extends { name: string }>(
  releaseName: string,
  offered: readonly V[],
): V | null {
  const read = parseAppVersionName(releaseName);
  if (!read.ok) return null;
  return offered.find((v) => appVersionSortKey(v.name) === read.sortKey) ?? null;
}

/** The choices of the release form: versions not retired and the linked one, in version order. */
export function releaseAppVersionChoices<V extends { id: number; name: string; retired: boolean }>(
  versions: readonly V[],
  linkedId: number | null,
): V[] {
  return versions.filter((v) => !v.retired || v.id === linkedId).toSorted(compareAppVersions);
}

/**
 * Why a release cannot take the version, else null. `next` undefined or null needs no version;
 * `version` null = `next` does not exist. A retired version stays where it is linked already.
 */
export function releaseAppVersionError(
  next: number | null | undefined,
  linkedId: number | null,
  version: { retired: boolean } | null,
): typeof CATALOG_ERRORS.badAppVersion | typeof CATALOG_ERRORS.versionRetired | null {
  if (next === undefined || next === null) return null;
  if (!version) return CATALOG_ERRORS.badAppVersion;
  return version.retired && next !== linkedId ? CATALOG_ERRORS.versionRetired : null;
}

/**
 * The models that keep the release date from being cleared: those supported since the version,
 * retired ones included. Empty = the change is allowed. `next` undefined = not changed.
 */
export function releaseDateBlockers<M extends AppVersionModelRefDTO>(
  current: string | null,
  next: string | null | undefined,
  supportedSince: readonly M[],
): M[] {
  return current !== null && next === null ? [...supportedSince] : [];
}

/**
 * Whether an edit of a version needs a reason: only when it moves the planned release, also of a
 * version that is released already. `next` undefined = not changed. Adding a version needs none.
 */
export function appVersionEditNeedsReason(
  currentTargetOn: string,
  nextTargetOn: string | undefined,
): boolean {
  return nextTargetOn !== undefined && nextTargetOn !== currentTargetOn;
}

/**
 * What keeps a version from being deleted, else null. `models` = those supported since it or
 * planned for it, `serverModels` = those with a server value that starts in it, retired ones included.
 */
export function appVersionInUseDetails(
  models: readonly AppVersionModelRefDTO[],
  releases: number,
  serverModels: readonly AppVersionModelRefDTO[] = [],
): AppVersionInUseDetails | null {
  const count = new Set([...models, ...serverModels].map((m) => m.id)).size + releases;
  if (count === 0) return null;
  return { count, models: [...models], serverModels: [...serverModels], releases };
}
