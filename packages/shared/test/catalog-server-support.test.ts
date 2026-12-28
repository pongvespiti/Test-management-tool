import { describe, expect, it } from '@jest/globals';
import {
  catalogAppNow,
  isServerStartLive,
  serverCell,
  serverCompareContext,
  serverContext,
  serverShortText,
  serverStartChoices,
  serverSummary,
  type ServerContext,
  type ServerVersion,
} from '../src';
import {
  FEATURE,
  model,
  say,
  sayRest,
  V1110,
  V116,
  V117,
  V118,
  V119,
  values,
  version,
  VERSIONS,
} from './catalog-server-helpers';

const NOW = serverContext(VERSIONS);
const at = (v: ServerVersion): ServerContext => serverContext(VERSIONS, v.id);
const ACU = model(['TH', 'TW'], [25, 35]);

type Values = Parameters<typeof values>[0];
const look = (m: typeof ACU, wanted: Values, context = NOW, picked: string[] = []) =>
  serverSummary(m, FEATURE, values(wanted), context, picked);

describe('the app versions around now', () => {
  it('takes the newest released and the next one after it, by version order', () => {
    // 1.1.6 was skipped: it is not planned after 1.1.7.
    expect(catalogAppNow(VERSIONS)).toEqual({ released: V117, next: V118 });
  });

  it('knows a retired released version, and skips a retired next one', () => {
    const versions = [version(1, '1.0', '2026-01-01', true), version(2, '1.1', null, true), V118];
    expect(catalogAppNow(versions)).toEqual({ released: versions[0], next: V118 });
  });

  it('works without a released or without a next version', () => {
    expect(catalogAppNow([V119, V118])).toEqual({ released: null, next: V118 });
    expect(catalogAppNow([V117, V116])).toEqual({ released: V117, next: null });
    expect(catalogAppNow([])).toEqual({ released: null, next: null });
  });

  it('is live from every version, from a skipped one and up to the newest released', () => {
    expect([null, V116, V117, V118, V1110].map((v) => isServerStartLive(v, V117))).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
    expect(isServerStartLive(V116, null)).toBe(false);
  });

  it('offers versions that are not retired, and the one a value has', () => {
    const old = version(1, '1.0', '2026-01-01', true);
    expect(serverStartChoices([...VERSIONS, old]).map((v) => v.name)).toEqual([
      '1.1.6',
      '1.1.7',
      '1.1.8',
      '1.1.9',
      '1.1.10',
    ]);
    expect(serverStartChoices([V118, old], old.id)).toEqual([old, V118]);
  });

  it('ignores a chosen version that is unknown or retired', () => {
    const old = version(1, '1.0', '2026-01-01', true);
    expect(serverContext([old, V118], old.id).at).toEqual({ kind: 'start' });
    expect(serverContext([old, V118], 99).at).toEqual({ kind: 'start' });
    expect(serverContext([old, V118], V118.id).at).toEqual({ kind: 'version', version: V118 });
  });

  it('starts Compare with the next version, else the newest released, else every version', () => {
    expect(serverCompareContext(VERSIONS).at).toEqual({ kind: 'version', version: V118 });
    expect(serverCompareContext([V117, V116]).at).toEqual({ kind: 'version', version: V117 });
    expect(serverCompareContext(VERSIONS, V119.id).at).toEqual({ kind: 'version', version: V119 });
    expect(serverCompareContext([]).at).toEqual({ kind: 'every_version' });
  });
});

describe('one class in one market', () => {
  const cell = (wanted: Values, market: string, context = NOW) =>
    serverCell(values(wanted), { featureId: FEATURE, classId: 25, market }, context.at);

  it('no row is Not recorded, never Off', () => {
    expect(cell({}, 'TH')).toEqual({ state: 'not_recorded', version: null });
    expect(cell({ 35: 'off' }, 'TH').state).toBe('not_recorded');
    expect(
      serverCell(values({ 25: 'off' }, 9), { featureId: 3, classId: 25, market: 'TH' }, NOW.at)
        .state,
    ).toBe('not_recorded');
  });

  it('the value of the market wins, also when it is Off', () => {
    const wanted = { 25: V118, '25 TW': 'off' } as const;
    expect(cell(wanted, 'TH')).toEqual({ state: 'on', version: V118 });
    expect(cell(wanted, 'TW')).toEqual({ state: 'off', version: null });
  });

  it('at a chosen version it is on from that one or an earlier one, 1.1.10 after 1.1.8', () => {
    expect(cell({ 25: V118 }, 'TH', at(V117))).toEqual({ state: 'later', version: V118 });
    expect(cell({ 25: V118 }, 'TH', at(V118)).state).toBe('on');
    expect(cell({ 25: V118 }, 'TH', at(V1110)).state).toBe('on');
    expect(cell({ 25: V1110 }, 'TH', at(V119)).state).toBe('later');
    expect(cell({ 25: 'every' }, 'TH', at(V116)).state).toBe('on');
    expect(cell({ 25: V116 }, 'TH', serverCompareContext([])).state).toBe('later');
  });
});

describe('the whole model', () => {
  it.each<[string, Values, string, string[]]>([
    ['all on', { 25: V117, 35: V117 }, 'From 1.1.7', []],
    ['all on in every version', { 25: 'every', 35: 'every' }, 'On', []],
    ['all on later', { 25: V118, 35: V118 }, 'Will be on in 1.1.8', []],
    ['two starts, one live', { 25: V117, 35: V118 }, 'From 1.1.7, some 1.1.8', []],
    ['two starts, none live', { 25: V119, 35: V118 }, 'Will be on in 1.1.8, some 1.1.9', []],
    ['every version and 1.1.8', { 25: 'every', 35: V118 }, 'On, some from 1.1.8', []],
    ['one class off', { 25: V118, 35: 'off' }, '1 of 2 classes in 1.1.8', ['1 Off']],
    ['one class without a value', { 25: V117 }, '1 of 2 classes from 1.1.7', ['1 not recorded']],
    [
      'a part of the classes in every version',
      { 25: 'every' },
      '1 of 2 classes',
      ['1 not recorded'],
    ],
    [
      'TW off',
      { 25: V118, 35: V118, '25 TW': 'off', '35 TW': 'off' },
      'TH only, in 1.1.8',
      ['TW: Off'],
    ],
    [
      'a TH value alone',
      { '25 TH': V117, '35 TH': V117 },
      'TH only, from 1.1.7',
      ['TW: Not recorded'],
    ],
    [
      'in every version in TH only',
      { '25 TH': 'every', '35 TH': 'every' },
      'TH only',
      ['TW: Not recorded'],
    ],
    [
      'classes on in different markets',
      { '25 TH': V117, '35 TW': V117 },
      'Some markets, from 1.1.7',
      ['TH: on for 1 of 2 classes', 'TW: on for 1 of 2 classes'],
    ],
    [
      'all in TH and one of two in TW',
      { 25: V117, 35: V117, '35 TW': 'off' },
      'Some markets, from 1.1.7',
      ['TW: on for 1 of 2 classes'],
    ],
    [
      'one class in a part of the markets, the other nowhere',
      { 25: V117, '25 TW': 'off', 35: 'off' },
      '1 of 2 classes from 1.1.7',
      ['1 Off', 'TW: Off'],
    ],
    ['all off', { 25: 'off', 35: 'off' }, 'Off', []],
    ['nothing', {}, 'Not recorded', []],
    ['off and nothing', { 25: 'off' }, 'Not recorded, Off for 1 of 2 classes', []],
    ['off in one market', { '25 TW': 'off', '35 TW': 'off' }, 'Not recorded, Off in TW', []],
  ])('%s', (_what, wanted, text, rest) => {
    const summary = look(ACU, wanted);
    expect(say(summary)).toBe(text);
    expect(sayRest(summary)).toEqual(rest);
  });

  it('three or more start versions are a range', () => {
    const big = model(['TH'], [25, 35, 50]);
    expect(say(look(big, { 25: V116, 35: V117, 50: V118 }))).toBe('From 1.1.6 to 1.1.8');
    expect(say(look(big, { 25: V118, 35: V1110, 50: V119 }))).toBe('Will be on in 1.1.8 to 1.1.10');
  });

  it('says the texts of the contract for eight classes', () => {
    const eight = model(['TH', 'TW'], [18, 20, 22, 25, 35, 50, 60, 71]);
    const most = { 18: V117, 20: V117, 22: V117, 25: V117, 35: V118, 50: V118, 60: V118 };
    expect(say(look(eight, most))).toBe('7 of 8 classes from 1.1.7, some 1.1.8');
    expect(sayRest(look(eight, { ...most, 60: 'off', 50: 'off' }))).toEqual([
      '2 Off, 1 not recorded',
    ]);
  });

  it('tells whether starts differ by class or only by market', () => {
    const starts = (wanted: Values) => {
      const { state } = look(ACU, wanted);
      return state.kind === 'on' && state.version?.kind === 'starts' ? state.version.starts : null;
    };
    expect(starts({ 25: V118, 35: V119 })).toMatchObject({ kind: 'two', differ: 'classes' });
    expect(starts({ 25: V118, 35: V118, '25 TW': V119, '35 TW': V119 })).toMatchObject({
      kind: 'two',
      differ: 'markets',
    });
    expect(starts({ 25: 'every', 35: V119 })).toMatchObject({ kind: 'some', differ: 'classes' });
  });

  it('leaves retired classes out and counts a new one', () => {
    const wanted = { 25: V117, 35: V117, 50: 'off' } as const;
    expect(say(look(model(['TH'], [25, 35], [50]), wanted))).toBe('From 1.1.7');
    expect(say(look(model(['TH'], [25, 35, 60]), wanted))).toBe('2 of 3 classes from 1.1.7');
    expect(say(look(model(['TH'], [], [25]), wanted))).toBe('No classes yet');
  });

  it('takes a model without markets as one market', () => {
    const none = model([], [25, 35]);
    expect(say(look(none, {}))).toBe('Not recorded');
    expect(say(look(none, { 25: V117, 35: V117 }))).toBe('From 1.1.7');
    expect(say(look(none, { 25: 'off' }))).toBe('Not recorded, Off for 1 of 2 classes');
    expect(look(none, {}).markets).toEqual([]);
    // Left from a market that was taken away.
    expect(say(look(none, { '25 TW': V117, '35 TW': V117 }))).toBe('Not recorded');
  });

  it('counts an exception only while the model has its market', () => {
    const wanted = { 25: V117, 35: V117, '25 VN': 'off' } as const;
    expect(say(look(ACU, wanted))).toBe('From 1.1.7');
    expect(say(look(model(['TH', 'TW', 'VN'], [25, 35]), wanted))).toBe('Some markets, from 1.1.7');
  });

  it('looks only at the picked markets that the model has', () => {
    const wanted = { '25 TH': V117, '35 TH': V117 } as const;
    expect(look(ACU, wanted, NOW, ['TH', 'VN'])).toMatchObject({ markets: ['TH'], rest: [] });
    expect(say(look(ACU, wanted, NOW, ['TH', 'VN']))).toBe('From 1.1.7');
    expect(say(look(ACU, wanted, NOW, ['TW']))).toBe('Not recorded');
  });

  it('follows the release date of the start version', () => {
    const released = VERSIONS.map((v) => (v === V118 ? { ...v, releasedOn: '2026-12-28' } : v));
    const text = (versions: ServerVersion[]) =>
      look(ACU, { 25: V118, 35: V118 }, serverContext(versions));
    expect(text(VERSIONS)).toMatchObject({ tone: 'planned', anyLive: false, notLive: [V118] });
    expect(say(text(released))).toBe('From 1.1.8');
    expect(text(released)).toMatchObject({ tone: 'live', anyLive: true, notLive: [] });
    expect(say(look(ACU, { 25: V116, 35: V116 }))).toBe('From 1.1.6');
    // Nothing is released: 1.1.6 waits too.
    expect(say(look(ACU, { 25: V116, 35: V116 }, serverContext([V116])))).toBe(
      'Will be on in 1.1.6',
    );
  });
});

describe('the look', () => {
  it.each<[string, Values, string, string]>([
    ['live everywhere', { 25: V117, 35: 'every' }, 'live', 'live'],
    ['one start waits', { 25: V117, 35: V118 }, 'planned', 'planned'],
    ['live in a part', { 25: V117 }, 'part', 'part'],
    ['waits in a part', { 25: V118 }, 'planned', 'part'],
    ['waits in one market', { '25 TH': V118, '35 TH': V118 }, 'planned', 'part'],
    ['off', { 25: 'off', 35: 'off' }, 'none', 'none'],
    ['not recorded', { 25: 'off' }, 'none', 'none'],
  ])('%s', (_what, wanted, tone, cellTone) => {
    expect(look(ACU, wanted)).toMatchObject({ tone, cellTone });
  });

  it('at a chosen version, that version is live or not', () => {
    const wanted = { 25: V116, 35: V116 } as const;
    expect(look(ACU, wanted, at(V117))).toMatchObject({ tone: 'live', notLive: [] });
    expect(look(ACU, wanted, at(V118))).toMatchObject({ tone: 'planned', notLive: [V118] });
    expect(look(ACU, { 25: V116 }, at(V117)).tone).toBe('part');
  });
});

describe('with a chosen version', () => {
  it.each<[string, Values, ServerVersion, string, string[]]>([
    ['on everywhere', { 25: V118, 35: 'every' }, V118, 'On in 1.1.8', []],
    ['on everywhere, later version', { 25: V118, 35: V118 }, V1110, 'On in 1.1.10', []],
    [
      'a part of the classes',
      { 25: V118, 35: V119 },
      V118,
      '1 of 2 classes in 1.1.8',
      ['1 on from 1.1.9'],
    ],
    ['TH only', { '25 TH': V118, '35 TH': V118 }, V118, 'TH only, in 1.1.8', ['TW: Not recorded']],
    [
      'some markets',
      { '25 TH': V118, '35 TW': V118 },
      V118,
      'Some markets, in 1.1.8',
      ['TH: on for 1 of 2 classes', 'TW: on for 1 of 2 classes'],
    ],
    ['switched off', { 25: 'off', 35: 'off' }, V118, 'Off', []],
    ['all later', { 25: V118, 35: V118 }, V117, 'Off, on from 1.1.8', []],
    ['two later', { 25: V118, 35: V119 }, V117, 'Off, on from 1.1.8, some 1.1.9', []],
    [
      'one off, one later',
      { 25: 'off', 35: V118 },
      V117,
      'Off, on from 1.1.8 for 1 of 2 classes',
      [],
    ],
    [
      'later in TW',
      { 25: 'off', 35: 'off', '25 TW': V118, '35 TW': V118 },
      V117,
      'Off, on from 1.1.8 in TW',
      [],
    ],
    ['later and nothing', { 25: V118 }, V117, 'Not recorded, on from 1.1.8 for 1 of 2 classes', []],
  ])('%s', (_what, wanted, chosen, text, rest) => {
    const summary = look(ACU, wanted, at(chosen));
    expect(say(summary)).toBe(text);
    expect(sayRest(summary)).toEqual(rest);
  });

  it('three later starts are a range', () => {
    const wanted = { 25: V118, 35: V119, 50: V1110 };
    expect(say(look(model(['TH'], [25, 35, 50]), wanted, at(V117)))).toBe(
      'Off, on from 1.1.8 to 1.1.10',
    );
  });
});

describe('the short text of a cell', () => {
  const four = model(['TH', 'VN', 'MY', 'TW'], [25, 35]);
  const short = (m: typeof ACU, wanted: Values, context = NOW) =>
    serverShortText(look(m, wanted, context));

  it.each<[Values, object]>([
    [
      { 25: V117, 35: V117 },
      { kind: 'versions', versions: [V117] },
    ],
    [
      { 25: V118, 35: V117 },
      { kind: 'versions', versions: [V117, V118] },
    ],
    [
      { 25: V118, 35: V117, '35 TW': V116 },
      { kind: 'range', first: V116, last: V118 },
    ],
    [{ 25: 'every', 35: 'every' }, { kind: 'on' }],
    [
      { 25: 'every', 35: V118, '35 TW': V119 },
      { kind: 'on_some', version: V118 },
    ],
    [{ 25: V117 }, { kind: 'classes', on: 1, total: 2 }],
    [{ '25 TH': V117, '35 TW': V117 }, { kind: 'some_markets' }],
    [
      { '25 TH': V117, '35 TH': V117 },
      { kind: 'markets', markets: ['TH'] },
    ],
    [{ 25: 'off', 35: 'off' }, { kind: 'off' }],
    [{ 25: 'off' }, { kind: 'not_recorded' }],
  ])('%j', (wanted, text) => {
    expect(short(ACU, wanted)).toEqual(text);
  });

  it('names two markets and counts more', () => {
    const on = { 25: V117, 35: V117 };
    const off = { '25 TW': 'off', '35 TW': 'off' } as const;
    expect(short(four, { ...on, ...off })).toEqual({ kind: 'market_count', count: 3 });
    expect(short(four, { ...on, ...off, '25 MY': 'off', '35 MY': 'off' })).toEqual({
      kind: 'markets',
      markets: ['TH', 'VN'],
    });
    expect(short(model(['TH'], []), {})).toEqual({ kind: 'no_classes' });
  });

  it('at a chosen version', () => {
    expect(short(ACU, { 25: V117, 35: 'every' }, at(V117))).toEqual({ kind: 'on' });
    expect(short(ACU, { 25: V118, 35: V118 }, at(V117))).toEqual({
      kind: 'off_until',
      version: V118,
    });
    expect(short(ACU, { 25: V118, 35: V119 }, at(V117))).toEqual({ kind: 'off' });
    expect(short(ACU, { 25: V118, 35: 'off' }, at(V117))).toEqual({ kind: 'off' });
  });
});
