import { describe, expect, it } from '@jest/globals';
import {
  appBoard,
  appBoardViewCounts,
  appSupportChoice,
  catalogModelTotals,
  DEFAULT_APP_BOARD_FILTER,
  DEFAULT_CATALOG_MODEL_FILTER,
  filterAppBoardModels,
  filterCatalogModels,
  type AppBoardColumn,
  type AppBoardFilter,
  type AppBoardModel,
  type AppVersionRefDTO,
  type CatalogAppChoice,
  type CatalogAppStatus,
} from '../src';

const version = (
  id: number,
  name: string,
  releasedOn: string | null,
  retired = false,
): AppVersionRefDTO => ({ id, name, targetOn: '2027-01-20', releasedOn, retired });

const OLD = version(1, '1.1.4', '2026-01-10');
const LAST = version(2, '1.1.7', '2026-10-10');
const OUT = version(3, '1.1.9', '2026-12-20');
const NEXT = version(4, '1.1.10', null);
const EMPTY = version(5, '1.2', null);
const RETIRED = version(6, '1.3', null, true);
const RETIRED_UNUSED = version(7, '1.4', null, true);
const VERSIONS = [EMPTY, RETIRED_UNUSED, NEXT, RETIRED, OUT, LAST, OLD];

const cls = (code: string, swIndoor: string | null = null, retiredAt: string | null = null) => ({
  code,
  retiredAt,
  currentSet:
    swIndoor === null ? null : { swIndoor, swOutdoor: 'S', eepromIndoor: 'E', eepromOutdoor: 'E' },
});
const support = (status: CatalogAppStatus, v: AppVersionRefDTO | null = null) => ({
  status,
  updatedAt: '2026-12-01T00:00:00.000Z',
  version: v,
});
const model = (code: string, values: Partial<AppBoardModel> = {}): AppBoardModel => ({
  code,
  remark: null,
  markets: ['TH'],
  gen: 'Gen 3',
  marketStatus: 'current',
  retiredAt: null,
  classes: [],
  appSupport: null,
  waiting: 0,
  ...values,
});

const MODELS = [
  model('ACS**B', { appSupport: support('supported', OLD), markets: ['TW'] }),
  model('ACS**A', { appSupport: support('supported', OLD) }),
  model('ACS**C', { appSupport: support('supported', LAST) }),
  model('ACS**D', { appSupport: support('supported', OUT) }),
  model('ACP**A', { appSupport: support('planned', NEXT), gen: 'Gen 4' }),
  model('ACO**B', { appSupport: support('planned', OUT), remark: 'Hotel projects' }),
  model('ACO**A', { appSupport: support('planned', OUT), classes: [cls('ACO25A')] }),
  model('ACR**A', { appSupport: support('planned', RETIRED), marketStatus: 'new' }),
  model('ACN**A', { appSupport: support('not_planned') }),
  model('ACX**A'),
  model('ACX**R', { appSupport: support('planned', RETIRED_UNUSED), retiredAt: '2026-12-01' }),
];

const board = (filter: Partial<AppBoardFilter> = {}, supportedShown: number | null = null) =>
  appBoard(MODELS, VERSIONS, { ...DEFAULT_APP_BOARD_FILTER, ...filter }, supportedShown);
const nameOf = (c: AppBoardColumn<AppBoardModel, AppVersionRefDTO>) =>
  c.kind === 'version' ? c.version.name : c.kind;
const cards = (b: ReturnType<typeof board>) =>
  Object.fromEntries(b.map((c) => [nameOf(c), c.models.map((m) => m.code)]));
const columnOf = (b: ReturnType<typeof board>, name: string) => b.find((c) => nameOf(c) === name)!;
const counts = (filter: Partial<AppBoardFilter> = {}) =>
  appBoardViewCounts(MODELS, { ...DEFAULT_APP_BOARD_FILTER, ...filter });

describe('columns of the App support plan', () => {
  it('puts every model in use in one column, in version order', () => {
    expect(Object.entries(cards(board()))).toEqual([
      ['supported', ['ACS**D', 'ACS**C', 'ACS**A', 'ACS**B']],
      ['1.1.9', ['ACO**A', 'ACO**B']],
      ['1.1.10', ['ACP**A']],
      ['1.2', []],
      ['1.3', ['ACR**A']],
      ['not_planned', ['ACN**A']],
      ['not_set', ['ACX**A']],
    ]);
  });

  it('has a key per column that a rename does not change', () => {
    expect(board().map((c) => c.key)).toEqual([
      'supported',
      'version:3',
      'version:4',
      'version:5',
      'version:6',
      'not_planned',
      'not_set',
    ]);
  });

  it('keeps the columns when a filter leaves them empty', () => {
    expect(board({ q: 'zzz' }).map(nameOf)).toEqual(board().map(nameOf));
    expect(board({ q: 'zzz' }).every((c) => c.models.length === 0)).toBe(true);
  });

  it('shows the three fixed columns without any model or version', () => {
    expect(appBoard([], [], DEFAULT_APP_BOARD_FILTER, 4).map((c) => [c.kind, c.models])).toEqual([
      ['supported', []],
      ['not_planned', []],
      ['not_set', []],
    ]);
  });

  it('takes the facts of a version from the list, so a rename moves its column', () => {
    const renamed = VERSIONS.map((v) => (v === OUT ? { ...OUT, name: '1.5' } : v));
    const columns = appBoard(MODELS, renamed, DEFAULT_APP_BOARD_FILTER, null);
    expect(columns.map(nameOf)).toEqual([
      'supported',
      '1.1.10',
      '1.2',
      '1.3',
      '1.5',
      'not_planned',
      'not_set',
    ]);
    expect(columns[0]).toMatchObject({ since: { from: '1.1.4', to: '1.5' } });
  });

  it('loses no model whose version is not in the list yet', () => {
    const late = VERSIONS.filter((v) => v !== NEXT);
    const columns = appBoard(MODELS, late, DEFAULT_APP_BOARD_FILTER, null);
    expect(columnOf(columns, '1.1.10').models.map((m) => m.code)).toEqual(['ACP**A']);
  });
});

describe('Supported', () => {
  it('names the lowest and the highest version of the models it holds', () => {
    const since = (filter: Partial<AppBoardFilter>) => {
      const [first] = board(filter, 1);
      return first!.kind === 'supported' ? first!.since : undefined;
    };
    expect(since({})).toEqual({ from: '1.1.4', to: '1.1.9' });
    expect(since({ markets: ['TW'] })).toEqual({ from: '1.1.4', to: '1.1.4' });
    expect(since({ q: 'zzz' })).toBeNull();
  });

  it('shows the first cards only; the other columns show all', () => {
    const columns = board({}, 1);
    expect(columns[0]!.models).toHaveLength(4);
    expect(columns[0]!.shown.map((m) => m.code)).toEqual(['ACS**D']);
    expect(columnOf(columns, '1.1.9').shown).toHaveLength(2);
    expect(board({}, null)[0]!.shown).toHaveLength(4);
  });
});

describe('a version that is out', () => {
  const progress = (name: string, filter: Partial<AppBoardFilter> = {}) => {
    const column = columnOf(board(filter), name);
    return column.kind === 'version' ? column.confirmed : undefined;
  };

  it('counts what is confirmed over all models in use, whatever the filters', () => {
    expect(progress('1.1.9')).toEqual({ done: 1, total: 3 });
    expect(progress('1.1.9', { q: 'aco25' })).toEqual({ done: 1, total: 3 });
    expect(columnOf(board({ q: 'aco25' }), '1.1.9').models).toHaveLength(1);
  });

  it('has nothing to confirm before its release', () => {
    expect(progress('1.1.10')).toBeNull();
    expect(progress('1.3')).toBeNull();
  });
});

describe('search, filters and quick views of the board', () => {
  const found = (filter: Partial<AppBoardFilter>) =>
    filterAppBoardModels(MODELS, { ...DEFAULT_APP_BOARD_FILTER, ...filter }).map((m) => m.code);

  it('searches model and class codes, not the remark', () => {
    expect(found({ q: 'aco25' })).toEqual(['ACO**A']);
    expect(found({ q: 'hotel' })).toEqual([]);
  });

  it('filters by market, market status and gen, and never shows a retired model', () => {
    expect(found({ markets: ['TW'] })).toEqual(['ACS**B']);
    expect(found({ marketStatuses: ['new'] })).toEqual(['ACR**A']);
    expect(found({ gen: 'Gen 4' })).toEqual(['ACP**A']);
    expect(found({})).toHaveLength(10);
  });

  it('shows only the columns of a quick view, whose counts stay', () => {
    expect(board({ view: 'supported' }).map(nameOf)).toEqual(['supported']);
    expect(board({ view: 'planned' }).map(nameOf)).toEqual(['1.1.9', '1.1.10', '1.2', '1.3']);
    expect(board({ view: 'not_planned' }).map(nameOf)).toEqual(['not_planned']);
    expect(board({ view: 'not_set' }).map(nameOf)).toEqual(['not_set']);
    expect(counts({ view: 'planned' })).toEqual(counts());
    expect(found({ view: 'planned' })).toEqual(['ACP**A', 'ACO**B', 'ACO**A', 'ACR**A']);
  });

  it('adds up: the columns and the quick views, with and without a search', () => {
    expect(counts()).toEqual({ all: 10, supported: 4, planned: 4, not_planned: 1, not_set: 1 });
    for (const filter of [{}, { q: 'a' }, { q: 'aco' }, { markets: ['TH'] }, { q: 'zzz' }]) {
      const c = counts(filter);
      const sum = (view: AppBoardFilter['view']) =>
        board({ ...filter, view }).reduce((n, column) => n + column.models.length, 0);
      expect(c.supported + c.planned + c.not_planned + c.not_set).toBe(c.all);
      for (const view of ['all', 'supported', 'planned', 'not_planned', 'not_set'] as const) {
        expect([view, sum(view)]).toEqual([view, c[view]]);
      }
    }
  });
});

describe('app support on AC models', () => {
  const codes = (appSupports: CatalogAppChoice[], retired = false) =>
    filterCatalogModels(MODELS, { ...DEFAULT_CATALOG_MODEL_FILTER, appSupports, retired }).map(
      (m) => m.code,
    );

  it('reads Not set for a model without a record', () => {
    expect(appSupportChoice(null)).toBe('not_set');
    expect(appSupportChoice(support('planned', OUT))).toBe('planned');
  });

  it('filters by one or several choices; none = every model', () => {
    expect(codes(['not_set'])).toEqual(['ACX**A']);
    expect(codes(['not_planned', 'not_set'])).toEqual(['ACN**A', 'ACX**A']);
    expect(codes(['planned'], true)).toEqual(['ACX**R']);
    expect(codes([])).toHaveLength(10);
  });

  it('gives the filter, the strip and the quick views the same numbers', () => {
    const { appSupport } = catalogModelTotals(MODELS);
    expect({ all: 10, ...appSupport }).toEqual(counts());
    for (const choice of ['supported', 'planned', 'not_planned', 'not_set'] as const) {
      expect(codes([choice])).toHaveLength(appSupport[choice]);
    }
  });

  it('counts the IDs of the classes in use of the models in use', () => {
    const totals = catalogModelTotals([
      model('ACK**A', { classes: [cls('A', 'SW-1'), cls('B', ''), cls('C')] }),
      model('ACK**B', { classes: [cls('D'), cls('E', 'SW-1', '2026-12-01')] }),
      model('ACK**C', { classes: [cls('F', 'SW-1')], retiredAt: '2026-12-01' }),
    ]);
    expect(totals.ids).toEqual({ total: 4, complete: 1, partial: 1, none: 2 });
  });
});
