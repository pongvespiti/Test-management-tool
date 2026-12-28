import {
  compareServerFeature,
  isServerStartLive,
  serverCompareContext,
  serverStartChoices,
  type AppVersionDTO,
  type CatalogServerFeatureRefDTO,
  type CatalogServerSupportDTO,
  type ServerComparedFeature,
  type ServerVersion,
} from '@tmt/shared';
import type { ComparedColumn } from './compare-functions-model';

export interface ComparedServerFeature extends ServerComparedFeature {
  feature: CatalogServerFeatureRefDTO;
}

/** The group "From server": the features in use, at one app version. */
export interface ComparedServer {
  /** In order; `cells` has one for each column. */
  features: ComparedServerFeature[];
  /** The version the values are for. Null = there is none: on means on in every version. */
  version: ServerVersion | null;
  /** The version is not later than the newest released one. */
  live: boolean;
  /** What can be chosen in its place. */
  choices: AppVersionDTO[];
}

export function compareServer(
  columns: readonly ComparedColumn[],
  { features, models }: CatalogServerSupportDTO,
  versions: readonly AppVersionDTO[],
  versionId: number | null,
): ComparedServer {
  const context = serverCompareContext(versions, versionId);
  const version = context.at.kind === 'version' ? context.at.version : null;
  const stored = new Map(models.map((m) => [m.modelId, m.values]));
  const compared = columns.map(({ model, cls }) => ({
    // A unit has the markets of its model and only its own class.
    model: cls ? { markets: model.markets, classes: [cls] } : model,
    values: stored.get(model.id) ?? [],
  }));
  return {
    features: features.map((feature) => ({
      feature,
      ...compareServerFeature(feature.id, compared, context),
    })),
    version,
    live: isServerStartLive(version, context.released),
    choices: serverStartChoices(versions),
  };
}
