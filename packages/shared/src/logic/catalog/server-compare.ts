/** "From server" in Compare functions: whether units have the same server features. */
import type { CatalogComparison } from './compare';
import {
  serverCell,
  serverClasses,
  serverMarkets,
  serverSummary,
  type ServerCell,
  type ServerContext,
  type ServerModel,
  type ServerSummary,
  type ServerValue,
} from './server-support';

/** A unit (its one class, the markets of its model) or a whole model. */
export interface ServerCompareColumn {
  model: ServerModel;
  /** The stored values of the model. */
  values: readonly ServerValue[];
}

/**
 * A missing value for any class or market makes it `not_recorded`, unlike in `serverSummary`.
 * `part`: "In part", shown with the words of `summary`.
 */
export type ServerCompareValue = 'on' | 'off' | 'part' | 'not_recorded';

export interface ServerComparedCell {
  value: ServerCompareValue;
  /** For the words of In part, and of Off that is only not on yet (`state.later`). */
  summary: ServerSummary;
}

export interface ServerComparedFeature {
  state: CatalogComparison;
  /** One for each column. */
  cells: ServerComparedCell[];
  /** `same` and Off, but in a column only not on yet: "Air card not on in 1.1.7". */
  notYet: boolean;
}

interface Column extends ServerComparedCell {
  /** On or not, in every market, when all classes agree there; else null. */
  byMarket: Map<string, boolean> | null;
}

const isOn = (cell: ServerCell) => cell.state === 'on';

function columnOf(
  { model, values }: ServerCompareColumn,
  featureId: number,
  context: ServerContext,
): Column {
  const classes = serverClasses(model);
  const markets = serverMarkets(model).map((market) => ({
    market,
    cells: classes.map(({ id: classId }) =>
      serverCell(values, { featureId, classId, market }, context.at),
    ),
  }));
  const cells = markets.flatMap((m) => m.cells);
  const value = compareValue(cells);
  const uniform = markets.every((m) => new Set(m.cells.map(isOn)).size === 1);
  return {
    value,
    summary: serverSummary(model, featureId, values, context),
    byMarket: uniform ? new Map(markets.map((m) => [m.market, isOn(m.cells[0]!)])) : null,
  };
}

function compareValue(cells: readonly ServerCell[]): ServerCompareValue {
  if (cells.length === 0 || cells.some((c) => c.state === 'not_recorded')) return 'not_recorded';
  if (cells.every(isOn)) return 'on';
  return cells.some(isOn) ? 'part' : 'off';
}

function compareParts(a: Column['byMarket'], b: Column['byMarket']): CatalogComparison {
  if (!a || !b || a.size !== b.size || [...a.keys()].some((m) => !b.has(m))) return 'unknown';
  return [...a].every(([market, on]) => b.get(market) === on) ? 'same' : 'different';
}

function comparePair(a: Column, b: Column): CatalogComparison {
  if (a.value === 'not_recorded' || b.value === 'not_recorded') return 'unknown';
  if (a.value !== b.value) return 'different';
  return a.value === 'part' ? compareParts(a.byMarket, b.byMarket) : 'same';
}

/** `different` when any two columns are known to differ, else `unknown` when any two cannot be compared. */
export function compareServerFeature(
  featureId: number,
  columns: readonly ServerCompareColumn[],
  context: ServerContext,
): ServerComparedFeature {
  const all = columns.map((column) => columnOf(column, featureId, context));
  const pairs = all.flatMap((a, i) => all.slice(i + 1).map((b) => comparePair(a, b)));
  const state = pairs.includes('different')
    ? 'different'
    : pairs.includes('unknown')
      ? 'unknown'
      : 'same';
  const waits = ({ summary: { state: s } }: Column) => s.kind === 'off' && s.later !== null;
  return {
    state,
    cells: all.map(({ value, summary }) => ({ value, summary })),
    notYet: state === 'same' && all.every((c) => c.value === 'off') && all.some(waits),
  };
}
