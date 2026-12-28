import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { CatalogFunctionMatrixDTO } from '@tmt/shared';
import { followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { ComparePage } from './compare-page';
import { compareAnswer, compareMatrix } from './compare-units-fixtures';

function open(query = '', matrix: CatalogFunctionMatrixDTO = compareMatrix) {
  openUrl(`/catalog/compare${query}`);
  mockApi({
    'GET /catalog/function-matrix': matrix,
    'GET /catalog/compare': compareAnswer({}, matrix),
  });
  return renderWithProviders(<ComparePage />);
}

const table = () => screen.findByRole('table', { name: 'Compare SW/EEPROM' });
/** The text of each cell of a unit, its code first. */
const unit = (code: string) => {
  const row = screen.getByRole('link', { name: code }).closest('tr')!;
  return [...row.children].map((c) => c.textContent);
};
const group = (sw: string) => screen.getByText(sw).closest('tr')!;

beforeEach(() => {
  // jsdom has no layout; without a height the table draws no rows.
  jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(900);
  jest.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(900);
  window.history.replaceState(null, '');
});

describe('page "Compare SW/EEPROM"', () => {
  it('groups the units and says in words how each ID compares with the first unit', async () => {
    open();
    await table();
    expect(group('SW-4121')).toHaveTextContent(
      'SW indoorSW-41213 unitsFunctions, app and remote: Same in 1 of 3, 1 differs, 1 cannot be compared',
    );
    // The first unit has the most IDs and is compared with nothing.
    expect(unit('ACK35D')).toEqual([
      'ACK35DACK**D, TH',
      'SW-5120',
      'EE-2210',
      'EE-3310',
      'Final',
      'Not tested yet',
    ]);
    expect(unit('ACK25D').slice(1, 4)).toEqual(['Not recorded', 'EE-2210Same', 'EE-3310Same']);
    expect(unit('ACU25X').slice(1, 4)).toEqual(['SW-5120Same', 'EE-2261Different', 'EE-3310Same']);
    // The first unit says what it lacks; the other one has an ID that cannot be compared.
    expect(unit('ACU50X')[3]).toBe('Not recorded');
    expect(unit('ACU71X').slice(1, 4)).toEqual([
      'Not recorded',
      'EE-2262Different',
      'EE-3312Cannot be compared',
    ]);
    expect(screen.getByRole('link', { name: 'ACU25X' })).toHaveAttribute(
      'href',
      '/catalog/7?tab=classes',
    );
  });

  it('opens Compare functions for a group, not for a unit alone', async () => {
    open();
    await table();
    expect(screen.getByRole('link', { name: 'Compare functions of SW-4200' })).toHaveAttribute(
      'href',
      '/catalog/compare/functions?sw=SW-4200',
    );
    expect(group('SW-4200')).toHaveTextContent('2 unitsFunctions, app and remote: Same in 2 of 3');
    expect(group('SW-4300')).toHaveTextContent(/^SW indoorSW-43001 unit$/);
  });

  it('keeps the facts of a group while a filter hides units', async () => {
    open('?model=7&market=TW');
    await table();
    expect(group('SW-4121')).toHaveTextContent(
      '1 of 3 units shownFunctions, app and remote: Same in 1 of 3',
    );
    expect(unit('ACK35D')[0]).toBe('ACK35DCompared withACK**D, TH');
    expect(screen.queryByRole('link', { name: 'ACK25D' })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('4 units in 3 indoor SW numbers.');
    expect(screen.getByRole('button', { name: 'All 4' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Shares its SW number 3' })).toBeInTheDocument();
  });

  it('keeps the quick view, the search and the models in the address', async () => {
    const { user, rerender } = open();
    // Next.js hands the changed address to the page; the test does it by hand.
    const follow = async (key: string, value: string) => {
      await waitFor(() => expect(urlParams()[key]).toBe(value));
      followUrl();
      rerender(<ComparePage />);
    };
    await table();
    await user.click(screen.getByRole('button', { name: /^Shares its SW number/ }));
    await follow('view', 'shared');
    expect(screen.queryByText('SW-4300')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Filter' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Model' }));
    const menu = within(await screen.findByRole('group', { name: 'Filter by model' }));
    expect(menu.getByText('ACU**X').closest('label')).toHaveTextContent('ACU**X3');
    await user.click(menu.getByRole('checkbox', { name: /ACU/ }));
    await follow('model', '7');
    await user.click(menu.getByRole('checkbox', { name: /ACK/ }));
    await follow('model', '7,8');
    await user.keyboard('{Escape}');
    expect(screen.getByText(/2 chosen/)).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Find a class or SW' }), 'SW-4200');
    await waitFor(() => expect(urlParams().q).toBe('SW-4200'));
    expect(screen.getByRole('status')).toHaveTextContent('2 units in 1 indoor SW number.');
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    await waitFor(() => expect(urlParams()).toEqual({}));
  });

  it('opens the units without an indoor SW number to their codes', async () => {
    const { user } = open();
    await table();
    const line = screen.getByRole('button', {
      name: '2 units not in a group, no indoor SW number',
    });
    expect(line).toHaveAttribute('aria-expanded', 'false');
    await user.click(line);
    const list = within(screen.getByRole('list', { name: 'Units without an indoor SW number' }));
    expect(list.getAllByRole('link').map((a) => a.textContent)).toEqual(['ACK60D', 'ACU60X']);
  });

  it('still finds a unit that is in no group, and says what the ID filter cannot find', async () => {
    const { user } = open('?q=ACU60X');
    await screen.findByText('No units with an indoor SW number match');
    expect(
      screen.getByRole('button', { name: '1 unit not in a group, no indoor SW number' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await table();
    await waitFor(() => expect(urlParams().q).toBeUndefined());
  });

  it('names the classes the SW/EEPROM filter cannot find', async () => {
    open('?ids=EE-2261');
    await table();
    expect(screen.getByRole('status')).toHaveTextContent('2 units in 2 indoor SW numbers.');
    expect(
      screen.getByText('1 class has no IDs recorded, so this filter cannot find it.'),
    ).toBeInTheDocument();
  });

  it('ignores a model in the address that is gone', async () => {
    open('?model=999');
    await table();
    expect(screen.getByRole('status')).toHaveTextContent('6 units in 3 indoor SW numbers.');
  });

  it('remembers the row a link led away from, for the way back', async () => {
    const { user, unmount } = open();
    await table();
    const link = screen.getByRole('link', { name: 'ACU71X' });
    link.addEventListener('click', (e) => e.preventDefault());
    await user.click(link);
    unmount();
    renderWithProviders(
      <main tabIndex={-1} ref={(main) => main?.focus()}>
        <ComparePage />
      </main>,
    );
    await waitFor(() => expect(screen.getByRole('link', { name: 'ACU71X' })).toHaveFocus());
  });

  it('draws only the rows near the view of a long list', async () => {
    const models = Array.from({ length: 300 }, (_, i) => ({
      ...compareMatrix.models[0]!,
      id: i + 1,
      code: `AC${i}**D`,
      classes: compareMatrix.models[0]!.classes.map((c, k) => ({
        ...c,
        id: i * 10 + k,
        code: `AC${i}${c.size}D`,
      })),
    }));
    open('', { ...compareMatrix, models });
    const grid = await table();
    expect(grid).toHaveAttribute('aria-rowcount', '602');
    expect(within(grid).getAllByRole('row').length).toBeLessThan(60);
  });

  it('says when there is nothing to group', async () => {
    const models = compareMatrix.models.map((m) => ({
      ...m,
      classes: m.classes.filter((c) => c.size === 60),
    }));
    open('', { ...compareMatrix, models });
    expect(await screen.findByText('No units with an indoor SW number yet')).toBeInTheDocument();
  });
});
