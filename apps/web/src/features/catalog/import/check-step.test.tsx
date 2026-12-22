import { beforeEach, describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { freezeToday } from '../test-fixtures';
import {
  confirmButton,
  CONFIRM,
  FIELDS,
  fileModel,
  ids,
  makeFile,
  makeState,
  openImport,
  PREVIEW,
  putSet,
  ready,
  RO,
  RW,
  sent,
  storedClass,
  storedModel,
  upload,
} from './test-utils';

const lastSent = (api: ReturnType<typeof openImport>['api']) =>
  sent(api.find('POST', PREVIEW).at(-1));
const pick = async (user: UserEvent, name: string, option: string) => {
  await user.click(await screen.findByRole('combobox', { name }));
  await user.click(await screen.findByRole('option', { name: option }));
};
const row = (code: string) => screen.getByTestId(`assign-${code}`);
const region = (name: string) => screen.getByRole('region', { name });

beforeEach(() => void freezeToday());

describe('first import: one class for each model', () => {
  const model = (code: string, n: number | null) =>
    fileModel(code, {
      fields: FIELDS,
      ids: n === null ? {} : { swIndoor: `SW-${n}`, eepromIndoor: `EE-${n}` },
      marks: { Cool: [RW, RW] },
    });
  const files = {
    'spec.xlsx': makeFile([
      model('ACU**X', 4210),
      model('ACN**F', 4310),
      model('ACR**R', 4410),
      model('ACK**D', null),
    ]),
  };
  const open = () => openImport(makeState(), files);

  it('fills one class into the ticked models, and leaves the IDs of another out', async () => {
    const { api, user } = open();
    await upload(user);
    expect(
      await screen.findByText(/The file does not say which class its IDs belong to/),
    ).toBeInTheDocument();
    expect(screen.getByText('0 of 3 chosen, 3 still open')).toBeInTheDocument();
    expect(within(row('ACK**D')).getByText('No IDs in the file')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Tick ACU**X' }));
    await user.click(screen.getByRole('checkbox', { name: 'Tick ACN**F' }));
    const bar = region('Ticked models');
    expect(within(bar).getByText('2 models ticked')).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'Fill in' })).toBeDisabled();
    // What a search hides stays ticked, and the bar says so.
    await user.type(screen.getByRole('textbox', { name: 'Search model…' }), 'acu');
    expect(within(bar).getByText('2 models ticked (1 not shown)')).toBeInTheDocument();
    await user.clear(screen.getByRole('textbox', { name: 'Search model…' }));
    await pick(user, 'Class for all of them', 'Class 25');
    await user.click(within(bar).getByRole('button', { name: 'Fill in' }));
    expect(within(row('ACU**X')).getByText('Class chosen')).toBeInTheDocument();
    expect(await screen.findByText('2 of 3 chosen, 1 still open')).toBeInTheDocument();
    await user.click(within(bar).getByRole('button', { name: 'Clear' }));
    expect(screen.getByRole('checkbox', { name: 'Tick all shown models' })).toHaveFocus();

    await pick(user, 'Class of ACR**R', 'Leave the IDs out');
    expect(within(row('ACR**R')).getByText('IDs left out')).toBeInTheDocument();
    await ready();
    expect(lastSent(api).ids).toEqual([
      { code: 'ACU**X', size: 25, action: 'fill' },
      { code: 'ACN**F', size: 25, action: 'fill' },
      { code: 'ACR**R', action: 'leave_out' },
    ]);
  });

  it('keeps a row in "Still open" until the view is chosen again', async () => {
    const { user } = open();
    await upload(user);
    await user.click(await screen.findByRole('button', { name: /Still open 3/ }));
    expect(screen.queryByTestId('assign-ACK**D')).not.toBeInTheDocument();
    await pick(user, 'Class of ACU**X', 'Class 35');
    expect(await screen.findByRole('button', { name: /Still open 2/ })).toBeInTheDocument();
    expect(row('ACU**X')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Chosen 1/ }));
    expect(row('ACU**X')).toBeInTheDocument();
    expect(screen.queryByTestId('assign-ACN**F')).not.toBeInTheDocument();
  });

  it('sets the label for all, and a new class size only with the import', async () => {
    const { api, user } = open();
    await upload(user);
    await user.click(
      within(await screen.findByRole('radiogroup', { name: 'Label for all' })).getByRole('radio', {
        name: 'Develop',
      }),
    );
    await user.click(screen.getByRole('button', { name: /Class that is not in the list/ }));
    await user.type(screen.getByLabelText('New class (size)'), '42{Enter}');
    await pick(user, 'Class of ACU**X', 'Class 42 (new in the list)');
    await waitFor(() =>
      expect(lastSent(api).ids).toEqual([
        { code: 'ACU**X', size: 42, addSize: true, action: 'fill', label: 'develop' },
      ]),
    );
    expect(api.find('POST', '/catalog/sizes')).toHaveLength(0);
    expect(await screen.findByText(/class 42 is not in the class list. You chose/)).toBeVisible();
    expect(within(row('ACU**X')).getByText('Class chosen')).toBeInTheDocument();
    // Taken back: the row does not say any more that the IDs go to a class.
    await user.click(screen.getByRole('button', { name: 'Undo: ACU**X' }));
    expect(await screen.findByRole('button', { name: 'Add class 42: ACU**X' })).toHaveFocus();
    expect(within(row('ACU**X')).getByText('IDs left out')).toBeInTheDocument();
  });
});

describe('questions about columns and models', () => {
  it('offers Add, Same as and Ignore for a column it does not know', async () => {
    const state = makeState(storedModel('ACU**X', { id: 7 }));
    const file = makeFile([
      fileModel('ACU**X', { fields: FIELDS, marks: { Cool: [RW, RW], Turbo: [RW], GPS: [RO] } }),
    ]);
    const { api, user } = openImport(state, { 'spec.xlsx': file });
    await upload(user);
    const card = await screen.findByRole('region', { name: 'New function columns' });
    const choice = (name: string, option: string) =>
      user.click(
        within(within(card).getByRole('radiogroup', { name: `What to do with ${name}` })).getByRole(
          'radio',
          { name: option },
        ),
      );
    await choice('Turbo', 'Same as');
    // GPS keeps its suggestion; Turbo waits for the function.
    expect(within(card).getByText('1 of 2 chosen')).toBeInTheDocument();
    expect(confirmButton()).toBeDisabled();
    await user.click(within(card).getByRole('combobox', { name: 'Same function as Turbo' }));
    // Cool is a column of the file already.
    expect(screen.queryByRole('option', { name: /Cool/ })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('option', { name: /Dry/ }));
    await choice('GPS', 'Ignore');
    await ready();
    expect(lastSent(api).headers).toEqual([
      { headerKey: expect.stringMatching(/turbo/i), action: 'same_as', functionId: 2 },
      { headerKey: expect.stringMatching(/gps/i), action: 'ignore' },
    ]);
    await choice('GPS', 'Add');
    await ready();
    expect(within(region('Changes')).getByText('GPS in Special mode')).toBeInTheDocument();
  });

  it('folds the preselected columns of a long list, and never one that is open', async () => {
    const names = Array.from({ length: 12 }, (_, i) => `Extra ${i + 1}`);
    const marks = Object.fromEntries(names.slice(0, 11).map((name) => [name, [RW] as const]));
    // The last column has no mark: it is set to Ignore.
    const file = makeFile([fileModel('ACU**X', { fields: FIELDS, marks })], names);
    const { user } = openImport(makeState(storedModel('ACU**X', { id: 7 })), { 'spec.xlsx': file });
    await upload(user);
    const card = await screen.findByRole('region', { name: 'New function columns' });
    const rows = () => within(card).getAllByRole('listitem').length;
    expect(rows()).toBe(6);
    expect(card).toHaveTextContent('Not shown: 5 set to Add, 1 set to Ignore.');
    await user.click(within(card).getByRole('button', { name: 'Show all 12 columns' }));
    expect(rows()).toBe(12);
    const extra9 = within(card).getByRole('listitem', { name: 'Extra 9' });
    await user.click(within(extra9).getByRole('radio', { name: 'Same as' }));
    await user.click(within(card).getByRole('button', { name: 'Show fewer' }));
    // The six first ones, and the one that waits for its function.
    expect(rows()).toBe(7);
    expect(extra9).toBeInTheDocument();
    expect(confirmButton()).toBeDisabled();
  });

  it('says why "Same as" has nothing to offer when every function has a column', async () => {
    const file = makeFile([
      fileModel('ACU**X', {
        fields: FIELDS,
        marks: { Cool: [RW], Dry: [RW], Eco: [RW], Turbo: [RW] },
      }),
    ]);
    const { user } = openImport(makeState(storedModel('ACU**X', { id: 7 })), { 'spec.xlsx': file });
    await upload(user);
    const turbo = await screen.findByRole('listitem', { name: 'Turbo' });
    await user.click(within(turbo).getByRole('radio', { name: 'Same as' }));
    await user.click(within(turbo).getByRole('combobox', { name: 'Same function as Turbo' }));
    expect(await screen.findByText(/No function is left/)).toBeInTheDocument();
  });

  it('asks whether a missing model has a new code', async () => {
    const state = makeState(storedModel('ACU**X', { id: 7 }), storedModel('ACN**F', { id: 8 }));
    const file = makeFile([
      fileModel('ACU**X', { fields: FIELDS }),
      fileModel('ACN**G', { fields: FIELDS }),
    ]);
    const { api, user } = openImport(state, { 'spec.xlsx': file });
    await upload(user);
    const card = await screen.findByRole('region', { name: 'Models that are not in the file' });
    expect(confirmButton()).toBeDisabled();
    await user.click(within(card).getByRole('radio', { name: 'Same model, new code' }));
    expect(confirmButton()).toBeDisabled();
    await pick(user, 'New code of ACN**F', 'ACN**G');
    await ready();
    expect(lastSent(api).missing).toEqual([{ modelId: 8, action: 'rename', code: 'ACN**G' }]);
    await user.click(within(card).getByRole('radio', { name: 'Two models' }));
    await ready();
    expect(lastSent(api).missing).toEqual([{ modelId: 8, action: 'keep' }]);
  });
});

describe('warnings and changes', () => {
  const specs = [
    {
      functionId: 3,
      controlPath: 'app' as const,
      value: 'read_only' as const,
      workbookValue: 'read_only' as const,
      source: 'workbook' as const,
    },
  ];

  it('keeps a value whose cell is blank unless the person clears it, and takes that back', async () => {
    const state = makeState(storedModel('ACU**X', { id: 7, specs }));
    const file = makeFile([
      fileModel('ACU**X', { fields: FIELDS, marks: { Eco: ['unknown', RW] } }),
    ]);
    const { api, user } = openImport(state, { 'spec.xlsx': file });
    await upload(user);
    const card = await screen.findByRole('region', { name: 'Warnings' });
    expect(card).toHaveTextContent('1, they do not stop the import');
    expect(card).toHaveTextContent('ACU**X: Eco via app: blank in the file. Read only is kept.');
    await ready();
    const clear = within(card).getByRole('button', { name: 'Set to not known: ACU**X Eco' });
    await user.click(clear);
    await waitFor(() =>
      expect(lastSent(api).clearCells).toEqual([
        { code: 'ACU**X', functionId: 3, controlPath: 'app' },
      ]),
    );
    const undo = await within(region('Warnings')).findByRole('button', { name: /^Undo/ });
    // The same button, so the keyboard stays where it was.
    expect(undo).toBe(document.activeElement);
    await user.click(undo);
    await waitFor(() => expect(lastSent(api).clearCells).toBeUndefined());
  });

  it('gives the class of an ID without a question under "Change class"', async () => {
    const cls = storedClass('ACU**X', 35, { isReference: true });
    const state = makeState(storedModel('ACU**X', { id: 7, classes: [cls] }));
    const file = makeFile([
      fileModel('ACU**X', { fields: FIELDS, ids: { swIndoor: 'SW-1', eepromIndoor: 'EE-1' } }),
    ]);
    const { api, user } = openImport(state, { 'spec.xlsx': file });
    await upload(user);
    await ready();
    expect(screen.getByText('Class 35 (reference)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Change class: ACU**X' }));
    const dialog = await screen.findByRole('dialog', { name: 'IDs of ACU**X' });
    await user.click(within(dialog).getByRole('combobox', { name: 'Class of ACU**X' }));
    await user.click(await screen.findByRole('option', { name: 'Class 25' }));
    expect(lastSent(api)).toEqual({});
    await user.click(within(dialog).getByRole('button', { name: 'Use this choice' }));
    await waitFor(() =>
      expect(lastSent(api).ids).toEqual([{ code: 'ACU**X', size: 25, action: 'fill' }]),
    );
    expect(await screen.findByText('Class 25 (reference)')).toBeInTheDocument();
    await ready();
    await user.click(confirmButton());
    await screen.findByRole('heading', { name: 'Import finished' });
    expect(api.find('POST', CONFIRM)).toHaveLength(1);
  });

  it('shows the changes by kind', async () => {
    const cls = storedClass('ACU**X', 35, { isReference: true });
    const state = makeState(
      storedModel('ACU**X', { id: 7, classes: [cls], specs, marketStatus: 'new' }),
    );
    putSet(state, cls, ids('SW-1', 'EE-1'));
    const file = makeFile([
      fileModel('ACU**X', { fields: FIELDS, marks: { Eco: [RW, RW] } }),
      fileModel('ACN**F', { fields: FIELDS }),
    ]);
    const { user } = openImport(state, { 'spec.xlsx': file });
    await upload(user);
    const card = await screen.findByRole('region', { name: 'Changes' });
    expect(within(card).getAllByRole('row')).toHaveLength(5);
    await user.click(within(card).getByRole('button', { name: /Market status 1/ }));
    expect(within(card).getAllByRole('row')).toHaveLength(2);
    expect(within(card).getByText('New')).toBeInTheDocument();
    expect(within(card).getByText('Current')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /ACU\*\*X/ })).toHaveAttribute(
      'target',
      '_blank',
    );
  });
});
