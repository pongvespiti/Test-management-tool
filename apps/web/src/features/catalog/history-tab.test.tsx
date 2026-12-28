import { afterEach, describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { CatalogHistoryEntryDTO } from '@tmt/shared';
import { followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { HistoryTab } from './history-tab';
import { makeEntry, makeModel, makeServerEntry, makeSupportEntry } from './test-fixtures';

const V8 = { id: 8, name: '1.1.8' };
const save = { operationId: 'server', reason: 'Ready in the lab.' };
/** One save of two classes with the same value and one with another, and three other changes. */
const history: CatalogHistoryEntryDTO[] = [
  makeServerEntry(25, 'nothing', V8, save),
  makeServerEntry(26, 'nothing', V8, { ...save, size: 60 }),
  makeServerEntry(27, null, 'off', { ...save, market: 'TW' }),
  makeSupportEntry(12, null, ['not_planned', null]),
  makeEntry({ id: 5, operationId: 'status' }),
  makeEntry({ id: 4, operationId: 'gen', before: { gen: 'Gen 4' }, after: { gen: 'Gen 5' } }),
];

function open(query = '', entries = history) {
  openUrl(`/catalog/7?tab=history${query}`);
  mockApi({ 'GET /catalog/history': entries });
  const view = renderWithProviders(<HistoryTab model={makeModel()} />);
  /** The page as it is after the router followed the address. */
  const sync = () => {
    followUrl();
    view.rerender(<HistoryTab model={makeModel()} />);
  };
  return { ...view, sync };
}
const views = async () =>
  within(await screen.findByRole('group', { name: 'Quick views' }))
    .getAllByRole('button')
    .map((b) => b.textContent);
const foot = () => screen.getByText(/, newest first$/).textContent;

describe('history of a model', () => {
  afterEach(() => window.localStorage.removeItem('tmt.locale'));

  it('counts changes, joined server rows once, and leaves out a view without one', async () => {
    open();
    expect(await views()).toEqual(['All5', 'App support1', 'Server features2', 'Market status1']);
    expect(foot()).toBe('5 changes, newest first');
  });

  it('shows a view, also from the address, and an unknown one as All', async () => {
    const { user, unmount, sync } = open('&view=server');
    expect(await screen.findByText('2 changes, newest first')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(4);
    await user.click(screen.getByRole('button', { name: /^Market status/ }));
    await waitFor(() => expect(urlParams()).toEqual({ tab: 'history', view: 'market' }));
    sync();
    expect(foot()).toBe('1 change, newest first');
    await user.click(screen.getByRole('button', { name: /^All/ }));
    await waitFor(() => expect(urlParams()).toEqual({ tab: 'history' }));
    unmount();
    const other = open('&view=results');
    await views();
    expect(foot()).toBe('5 changes, newest first');
    other.unmount();
    // Spec has no change here.
    open('&view=spec');
    await views();
    expect(screen.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('counts after the class filter', async () => {
    open('&class=600');
    expect(await screen.findByText('1 change, newest first')).toBeInTheDocument();
    expect(await views()).toEqual(['All1', 'Server features1']);
    const cells = screen.getAllByRole('cell').map((c) => c.textContent);
    expect(cells.slice(1)).toEqual([
      'Server featuresAir card: Class 60',
      'Not recorded',
      'On from 1.1.8',
      'Ready in the lab.',
    ]);
  });

  it('tells a server save as one entry with a line for each different change', async () => {
    open('&view=server');
    const toggle = await screen.findByRole('button', { name: 'Hide 2 changes' });
    expect(toggle.closest('tr')).toHaveTextContent(/Server featuresAir card.*Ready in the lab\./);
    const lines = screen
      .getAllByRole('row')
      .slice(2)
      .map((r) =>
        within(r)
          .getAllByRole('cell')
          .slice(1, 4)
          .map((c) => c.textContent),
      );
    expect(lines).toEqual([
      ['Air cardClasses 25, 60', 'Not recorded', 'On from 1.1.8'],
      ['Air cardClass 25, only TW', 'On in every version', 'Off'],
    ]);
  });

  it('speaks Thai', async () => {
    window.localStorage.setItem('tmt.locale', 'th');
    open('&view=server');
    expect(await screen.findByRole('cell', { name: 'เปิดตั้งแต่ 1.1.8' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'เปิดทุกเวอร์ชัน' })).toBeInTheDocument();
  });

  it('keeps the views of a model without classes', async () => {
    openUrl('/catalog/7?tab=history');
    mockApi({ 'GET /catalog/history': history });
    renderWithProviders(<HistoryTab model={makeModel({ classes: [] })} />);
    expect(await views()).toHaveLength(4);
    expect(screen.queryByRole('button', { name: /Filter/ })).not.toBeInTheDocument();
  });
});
