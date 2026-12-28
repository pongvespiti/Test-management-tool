import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { CatalogMatrixModelDTO } from '@tmt/shared';
import { followUrl, mockApi, openUrl, testOptions, urlParams } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { mockTableLayout } from '@/test/table-layout';
import { makeFunction } from '../test-fixtures';
import { compareModel } from './compare-functions-fixtures';
import { CompareFunctionsPage } from './compare-functions-page';

const functions = [
  makeFunction(1, 'Eco', { nameTh: 'โหมดประหยัด' }),
  makeFunction(2, 'Sleep'),
  makeFunction(3, 'Swing', { groupName: 'Air flow', groupOrder: 2 }),
];
const same = { 1: 'read_only', 2: 'read_only', 3: 'read_only' } as const;
const acu = compareModel(7, 'ACU**X', {
  sw: { 25: 'SW-1', 60: 'SW-2' },
  app: { 1: 'read_write', 2: 'read_only' },
  remote: same,
});
const ack = compareModel(8, 'ACK**D', {
  sw: { 35: 'SW-1' },
  app: { 1: 'not_supported', 2: 'read_only', 3: 'read_only' },
  remote: same,
});

function open(
  query: string,
  { models = [ack, acu], max }: { models?: CatalogMatrixModelDTO[]; max?: number } = {},
) {
  openUrl(`/catalog/compare/functions${query}`);
  const options = testOptions();
  if (max) options.limits.catalog.maxCompareModels = max;
  mockApi({
    'GET /options': options,
    'GET /catalog/function-matrix': { functions, models },
    'GET /catalog/server-support': { features: [], models: [] },
    'GET /app-versions': [],
  });
  const view = renderWithProviders(<CompareFunctionsPage />);
  /** Draws the page with the address it has now. */
  const follow = () => {
    followUrl();
    view.rerender(<CompareFunctionsPage />);
  };
  return { ...view, follow };
}

const table = () => screen.findByRole('table', { name: 'Functions compared' });
const row = (name: string) => within(screen.getByRole('row', { name: new RegExp(`^${name}`) }));
const heading = (code: string) =>
  within(screen.getByRole('columnheader', { name: new RegExp(`^${code.replaceAll('*', '\\*')}`) }));

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  jest.restoreAllMocks();
});

describe('page "Compare functions"', () => {
  it('compares the units with one indoor SW number: IDs, differences first and the counts', async () => {
    open('?sw=sw-1');
    await table();
    expect(screen.getByText('2 units with SW indoor SW-1')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Compare SW/EEPROM' })).toHaveAttribute(
      'href',
      '/catalog/compare',
    );
    const unit = heading('ACU25X');
    expect(unit.getByRole('link', { name: 'ACU25X' })).toHaveAttribute(
      'href',
      '/catalog/7?tab=classes',
    );
    expect(unit.getByText('Final')).toBeInTheDocument();
    expect(unit.getByText('ACU**X, TH')).toBeInTheDocument();
    expect(unit.getByText('EE-1')).toBeInTheDocument();
    expect(unit.getByText('Not recorded')).toBeInTheDocument();
    expect(row('Eco').getByText('Read/Write')).toBeInTheDocument();
    expect(row('Eco').getByText('Not supported')).toBeInTheDocument();
    expect(row('Eco').getByText('Different')).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: 'Sleep' })).not.toBeInTheDocument();
    expect(screen.getByText('Same in 1 of 3', { selector: 'p:first-child b' })).toBeInTheDocument();
    expect(screen.getAllByText('1 differs, 1 cannot be compared.')).toHaveLength(2);
    expect(screen.getByText('App and Remote together:')).toBeInTheDocument();
  });

  it('shows all functions and the other control path, and keeps both in the address', async () => {
    const { user, follow } = open('?sw=SW-1');
    await table();
    await user.click(screen.getByRole('radio', { name: 'All 3 functions' }));
    follow();
    expect(row('Sleep').getByText('Same')).toBeInTheDocument();
    expect(row('Swing').getByText('Cannot be compared')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Via remote (0)' }));
    follow();
    expect(urlParams()).toEqual({ sw: 'SW-1', show: 'all', path: 'remote' });
    expect(row('Swing').getByText('Same')).toBeInTheDocument();
    expect(screen.getByText('Same in 3 of 3')).toBeInTheDocument();
  });

  it('leads to the control path that has differences when the chosen one has none', async () => {
    const { user, follow } = open('?sw=SW-1&path=remote');
    await screen.findByText('No difference via remote');
    expect(screen.getByText('1 difference via app.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show via app' }));
    expect(screen.getByRole('group', { name: 'What the table shows' })).toHaveFocus();
    follow();
    expect(row('Eco').getByText('Different')).toBeInTheDocument();
  });

  it('has no equals sign over functions that cannot be compared', async () => {
    const other = compareModel(9, 'ACM**R', { app: { 2: 'read_only' } });
    open('?models=7,9', { models: [acu, other] });
    const title = await screen.findByText('No difference via app');
    const icons = title.closest('.border-b')!.querySelectorAll('svg');
    expect([...icons].map((i) => i.classList.contains('lucide-equal'))).toEqual([false]);
  });

  it('offers all functions when nothing differs, and does not hide what is not known', async () => {
    const other = compareModel(9, 'ACM**R', { app: { 2: 'read_only' } });
    const { user } = open('?models=7,9', { models: [acu, other] });
    await screen.findByText('No difference via app');
    expect(
      screen.getByText('2 functions cannot be compared, because a spec is not known.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show all 3 functions' }));
    await waitFor(() => expect(urlParams().show).toBe('all'));
  });

  it('compares ticked models without IDs, with their classes and a link to them', async () => {
    open('?models=7,8,99');
    await table();
    expect(screen.getByText('2 models ticked in Function support')).toBeInTheDocument();
    expect(screen.getByText('Not found or no longer in use: 1 model.')).toBeInTheDocument();
    const model = heading('ACU**X');
    expect(model.getByText('Classes 25, 60')).toBeInTheDocument();
    expect(model.getByRole('link', { name: 'SW/EEPROM of each class of ACU**X' })).toHaveAttribute(
      'href',
      '/catalog/7?tab=classes',
    );
    expect(model.queryByText('SW indoor')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Function support' })).toHaveAttribute(
      'href',
      '/catalog/functions',
    );
  });

  it('says so when the address names more models than the limit', async () => {
    const third = compareModel(9, 'ACM**R', {});
    open('?models=7,8,9', { models: [ack, acu, third], max: 2 });
    await table();
    expect(
      screen.getByText('Only the first 2 models are compared, 1 left out.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('ACM**R')).not.toBeInTheDocument();
  });

  it('compares units of one model, which never differ', async () => {
    const one = compareModel(7, 'ACU**X', { sw: { 25: 'SW-1', 35: 'SW-1' }, app: same });
    open('?sw=SW-1', { models: [one] });
    await screen.findByText('No difference via app');
    expect(screen.getAllByRole('columnheader')).toHaveLength(4);
  });

  it.each([
    ['?sw=SW-9', 'No unit uses SW-9 now', 'Back to Compare SW/EEPROM', '/catalog/compare'],
    ['?sw=SW-2', 'Only one unit uses SW-2 now', 'Back to Compare SW/EEPROM', '/catalog/compare'],
    [
      '?models=7,99',
      'Fewer than two models to compare',
      'Back to Function support',
      '/catalog/functions',
    ],
    ['', 'Fewer than two models to compare', 'Back to Function support', '/catalog/functions'],
  ])('has a way back when there is nothing to compare (%s)', async (query, title, back, href) => {
    open(query);
    await screen.findByText(title);
    expect(screen.getByRole('link', { name: back })).toHaveAttribute('href', href);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('keeps the function names and the comparison in place when the columns scroll', async () => {
    mockTableLayout(700, 200);
    open('?sw=SW-1');
    await table();
    expect(screen.getByRole('rowheader', { name: 'Eco' })).toHaveAttribute('data-pin', 'left');
    expect(screen.getByRole('columnheader', { name: 'Comparison' })).toHaveAttribute(
      'data-pin',
      'right',
    );
  });

  it('draws only the columns near the view of a large group, and counts them all', async () => {
    jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1000);
    const many = Array.from({ length: 60 }, (_, i) =>
      compareModel(i + 1, `ACU${i + 100}**X`, {
        sw: { 25: 'SW-1' },
        app: { 1: i ? 'read_only' : 'read_write' },
      }),
    );
    open('?sw=SW-1', { models: many });
    expect(await table()).toHaveAttribute('aria-colcount', '62');
    expect(screen.getByText('60 units with SW indoor SW-1')).toBeInTheDocument();
    const drawn = screen.getAllByRole('columnheader', { name: /^ACU/ });
    expect(drawn.length).toBeGreaterThan(2);
    expect(drawn.length).toBeLessThan(12);
    expect(drawn[0]).toHaveAttribute('aria-colindex', '2');
    expect(row('Eco').getByText('Different')).toBeInTheDocument();

    // A link with the focus stays, also when its column scrolls far away.
    const link = screen.getByRole('link', { name: 'ACU10025X' });
    act(() => link.focus());
    const box = screen.getByRole('table').parentElement!;
    box.scrollLeft = 9600;
    fireEvent.scroll(box);
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'ACU10125X' })).not.toBeInTheDocument(),
    );
    expect(link).toHaveFocus();
    const indexes = screen
      .getAllByRole('columnheader', { name: /^ACU/ })
      .map((h) => Number(h.getAttribute('aria-colindex')));
    expect(indexes[0]).toBe(2);
    expect(indexes[1]).toBeGreaterThan(30);
    expect(screen.getAllByRole('row').map((r) => r.children.length)).toContain(indexes.length + 4);
  });
});
