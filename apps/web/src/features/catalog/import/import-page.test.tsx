import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { CatalogImportState, CatalogWorkbook } from '@tmt/shared';
import { apiError, mockApi, openUrl, type ApiCall } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { mockRouter } from '@/test/mocks/next-navigation';
import { mockNavigation } from '@/test/navigation';
import { renderWithProviders } from '@/test/render';
import { freezeToday } from '../test-fixtures';
import { CatalogImportPage } from './import-page';
import {
  CONFIRM,
  confirmButton,
  FIELDS,
  fileModel,
  ids,
  makeFile,
  makeState,
  NO,
  openImport,
  PREVIEW,
  putSet,
  ready,
  RW,
  sent,
  storedClass,
  storedModel,
  upload,
} from './test-utils';

/** ACU**X has the reference class 35 with SW-4190; the file can say something else. */
function laterState(): CatalogImportState {
  const cls = storedClass('ACU**X', 35, { isReference: true });
  const model = storedModel('ACU**X', { id: 7, refNo: 'FAM-07', classes: [cls] });
  const state = makeState(model);
  putSet(state, cls, ids('SW-4190', 'EE-2380', 'SW-4211', 'EE-2411'), 'develop', '2026-12-01');
  return state;
}
const laterFile = (swIndoor = 'SW-4191'): CatalogWorkbook =>
  makeFile([
    fileModel('ACU**X', {
      fields: FIELDS,
      ids: { swIndoor, eepromIndoor: 'EE-2380' },
      marks: { Cool: [RW, RW], Eco: [NO, RW] },
    }),
  ]);

const FILES: Record<string, CatalogWorkbook> = {
  'spec.xlsx': laterFile(),
  'spec-2.xlsx': laterFile('SW-4192'),
};

const open = (state = laterState(), files = FILES, extra: Record<string, unknown> = {}) =>
  openImport(state, files, extra);
const keepChoice = () => screen.findByRole('radio', { name: /Keep SW-4190/ });

describe('import of the spec workbook', () => {
  beforeEach(() => void freezeToday());
  afterEach(() => {
    setCurrentLocale('en');
    jest.useRealTimers();
  });

  it('gives people who only read no upload', () => {
    openUrl('/catalog/import');
    mockApi({});
    renderWithProviders(<CatalogImportPage />);
    expect(screen.getByText('Only leads and managers can import')).toBeInTheDocument();
    expect(screen.queryByLabelText('Workbook to import')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Past imports' })).toHaveAttribute(
      'href',
      '/catalog/imports',
    );
  });

  it('goes from the file over the question to what was imported, and saves nothing before Confirm', async () => {
    const { api, user } = open();
    await upload(user);
    const keep = await keepChoice();
    expect(screen.getByText('Nothing is saved yet')).toBeInTheDocument();
    // Also before the question is answered: its own change is not in this list.
    expect(screen.getByRole('region', { name: 'Other changes' })).toBeInTheDocument();
    expect(screen.getByText('0 of 1 chosen, 1 still open')).toBeInTheDocument();
    expect(confirmButton()).toBeDisabled();

    await user.click(keep);
    await ready();
    expect(api.find('POST', CONFIRM)).toHaveLength(0);
    expect(sent(api.find('POST', PREVIEW).at(-1))).toEqual({
      ids: [{ code: 'ACU**X', size: 35, action: 'keep' }],
    });

    await user.click(confirmButton());
    expect(await screen.findByRole('heading', { name: 'Import finished' })).toBeInTheDocument();
    expect(screen.getByText('1 choice made')).toBeInTheDocument();
    const [call] = api.find('POST', CONFIRM);
    expect(sent(call)).toEqual({ ids: [{ code: 'ACU**X', size: 35, action: 'keep' }] });
    expect(call!.form!.get('fingerprint')).toBe('spec.xlsx:1');
    expect((call!.form!.get('file') as File).name).toBe('spec.xlsx');
    expect(window.localStorage.length).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Import another file' }));
    expect(await screen.findByLabelText('Workbook to import')).toBeInTheDocument();
  });

  it('asks for the start date of a new set and for the reason of a correction', async () => {
    const { api, user } = open();
    await upload(user);
    await user.click(await screen.findByRole('radio', { name: /SW-4191 is a new set/ }));
    expect(screen.getByText(/Outdoor SW-4211, EE-2411 stay with the previous set/)).toBeVisible();
    expect(confirmButton()).toBeDisabled();
    await user.click(screen.getByRole('button', { name: /Starts on/ }));
    await user.click(await screen.findByRole('button', { name: /December 15th, 2026/ }));
    await ready();
    expect(sent(api.find('POST', PREVIEW).at(-1)).ids).toEqual([
      { code: 'ACU**X', size: 35, action: 'new_set', validFrom: '2026-12-15' },
    ]);

    await user.click(screen.getByRole('radio', { name: /SW-4191 corrects a wrong ID/ }));
    expect(confirmButton()).toBeDisabled();
    await user.type(screen.getByLabelText(/Reason/), 'Typing error');
    await ready();
    expect(sent(api.find('POST', PREVIEW).at(-1)).ids).toEqual([
      { code: 'ACU**X', size: 35, action: 'correct', reason: 'Typing error' },
    ]);
  });

  it('sends a double click on Confirm once', async () => {
    const { api, user } = open();
    await upload(user);
    await user.click(await keepChoice());
    await ready();
    const button = confirmButton();
    act(() => {
      button.click();
      button.click();
    });
    await screen.findByRole('heading', { name: 'Import finished' });
    expect(api.find('POST', CONFIRM)).toHaveLength(1);
  });

  it('keeps the choices over a reload, but not the file', async () => {
    const state = laterState();
    const first = open(state);
    await upload(first.user);
    await first.user.click(await keepChoice());
    await ready();
    first.unmount();

    const { user } = open(state);
    expect(screen.getByText('Your choices for spec.xlsx are still here')).toBeInTheDocument();
    await upload(user);
    expect(await keepChoice()).toBeChecked();
    await ready();
  });

  it('asks again when the file chosen after a reload has another ID', async () => {
    const state = laterState();
    const first = open(state);
    await upload(first.user);
    await first.user.click(await keepChoice());
    first.unmount();

    const { user } = open(state);
    await upload(user, 'spec-2.xlsx');
    expect(await keepChoice()).not.toBeChecked();
    expect(
      await screen.findByText(/1 choice no longer fits and is open again/),
    ).toBeInTheDocument();
    expect(confirmButton()).toBeDisabled();
  });

  it('goes back to a new check after a 409 and keeps the choices that still fit', async () => {
    const state = laterState();
    const other = storedClass('ACN**F', 25, { isReference: true });
    state.models.push(storedModel('ACN**F', { id: 8, refNo: 'FAM-08', classes: [other] }));
    putSet(state, other, ids('SW-5001', 'EE-5001'));
    const file = laterFile();
    file.models.push(
      fileModel('ACN**F', {
        fields: FIELDS,
        ids: { swIndoor: 'SW-5002', eepromIndoor: 'EE-5001' },
      }),
    );
    const { server, api, user } = open(state, { 'spec.xlsx': file });
    await upload(user);
    await user.click(await keepChoice());
    await user.click(await screen.findByRole('radio', { name: /Keep SW-5001/ }));
    await ready();

    // Somebody records another set for ACN25F.
    putSet(state, other, ids('SW-5005', 'EE-5001'), 'final', '2026-12-10');
    server.version = 2;
    await user.click(confirmButton());
    expect(
      await screen.findByText('The catalog changed meanwhile. Nothing was imported.'),
    ).toBeInTheDocument();
    expect(await screen.findByText(/1 choice no longer fits/)).toBeInTheDocument();
    expect(screen.getByText(/Demo Lead saved a change on/)).toBeInTheDocument();
    expect(await keepChoice()).toBeChecked();
    expect(screen.getByRole('radio', { name: /Keep SW-5005/ })).not.toBeChecked();
    expect(screen.getByText('1 of 2 chosen, 1 still open')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /Keep SW-5005/ }));
    await ready();
    await user.click(confirmButton());
    await screen.findByRole('heading', { name: 'Import finished' });
    expect(api.find('POST', CONFIRM)).toHaveLength(2);
  });

  it('checks again after a refused answer, and shows any other error with the choices kept', async () => {
    let answer: () => unknown = () =>
      apiError(422, 'CATALOG_IMPORT_DECISIONS', 'no', { problems: [] });
    const { user } = open(laterState(), FILES, { 'POST /catalog/imports': () => answer() });
    await upload(user);
    await user.click(await keepChoice());
    await ready();
    await user.click(confirmButton());
    expect(
      await screen.findByText('Some choices are not possible any more. Nothing was imported.'),
    ).toBeInTheDocument();
    await ready();

    answer = () => apiError(500, 'INTERNAL', 'broken');
    await user.click(confirmButton());
    const refusal = await screen.findByText('Could not confirm the import');
    // Confirm was disabled while it was sent; the focus is on the answer, not lost.
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toContainElement(refusal);
    expect(await keepChoice()).toBeChecked();
    expect(confirmButton()).toBeEnabled();
  });

  it('ignores an older preview that arrives late', async () => {
    const held: (() => void)[] = [];
    let hold = false;
    const { server, api, user } = open(laterState(), FILES, {
      'POST /catalog/imports/preview': async (call: ApiCall) => {
        const result = server.preview(call);
        if (hold) await new Promise<void>((resolve) => held.push(resolve));
        return result;
      },
    });
    await upload(user);
    const keep = await keepChoice();
    hold = true;
    await user.click(keep);
    await waitFor(() => expect(held).toHaveLength(1));
    expect(confirmButton()).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: /corrects a wrong ID/ }));
    await user.type(screen.getByLabelText(/Reason/), 'x');
    await waitFor(() => expect(held.length).toBeGreaterThan(1));
    // The newest first, then the first one.
    await act(async () => held.at(-1)!());
    await ready();
    await act(async () => held[0]!());
    expect(confirmButton()).toBeEnabled();
    expect(sent(api.find('POST', PREVIEW).at(-1)).ids![0]!.action).toBe('correct');
  });

  it('says that a file has no model at all', async () => {
    const { user } = open(laterState(), FILES, {
      'POST /catalog/imports/preview': () => apiError(422, 'CATALOG_IMPORT_EMPTY', 'Empty'),
    });
    await upload(user);
    expect(await screen.findByText('No model in the file')).toBeInTheDocument();
  });

  it('says which headers a file without model codes has, and refuses other files', async () => {
    const { user } = open(laterState(), FILES, {
      'POST /catalog/imports/preview': () =>
        apiError(422, 'CATALOG_IMPORT_NO_MODELS', 'No models', {
          sheet: 'Sheet1',
          headers: ['Name', 'Price'],
        }),
    });
    await upload(user);
    expect(await screen.findByText('No model code column found')).toBeInTheDocument();
    expect(screen.getByText('Headers in the file: Name, Price')).toBeInTheDocument();
    fireEvent.drop(screen.getByText('Drop the .xlsx file here'), {
      dataTransfer: {
        files: [new File(['x'], 'spec.csv', { type: 'text/csv' })],
        types: ['Files'],
      },
    });
    expect(await screen.findByText(/spec.csv is not an .xlsx file/)).toBeInTheDocument();
  });

  it('puts the focus on the answer when the file cannot be read', async () => {
    const { user } = open(laterState(), FILES, {
      'POST /catalog/imports/preview': () => apiError(422, 'INVALID_FILE', 'Not a workbook'),
    });
    await upload(user);
    const refusal = await screen.findByText('Could not read the file');
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement).toContainElement(refusal);
  });

  it('starts without the kept choices, with the focus on Choose file', async () => {
    const first = open();
    await upload(first.user);
    await first.user.click(await keepChoice());
    first.unmount();
    const { user } = open();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Choose file' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Start without them' }));
    expect(screen.queryByText(/are still here/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Choose file' })).toHaveFocus();
  });

  it('asks before Cancel throws choices away', async () => {
    const { user } = open();
    await upload(user);
    await user.click(await keepChoice());
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(/1 choice will be forgotten/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel the import' }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/catalog'));
    expect(window.localStorage.length).toBe(0);
  });

  it('asks before Back leaves the choices, and says that the file is not kept', async () => {
    const browser = mockNavigation();
    const { user } = open();
    await upload(user);
    await user.click(await keepChoice());
    act(() => browser.back());
    const dialog = within(await screen.findByRole('alertdialog'));
    expect(dialog.getByText(/keeps your choices, but not the file/)).toBeInTheDocument();
    expect(browser.left).toBe(0);
    await user.click(dialog.getByRole('button', { name: 'Leave page' }));
    await waitFor(() => expect(browser.left).toBe(1));
  });

  it('lets one Back leave the page after the import', async () => {
    const browser = mockNavigation();
    const { user } = open();
    await upload(user);
    await user.click(await keepChoice());
    await ready();
    await user.click(confirmButton());
    await screen.findByRole('link', { name: 'Go to AC models' });
    act(() => browser.back());
    expect(browser.left).toBe(1);
  });

  it('is in Thai', async () => {
    localStorage.setItem('tmt.locale', 'th');
    const { user } = open();
    await upload(user);
    expect(await screen.findByText('เลขที่ต้องเลือก')).toBeInTheDocument();
    expect(screen.getByText('เลือกแล้ว 0 จาก 1 ยังไม่ได้เลือก 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ยืนยันนำเข้า' })).toBeDisabled();
  });
});
