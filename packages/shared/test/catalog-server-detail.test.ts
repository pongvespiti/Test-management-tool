import { describe, expect, it } from '@jest/globals';
import {
  applyServerChanges,
  createServerFeatureSchema,
  MAX_CATALOG_SERVER_CHANGES,
  nextServerFeatureOrder,
  retireServerFeatureSchema,
  saveServerValuesSchema,
  serverClassLines,
  serverContext,
  serverEffect,
  serverFeatureKey,
  serverMixedClasses,
  serverOutsideValues,
  serverSummary,
  serverValueAction,
  updateServerFeatureSchema,
  type ServerChange,
} from '../src';
import {
  FEATURE,
  model,
  say,
  sayRest,
  V117,
  V118,
  V119,
  values,
  VERSIONS,
} from './catalog-server-helpers';

const NOW = serverContext(VERSIONS);
const ACU = model(['TH', 'TW'], [25, 35, 50, 60]);
type Values = Parameters<typeof values>[0];

const lines = (wanted: Values, market: string | null = null, m = ACU) =>
  serverClassLines(m, FEATURE, values(wanted), NOW, market).map(
    ({ market: own, cell, classes, allClasses }) =>
      `${own ? `${own}: ` : ''}${cell.state} ${cell.version?.name ?? '-'} ` +
      (allClasses ? 'all' : classes.map((c) => c.size).join(', ')),
  );

describe('classes that a count tells only once', () => {
  const mixed = (wanted: Values, context = NOW, picked: string[] = []) => {
    const stored = values(wanted);
    const summary = serverSummary(ACU, FEATURE, stored, context, picked);
    return serverMixedClasses(summary, ACU, FEATURE, stored, context, picked).map(
      ({ classes, cells }) =>
        `${classes.map((c) => c.size).join(', ')}: ` +
        cells.map(({ market, cell }) => `${market} ${cell.state}`).join(', '),
    );
  };
  const on = { 25: V117, 60: V117 };

  it('says Off beside Not recorded, equal classes joined', () => {
    expect(mixed({ ...on, '35 TH': 'off', '50 TH': 'off' })).toEqual([
      '35, 50: TH off, TW not_recorded',
    ]);
    expect(mixed({ '35 TH': 'off' })).toEqual(['35: TH off, TW not_recorded']);
  });

  it('says what is on later at a chosen version', () => {
    const at117 = serverContext(VERSIONS, V117.id);
    expect(mixed({ ...on, 35: 'off', 50: 'off', '35 TW': V118 }, at117)).toEqual([
      '35: TH off, TW later',
    ]);
  });

  it('has nothing to add for equal markets, one market, or a text that names the markets', () => {
    expect(mixed({ ...on, 35: 'off' })).toEqual([]);
    expect(mixed({ ...on, '35 TH': 'off' }, NOW, ['TH'])).toEqual([]);
    const th = { '25 TH': 'off', '35 TH': 'off', '50 TH': 'off', '60 TH': 'off' } as const;
    expect(mixed(th)).toEqual([]);
  });
});

describe('value of each class', () => {
  it('joins equal classes, by size', () => {
    expect(lines({ 25: V118, 35: V118, 50: 'off' })).toEqual([
      'on 1.1.8 25, 35',
      'off - 50',
      'not_recorded - 60',
    ]);
    expect(lines({})).toEqual(['not_recorded - all']);
  });

  it('puts the exceptions under the values for all markets', () => {
    const all = { 25: V118, 35: V118, 50: V118, 60: V118 };
    expect(lines({ ...all, '35 TW': 'off' })).toEqual(['on 1.1.8 all', 'TW: off - 35']);
  });

  it('tells a market without any value, and leaves out a value that no market uses', () => {
    const th = { '25 TH': V118, '35 TH': V118, '50 TH': V118, '60 TH': V118 };
    expect(lines(th)).toEqual(['TH: on 1.1.8 all', 'TW: not_recorded - all']);
    const tw = { '25 TW': 'off', '35 TW': 'off', '50 TW': 'off', '60 TW': 'off' } as const;
    expect(lines({ ...th, ...tw, 25: V117 })).toEqual(['TH: on 1.1.8 all', 'TW: off - all']);
  });

  it('for one market shows what is true there', () => {
    expect(lines({ 25: V118, '25 TW': 'off', 35: V118 }, 'TW')).toEqual([
      'off - 25',
      'on 1.1.8 35',
      'not_recorded - 50, 60',
    ]);
  });

  it('leaves out retired classes and markets that the model does not have', () => {
    const own = model(['TH'], [25], [35]);
    const wanted = { 25: V117, 35: 'off', '25 TW': 'off' } as const;
    expect(lines(wanted, null, own)).toEqual(['on 1.1.7 all']);
    expect(serverOutsideValues(own, FEATURE, values(wanted), NOW)).toEqual([
      { cls: own.classes[0], market: 'TW', cell: { state: 'off', version: null }, differs: true },
    ]);
  });
});

describe('what a save writes', () => {
  const on = (fromVersionId: number | null) => ({ state: 'on' as const, fromVersionId });
  const stored = { enabled: true, versionId: 8 };

  it('leaves a value alone that is the wanted one', () => {
    expect(serverValueAction(stored, on(8))).toBeNull();
    expect(serverValueAction({ enabled: false, versionId: null }, { state: 'off' })).toBeNull();
    expect(serverValueAction(null, { state: 'clear' })).toBeNull();
  });

  it('creates, updates and clears', () => {
    expect(serverValueAction(null, { state: 'off' })).toBe('created');
    expect(serverValueAction(stored, on(null))).toBe('updated');
    expect(serverValueAction(stored, { state: 'off' })).toBe('updated');
    expect(serverValueAction(stored, { state: 'clear' })).toBe('deleted');
  });
});

describe('what will change', () => {
  const change = (key: string, value: ServerChange['value']): ServerChange => {
    const [size, market = ''] = key.split(' ');
    return { classId: Number(size), featureId: FEATURE, market: market!, value };
  };
  const from8 = { state: 'on', fromVersionId: 8 } as const;
  const before = values({ 25: V118, 35: V118, 50: 'off' });
  const effect = (changes: ServerChange[], start = before) =>
    serverEffect(ACU, FEATURE, start, changes, VERSIONS, NOW);

  it('shows each changed value and the whole model, as in picture 6b', () => {
    const { changes, ...whole } = effect([
      change('35 TW', { state: 'off' }),
      change('60', from8),
      change('50', { state: 'clear' }),
    ]);
    expect(changes.map((c) => [c.cls.code, c.market, c.before.state, c.after.state])).toEqual([
      // The market had the value for all markets, so it was not Not recorded.
      ['ACU35X', 'TW', 'on', 'off'],
      ['ACU50X', '', 'off', 'not_recorded'],
      ['ACU60X', '', 'not_recorded', 'on'],
    ]);
    expect(say(whole.before)).toBe('2 of 4 classes in 1.1.8');
    expect(say(whole.after)).toBe('3 of 4 classes in 1.1.8');
    expect(whole.markets.map((m) => [m.cls.code, m.market, m.cell.state, m.differs])).toEqual([
      ['ACU35X', 'TW', 'off', true],
    ]);
  });

  it('names the exceptions that stay, also when the new value is the same', () => {
    const start = [...before, ...values({ '25 TH': V119 })];
    const set = [25, 35, 50, 60].map((size) =>
      change(String(size), { state: 'on', fromVersionId: 9 }),
    );
    const { after, markets } = effect(set, start);
    expect(say(after)).toBe('Will be on in 1.1.9');
    expect(markets).toMatchObject([{ market: 'TH', differs: false }]);
  });

  it('a removed exception follows all markets again, or is Not recorded without a value', () => {
    const start = [...before, ...values({ '25 TW': 'off', '60 TH': V118 })];
    const { changes } = effect(
      [change('25 TW', { state: 'clear' }), change('60 TH', { state: 'clear' })],
      start,
    );
    expect(changes.map((c) => c.after.state)).toEqual(['on', 'not_recorded']);
  });

  it('a removed value of a market the model does not have follows nothing', () => {
    const start = [...before, ...values({ '25 VN': 'off' })];
    const { changes, ...whole } = effect([change('25 VN', { state: 'clear' })], start);
    expect(changes.map((c) => [c.before.state, c.after.state])).toEqual([['off', 'not_recorded']]);
    expect(whole.after).toEqual(whole.before);
  });

  it('a lone TH value says that TW is Not recorded', () => {
    const set = [25, 35, 50, 60].map((size) => change(`${size} TH`, from8));
    const { after } = effect(set, []);
    expect(say(after)).toBe('TH only, in 1.1.8');
    expect(sayRest(after)).toEqual(['TW: Not recorded']);
  });

  it('leaves out what writes nothing, other features and a version that is gone', () => {
    const { changes, after } = effect([
      change('25', from8),
      { ...change('60', from8), featureId: 9 },
      change('60', { state: 'on', fromVersionId: 99 }),
    ]);
    expect(changes).toEqual([]);
    expect(after).toEqual(effect([]).before);
  });

  it('never changes the values it was given', () => {
    const copy = structuredClone(before);
    applyServerChanges(before, [change('25', { state: 'clear' })], VERSIONS);
    expect(before).toEqual(copy);
  });
});

describe('the list of features', () => {
  it('compares names without case and extra spaces', () => {
    expect(serverFeatureKey('  Air   CARD ')).toBe('air card');
    expect(nextServerFeatureOrder([{ sortOrder: 2 }, { sortOrder: 7 }])).toBe(8);
    expect(nextServerFeatureOrder([])).toBe(1);
  });

  it('takes a retire without a body', () => {
    expect(retireServerFeatureSchema.parse(undefined)).toEqual({});
    expect(retireServerFeatureSchema.parse({ reason: ' Old ' })).toEqual({ reason: 'Old' });
  });

  it('stores names in one form', () => {
    expect(createServerFeatureSchema.parse({ name: ' Air  card ', nameTh: ' ' })).toEqual({
      name: 'Air card',
      nameTh: null,
    });
    expect(createServerFeatureSchema.safeParse({ name: '  ' }).success).toBe(false);
    expect(createServerFeatureSchema.safeParse({ name: 'x'.repeat(81) }).success).toBe(false);
    expect(createServerFeatureSchema.safeParse({ name: 'a\0' }).success).toBe(false);
    const updatedAt = '2026-12-28T00:00:00.000Z';
    expect(updateServerFeatureSchema.safeParse({ updatedAt }).success).toBe(false);
    expect(updateServerFeatureSchema.safeParse({ name: 'GPS' }).success).toBe(false);
  });
});

describe('the body of a save', () => {
  const one = {
    classId: 1,
    featureId: 2,
    market: ' th ',
    updatedAt: null,
    value: { state: 'on', fromVersionId: null },
  };
  const parse = (change: object, more: object[] = []) =>
    saveServerValuesSchema.safeParse({ changes: [change, ...more], reason: ' ' });
  const without = (key: string, from: Record<string, unknown> = one) =>
    Object.fromEntries(Object.entries(from).filter(([k]) => k !== key));

  it('writes markets in upper case and drops an empty reason', () => {
    expect(parse(one).data).toEqual({ changes: [{ ...one, market: 'TH' }], reason: undefined });
    expect(parse({ ...one, market: '' }).success).toBe(true);
    expect(parse({ ...one, market: 'T-H' }).success).toBe(false);
  });

  it('needs the start version, the market and what the person saw', () => {
    expect(parse({ ...one, value: { state: 'on' } }).success).toBe(false);
    expect(parse(without('updatedAt')).success).toBe(false);
    expect(parse(without('market')).success).toBe(false);
    expect(parse({ ...one, value: { state: 'maybe' } }).success).toBe(false);
  });

  it('refuses the same class, feature and market twice', () => {
    expect(parse(one, [{ ...one, market: 'TH' }]).success).toBe(false);
    expect(
      parse(one, [
        { ...one, market: 'TW' },
        { ...one, classId: 3 },
      ]).success,
    ).toBe(true);
  });

  it('takes 1 to 5,000 changes', () => {
    const many = (n: number) =>
      saveServerValuesSchema.safeParse({
        changes: Array.from({ length: n }, (_, i) => ({ ...one, classId: i + 1 })),
      }).success;
    expect(MAX_CATALOG_SERVER_CHANGES).toBe(5000);
    expect([many(0), many(5000), many(5001)]).toEqual([false, true, false]);
  });
});
