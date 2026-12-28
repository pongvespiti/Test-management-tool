/**
 * Server features: what the stored values say of a class and of a whole model. The API, the tab, the
 * matrix, AC models and Compare all use these functions; no screen works out a value itself. They
 * give codes, not sentences: each `kind` is one row of the word tables of the round 6 contract.
 */
import type { CatalogServerValueDTO } from '../../dto-catalog-server';
import type { AppVersionRefDTO } from '../../dto-catalog-app';
import { compareAppVersions } from './app-versions';

/** `market` of a value for all markets, and the one market of a model that has none. */
export const CATALOG_ALL_MARKETS = '';

export type ServerVersion = AppVersionRefDTO;
export type ServerValue = Pick<
  CatalogServerValueDTO,
  'classId' | 'featureId' | 'market' | 'enabled' | 'version'
>;

export interface ServerClass {
  id: number;
  size: number;
  code: string;
  retiredAt: string | null;
}

/** A model, or one unit of it: then `classes` has only that class. */
export interface ServerModel {
  markets: readonly string[];
  classes: readonly ServerClass[];
}

// ---------------------------------------------------------------- app versions

/** The newest released version, retired ones included, and the next one that is planned. */
export function catalogAppNow<V extends ServerVersion>(
  versions: readonly V[],
): { released: V | null; next: V | null } {
  const ordered = versions.toSorted(compareAppVersions);
  const released = ordered.findLast((v) => v.releasedOn !== null) ?? null;
  const next = ordered.find(
    (v) =>
      v.releasedOn === null &&
      !v.retired &&
      (released === null || compareAppVersions(v, released) > 0),
  );
  return { released, next: next ?? null };
}

/** At which app version a page looks at the values. */
export type ServerAt =
  /** No chosen version: On is On, whatever it starts with. */
  | { kind: 'start' }
  | { kind: 'version'; version: ServerVersion }
  /** Compare without any version: only "on in every version" counts as on. */
  | { kind: 'every_version' };

export interface ServerContext {
  /** The newest released version, from `catalogAppNow`. */
  released: { name: string } | null;
  at: ServerAt;
}

const chosen = (versions: readonly ServerVersion[], id: number | null | undefined) =>
  versions.find((v) => v.id === id && !v.retired);

/** For every page but Compare. A version that is unknown or retired is ignored. */
export function serverContext(
  versions: readonly ServerVersion[],
  versionId?: number | null,
): ServerContext {
  const version = chosen(versions, versionId);
  return {
    released: catalogAppNow(versions).released,
    at: version ? { kind: 'version', version } : { kind: 'start' },
  };
}

/** For Compare functions: the chosen version, else the next one, else the newest released one. */
export function serverCompareContext(
  versions: readonly ServerVersion[],
  versionId?: number | null,
): ServerContext {
  const { released, next } = catalogAppNow(versions);
  const version =
    chosen(versions, versionId) ??
    next ??
    catalogAppNow(versions.filter((v) => !v.retired)).released;
  return { released, at: version ? { kind: 'version', version } : { kind: 'every_version' } };
}

/**
 * On now: in every version (null), or from one that is not later than the newest released. So a
 * version that was skipped is live, and a later one never is, whatever its planned date.
 */
export function isServerStartLive(
  version: { name: string } | null,
  released: { name: string } | null,
): boolean {
  if (version === null) return true;
  return released !== null && compareAppVersions(version, released) <= 0;
}

/** The choices of From: not retired, in order, and the one a value has already. */
export function serverStartChoices<V extends ServerVersion>(
  versions: readonly V[],
  currentId: number | null = null,
): V[] {
  return versions.filter((v) => !v.retired || v.id === currentId).toSorted(compareAppVersions);
}

// ---------------------------------------------------------------- one class, one market

/** `later`: on from a version after the chosen one, so not on yet; nobody switched it off. */
export type ServerCellState = 'on' | 'later' | 'off' | 'not_recorded';

export interface ServerCell {
  state: ServerCellState;
  /** Of `on` (null = every version) and `later`. */
  version: ServerVersion | null;
}

function cellOf(value: ServerValue | undefined, at: ServerAt): ServerCell {
  if (!value) return { state: 'not_recorded', version: null };
  if (!value.enabled) return { state: 'off', version: null };
  const { version } = value;
  const on =
    version === null ||
    at.kind === 'start' ||
    (at.kind === 'version' && compareAppVersions(version, at.version) <= 0);
  return { state: on ? 'on' : 'later', version };
}

const find = (values: readonly ServerValue[], featureId: number, classId: number, market: string) =>
  values.find((v) => v.featureId === featureId && v.classId === classId && v.market === market);

/** The value of a class in a market: that of the market wins, also when it is Off. */
export function serverCell(
  values: readonly ServerValue[],
  { featureId, classId, market }: { featureId: number; classId: number; market: string },
  at: ServerAt,
): ServerCell {
  const own = find(values, featureId, classId, market);
  return cellOf(own ?? find(values, featureId, classId, CATALOG_ALL_MARKETS), at);
}

/** What one stored value says, without the value for all markets behind it. */
export const serverStoredCell = (
  values: readonly ServerValue[],
  { featureId, classId, market }: { featureId: number; classId: number; market: string },
  at: ServerAt,
): ServerCell => cellOf(find(values, featureId, classId, market), at);

/** The markets to look at: those picked that the model has, else all. */
export function serverMarkets(model: ServerModel, picked: readonly string[] = []): string[] {
  const both = model.markets.filter((m) => picked.includes(m));
  if (both.length > 0) return both;
  return model.markets.length > 0 ? [...model.markets] : [CATALOG_ALL_MARKETS];
}

export const serverClasses = (model: ServerModel): ServerClass[] =>
  model.classes.filter((c) => c.retiredAt === null).toSorted((a, b) => a.size - b.size);

// ---------------------------------------------------------------- start versions

/** Whether versions differ from class to class, or only from market to market. */
export type ServerDiffer = 'classes' | 'markets';

/** The start versions of a text; null instead of it = in every version. */
export type ServerStarts =
  | { kind: 'one'; version: ServerVersion }
  | { kind: 'two'; first: ServerVersion; second: ServerVersion; differ: ServerDiffer }
  /** Three or more. */
  | { kind: 'range'; first: ServerVersion; last: ServerVersion }
  /** Some in every version; `version` is the earliest of the others. */
  | { kind: 'some'; version: ServerVersion; differ: ServerDiffer };

/** A row for each class, a column for each market. */
type Grid = readonly (readonly ServerCell[])[];

const columnsOf = (grid: Grid): ServerCell[][] =>
  (grid[0] ?? []).map((_, m) => grid.map((row) => row[m]!));

function startVersions(cells: readonly ServerCell[]): ServerVersion[] {
  const byId = new Map(cells.flatMap(({ version }) => (version ? [[version.id, version]] : [])));
  return [...byId.values()].toSorted(compareAppVersions);
}

/** The starts of the cells with this state. */
function startsOf(grid: Grid, state: 'on' | 'later'): ServerStarts | null {
  const starting = (cells: readonly ServerCell[]) => cells.filter((c) => c.state === state);
  const cells = starting(grid.flat());
  const versions = startVersions(cells);
  const [first, second] = versions;
  if (!first) return null;
  const same = (column: ServerCell[]) =>
    new Set(starting(column).map((c) => c.version?.id ?? null)).size <= 1;
  const differ = columnsOf(grid).every(same) ? 'markets' : 'classes';
  if (cells.some((c) => c.version === null)) return { kind: 'some', version: first, differ };
  if (!second) return { kind: 'one', version: first };
  return versions.length === 2
    ? { kind: 'two', first, second, differ }
    : { kind: 'range', first, last: versions.at(-1)! };
}

// ---------------------------------------------------------------- whole model

/** For which part something holds; `classes` counts those with it in any market looked at. */
export type ServerPart =
  | { kind: 'all' }
  | { kind: 'classes'; count: number; total: number }
  /** For all classes, in these markets only. */
  | { kind: 'markets'; markets: string[] };

/** On from a version after the chosen one. */
export interface ServerLater {
  starts: ServerStarts;
  part: ServerPart;
}

/** What the short text leaves out. A class or market is in one of the counts only. */
export type ServerRest =
  /** Classes that are on in no market: a missing value makes a class Not recorded. */
  | { kind: 'classes'; off: number; notRecorded: number; later: ServerRestLater | null }
  /** A market where fewer classes are on than the text says. The numbers count classes. */
  | {
      kind: 'market';
      market: string;
      on: number;
      off: number;
      notRecorded: number;
      later: ServerRestLater | null;
      total: number;
    };

export interface ServerRestLater {
  count: number;
  starts: ServerStarts;
}

/**
 * `live` green, `planned` blue, `part` neutral, `none` grey. The colour never says it alone: add the
 * text for `notLive`.
 */
export type ServerTone = 'live' | 'planned' | 'part' | 'none';

/**
 * The version part of a text. `starts`: "from 1.1.7", or "in 1.1.8" when nothing of it is live.
 * `at`: "in 1.1.8", the chosen version. Null instead of it: no version part.
 */
export type ServerVersionPart =
  | { kind: 'starts'; starts: ServerStarts; live: boolean }
  | { kind: 'at'; version: ServerVersion; live: boolean };

export type ServerState =
  | { kind: 'no_classes' }
  | { kind: 'some_classes'; on: number; total: number; version: ServerVersionPart | null }
  | {
      kind: 'some_markets';
      /** "TH only": on for every class in these and for no class in the others; else null. */
      only: string[] | null;
      version: ServerVersionPart | null;
    }
  | { kind: 'on'; version: ServerVersionPart | null }
  | { kind: 'off'; later: ServerLater | null }
  /** `off` and `later`: what part of it is not missing. */
  | { kind: 'not_recorded'; off: ServerPart | null; later: ServerLater | null };

export interface ServerSummary {
  state: ServerState;
  /** Look on the tab and in the panel. */
  tone: ServerTone;
  /** Look in a matrix cell: a part of the classes or markets is always neutral. */
  cellTone: ServerTone;
  rest: ServerRest[];
  /** Versions named here that are not released yet, for the hidden text. */
  notLive: ServerVersion[];
  /** Something is on, and live for at least one class and market. */
  anyLive: boolean;
  /** The markets that were looked at; empty for a model without markets. */
  markets: string[];
}

const has = (cells: readonly ServerCell[], state: ServerCellState) =>
  cells.some((c) => c.state === state);
const count = (rows: Grid, state: ServerCellState) => rows.filter((r) => has(r, state)).length;

function partOf(grid: Grid, markets: readonly string[], state: ServerCellState): ServerPart | null {
  const cells = grid.flat();
  if (!has(cells, state)) return null;
  if (cells.every((c) => c.state === state)) return { kind: 'all' };
  const columns = columnsOf(grid);
  const whole = columns.map((column) => column.every((c) => c.state === state));
  if (markets.length > 1 && columns.every((column, m) => whole[m] || !has(column, state))) {
    return { kind: 'markets', markets: markets.filter((_, m) => whole[m]) };
  }
  return { kind: 'classes', count: count(grid, state), total: grid.length };
}

function laterOf(grid: Grid, markets: readonly string[]): ServerLater | null {
  const starts = startsOf(grid, 'later');
  return starts && { starts, part: partOf(grid, markets, 'later')! };
}

/** Counts classes (rows) that are on nowhere: missing, else on later, else off. */
function restCounts(rows: Grid) {
  const missing = rows.filter((r) => has(r, 'not_recorded'));
  const later = rows.filter((r) => !missing.includes(r) && has(r, 'later'));
  const starts = startsOf(later, 'later');
  return {
    off: rows.length - missing.length - later.length,
    notRecorded: missing.length,
    later: starts && { count: later.length, starts },
  };
}

function restOf(grid: Grid, markets: readonly string[], state: ServerState): ServerRest[] {
  if (state.kind !== 'some_classes' && state.kind !== 'some_markets') return [];
  const nowhere = grid.filter((row) => !has(row, 'on'));
  const said = grid.length - nowhere.length;
  const rest: ServerRest[] = [];
  if (nowhere.length > 0) rest.push({ kind: 'classes', ...restCounts(nowhere) });
  columnsOf(grid).forEach((column, m) => {
    const rows = column.map((c) => [c]);
    const on = count(rows, 'on');
    if (on >= said) return;
    rest.push({
      kind: 'market',
      market: markets[m]!,
      on,
      ...restCounts(rows.filter((r) => !has(r, 'on'))),
      total: grid.length,
    });
  });
  return rest;
}

function stateOf(grid: Grid, markets: readonly string[], context: ServerContext): ServerState {
  const total = grid.length;
  if (total === 0) return { kind: 'no_classes' };
  const cells = grid.flat();
  const on = count(grid, 'on');
  if (on === 0) {
    const later = laterOf(grid, markets);
    return has(cells, 'not_recorded')
      ? { kind: 'not_recorded', off: partOf(grid, markets, 'off'), later }
      : { kind: 'off', later };
  }
  const version = versionPart(grid, context);
  if (on < total) return { kind: 'some_classes', on, total, version };
  if (cells.every((c) => c.state === 'on')) return { kind: 'on', version };
  const part = partOf(grid, markets, 'on');
  return {
    kind: 'some_markets',
    only: part?.kind === 'markets' ? part.markets : null,
    version,
  };
}

function versionPart(grid: Grid, { released, at }: ServerContext): ServerVersionPart | null {
  if (at.kind === 'version') {
    return { kind: 'at', version: at.version, live: isServerStartLive(at.version, released) };
  }
  const starts = startsOf(grid, 'on');
  const live = grid.flat().some((c) => c.state === 'on' && isServerStartLive(c.version, released));
  return starts && { kind: 'starts', starts, live };
}

function toneOf(state: ServerState, waits: boolean): ServerTone {
  if (state.kind === 'on') return waits ? 'planned' : 'live';
  if (state.kind === 'some_classes' || state.kind === 'some_markets') {
    return waits ? 'planned' : 'part';
  }
  return 'none';
}

/**
 * The whole model for one feature, over its classes in use and its markets, or those of `picked`
 * that it has. A model without markets counts as one market with the value for all markets.
 */
export function serverSummary(
  model: ServerModel,
  featureId: number,
  values: readonly ServerValue[],
  context: ServerContext,
  picked: readonly string[] = [],
): ServerSummary {
  const { released, at } = context;
  const markets = serverMarkets(model, picked);
  const grid = serverClasses(model).map(({ id: classId }) =>
    markets.map((market) => serverCell(values, { featureId, classId, market }, at)),
  );
  const state = stateOf(grid, markets, context);
  const on = grid.flat().filter((c) => c.state === 'on');
  // At a chosen version, that version is what is live or not.
  const live = (c: ServerCell) =>
    isServerStartLive(at.kind === 'version' ? at.version : c.version, released);
  const tone = toneOf(state, !on.every(live));
  const later = grid.flat().filter((c) => c.state === 'later');
  const named =
    at.kind === 'version' && on.length > 0
      ? [...later, { state: 'on' as const, version: at.version }]
      : [...later, ...on];
  return {
    state,
    tone,
    cellTone: tone === 'none' || state.kind === 'on' ? tone : 'part',
    rest: restOf(grid, markets, state),
    notLive: startVersions(named).filter((v) => !isServerStartLive(v, released)),
    anyLive: on.some(live),
    markets: markets.filter((m) => m !== CATALOG_ALL_MARKETS),
  };
}

// ---------------------------------------------------------------- short text of a matrix cell

export type ServerShortText =
  | { kind: 'no_classes' | 'on' | 'some_markets' | 'off' | 'not_recorded' }
  /** "1.1.7" or "1.1.7, 1.1.8". */
  | { kind: 'versions'; versions: ServerVersion[] }
  /** "1.1.6 to 1.1.8". */
  | { kind: 'range'; first: ServerVersion; last: ServerVersion }
  /** "On, 1.1.8". */
  | { kind: 'on_some'; version: ServerVersion }
  /** "2/4". */
  | { kind: 'classes'; on: number; total: number }
  /** "TH", "TH, VN"; three or more: "3 markets". */
  | { kind: 'markets'; markets: string[] }
  | { kind: 'market_count'; count: number }
  /** "Off until 1.1.8". */
  | { kind: 'off_until'; version: ServerVersion };

const MOST_NAMED_MARKETS = 2;

function shortStarts(version: ServerVersionPart | null): ServerShortText {
  if (version?.kind !== 'starts') return { kind: 'on' };
  const { starts } = version;
  switch (starts.kind) {
    case 'one':
      return { kind: 'versions', versions: [starts.version] };
    case 'two':
      return { kind: 'versions', versions: [starts.first, starts.second] };
    case 'range':
      return starts;
    case 'some':
      return { kind: 'on_some', version: starts.version };
  }
}

export function serverShortText({ state }: ServerSummary): ServerShortText {
  switch (state.kind) {
    case 'on':
      return shortStarts(state.version);
    case 'some_classes':
      return { kind: 'classes', on: state.on, total: state.total };
    case 'some_markets': {
      if (!state.only) return { kind: 'some_markets' };
      return state.only.length > MOST_NAMED_MARKETS
        ? { kind: 'market_count', count: state.only.length }
        : { kind: 'markets', markets: state.only };
    }
    case 'off': {
      const { later } = state;
      return later?.part.kind === 'all' && later.starts.kind === 'one'
        ? { kind: 'off_until', version: later.starts.version }
        : { kind: 'off' };
    }
    default:
      return { kind: state.kind };
  }
}
