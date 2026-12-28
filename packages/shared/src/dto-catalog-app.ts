/** Responses of the app versions and of the app support of a model (catalog round 5). */
import type { CatalogInUseDetails, UserRef } from './dto';
import type { CatalogAppStatus } from './enums';

/** An app version as an app support names it. */
export interface AppVersionRefDTO {
  id: number;
  /** Numbers with dots, e.g. `1.1.8`; order with `compareAppVersions`. */
  name: string;
  /** Planned release date. */
  targetOn: string;
  /** Null = not released. */
  releasedOn: string | null;
  retired: boolean;
}

/** `GET /app-versions` (in version order, retired ones included) and the writes of one version. */
export interface AppVersionDTO extends AppVersionRefDTO {
  note: string | null;
  retiredAt: string | null;
  /** Models in use (not retired) that are supported since it. */
  supportedModels: number;
  /** Models in use that are planned for it. */
  plannedModels: number;
  /** Models in use with a server value that starts in it, also one of a retired class. */
  serverModels: number;
  /** Releases of all projects that test it. */
  releases: number;
  /** Anything uses it, retired models included: it cannot be deleted. */
  used: boolean;
  /** Send it back with a PATCH. */
  updatedAt: string;
}

/** The app support of a model; the model has null when it is Not set. */
export interface CatalogAppSupportDTO {
  status: CatalogAppStatus;
  /** Send it back with `PUT /catalog/app-support`. */
  updatedAt: string;
  /** Since which version, or for which; null for Not planned. */
  version: AppVersionRefDTO | null;
}

/** A version copied into a history row, as it was at that time. */
export interface CatalogHistoryAppVersion {
  id: number;
  name: string;
  sortKey: string;
}

export interface AppVersionModelRefDTO {
  id: number;
  code: string;
  retired: boolean;
}

/** `details` of 409 `CATALOG_VERSION_TAKEN`: the version that has the name's key. */
export interface CatalogVersionTakenDetails {
  id: number;
  name: string;
  retired: boolean;
}

/** `details` of 409 `CATALOG_VERSION_SUPPORTED`: the models supported since the version. */
export interface CatalogVersionSupportedDetails {
  models: AppVersionModelRefDTO[];
}

/**
 * `details` of 409 `CATALOG_IN_USE` of a version, retired models included; releases are a count only.
 * `count`: a model that is in both lists counts once.
 */
export interface AppVersionInUseDetails extends CatalogInUseDetails {
  /** Supported since it or planned for it. */
  models: AppVersionModelRefDTO[];
  /** With a server value that starts in it. */
  serverModels: AppVersionModelRefDTO[];
  releases: number;
}

/** A model whose app support changed since the person saw it. */
export interface CatalogStaleAppSupportDTO {
  modelId: number;
  code: string;
  /** From the newest history row of its app support, also after it was cleared. */
  changedBy: UserRef | null;
  changedAt: string;
}
