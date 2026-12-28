import type { AppVersion } from '@tmt/database';
import type {
  AppVersionDTO,
  AppVersionModelRefDTO,
  AppVersionRefDTO,
  AppVersionValues,
  CatalogAppSupportDTO,
} from '@tmt/shared';
import { dateOnly, iso } from '../../common/users/user-refs.js';
import type { AppSupportRow, VersionRow } from './app-version.queries.js';

/** How many of them are not retired. */
const countInUse = (models: readonly AppVersionModelRefDTO[]) =>
  models.filter((m) => !m.retired).length;

/** The values of a version that its history keeps, with the dates as text. */
export function versionValues(v: AppVersion): AppVersionValues {
  return {
    name: v.name,
    targetOn: dateOnly(v.targetOn)!,
    releasedOn: dateOnly(v.releasedOn),
    note: v.note,
  };
}

export function toAppVersionRefDTO(v: AppVersion): AppVersionRefDTO {
  const { name, targetOn, releasedOn } = versionValues(v);
  return { id: v.id, name, targetOn, releasedOn, retired: v.retiredAt !== null };
}

type ModelOfVersion = VersionRow['sinceSupports'][number]['model'];

const toModelRef = ({ id, code, retiredAt }: ModelOfVersion): AppVersionModelRefDTO => ({
  id,
  code,
  retired: retiredAt !== null,
});

/** The models of the app supports of a version, retired ones marked. */
export const versionModels = (supports: VersionRow['sinceSupports']): AppVersionModelRefDTO[] =>
  supports.map((s) => toModelRef(s.model));

/** The models with a server value that starts in the version, each once. */
export function versionServerModels(v: Pick<VersionRow, 'serverStarts'>): AppVersionModelRefDTO[] {
  const models = new Map(v.serverStarts.map(({ class: { model } }) => [model.id, model]));
  return [...models.values()].map(toModelRef);
}

export function toAppVersionDTO(v: VersionRow): AppVersionDTO {
  const supported = versionModels(v.sinceSupports);
  const planned = versionModels(v.plannedSupports);
  const serverModels = versionServerModels(v);
  const releases = v._count.releases;
  return {
    ...toAppVersionRefDTO(v),
    note: v.note,
    retiredAt: iso(v.retiredAt),
    supportedModels: countInUse(supported),
    plannedModels: countInUse(planned),
    serverModels: countInUse(serverModels),
    releases,
    used: supported.length + planned.length + serverModels.length + releases > 0,
    updatedAt: v.updatedAt.toISOString(),
  };
}

/** The version that an app support names: since which, or for which; null for Not planned. */
export const supportVersion = (s: AppSupportRow): AppVersion | null =>
  s.sinceVersion ?? s.plannedVersion;

export function toCatalogAppSupportDTO(s: AppSupportRow | null): CatalogAppSupportDTO | null {
  if (!s) return null;
  const version = supportVersion(s);
  return {
    status: s.status,
    updatedAt: s.updatedAt.toISOString(),
    version: version && toAppVersionRefDTO(version),
  };
}
