/** Server features in detail: the lines of each class, what a save writes and what it changes. */
import type { ServerValueInput } from '../../schemas/catalog-server';
import {
  CATALOG_ALL_MARKETS,
  serverCell,
  serverClasses,
  serverMarkets,
  serverStoredCell,
  serverSummary,
  type ServerCell,
  type ServerClass,
  type ServerContext,
  type ServerModel,
  type ServerState,
  type ServerSummary,
  type ServerValue,
  type ServerVersion,
} from './server-support';

// ---------------------------------------------------------------- value of each class

/** Classes with one value: "25, 35: from 1.1.8", or "all classes". */
export interface ServerLine {
  /** Null = the value for all markets (or for the market shown). */
  market: string | null;
  cell: ServerCell;
  classes: ServerClass[];
  allClasses: boolean;
}

const cellKey = (c: ServerCell) => `${c.state}:${c.version?.id ?? ''}`;

/** What is told of one class: its value for all markets, then the markets that differ from it. */
function linesOfClass(
  model: ServerModel,
  ref: { featureId: number; classId: number },
  values: readonly ServerValue[],
  at: ServerContext['at'],
): { market: string | null; cell: ServerCell }[] {
  const stored = (market: string) => serverStoredCell(values, { ...ref, market }, at);
  const base = stored(CATALOG_ALL_MARKETS);
  const recorded = base.state !== 'not_recorded';
  const markets = model.markets
    .map((market) => ({ market, cell: stored(market) }))
    // Without a value for all markets, a market without its own is told as Not recorded.
    .filter((line) => !recorded || line.cell.state !== 'not_recorded');
  const exceptions = markets.some((line) => line.cell.state !== 'not_recorded');
  if (!exceptions) return [{ market: null, cell: base }];
  // A value for all markets that no market uses is not told.
  const used = recorded && markets.length < model.markets.length;
  return used ? [{ market: null, cell: base }, ...markets] : markets;
}

/**
 * The column "Value of each class": classes in use with an equal value are joined, first the values
 * for all markets, then those of each market. `market`: only what is true there, without exceptions.
 */
export function serverClassLines(
  model: ServerModel,
  featureId: number,
  values: readonly ServerValue[],
  { at }: Pick<ServerContext, 'at'>,
  market: string | null = null,
): ServerLine[] {
  const classes = serverClasses(model);
  const lines = new Map<string, ServerLine>();
  for (const cls of classes) {
    const ref = { featureId, classId: cls.id };
    const own =
      market === null
        ? linesOfClass(model, ref, values, at)
        : [{ market: null, cell: serverCell(values, { ...ref, market }, at) }];
    for (const line of own) {
      const key = `${line.market ?? ''} ${cellKey(line.cell)}`;
      const found = lines.get(key);
      if (found) found.classes.push(cls);
      else lines.set(key, { ...line, classes: [cls], allClasses: false });
    }
  }
  const place = (l: ServerLine) => (l.market === null ? -1 : model.markets.indexOf(l.market));
  return [...lines.values()]
    .map((l) => ({ ...l, allClasses: l.classes.length === classes.length }))
    .toSorted((a, b) => place(a) - place(b));
}

export interface ServerMarketValue {
  cls: ServerClass;
  market: string;
  cell: ServerCell;
  /** Another value than the one for all markets of the class. */
  differs: boolean;
}

function marketValues(
  model: ServerModel,
  featureId: number,
  values: readonly ServerValue[],
  at: ServerContext['at'],
  wanted: (market: string) => boolean,
): ServerMarketValue[] {
  return serverClasses(model).flatMap((cls) => {
    const ref = { featureId, classId: cls.id };
    const base = serverStoredCell(values, { ...ref, market: CATALOG_ALL_MARKETS }, at);
    return values
      .filter(
        (v) =>
          v.featureId === featureId &&
          v.classId === cls.id &&
          v.market !== CATALOG_ALL_MARKETS &&
          wanted(v.market),
      )
      .toSorted((a, b) => a.market.localeCompare(b.market))
      .map(({ market }) => {
        const cell = serverStoredCell(values, { ...ref, market }, at);
        return { cls, market, cell, differs: cellKey(cell) !== cellKey(base) };
      });
  });
}

/** The exceptions of the classes in use, for markets of the model: "ACM35R: Off in TW". */
export const serverMarketValues = (
  model: ServerModel,
  featureId: number,
  values: readonly ServerValue[],
  { at }: Pick<ServerContext, 'at'>,
): ServerMarketValue[] =>
  marketValues(model, featureId, values, at, (m) => model.markets.includes(m));

/** Exceptions left from a market that was taken from the model: they count nowhere. */
export const serverOutsideValues = (
  model: ServerModel,
  featureId: number,
  values: readonly ServerValue[],
  { at }: Pick<ServerContext, 'at'>,
): ServerMarketValue[] =>
  marketValues(model, featureId, values, at, (m) => !model.markets.includes(m));

/** Classes that are on in no market and not the same in each, with what they have where. */
export interface ServerMixedClasses {
  classes: ServerClass[];
  cells: { market: string; cell: ServerCell }[];
}

/**
 * What a sentence with numbers of classes leaves out: it counts such a class once, so "1 not
 * recorded" may be a class that is Off in TH and has no value in TW. Classes with equal values are
 * joined. Empty for a text that names the markets itself. `picked`: as for `serverSummary`.
 */
export function serverMixedClasses(
  { state }: Pick<ServerSummary, 'state'>,
  model: ServerModel,
  featureId: number,
  values: readonly ServerValue[],
  { at }: Pick<ServerContext, 'at'>,
  picked: readonly string[] = [],
): ServerMixedClasses[] {
  if (!countsClasses(state)) return [];
  const markets = serverMarkets(model, picked);
  const found = new Map<string, ServerMixedClasses>();
  for (const cls of serverClasses(model)) {
    const cells = markets.map((market) => ({
      market,
      cell: serverCell(values, { featureId, classId: cls.id, market }, at),
    }));
    const keys = cells.map(({ cell }) => cellKey(cell));
    if (cells.some(({ cell }) => cell.state === 'on') || new Set(keys).size === 1) continue;
    const key = keys.join(' ');
    const same = found.get(key);
    if (same) same.classes.push(cls);
    else found.set(key, { classes: [cls], cells });
  }
  return [...found.values()];
}

/** The text of this state says for how many classes something holds. */
function countsClasses(state: ServerState): boolean {
  switch (state.kind) {
    case 'some_classes':
    case 'some_markets':
      return true;
    case 'off':
      return state.later?.part.kind === 'classes';
    case 'not_recorded':
      return [state.off, state.later?.part].some((part) => part?.kind === 'classes');
    default:
      return false;
  }
}

// ---------------------------------------------------------------- what a save changes

/** A change without the `updatedAt` that the API checks. */
export interface ServerChange {
  classId: number;
  featureId: number;
  market: string;
  value: ServerValueInput;
}

/** What the write of one value does; null = it has the wanted value already. */
export function serverValueAction(
  stored: { enabled: boolean; versionId: number | null } | null,
  value: ServerValueInput,
): 'created' | 'updated' | 'deleted' | null {
  if (value.state === 'clear') return stored ? 'deleted' : null;
  if (!stored) return 'created';
  const enabled = value.state === 'on';
  const versionId = value.state === 'on' ? value.fromVersionId : null;
  return stored.enabled === enabled && stored.versionId === versionId ? null : 'updated';
}

const keyOf = (v: { classId: number; featureId: number; market: string }) =>
  `${v.classId}:${v.featureId}:${v.market}`;

/** False for a start version that was deleted meanwhile: the API would refuse the change. */
const isKnown = ({ value }: ServerChange, versions: readonly ServerVersion[]) =>
  value.state !== 'on' ||
  value.fromVersionId === null ||
  versions.some((v) => v.id === value.fromVersionId);

/** The values as they are after a save; a change to a version that is not there is left out. */
export function applyServerChanges(
  values: readonly ServerValue[],
  changes: readonly ServerChange[],
  versions: readonly ServerVersion[],
): ServerValue[] {
  const next = new Map(values.map((v) => [keyOf(v), v]));
  for (const change of changes.filter((c) => isKnown(c, versions))) {
    const { classId, featureId, market, value } = change;
    const ref = { classId, featureId, market };
    if (value.state === 'clear') {
      next.delete(keyOf(ref));
      continue;
    }
    const fromId = value.state === 'on' ? value.fromVersionId : null;
    const version = versions.find((v) => v.id === fromId) ?? null;
    next.set(keyOf(ref), { ...ref, enabled: value.state === 'on', version });
  }
  return [...next.values()];
}

/** One changed value of the list "What will change when you save". */
export interface ServerEffectChange {
  cls: ServerClass;
  market: string;
  /**
   * What is true before: of a new exception, what the market had from the value for all markets.
   * Of a market the model does not have, what is stored for it: no other value counts there.
   */
  before: ServerCell;
  after: ServerCell;
}

export interface ServerEffect {
  /** By class, the value for all markets first. Changes that write nothing are left out. */
  changes: ServerEffectChange[];
  before: ServerSummary;
  after: ServerSummary;
  /** The exceptions there will be, also those that stay as they are. */
  markets: ServerMarketValue[];
}

/**
 * What a save of these changes does to one feature of a model: the page after the save, unless
 * somebody else changes another value meanwhile.
 */
export function serverEffect(
  model: ServerModel,
  featureId: number,
  values: readonly ServerValue[],
  changes: readonly ServerChange[],
  versions: readonly ServerVersion[],
  context: ServerContext,
): ServerEffect {
  const { at } = context;
  const own = changes.filter((c) => c.featureId === featureId && isKnown(c, versions));
  const next = applyServerChanges(values, own, versions);
  const written = own.filter((c) => {
    const stored = values.find((v) => keyOf(v) === keyOf(c));
    return serverValueAction(
      stored ? { ...stored, versionId: stored.version?.id ?? null } : null,
      c.value,
    );
  });
  return {
    changes: serverClasses(model).flatMap((cls) =>
      written
        .filter((c) => c.classId === cls.id)
        .toSorted((a, b) => a.market.localeCompare(b.market))
        .map(({ market }) => {
          const ref = { featureId, classId: cls.id, market };
          const sold = market === CATALOG_ALL_MARKETS || model.markets.includes(market);
          const cell = sold ? serverCell : serverStoredCell;
          return { cls, market, before: cell(values, ref, at), after: cell(next, ref, at) };
        }),
    ),
    before: serverSummary(model, featureId, values, context),
    after: serverSummary(model, featureId, next, context),
    markets: serverMarketValues(model, featureId, next, context),
  };
}
