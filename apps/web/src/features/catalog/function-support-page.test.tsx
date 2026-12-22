import { describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { CatalogFunctionMatrixDTO, CatalogMatrixModelDTO } from '@tmt/shared';
import { mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { FunctionSupportPage } from './function-support-page';
import { makeFunction } from './test-fixtures';

const functions = [
  makeFunction(1, 'Eco', { nameTh: 'โหมดประหยัด' }),
  makeFunction(2, 'Sleep'),
  makeFunction(3, 'Swing', { groupName: 'Air flow', groupOrder: 2 }),
];

const cls = (id: number, size: number, swIndoor: string | null) => ({
  id,
  size,
  code: `ACU${size}X`,
  marketStatus: null,
  retiredAt: null,
  currentSet: swIndoor
    ? { swIndoor, swOutdoor: '', eepromIndoor: '', eepromOutdoor: '', label: 'final' }
    : null,
});

const models = [
  {
    id: 7,
    code: 'ACU**X',
    markets: ['TH'],
    marketStatus: 'current',
    classes: [cls(1, 25, 'SW-4121'), cls(2, 35, null)],
    specs: [
      { functionId: 1, controlPath: 'app', value: 'read_write' },
      { functionId: 1, controlPath: 'remote', value: 'read_only' },
    ],
  },
  {
    id: 8,
    code: 'ACK**D',
    markets: ['VN'],
    marketStatus: 'current',
    classes: [],
    specs: [],
  },
] as unknown as CatalogMatrixModelDTO[];

const matrix: CatalogFunctionMatrixDTO = { functions, models };

function open(query = '') {
  openUrl(`/catalog/functions${query}`);
  const { calls } = mockApi({ 'GET /catalog/function-matrix': matrix });
  const view = renderWithProviders(<FunctionSupportPage />);
  return { calls, ...view };
}

const table = () => screen.findByRole('grid');
const cell = (name: string) => screen.getByRole('button', { name });

describe('page "Function support"', () => {
  it('shows every model by function for one control path, with the key in words', async () => {
    const { user } = open();
    await table();
    expect(cell('ACU**X, Eco via app: Read/Write')).toBeInTheDocument();
    expect(cell('ACK**D, Sleep via app: Spec not known')).toBeInTheDocument();
    const key = within(screen.getByRole('list', { name: 'Key' }));
    for (const text of ['Read/Write', 'Read only', 'Not supported', 'Spec not known'])
      expect(key.getByText(text)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Via remote' }));
    await waitFor(() => expect(urlParams().path).toBe('remote'));
  });

  it('takes its filters from the address and says what the ID filter found', async () => {
    open('?market=TH&ids=4121&group=Comfort&path=remote');
    await table();
    expect(cell('ACU**X, Eco via remote: Read only')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'ACK**D' })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Swing' })).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Where it was found' })).toBeInTheDocument();
    expect(screen.getByText('1 of 2 models are sold in TH.')).toBeInTheDocument();
    expect(screen.getByText('1 class in 1 model uses 4121.')).toBeInTheDocument();
    expect(
      screen.getByText('1 class has no IDs recorded, so this filter cannot find it.'),
    ).toBeInTheDocument();
    expect(screen.getByText('1 of 2 classes')).toBeInTheDocument();
    expect(screen.getByText(/^Each value is about all classes of the model/)).toBeInTheDocument();
  });

  it('searches functions, and offers to clear filters that match nothing', async () => {
    const { user } = open('?fq=zzz');
    await screen.findByText('No functions match');
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    await table();
    await waitFor(() => expect(urlParams().fq).toBeUndefined());
  });

  it('is one Tab stop, moves with the arrows, and Esc gives the focus back to the cell', async () => {
    const { user } = open();
    await table();
    const stops = () => screen.getByRole('grid').querySelectorAll('[tabindex="0"]');
    expect(stops()).toHaveLength(1);
    const first = cell('ACU**X, Eco via app: Read/Write');
    expect(stops()[0]).toBe(first);
    first.focus();
    await user.keyboard('{ArrowRight}{ArrowDown}');
    const next = cell('ACK**D, Sleep via app: Spec not known');
    expect(next).toHaveFocus();
    expect(stops()).toHaveLength(1);
    await user.keyboard('{Home}');
    expect(screen.getByRole('link', { name: 'ACK**D' })).toHaveFocus();
    await user.keyboard('{End}{Control>}{Home}{/Control}');
    expect(screen.getByRole('link', { name: 'ACU**X' })).toHaveFocus();
    await user.keyboard('{ArrowRight}{Enter}');
    const panel = within(await screen.findByRole('dialog'));
    expect(panel.getByText('Spec via app')).toBeInTheDocument();
    expect(panel.getByText('Spec via remote')).toBeInTheDocument();
    expect(panel.getByText('Read only')).toBeInTheDocument();
    expect(panel.getByRole('link', { name: 'Open on the ACU**X page' })).toHaveAttribute(
      'href',
      '/catalog/7',
    );
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(first).toHaveFocus());
  });

  it('keeps the focused cell clear of a header row that long names made tall', async () => {
    const { user } = open();
    const grid = await table();
    const head = grid.querySelector('thead')!;
    Object.defineProperty(head, 'offsetHeight', { value: 180 });
    cell('ACU**X, Eco via app: Read/Write').focus();
    await user.keyboard('{ArrowDown}');
    expect(grid.parentElement!.style.scrollPaddingTop).toBe('180px');
    // A long name gets room of its own instead of one narrow column of letters.
    expect(within(head).getByText('Eco').parentElement).toHaveClass('w-max', 'max-w-28');
    expect(within(head).getByText('Comfort')).toHaveClass('w-max');
  });

  it('moves the panel to another cell with one press', async () => {
    const { user } = open();
    await table();
    await user.click(cell('ACU**X, Eco via app: Read/Write'));
    await screen.findByRole('dialog');
    await user.click(cell('ACK**D, Sleep via app: Spec not known'));
    const heading = await within(screen.getByRole('dialog')).findByRole('heading');
    expect(heading).toHaveTextContent('ACK**D Sleep');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(cell('ACK**D, Sleep via app: Spec not known')).toHaveFocus());
  });

  it('says when there is no function yet', async () => {
    openUrl('/catalog/functions');
    mockApi({ 'GET /catalog/function-matrix': { functions: [], models } });
    renderWithProviders(<FunctionSupportPage />);
    expect(await screen.findByText('No functions yet')).toBeInTheDocument();
  });
});
