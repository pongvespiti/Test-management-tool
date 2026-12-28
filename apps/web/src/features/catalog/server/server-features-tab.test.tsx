import { describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { apiError, mockApi, type ApiCall } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { ManageListsDialog, type CatalogListTab } from '../manage-lists-dialog';
import { editorAuth, makeEntry, makeFeature, serverTeamAuth } from '../test-fixtures';

const T1 = '2026-12-10T03:00:00.000Z';
const features = [
  makeFeature({ modelCount: 7, deletable: false }),
  makeFeature({ id: 2, name: 'GPS Interlock', nameTh: null }),
  makeFeature({ id: 3, name: 'Service linkage', modelCount: 0, deletable: false }),
  makeFeature({ id: 4, name: 'Energy monitoring', retiredAt: T1, deletable: false }),
  makeFeature({ id: 5, name: 'Old thing', retiredAt: T1 }),
];
const about = { entityType: 'server_feature', modelId: null, modelCode: null } as const;
const history = [
  makeEntry({
    ...about,
    id: 3,
    action: 'retired',
    before: { featureName: 'Old thing', retired: false },
    after: { featureName: 'Old thing', retired: true },
    reason: 'Replaced.',
  }),
  makeEntry({
    ...about,
    id: 2,
    before: { featureName: 'Service request' },
    after: { featureName: 'Service linkage' },
  }),
  makeEntry({
    ...about,
    id: 1,
    before: { featureName: 'Air card', featureNameTh: null },
    after: { featureName: 'Air card', featureNameTh: 'แอร์การ์ด' },
  }),
];

async function open(
  extra: Record<string, unknown> = {},
  { auth = editorAuth(), tab }: { auth?: ReturnType<typeof editorAuth>; tab?: CatalogListTab } = {},
) {
  const { calls } = mockApi({
    'GET /catalog/server-features': features,
    'GET /catalog/functions': [],
    'GET /catalog/sizes': [],
    'GET /catalog/history': history,
    ...extra,
  });
  const view = renderWithProviders(<ManageListsDialog tab={tab} onClose={jest.fn()} />, { auth });
  await screen.findByRole('cell', { name: 'Air card' });
  return { calls, ...view };
}
const writes = (calls: ApiCall[]) =>
  calls.filter((c) => c.method !== 'GET').map((c) => [`${c.method} ${c.path}`, c.body]);
const rowOf = (name: string) =>
  within(screen.getByRole('cell', { name }).closest('tr')!)
    .getAllByRole('cell')
    .slice(0, 3)
    .map((c) => c.textContent);

describe('Manage lists: server features', () => {
  it('opens with them, and says where each is recorded', async () => {
    const { calls } = await open();
    expect(screen.getByRole('tab', { name: 'Server features 3' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(rowOf('Air card')).toEqual(['Air card', 'แอร์การ์ด', '7 models']);
    expect(rowOf('GPS Interlock')).toEqual(['GPS Interlock', 'No Thai name', 'No model']);
    expect(rowOf('Service linkage')[2]).toBe('Recorded in retired models only');
    // Only what nothing uses can be deleted; everything else is retired.
    expect(screen.getByRole('button', { name: 'Delete GPS Interlock' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retire GPS Interlock' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retire Service linkage' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Air card' })).not.toBeInTheDocument();
    expect(
      calls.filter((c) => c.path === '/catalog/history').map((c) => c.query.get('entityType')),
    ).toEqual(['server_feature']);
  });

  it('tells the history of the list with the reasons', async () => {
    await open();
    expect(await screen.findByText('Old thing retired')).toBeInTheDocument();
    expect(screen.getByText('Replaced.')).toBeInTheDocument();
    expect(screen.getByText('Service request renamed to Service linkage')).toBeInTheDocument();
    expect(screen.getByText('Thai name of Air card changed')).toBeInTheDocument();
  });

  it('gives the server team only this list, whatever tab was asked for', async () => {
    await open({}, { auth: serverTeamAuth(), tab: 'functions' });
    expect(screen.getAllByRole('tab').map((x) => x.textContent)).toEqual(['Server features 3']);
  });

  it('retires in the row with an optional reason', async () => {
    const { user, calls } = await open({ 'POST /catalog/server-features/1/retire': features[0] });
    await user.click(screen.getByRole('button', { name: 'Retire Air card' }));
    const question = within(screen.getByRole('form', { name: /Retire Air card\?/ }));
    expect(
      question.getByText(
        /7 models have a value for it\. Their values and history stay, but the feature leaves the pages and pick lists\. You can restore it later\./,
      ),
    ).toBeInTheDocument();
    await user.type(question.getByRole('textbox', { name: /Reason/ }), ' Replaced. ');
    await user.click(question.getByRole('button', { name: 'Retire Air card' }));
    await waitFor(() =>
      expect(writes(calls)).toEqual([
        ['POST /catalog/server-features/1/retire', { reason: 'Replaced.' }],
      ]),
    );
    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'Server features' })).toHaveFocus(),
    );
  });

  it('gives the focus back to the button of a cancelled question', async () => {
    const { user } = await open();
    await user.click(screen.getByRole('button', { name: 'Retire Air card' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Retire Air card' })).toHaveFocus();
  });

  it('restores from the closed group, and deletes there only what was never used', async () => {
    const { user, calls } = await open({
      'POST /catalog/server-features/4/restore': features[3],
      'DELETE /catalog/server-features/5': undefined,
    });
    expect(screen.queryByRole('cell', { name: 'Old thing' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Expand Retired' }));
    expect(screen.queryByRole('button', { name: 'Delete Energy monitoring' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Restore Energy monitoring' }));
    await waitFor(() =>
      expect(writes(calls)[0]).toEqual(['POST /catalog/server-features/4/restore', undefined]),
    );
    await user.click(screen.getByRole('button', { name: 'Delete Old thing' }));
    const question = within(await screen.findByRole('alertdialog'));
    await user.click(question.getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(writes(calls)[1]).toEqual(['DELETE /catalog/server-features/5', undefined]),
    );
  });

  it('adds a feature, and says of a retired one with the name to restore it', async () => {
    let taken = true;
    const { user, calls } = await open({
      'POST /catalog/server-features': () =>
        taken
          ? apiError(409, 'CATALOG_SERVER_FEATURE_TAKEN', 'taken', {
              id: 5,
              name: 'Old thing',
              retired: true,
            })
          : makeFeature({ id: 9, name: 'New thing' }),
    });
    const form = within(screen.getByRole('form', { name: 'Add a server feature' }));
    const name = form.getByRole('textbox', { name: /English name/ });
    await user.type(name, 'old thing');
    await user.click(form.getByRole('button', { name: 'Add feature' }));
    expect(
      await form.findByText('“Old thing” is in the list and retired. Restore it instead.'),
    ).toBeInTheDocument();
    taken = false;
    await user.clear(name);
    await user.type(name, 'New thing');
    await user.click(form.getByRole('button', { name: 'Add feature' }));
    await waitFor(() => expect(name).toHaveValue(''));
    expect(writes(calls)[1]![1]).toEqual({ name: 'New thing', nameTh: null });
  });

  it('renames, and keeps what was typed when somebody else was faster', async () => {
    let list = features;
    const { user, calls } = await open({
      'GET /catalog/server-features': () => list,
      'PATCH /catalog/server-features/2': () => {
        if (list !== features) return list[1];
        list = features.map((f) => (f.id === 2 ? { ...f, nameTh: 'จีพีเอส', updatedAt: T1 } : f));
        return apiError(409, 'CATALOG_CHANGED', 'changed', {});
      },
    });
    await user.click(screen.getByRole('button', { name: 'Edit names of GPS Interlock' }));
    const form = within(screen.getByRole('form', { name: 'Edit GPS Interlock' }));
    await user.type(form.getByRole('textbox', { name: /English name/ }), ' 2');
    await user.click(form.getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('button', { name: 'Apply mine again' }));
    await waitFor(() =>
      expect(writes(calls)[1]).toEqual([
        'PATCH /catalog/server-features/2',
        { name: 'GPS Interlock 2', updatedAt: T1 },
      ]),
    );
  });
});
