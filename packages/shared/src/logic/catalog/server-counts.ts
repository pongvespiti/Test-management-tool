/** Server features on AC models: the column "2 of 4 on" and the filter, by one table. */
import { compareAppVersions } from './app-versions';
import {
  serverClasses,
  serverSummary,
  type ServerContext,
  type ServerModel,
  type ServerSummary,
  type ServerValue,
  type ServerVersion,
} from './server-support';

/** The values of the filter Server feature, in their order. */
export const CATALOG_SERVER_PLACES = ['on', 'will_be_on', 'off', 'not_recorded'] as const;
export type CatalogServerPlace = (typeof CATALOG_SERVER_PLACES)[number];

/** Null = the model has no class in use and fits no value. `summary`: over all markets. */
export function serverPlace({ state, anyLive }: ServerSummary): CatalogServerPlace | null {
  switch (state.kind) {
    case 'no_classes':
      return null;
    case 'off':
    case 'not_recorded':
      return state.kind;
    default:
      return anyLive ? 'on' : 'will_be_on';
  }
}

/** The earliest version of a feature that will be on. */
function firstStart({ state }: ServerSummary): ServerVersion {
  const part = 'version' in state ? state.version : null;
  if (part?.kind !== 'starts') throw new Error('A feature that will be on has a start version');
  const { starts } = part;
  return 'first' in starts ? starts.first : starts.version;
}

export interface ServerFeatureCounts {
  /** Features in use: the 4 of "2 of 4 on". */
  total: number;
  on: number[];
  /** Those of `on` that are on for a part of the classes or markets only. */
  onInPart: number[];
  /** One for each earliest start version, in version order. */
  willBeOn: { version: ServerVersion; featureIds: number[] }[];
  off: number[];
  notRecorded: number[];
}

/**
 * The column Server features: each feature (its id) stands in one place, over all markets of the
 * model. Null = no class in use. `context` without a chosen version (`serverContext(versions)`).
 */
export function serverFeatureCounts(
  model: ServerModel,
  features: readonly { id: number }[],
  values: readonly ServerValue[],
  context: ServerContext,
): ServerFeatureCounts | null {
  if (serverClasses(model).length === 0) return null;
  const counts: ServerFeatureCounts = {
    total: features.length,
    on: [],
    onInPart: [],
    willBeOn: [],
    off: [],
    notRecorded: [],
  };
  for (const { id } of features) {
    const summary = serverSummary(model, id, values, context);
    switch (serverPlace(summary)) {
      case 'on':
        counts.on.push(id);
        if (summary.state.kind !== 'on') counts.onInPart.push(id);
        break;
      case 'will_be_on': {
        const version = firstStart(summary);
        const same = counts.willBeOn.find((w) => w.version.id === version.id);
        if (same) same.featureIds.push(id);
        else counts.willBeOn.push({ version, featureIds: [id] });
        break;
      }
      case 'off':
        counts.off.push(id);
        break;
      default:
        counts.notRecorded.push(id);
    }
  }
  counts.willBeOn.sort((a, b) => compareAppVersions(a.version, b.version));
  return counts;
}
