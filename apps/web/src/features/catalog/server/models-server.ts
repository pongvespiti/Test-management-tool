import {
  serverContext,
  serverFeatureCounts,
  type AppVersionDTO,
  type CatalogModelDTO,
  type CatalogServerFeatureRefDTO,
  type CatalogServerPlace,
  type CatalogServerSupportDTO,
  type ServerFeatureCounts,
} from '@tmt/shared';

/** The server part of AC models, worked out once for all models. */
export interface ModelsServer {
  /** In use, in order. */
  features: readonly CatalogServerFeatureRefDTO[];
  /** Null = the model has no class in use. */
  countsOf: (model: { id: number }) => ServerFeatureCounts | null;
  /** From the same counts, so that the filter finds what the column says. */
  placeOf: (model: { id: number }, featureId: number) => CatalogServerPlace | null;
}

/** The place of every feature of one model, by the lists of its counts. */
function placesOf(counts: ServerFeatureCounts): Map<number, CatalogServerPlace> {
  const all = (ids: readonly number[], place: CatalogServerPlace) =>
    ids.map((id) => [id, place] as const);
  return new Map([
    ...all(counts.on, 'on'),
    ...all(
      counts.willBeOn.flatMap((w) => w.featureIds),
      'will_be_on',
    ),
    ...all(counts.off, 'off'),
    ...all(counts.notRecorded, 'not_recorded'),
  ]);
}

export function modelsServer(
  models: readonly CatalogModelDTO[],
  support: CatalogServerSupportDTO,
  versions: readonly AppVersionDTO[],
): ModelsServer {
  const { features } = support;
  const context = serverContext(versions);
  const stored = new Map(support.models.map((m) => [m.modelId, m.values]));
  const rows = new Map(
    models.map((model) => {
      const counts = serverFeatureCounts(model, features, stored.get(model.id) ?? [], context);
      return [model.id, counts && { counts, places: placesOf(counts) }];
    }),
  );
  return {
    features,
    countsOf: ({ id }) => rows.get(id)?.counts ?? null,
    placeOf: ({ id }, featureId) => rows.get(id)?.places.get(featureId) ?? null,
  };
}
