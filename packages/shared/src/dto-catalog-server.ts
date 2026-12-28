/** Responses of the server features and their values (catalog round 6). */
import type { UserRef } from './dto';
import type { AppVersionRefDTO } from './dto-catalog-app';

/** A server feature as a page names it. */
export interface CatalogServerFeatureRefDTO {
  id: number;
  /** English. */
  name: string;
  nameTh: string | null;
}

/** `GET /catalog/server-features` (in order, retired ones included) and the writes of one feature. */
export interface CatalogServerFeatureDTO extends CatalogServerFeatureRefDTO {
  retiredAt: string | null;
  /**
   * Models in use with any value of it, also of a retired class or of a market the model no longer
   * has. 0 while `deletable` is false: only retired models have a value.
   */
  modelCount: number;
  /** No value names it, not even one of a retired model or class. */
  deletable: boolean;
  /** Send it back with a PATCH. */
  updatedAt: string;
}

/** A stored value. No value = Not recorded, which is not the same as Off. */
export interface CatalogServerValueDTO {
  classId: number;
  featureId: number;
  /** '' = all markets; a value of one market wins over it. */
  market: string;
  enabled: boolean;
  /** On since this app version; null = in every version, and always when it is off. */
  version: AppVersionRefDTO | null;
  /** Send it back with `PUT /catalog/server-enablements`. */
  updatedAt: string;
  updatedBy: UserRef | null;
}

export interface CatalogServerModelDTO {
  modelId: number;
  /**
   * Of all its classes, retired ones too, and of markets it no longer has; the shared rules leave
   * those out. Only of features in use.
   */
  values: CatalogServerValueDTO[];
}

/** `GET /catalog/server-support`: what is stored; the rules of `server-support.ts` do the rest. */
export interface CatalogServerSupportDTO {
  /** In use, in order. */
  features: CatalogServerFeatureRefDTO[];
  /** Every model, retired ones too, also one without a value. */
  models: CatalogServerModelDTO[];
}

/** `details` of 409 `CATALOG_SERVER_FEATURE_TAKEN`: the feature that has the name. */
export interface CatalogServerFeatureTakenDetails {
  id: number;
  name: string;
  retired: boolean;
}

/** A value that is not as the person saw it. */
export interface CatalogStaleServerValueDTO {
  classId: number;
  classCode: string;
  featureId: number;
  featureName: string;
  market: string;
  /** What is stored now; null = Not recorded, somebody cleared it. */
  value: CatalogServerValueDTO | null;
  /** From the newest history row of this feature, class and market. */
  changedBy: UserRef | null;
  changedAt: string;
}

/**
 * `details` of the 404 and 422 answers of `PUT /catalog/server-enablements`: all that is refused for
 * the reason of the code. Only the lists that apply are there; a 404 can have both unknown classes
 * and unknown features (the code is that of the classes then).
 */
export interface CatalogServerRefusedDetails {
  classIds?: number[];
  featureIds?: number[];
  versionIds?: number[];
  /** `CATALOG_SERVER_MARKET`: the markets that the models of the classes do not have. */
  markets?: { classId: number; market: string }[];
}
