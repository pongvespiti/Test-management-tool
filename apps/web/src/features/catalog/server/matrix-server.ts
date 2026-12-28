import {
  serverContext,
  serverMixedClasses,
  serverShortText,
  serverSummary,
  type AppVersionDTO,
  type CatalogMatrixModelDTO,
  type CatalogServerFeatureRefDTO,
  type CatalogServerSupportDTO,
  type ServerContext,
  type ServerMixedClasses,
  type ServerShortText,
  type ServerSummary,
} from '@tmt/shared';
import { useMemo } from 'react';
import { useT, type TFunction } from '@/lib/i18n';
import { serverColumnWidth, type MatrixServerColumn } from '../matrix-columns';
import { atVersionText, notRecordedText, serverShortLabel } from './server-texts';

/** One server feature of one model, over the markets the page looks at. */
export interface MatrixServerValue {
  summary: ServerSummary;
  short: ServerShortText;
  /** For the full sentence only. */
  mixed: readonly ServerMixedClasses[];
}

/** The server part of Function support, worked out once for all models. */
export interface MatrixServer {
  /** In use, in order. */
  features: readonly CatalogServerFeatureRefDTO[];
  context: ServerContext;
  /** Values of the picked markets only. */
  byMarket: boolean;
  /** By model, then by feature. */
  cells: ReadonlyMap<number, ReadonlyMap<number, MatrixServerValue>>;
}

export function useMatrixServer({
  models,
  support,
  versions,
  markets,
  versionId,
}: {
  models: readonly CatalogMatrixModelDTO[];
  support: CatalogServerSupportDTO;
  versions: readonly AppVersionDTO[];
  /** Picked in the filter; none = all of a model. */
  markets: readonly string[];
  /** The chosen app version; null = since when each feature is on. */
  versionId: number | null;
}): MatrixServer {
  // The list of the address is a new one after every change of it, also while somebody types.
  const marketKey = markets.join(',');
  return useMemo(() => {
    const picked = marketKey ? marketKey.split(',') : [];
    const context = serverContext(versions, versionId);
    const stored = new Map(support.models.map((m) => [m.modelId, m.values]));
    const valueOf = (model: CatalogMatrixModelDTO, featureId: number): MatrixServerValue => {
      const values = stored.get(model.id) ?? [];
      const summary = serverSummary(model, featureId, values, context, picked);
      return {
        summary,
        short: serverShortText(summary),
        mixed: serverMixedClasses(summary, model, featureId, values, context, picked),
      };
    };
    return {
      features: support.features,
      context,
      byMarket: picked.length > 0,
      cells: new Map(
        models.map((m) => [m.id, new Map(support.features.map((f) => [f.id, valueOf(m, f.id)]))]),
      ),
    };
  }, [models, support, versions, marketKey, versionId]);
}

/** Each feature with room for its longest value; of all models, so that no search changes it. */
export function useServerColumns(
  { features, cells }: MatrixServer,
  canEdit: boolean,
): MatrixServerColumn[] {
  const t = useT();
  return useMemo(
    () =>
      features.map((feature) => {
        const texts = new Set([notRecordedText(t)]);
        for (const values of cells.values())
          texts.add(serverShortLabel(values.get(feature.id)!.short, t));
        return { feature, width: serverColumnWidth(feature.name, [...texts], canEdit) };
      }),
    [features, cells, canEdit, t],
  );
}

/** Beside "From server" over the columns: what to do there, else what the values say. */
export function serverLineText({ context }: MatrixServer, canEdit: boolean, t: TFunction): string {
  if (canEdit) return t('press a value to edit');
  return context.at.kind === 'version'
    ? atVersionText(context.at.version, t)
    : t('since which app version');
}
