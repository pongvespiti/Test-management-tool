import { describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { CatalogModelDetailDTO } from '@tmt/shared';
import { apiError, mockApi, openUrl, userRef } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { ModelPage } from './model-page';
import {
  editorAuth,
  makeClass,
  makeClassWithSets,
  makeEntry,
  makeModel,
  makePeriod,
} from './test-fixtures';

const FILE = { id: 3, fileName: 'spec.xlsx' };
const c25 = makeClass({ isReference: true });
const c60 = makeClass({ size: 60 });
const model = makeModel({ classes: [c25, c60] });

function open(
  shown: CatalogModelDetailDTO = model,
  extra: Record<string, unknown> = {},
  tab = 'classes',
) {
  openUrl(`/catalog/7?tab=${tab}`);
  const api = mockApi({
    'GET /catalog/models': [shown],
    'GET /catalog/models/7': shown,
    'GET /catalog/sizes': [],
    'GET /catalog/history': [],
    'PATCH /catalog/classes/250': c25,
    'PATCH /catalog/classes/600': c60,
    ...extra,
  });
  const auth = { auth: editorAuth() };
  return { api, ...renderWithProviders(<ModelPage modelId={7} />, auth) };
}
const patches = (api: ReturnType<typeof open>['api']) =>
  api.calls.filter((c) => c.method === 'PATCH').map((c) => [c.path, c.body]);

describe('reference class', () => {
  it('has a badge on its class and moves with the menu of another one', async () => {
    const { api, user } = open();
    const row = (await screen.findByText('ACU25X')).closest('tr')!;
    expect(within(row).getByText('Reference')).toBeInTheDocument();
    expect(screen.getAllByText('Reference')).toHaveLength(1);
    expect(screen.getByText(/Reference class 25: the workbook has the indoor IDs/)).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Actions for ACU60X' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Use as reference class' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reference class of ACU**X' });
    expect(within(dialog).getByRole('combobox')).toHaveTextContent('Class 60 (ACU60X)');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(patches(api)).toEqual([
      ['/catalog/classes/600', { isReference: true, updatedAt: c60.updatedAt }],
    ]);
  });

  it('can be taken away', async () => {
    const { api, user } = open();
    await user.click(await screen.findByRole('button', { name: 'Change the reference class' }));
    await user.click(await screen.findByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'No reference class' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(patches(api)).toEqual([
      ['/catalog/classes/250', { isReference: false, updatedAt: c25.updatedAt }],
    ]);
  });

  it('keeps the choice after a 409 and puts it on the newest record', async () => {
    const later = '2026-12-20T07:05:00.000Z';
    const theirs = makeModel({
      classes: [makeClass({ isReference: false }), makeClass({ size: 60, updatedAt: later })],
      updatedAt: later,
    });
    let refused = false;
    const { api, user } = open(model, {
      'GET /catalog/models/7': () => (refused ? theirs : model),
      'PATCH /catalog/classes/600': () => {
        if (refused) return c60;
        refused = true;
        return apiError(409, 'CATALOG_CHANGED', 'x', {
          changedBy: userRef(6, 'Demo Manager'),
          changedAt: later,
        });
      },
    });
    await user.click(await screen.findByRole('button', { name: 'Actions for ACU60X' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Use as reference class' }));
    await user.click(await screen.findByRole('button', { name: 'Save' }));
    const notice = (await screen.findByText('Somebody else changed this record')).closest(
      '[role="alert"]',
    ) as HTMLElement;
    const again = within(notice).getByRole('button', { name: 'Apply mine again' });
    await waitFor(() => expect(again).toBeEnabled());
    await user.click(again);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(patches(api).at(-1)).toEqual([
      '/catalog/classes/600',
      { isReference: true, updatedAt: later },
    ]);
  });
});

describe('what came from a file', () => {
  it('names the file of a set', async () => {
    const cls = makeClassWithSets([makePeriod({ source: 'workbook', import: FILE })]);
    open(makeModel({ classes: [cls] }));
    expect(
      await screen.findByText('Excel file spec.xlsx, imported by Demo Lead'),
    ).toBeInTheDocument();
  });

  it('names the file in the history, once for everything one import changed', async () => {
    const fromFile = { source: 'workbook' as const, import: FILE, operationId: 'import-3' };
    const { user } = open(
      model,
      {
        'GET /catalog/history': [
          makeEntry({ id: 12, ...fromFile }),
          makeEntry({
            id: 11,
            ...fromFile,
            before: { fitment: 'unknown' },
            after: { fitment: 'built_in' },
          }),
          makeEntry({ id: 10, operationId: 'typed' }),
        ],
      },
      'history',
    );
    const row = (await screen.findByText('Import from Excel')).closest('tr')!;
    expect(within(row).getByText('Excel file spec.xlsx')).toBeInTheDocument();
    expect(screen.getAllByText('Excel file spec.xlsx')).toHaveLength(1);
    if (!screen.queryByText('Built in'))
      await user.click(within(row).getByRole('button', { name: 'Show 2 changes' }));
    expect(screen.getByText('Built in')).toBeInTheDocument();
  });

  it('shows the values of the file and the flag in the head of the model', async () => {
    open(
      makeModel({
        fitment: 'option',
        remoteCode: 'RC-10',
        manualUrl: 'https://example.com/manual.pdf',
        missingSince: { ...FILE, importedAt: '2026-12-18T04:00:00.000Z' },
      }),
    );
    expect(await screen.findByText('Not in the last file')).toBeInTheDocument();
    expect(screen.getByText('Option')).toBeInTheDocument();
    expect(screen.getByText('RC-10')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Manual/ });
    expect(link).toHaveAttribute('href', 'https://example.com/manual.pdf');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
