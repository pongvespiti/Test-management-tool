import type { CatalogServerFeature } from '@tmt/database';
import type {
  CatalogServerFeatureDTO,
  CatalogServerFeatureRefDTO,
  CatalogServerValueDTO,
} from '@tmt/shared';
import { iso } from '../../common/users/user-refs.js';
import { toAppVersionRefDTO } from './app-version.mapper.js';
import type { ServerFeatureRow, ServerValueRow } from './catalog-server.queries.js';

export const toServerFeatureRefDTO = ({
  id,
  name,
  nameTh,
}: CatalogServerFeature): CatalogServerFeatureRefDTO => ({ id, name, nameTh });

export function toServerFeatureDTO(feature: ServerFeatureRow): CatalogServerFeatureDTO {
  const models = feature.values.map((v) => v.class.model);
  const inUse = new Set(models.filter((m) => m.retiredAt === null).map((m) => m.id));
  return {
    ...toServerFeatureRefDTO(feature),
    retiredAt: iso(feature.retiredAt),
    modelCount: inUse.size,
    deletable: models.length === 0,
    updatedAt: feature.updatedAt.toISOString(),
  };
}

export const toServerValueDTO = (v: ServerValueRow): CatalogServerValueDTO => ({
  classId: v.classId,
  featureId: v.featureId,
  market: v.market,
  enabled: v.enabled,
  version: v.fromVersion && toAppVersionRefDTO(v.fromVersion),
  updatedAt: v.updatedAt.toISOString(),
  updatedBy: v.updatedBy,
});
