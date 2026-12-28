import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { CatalogFunctionMatrixDTO, CatalogMatrixModelDTO } from '@tmt/shared';
import { followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { FunctionSupportPage } from './function-support-page';
import { editorAuth, makeFunction, makeModel, makeSupport, makeVersion } from './test-fixtures';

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

/** The page reads the server features too; `matrix-server.test.tsx` has tests with some. */
const noServer = {
  'GET /catalog/server-support': { features: [], models: [] },
  'GET /app-versions': [],
};

function open(query = '') {
  openUrl(`/catalog/functions${query}`);
  const { calls } = mockApi({ ...noServer, 'GET /catalog/function-matrix': matrix });
  const view = renderWithProviders(<FunctionSupportPage />);
  return { calls, ...view };
}

const table = () => screen.findByRole('grid');
const cell = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  // jsdom has no layout; without a height the table draws no rows.
  jest.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(600);
  window.history.replaceState(null, '');
});

const heading = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}: `) });
const menu = async () => within(await screen.findByRole('dialog'));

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
    expect(screen.queryByRole('columnheader', { name: /^Swing/ })).not.toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Where it was found' })).toBeInTheDocument();
    expect(screen.getByText('1 of 2 models are sold in TH.')).toBeInTheDocument();
    expect(screen.getByText('1 class in 1 model uses 4121.')).toBeInTheDocument();
    expect(
      screen.getByText('1 class has no IDs recorded, so this filter cannot find it.'),
    ).toBeInTheDocument();
    // One line in the cell, everything for screen readers.
    expect(screen.getByText('Class 25: SW indoor SW-4121; 1 of 2 classes')).toBeInTheDocument();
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
    act(() => first.focus());
    await user.keyboard('{ArrowRight}{ArrowDown}');
    const next = cell('ACK**D, Sleep via app: Spec not known');
    expect(next).toHaveFocus();
    expect(stops()).toHaveLength(1);
    await user.keyboard('{Home}');
    expect(screen.getByRole('checkbox', { name: 'Select ACK**D' })).toHaveFocus();
    // The headings are the first row of the same grid.
    await user.keyboard('{End}{Control>}{Home}{/Control}{ArrowRight}');
    expect(screen.getByRole('button', { name: /^Model/ })).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(heading('Eco')).toHaveFocus();
    expect(stops()).toHaveLength(1);
    await user.keyboard('{ArrowDown}{Enter}');
    const panel = within(await screen.findByRole('dialog'));
    expect(panel.getByText('Spec via app')).toBeInTheDocument();
    expect(panel.getByText('Spec via remote')).toBeInTheDocument();
    expect(panel.getByText('Read only')).toBeInTheDocument();
    expect(panel.getByRole('link', { name: 'Open on the ACU**X page' })).toHaveAttribute(
      'href',
      '/catalog/7?function=1',
    );
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(first).toHaveFocus());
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
    mockApi({ ...noServer, 'GET /catalog/function-matrix': { functions: [], models } });
    renderWithProviders(<FunctionSupportPage />);
    expect(await screen.findByText('No functions yet')).toBeInTheDocument();
  });

  it('shows only some values from the menu of a heading, with counts, and says so in a chip', async () => {
    const { user } = open();
    await table();
    expect(heading('Eco')).toHaveAccessibleName('Eco: 1 of 2 models have it');
    await user.click(heading('Eco'));
    const group = within((await menu()).getByRole('group', { name: 'Show only' }));
    expect(group.getAllByRole('checkbox')).toHaveLength(4);
    await user.click(group.getByRole('checkbox', { name: 'Not supported' }));
    // Nothing fits: the heading and its menu stay, so that another value can be ticked.
    await waitFor(() => expect(urlParams().values).toBe('1.app.not_supported'));
  });

  it('names function, control path and values in a chip that can be removed', async () => {
    const { user } = open('?values=1.app.not_supported.unknown&group=Air flow');
    await table();
    // The column is outside the group, the filter still shows.
    expect(screen.queryByRole('columnheader', { name: /^Eco/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change filter Eco via app' })).toHaveTextContent(
      'Eco via app: Not supported, Spec not known',
    );
    expect(screen.queryByRole('link', { name: 'ACU**X' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'ACK**D' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove filter Eco via app' }));
    await waitFor(() => expect(urlParams()).toEqual({ group: 'Air flow' }));
  });

  it('leaves the own filter out of the counts of a function', async () => {
    open('?values=1.app.unknown');
    await table();
    expect(heading('Eco')).toHaveAccessibleName('Eco: 1 of 2 models have it, filtered');
    expect(heading('Sleep')).toHaveAccessibleName('Sleep: 0 of 1 model have it');
  });

  it('keeps the headings when no model fits, and clears all of it', async () => {
    const { user } = open('?values=1.app.not_supported&sort=1.app.desc');
    await screen.findByText('No models match');
    expect(heading('Eco')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    await waitFor(() => expect(urlParams()).toEqual({}));
  });

  it('ignores a filter and an order of a function that is not there', async () => {
    open('?values=99.app.read_write&sort=99.app.asc');
    await table();
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /^Remove filter/ })).not.toBeInTheDocument();
  });

  it('orders the models by a value and says it on the heading', async () => {
    const first = open('?sort=1.app.desc');
    await table();
    expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual(['ACK**D', 'ACU**X']);
    expect(screen.getByRole('columnheader', { name: /^Eco/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    expect(
      screen.getByRole('button', { name: 'Change filter Sorted by Eco via app' }),
    ).toHaveTextContent('Spec not known first');
    first.unmount();
    const { user } = open();
    await table();
    await user.click(heading('Eco'));
    await user.click((await menu()).getByRole('button', { name: 'Read/Write first' }));
    await waitFor(() => expect(urlParams().sort).toBe('1.app.asc'));
  });

  it('pins a function next to the model, remembers it, and unpins the model', async () => {
    const first = open();
    await table();
    const { user } = first;
    await user.click(heading('Swing'));
    await user.click((await menu()).getByRole('button', { name: 'Pin' }));
    const names = () =>
      screen.getAllByRole('columnheader').map((th) => th.textContent?.replace(/\d.*/, '').trim());
    expect(names().slice(0, 4)).toEqual(['ModelModels that have it', 'Pinned', 'Comfort', 'Swing']);
    await waitFor(() => expect(heading('Swing')).toHaveFocus());
    await user.click(screen.getByRole('button', { name: /^Model/ }));
    await user.click((await menu()).getByRole('button', { name: 'Unpin' }));
    expect(screen.getByRole('columnheader', { name: /Model/ })).not.toHaveAttribute('data-pin');
    first.unmount();
    open();
    await table();
    expect(screen.getByRole('columnheader', { name: /^Swing/ })).toHaveStyle({ left: '0px' });
  });

  it('hides and shows columns, one or a whole group, and has two row heights', async () => {
    const { user } = open();
    await table();
    await user.click(screen.getByRole('button', { name: 'View' }));
    const view = await menu();
    await user.click(view.getByRole('checkbox', { name: 'Show all of Comfort' }));
    expect(screen.queryByRole('columnheader', { name: /^Eco/, hidden: true })).toBeNull();
    await user.click(view.getByRole('button', { name: 'Expand Comfort' }));
    await user.click(view.getByRole('checkbox', { name: 'Sleep' }));
    expect(view.getByText('2 of 3 functions shown')).toBeInTheDocument();
    const row = () => screen.getAllByRole('row', { hidden: true })[2]!;
    expect(row()).toHaveStyle({ height: '34px' });
    await user.click(view.getByRole('radio', { name: 'Comfortable' }));
    expect(row()).toHaveStyle({ height: '50px' });
    await user.click(view.getByRole('button', { name: 'Reset to default' }));
    expect(row()).toHaveStyle({ height: '34px' });
    expect(screen.getByRole('button', { name: /^Eco: /, hidden: true })).toBeInTheDocument();
  });

  it('shows only one group from the View menu, and all of them again', async () => {
    const { user, rerender } = open();
    await table();
    await user.click(screen.getByRole('button', { name: 'View' }));
    await user.click((await menu()).getByRole('button', { name: 'Only Air flow' }));
    await waitFor(() => expect(urlParams().group).toBe('Air flow'));
    followUrl();
    rerender(<FunctionSupportPage />);
    await user.click((await menu()).getByRole('button', { name: 'All groups' }));
    await waitFor(() => expect(urlParams().group).toBeUndefined());
  });

  it('says when the columns that match are all hidden', async () => {
    localStorage.setItem('tmt:matrixHiddenColumns', '["1"]');
    const { user } = open('?fq=eco');
    await user.click(await screen.findByRole('button', { name: 'Show these columns' }));
    await table();
    expect(heading('Eco')).toBeInTheDocument();
  });

  it('keeps the focus when the last column is hidden from its heading', async () => {
    const { user } = open('?fq=eco');
    await table();
    await user.click(heading('Eco'));
    await user.click((await menu()).getByRole('button', { name: 'Hide this column' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Show these columns' })).toHaveFocus(),
    );
  });

  it('takes no longer search than its Excel export does', async () => {
    open();
    await table();
    for (const name of ['Find a model', 'Find a function'])
      expect(screen.getByRole('textbox', { name })).toHaveAttribute('maxlength', '200');
  });

  describe('with many models', () => {
    const many: CatalogFunctionMatrixDTO = {
      functions,
      models: Array.from({ length: 300 }, (_, i) => ({
        ...models[1]!,
        id: i + 1,
        code: `ACU${String(i + 1).padStart(3, '0')}**X`,
      })),
    };
    const openMany = ({ back = false } = {}) => {
      // Back keeps the state that the page left in the history entry.
      if (!back) openUrl('/catalog/functions');
      mockApi({ ...noServer, 'GET /catalog/function-matrix': many });
      return renderWithProviders(<FunctionSupportPage />);
    };
    const link = (n: string) => screen.queryByRole('link', { name: `ACU${n}**X` });

    it('draws only the rows near the view, and says how many there are', async () => {
      openMany();
      expect(await table()).toHaveAttribute('aria-rowcount', '302');
      expect(screen.getAllByRole('link').length).toBeLessThan(40);
      expect(link('001')!.closest('tr')).toHaveAttribute('aria-rowindex', '3');
      expect(link('300')).not.toBeInTheDocument();
    });

    it('moves the focus to rows that are not drawn yet', async () => {
      const { user } = openMany();
      await table();
      act(() => link('001')!.focus());
      await user.keyboard('{Control>}{End}{/Control}');
      expect(cell('ACU300**X, Swing via app: Spec not known')).toHaveFocus();
      await user.keyboard('{Home}{PageUp}');
      expect(document.activeElement).toHaveAccessibleName(/^Select ACU28\d\*\*X$/);
      expect(screen.getByRole('grid').querySelectorAll('[tabindex="0"]')).toHaveLength(1);
      await user.keyboard('{Control>}{Home}{/Control}{ArrowDown}{PageDown}');
      expect(document.activeElement).toHaveAccessibleName(/^Select ACU01\d\*\*X$/);
    });

    it('moves a page of the taller rows in Comfortable', async () => {
      localStorage.setItem('tmt:matrixDensity', 'comfortable');
      const { user } = openMany();
      await table();
      act(() => link('001')!.focus());
      // 600 px less the headings holds ten rows; one of them stays in view.
      await user.keyboard('{PageDown}');
      expect(link('010')).toHaveFocus();
    });

    it('gives the focus back to the cell when a page change left it on the landmark', async () => {
      const first = openMany();
      await table();
      const model = link('002')!;
      model.addEventListener('click', (e) => e.preventDefault());
      await first.user.click(model);
      first.unmount();
      const main = document.body.appendChild(document.createElement('main'));
      main.tabIndex = -1;
      main.focus();
      mockApi({ ...noServer, 'GET /catalog/function-matrix': many });
      renderWithProviders(<FunctionSupportPage />, { container: main });
      await table();
      expect(link('002')).toHaveFocus();
    });

    it('closes the panel when its cell scrolls out of view', async () => {
      const { user } = openMany();
      const box = (await table()).parentElement!;
      const pressed = cell('ACU004**X, Sleep via app: Spec not known');
      await user.click(pressed);
      await menu();
      const at = (left: number) =>
        jest
          .spyOn(pressed, 'getBoundingClientRect')
          .mockReturnValue(new DOMRect(left, 200, 80, 30));
      jest.spyOn(box, 'clientWidth', 'get').mockReturnValue(900);
      jest.spyOn(box, 'clientHeight', 'get').mockReturnValue(600);
      at(150);
      fireEvent.scroll(box);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      at(90);
      fireEvent.scroll(box);
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(pressed).toHaveFocus();
    });

    it('returns to the cell and the scroll position after a link and Back', async () => {
      const first = openMany();
      const box = (await table()).parentElement!;
      await first.user.click(cell('ACU004**X, Sleep via app: Spec not known'));
      box.scrollTop = 90;
      box.scrollLeft = 40;
      const away = (await menu()).getByRole('link');
      away.addEventListener('click', (e) => e.preventDefault());
      await first.user.click(away);
      first.unmount();
      openMany({ back: true });
      const again = (await table()).parentElement!;
      expect(again.scrollTop).toBe(90);
      expect(again.scrollLeft).toBe(40);
      expect(cell('ACU004**X, Sleep via app: Spec not known')).toHaveFocus();
    });
  });
});

describe('Set app support of the ticked models', () => {
  const at = '2026-12-01T00:00:00.000Z';
  const next = makeVersion(8, '1.1.8', { targetOn: '2027-01-20' });
  const list = [
    makeModel({ id: 7, code: 'ACU**X' }),
    makeModel({ id: 8, code: 'ACK**D', appSupport: makeSupport('not_planned', null, at) }),
  ];
  const tick = (id: string) => screen.getByRole('checkbox', { name: `Select ${id}` });

  function openAs(editor: boolean) {
    openUrl('/catalog/functions');
    const api = mockApi({
      ...noServer,
      'GET /catalog/function-matrix': matrix,
      'GET /catalog/models': list,
      'GET /app-versions': [next],
      'PUT /catalog/app-support': [],
    });
    return {
      ...api,
      ...renderWithProviders(<FunctionSupportPage />, editor ? { auth: editorAuth() } : {}),
    };
  }

  beforeEach(() => window.sessionStorage.clear());

  it('is not there for people who only read', async () => {
    const { user } = openAs(false);
    await table();
    await user.click(tick('ACU**X'));
    expect(screen.getByRole('region', { name: 'Selected rows' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Set app support' })).not.toBeInTheDocument();
  });

  it('reads the models when it opens, and sends hidden ones and their updatedAt too', async () => {
    const { user, find, rerender } = openAs(true);
    await table();
    await user.click(tick('ACU**X'));
    await user.click(tick('ACK**D'));
    // A filter hides one of them; it stays ticked.
    openUrl('/catalog/functions?market=TH');
    rerender(<FunctionSupportPage />);
    expect(await screen.findByText(/1 not shown/)).toBeInTheDocument();
    expect(find('GET', '/catalog/models')).toHaveLength(0);

    const button = screen.getByRole('button', { name: 'Set app support' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    const field = await screen.findByRole('combobox', { name: 'New plan' });
    expect(find('GET', '/catalog/models')).toHaveLength(1);
    await waitFor(() => expect(field).toBeEnabled());
    await user.click(field);
    await user.click(await screen.findByRole('option', { name: 'Planned for 1.1.8' }));
    await user.type(screen.getByRole('textbox', { name: 'Reason' }), 'Agreed.');
    await user.click(screen.getByRole('button', { name: 'Save 2 changes' }));
    await waitFor(() =>
      expect(screen.queryByRole('combobox', { name: 'New plan' })).not.toBeInTheDocument(),
    );
    expect(find('PUT', '/catalog/app-support').map((c) => c.body)).toEqual([
      {
        models: [
          { modelId: 7, updatedAt: null },
          { modelId: 8, updatedAt: at },
        ],
        status: 'planned',
        versionId: 8,
        reason: 'Agreed.',
      },
    ]);
  });
});
