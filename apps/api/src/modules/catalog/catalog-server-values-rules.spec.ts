import { describe, expect, it } from '@jest/globals';
import type { ServerChangeInput } from '@tmt/shared';
import {
  appVersionRow,
  serverClassRow,
  serverFeatureRow,
  serverValueRow,
} from '../../../test/unit/catalog-fixtures.js';
import {
  assertKnown,
  assertWritable,
  plannedServerChanges,
  staleChanges,
  valueKey,
  type ServerSaveFacts,
} from './catalog-server-values-rules.js';
import type { ServerClassRow, ServerValueRow } from './catalog-server.queries.js';

const GONE = new Date('2026-12-01');
const V7 = appVersionRow(7, '1.1.7', { retiredAt: GONE });
const V8 = appVersionRow(8, '1.1.8');

const byId = <T extends { id: number }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));

const facts = (over: { classes?: ServerClassRow[]; values?: ServerValueRow[] } = {}) =>
  ({
    classes: byId(over.classes ?? [serverClassRow(25), serverClassRow(35)]),
    features: byId([serverFeatureRow(1), serverFeatureRow(2, { retiredAt: GONE })]),
    versions: byId([V7, V8]),
    values: new Map((over.values ?? []).map((v) => [valueKey(v), v])),
  }) satisfies ServerSaveFacts;

const OFF = { state: 'off' } as const;
const CLEAR = { state: 'clear' } as const;
const on = (fromVersionId: number | null) => ({ state: 'on', fromVersionId }) as const;
const change = (classId: number, over: Partial<ServerChangeInput> = {}): ServerChangeInput => ({
  classId,
  featureId: 1,
  market: '',
  updatedAt: null,
  value: OFF,
  ...over,
});

const refusal = (run: () => void) => {
  try {
    run();
  } catch (e) {
    const { status, code, details } = e as { status: number; code: string; details: unknown };
    return [status, code, details];
  }
  return null;
};
const writable = (f: ServerSaveFacts, ...changes: ServerChangeInput[]) =>
  refusal(() => assertWritable(plannedServerChanges(changes, f)));

describe('what a save of server values names', () => {
  it('names all unknown classes and features, the classes first', () => {
    const unknown = [change(91), change(25, { featureId: 9 }), change(92), change(91)];
    expect(refusal(() => assertKnown(unknown, facts()))).toEqual([
      404,
      'CATALOG_CLASS_NOT_FOUND',
      { classIds: [91, 92], featureIds: [9] },
    ]);
    expect(refusal(() => assertKnown([unknown[1]!], facts()))).toEqual([
      404,
      'CATALOG_SERVER_FEATURE_NOT_FOUND',
      { featureIds: [9] },
    ]);
  });

  it('names the unknown versions, also of a value that is stale', () => {
    const bad = [change(25, { value: on(99) }), change(35, { value: on(null) })];
    expect(refusal(() => assertKnown(bad, facts()))).toEqual([
      422,
      'BAD_APP_VERSION',
      { versionIds: [99] },
    ]);
  });
});

describe('stale values', () => {
  const stored = serverValueRow(25);
  const updatedAt = stored.updatedAt.toISOString();

  it.each([
    ['the value as it was seen', change(25, { updatedAt }), false],
    ['Not recorded, but there is one now', change(25), true],
    ['an older value', change(25, { updatedAt: GONE.toISOString() }), true],
    ['a value that was cleared', change(35, { updatedAt }), true],
    ['still Not recorded', change(35), false],
    ['another market of the class', change(25, { market: 'TW' }), false],
  ])('%s', (_what, seen, stale) => {
    expect(staleChanges([seen], facts({ values: [stored] }))).toHaveLength(stale ? 1 : 0);
  });
});

describe('what may be written', () => {
  it('leaves alone a value that is the wanted one, also when it could not be written', () => {
    const classes = [serverClassRow(25, { retiredAt: GONE })];
    const f = facts({ classes, values: [serverValueRow(25)] });
    expect(plannedServerChanges([change(25, { value: on(null) })], f)).toEqual([]);
    expect(writable(f, change(25, { value: on(null) }))).toBeNull();
    expect(writable(f, change(25, { value: CLEAR }))).toEqual([
      422,
      'CATALOG_CLASS_RETIRED',
      { classIds: [25] },
    ]);
  });

  it('refuses a retired model, then a class, then a feature, naming all of them', () => {
    const classes = [
      serverClassRow(25, { model: { retiredAt: GONE } }),
      serverClassRow(35, { model: { retiredAt: GONE } }),
      serverClassRow(50, { retiredAt: GONE }),
    ];
    const f = facts({ classes });
    expect(writable(f, change(50), change(25), change(35))).toEqual([
      422,
      'CATALOG_MODEL_RETIRED',
      { classIds: [25, 35] },
    ]);
    expect(writable(facts(), change(25, { featureId: 2 }))).toEqual([
      422,
      'CATALOG_SERVER_FEATURE_RETIRED',
      { featureIds: [2] },
    ]);
  });

  it('refuses a market that the model does not have, but lets it be cleared', () => {
    const f = facts({ values: [serverValueRow(35, { market: 'VN' })] });
    const vn = { market: 'VN' };
    expect(writable(f, change(25, vn), change(35, vn), change(25, { market: 'TW' }))).toEqual([
      422,
      'CATALOG_SERVER_MARKET',
      {
        markets: [
          { classId: 25, market: 'VN' },
          { classId: 35, market: 'VN' },
        ],
      },
    ]);
    expect(writable(f, change(35, { ...vn, value: CLEAR }))).toBeNull();
  });

  it('refuses a retired version that the value does not have', () => {
    const values = [serverValueRow(25, { fromVersionId: 7, fromVersion: V7 })];
    const from7 = { value: on(7) };
    expect(writable(facts({ values }), change(25, from7))).toBeNull();
    expect(writable(facts({ values }), change(25, from7), change(35, from7))).toEqual([
      422,
      'CATALOG_VERSION_RETIRED',
      { versionIds: [7] },
    ]);
    expect(writable(facts({ values }), change(25, { value: on(8) }))).toBeNull();
  });
});
