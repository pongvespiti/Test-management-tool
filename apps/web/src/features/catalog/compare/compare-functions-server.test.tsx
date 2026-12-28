import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type {
  AppVersionDTO,
  CatalogMatrixModelDTO,
  CatalogServerFeatureRefDTO,
  CatalogServerValueDTO,
} from '@tmt/shared';
import { followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { renderWithProviders } from '@/test/render';
import { mockTableLayout } from '@/test/table-layout';
import { makeFunction, makeServerValue, makeVersion } from '../test-fixtures';
import { compareModel } from './compare-functions-fixtures';
import { CompareFunctionsPage } from './compare-functions-page';

const V7 = makeVersion(7, '1.1.7', { releasedOn: '2026-12-01' });
const V8 = makeVersion(8, '1.1.8');
const V9 = makeVersion(9, '1.1.9', { retired: true, retiredAt: '2026-12-02T00:00:00.000Z' });

const eco = makeFunction(1, 'Eco');
const swing = makeFunction(2, 'Swing');
/** The class ids are 1025 and 1035 for model 1, 2025 for model 2. */
const model = (
  id: number,
  code: string,
  markets: string[],
  sizes: number[] = [25],
  eco: 'read_write' | 'read_only' = 'read_write',
): CatalogMatrixModelDTO => ({
  ...compareModel(id, code, {
    sw: Object.fromEntries(sizes.map((size) => [size, 'SW-1'])),
    app: { 1: eco, 2: 'read_only' },
    remote: { 1: 'read_only', 2: 'read_only' },
  }),
  markets,
});
const thai = model(1, 'ACU**X', ['TH']);
const viet = model(2, 'ACK**D', ['VN']);

const AIR: CatalogServerFeatureRefDTO = { id: 1, name: 'Air card', nameTh: 'แอร์การ์ด' };
const TIPS: CatalogServerFeatureRefDTO = { id: 2, name: 'Usage tips', nameTh: null };

function open(
  query: string,
  {
    models = [thai, viet],
    values = {},
    features = [AIR],
    functions = [eco, swing],
    versions = [V7, V8, V9],
  }: {
    models?: CatalogMatrixModelDTO[];
    /** By model id. */
    values?: Record<number, CatalogServerValueDTO[]>;
    features?: CatalogServerFeatureRefDTO[];
    functions?: ReturnType<typeof makeFunction>[];
    versions?: AppVersionDTO[];
  } = {},
) {
  openUrl(`/catalog/compare/functions${query}`);
  mockApi({
    'GET /catalog/function-matrix': { functions, models },
    'GET /catalog/server-support': {
      features,
      models: models.map((m) => ({ modelId: m.id, values: values[m.id] ?? [] })),
    },
    'GET /app-versions': versions,
  });
  const view = renderWithProviders(<CompareFunctionsPage />);
  const follow = () => {
    followUrl();
    view.rerender(<CompareFunctionsPage />);
  };
  return { ...view, follow };
}

/** The texts of a row of the server group after its name: a value for each column, the comparison. */
const row = (name: string) =>
  within(screen.getByRole('rowheader', { name: new RegExp(`^${name}`) }).closest('tr')!)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
const group = () => screen.findByRole('rowheader', { name: /^From server/ });
const select = () => screen.queryByRole('combobox', { name: 'App version' });

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  setCurrentLocale('en');
  window.localStorage.clear();
  jest.restoreAllMocks();
});

describe('group "From server" of Compare functions', () => {
  it('is the last one, at the next version, with one line for the features that are equal', async () => {
    open('?models=1,2', {
      models: [model(1, 'ACU**X', ['TH'], [25], 'read_only'), viet],
      features: [AIR, TIPS],
      values: {
        1: [makeServerValue(1025, V7), makeServerValue(1025, 'off', { featureId: 2 })],
        2: [makeServerValue(2025, V8), makeServerValue(2025, 'off', { featureId: 2 })],
      },
    });
    await group();
    expect(select()).toHaveTextContent('App version: 1.1.8');
    expect(screen.getByText('1.1.8 is not released yet')).toBeInTheDocument();
    const headers = screen.getAllByRole('rowheader').map((h) => h.textContent);
    expect(headers.at(-1)).toMatch(/^From server/);
    const line = screen.getByText(/^No difference in 2 features/).closest('tr')!;
    expect(line).toHaveTextContent('No difference in 2 features: Air card on, Usage tips offSame');
    // Not in the numbers of the functions, and the page says so.
    expect(screen.getByRole('radio', { name: 'Only differences (1)' })).toBeInTheDocument();
    expect(screen.getByText(/Server features are not in this count\./)).toBeInTheDocument();
    expect(screen.getAllByText('Same in 1 of 2')).toHaveLength(2);
  });

  it('shows every feature with All functions', async () => {
    open('?models=1,2&show=all', {
      values: { 1: [makeServerValue(1025, V7)], 2: [makeServerValue(2025, V8)] },
    });
    await group();
    expect(row('Air card')).toEqual(['On', 'On', 'Same']);
    expect(screen.queryByText(/No difference in/)).not.toBeInTheDocument();
  });

  it('follows the chosen version: not on yet is no Off that somebody chose', async () => {
    const { user, follow } = open('?models=1,2', {
      values: { 1: [makeServerValue(1025, V8)], 2: [makeServerValue(2025, 'off')] },
    });
    await group();
    expect(row('Air card')).toEqual(['On', 'Off', 'Different']);
    await user.click(select()!);
    // The retired version cannot be chosen.
    expect((await screen.findAllByRole('option')).map((o) => o.textContent)).toEqual([
      '1.1.7',
      '1.1.8',
    ]);
    await user.click(screen.getByRole('option', { name: '1.1.7' }));
    follow();
    expect(urlParams()).toEqual({ models: '1,2', version: '7' });
    expect(screen.queryByText('1.1.7 is not released yet')).not.toBeInTheDocument();
    expect(screen.getByText(/^No difference in 1 feature/).closest('tr')).toHaveTextContent(
      'No difference in 1 feature: Air card not on in 1.1.7',
    );
    await user.click(screen.getByRole('radio', { name: 'All 2 functions' }));
    follow();
    expect(row('Air card')).toEqual(['Off, on from 1.1.8', 'Off', 'Same']);
  });

  it.each(['9', '99', 'x'])('ignores a retired or unknown version (%s)', async (version) => {
    open(`?models=1,2&version=${version}`);
    await group();
    expect(select()).toHaveTextContent('App version: 1.1.8');
  });

  it('starts with the newest released version when none is planned', async () => {
    open('?models=1,2', { versions: [V7, V9] });
    await group();
    expect(select()).toHaveTextContent('App version: 1.1.7');
  });

  it('has no version to choose without one, and then only "in every version" is on', async () => {
    open('?models=1,2&show=all', {
      versions: [V9],
      values: { 1: [makeServerValue(1025, null)], 2: [makeServerValue(2025, V9)] },
    });
    await group();
    expect(select()).not.toBeInTheDocument();
    expect(row('Air card')).toEqual(['On', 'Off, on from 1.1.9', 'Different']);
  });

  it('names no version in the line of equal features when there is none', async () => {
    open('?models=1,2', {
      versions: [V9],
      values: { 1: [makeServerValue(1025, 'off')], 2: [makeServerValue(2025, V9)] },
    });
    await group();
    expect(screen.getByText(/^No difference in 1 feature/).closest('tr')).toHaveTextContent(
      'Air card not on in every version',
    );
  });

  it('cannot compare a value that is missing for a class or a market, and says what is known', async () => {
    const two = model(1, 'ACU**X', ['TH', 'TW'], [25, 35]);
    open('?models=1,2', {
      models: [two, viet],
      features: [AIR, TIPS],
      values: {
        1: [
          makeServerValue(1025, V7),
          makeServerValue(1025, V7, { featureId: 2, market: 'TH' }),
          makeServerValue(1035, V7, { featureId: 2, market: 'TH' }),
        ],
        2: [makeServerValue(2025, V7), makeServerValue(2025, V7, { featureId: 2 })],
      },
    });
    await group();
    expect(row('Air card')).toEqual([
      'Not recordedOn: 1 of 2 classes1 class not recorded',
      'On',
      'Cannot be compared',
    ]);
    expect(row('Usage tips')).toEqual([
      'Not recordedOn: TH onlyTW: Not recorded',
      'On',
      'Cannot be compared',
    ]);
  });

  it('cannot compare a model without a class in use', async () => {
    open('?models=1,2', {
      models: [model(1, 'ACU**X', ['TH'], []), viet],
      values: { 2: [makeServerValue(2025, V7)] },
    });
    await group();
    expect(row('Air card')).toEqual(['Not recordedNo classes yet', 'On', 'Cannot be compared']);
  });

  it('shows a feature that is on in part with its words', async () => {
    const both = (id: number, code: string) => model(id, code, ['TH', 'TW']);
    const only = (classId: number, market: string, featureId = 1) => [
      makeServerValue(classId, V7, { featureId }),
      makeServerValue(classId, 'off', { featureId, market: market === 'TH' ? 'TW' : 'TH' }),
    ];
    open('?models=1,2', {
      models: [both(1, 'ACU**X'), both(2, 'ACK**D')],
      features: [AIR, TIPS],
      values: {
        1: [...only(1025, 'TH'), ...only(1025, 'TH', 2)],
        2: [...only(2025, 'TW'), ...only(2025, 'TH', 2)],
      },
    });
    await group();
    expect(row('Air card')).toEqual(['TH onlyTW: Off', 'TW onlyTH: Off', 'Different']);
    expect(screen.getByText(/^No difference in 1 feature/).closest('tr')).toHaveTextContent(
      'Usage tips in part (TH only)',
    );
  });

  it('compares units by their own class', async () => {
    open('?sw=SW-1', {
      models: [model(1, 'ACU**X', ['TH'], [25, 35])],
      values: { 1: [makeServerValue(1025, V7), makeServerValue(1035, 'off')] },
    });
    await group();
    expect(row('Air card')).toEqual(['On', 'Off', 'Different']);
    // The spec is the same, and says so over the group.
    const none = screen.getByText('No difference via app');
    expect(
      none.compareDocumentPosition(await group()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('is there without any function, with every feature and no switch or count', async () => {
    open('?models=1,2', {
      functions: [],
      values: { 1: [makeServerValue(1025, V7)], 2: [makeServerValue(2025, V7)] },
    });
    await group();
    expect(row('Air card')).toEqual(['On', 'On', 'Same']);
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.queryByText(/Same in/)).not.toBeInTheDocument();
    expect(screen.queryByText('No difference via app')).not.toBeInTheDocument();
  });

  it('is not there without a feature in use, and nothing of it is said', async () => {
    open('?models=1,2', { features: [] });
    await screen.findByText('No difference via app');
    expect(screen.queryByText('From server')).not.toBeInTheDocument();
    expect(screen.queryByText(/Server features are not/)).not.toBeInTheDocument();
  });

  it('keeps the value of each unit in its column when only some are drawn', async () => {
    jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    const models = Array.from({ length: 60 }, (_, i) => model(i + 1, `ACU${i + 100}**X`, ['TH']));
    open('?sw=SW-1&show=all', {
      models,
      // Only the last unit is on.
      values: Object.fromEntries(
        models.map((m) => [m.id, [makeServerValue(m.id * 1000 + 25, m.id === 60 ? null : 'off')]]),
      ),
    });
    await group();
    expect(row('Air card')).not.toContain('On');
    const box = screen.getByRole('table').parentElement!;
    box.scrollLeft = 60 * 240;
    act(() => void fireEvent.scroll(box));
    await waitFor(() => expect(row('Air card')).toContain('On'));
    const cells = screen.getByRole('rowheader', { name: 'Air card' }).closest('tr')!.cells;
    const on = [...cells].find((c) => c.textContent === 'On')!;
    expect(on).toHaveAttribute('aria-colindex', '61');
    expect(row('Air card').at(-1)).toBe('Different');
  });

  it('keeps the feature names and the comparison in place when the columns scroll', async () => {
    mockTableLayout(700, 200);
    open('?models=1,2&show=all');
    await group();
    expect(screen.getByRole('rowheader', { name: 'Air card' })).toHaveAttribute('data-pin', 'left');
  });

  it('is in Thai', async () => {
    setCurrentLocale('th');
    window.localStorage.setItem('tmt.locale', 'th');
    open('?models=1,2', {
      features: [AIR, TIPS],
      values: { 1: [makeServerValue(1025, 'off')], 2: [makeServerValue(2025, V8)] },
    });
    await screen.findByText('จากเซิร์ฟเวอร์');
    expect(screen.getByRole('combobox', { name: 'แอปเวอร์ชัน' })).toHaveTextContent(
      'แอปเวอร์ชัน: 1.1.8',
    );
    const air = screen.getByRole('rowheader', { name: /^Air card/ });
    expect(air).toHaveTextContent('Air card แอร์การ์ด');
    expect(screen.getByText(/ไม่รวมฟีเจอร์ฝั่งเซิร์ฟเวอร์/)).toBeInTheDocument();
    const cells = within(air.closest('tr')!).getAllByRole('cell');
    expect(cells.map((c) => c.textContent)).toEqual(['ปิด', 'เปิด', 'ต่างกัน']);
  });
});
