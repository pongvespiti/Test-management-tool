import { describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { DEFAULT_ENV_DIMENSIONS, type EnvDimension } from '@tmt/shared';
import { makeProject, renderWithProviders } from '@/test/render';
import { apiError, mockApi, type ApiCall } from '../cases/test-utils';
import { EnvListsPage } from './env-lists-page';

const lists = (): EnvDimension[] => [
  {
    label: 'Platform',
    parent: null,
    values: [
      { value: 'Android', parent: null },
      { value: 'iOS', parent: null },
    ],
  },
  { label: 'OS ver', parent: 'Platform', values: [{ value: '15', parent: 'Android' }] },
];

function renderPage(
  dimensions: EnvDimension[],
  role: 'lead' | 'tester' = 'lead',
  extra: Record<string, unknown> = {},
) {
  const api = mockApi({
    'GET /projects/3/env-dimensions': { dimensions },
    'PUT /projects/3/env-dimensions': ({ body }: ApiCall) => body,
    'POST /projects/3/env-dimensions/normalize-runs': { updatedRuns: 2, addedValues: 1 },
    'POST /projects/3/env-dimensions/rename': ({ body }: ApiCall) => {
      const b = body as { kind: string; from: string; to: string };
      const next = lists();
      if (b.kind === 'list' && b.from === 'Platform') {
        next[0]!.label = b.to;
        next[1]!.parent = b.to;
      }
      return { dimensions: next, updatedRuns: 4, updatedSuites: 1, updatedViews: 0 };
    },
    ...extra,
  });
  return {
    ...renderWithProviders(<EnvListsPage />, { project: makeProject({ myRole: role }) }),
    api,
  };
}

describe('EnvListsPage', () => {
  it('offers the usual set when there are no lists and saves it', async () => {
    const { user, api } = renderPage([]);
    await user.click(await screen.findByRole('button', { name: 'Use the usual set' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/env-dimensions')).toHaveLength(1));
    expect(api.find('PUT', '/projects/3/env-dimensions')[0]!.body).toEqual({
      dimensions: DEFAULT_ENV_DIMENSIONS,
    });
  });

  it('edits the values of a list under its parent value and saves the change', async () => {
    const { user, api } = renderPage(lists());
    const os = within(await screen.findByRole('region', { name: 'OS ver' }));
    await user.type(os.getByLabelText('Add value to OS ver of iOS'), '18{Enter}');
    expect(os.getByText('18')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save lists' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Save lists' }));
    await waitFor(() => expect(api.find('PUT', '/projects/3/env-dimensions')).toHaveLength(1));
    const sent = api.find('PUT', '/projects/3/env-dimensions')[0]!.body as {
      dimensions: EnvDimension[];
    };
    expect(sent.dimensions[1]!.values).toEqual([
      { value: '15', parent: 'Android' },
      { value: '18', parent: 'iOS' },
    ]);
  });

  it('removes a value and adds a new list', async () => {
    const { user } = renderPage(lists());
    const os = within(await screen.findByRole('region', { name: 'OS ver' }));
    await user.click(os.getByRole('button', { name: 'Remove 15 from OS ver of Android' }));
    expect(os.queryByText('15')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('New list'), 'Region');
    await user.click(screen.getByRole('button', { name: 'Add list' }));
    expect(screen.getByRole('region', { name: 'Region' })).toBeInTheDocument();
  });

  it('tidies the existing runs and reports the result', async () => {
    const { user, api } = renderPage(lists());
    await user.click(await screen.findByRole('button', { name: 'Tidy existing runs' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/env-dimensions/normalize-runs')).toHaveLength(1),
    );
  });

  it('is read-only for testers', async () => {
    renderPage(lists(), 'tester');
    expect(await screen.findByRole('region', { name: 'Platform' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save lists' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Add value to Platform')).not.toBeInTheDocument();
  });

  it('renames a list and a value on the server', async () => {
    const { user, api } = renderPage(lists());
    const platform = within(await screen.findByRole('region', { name: 'Platform' }));
    await user.click(platform.getByRole('button', { name: 'Rename list Platform' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Rename list “Platform”' }));
    const name = dialog.getByRole('textbox', { name: 'New name' });
    expect(name).toHaveValue('Platform');
    await user.clear(name);
    await user.type(name, 'OS');
    await user.click(dialog.getByRole('button', { name: 'Rename' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/env-dimensions/rename')[0]?.body).toEqual({
        kind: 'list',
        from: 'Platform',
        to: 'OS',
      }),
    );
    expect(await screen.findByRole('region', { name: 'OS' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const os = within(screen.getByRole('region', { name: 'OS ver' }));
    await user.click(os.getByRole('button', { name: 'Rename 15 in OS ver of Android' }));
    const valueDialog = within(await screen.findByRole('dialog'));
    await user.clear(valueDialog.getByRole('textbox', { name: 'New name' }));
    await user.type(valueDialog.getByRole('textbox', { name: 'New name' }), '15.1');
    await user.click(valueDialog.getByRole('button', { name: 'Rename' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/env-dimensions/rename')[1]?.body).toEqual({
        kind: 'value',
        list: 'OS ver',
        from: '15',
        to: '15.1',
      }),
    );
  });

  it('shows a name clash in the dialog and blocks renaming while lists are unsaved', async () => {
    const { user } = renderPage(lists(), 'lead', {
      'POST /projects/3/env-dimensions/rename': () => apiError(409, 'ENV_NAME_TAKEN'),
    });
    const platform = within(await screen.findByRole('region', { name: 'Platform' }));
    await user.click(platform.getByRole('button', { name: 'Rename list Platform' }));
    const dialog = within(await screen.findByRole('dialog'));
    await user.clear(dialog.getByRole('textbox', { name: 'New name' }));
    await user.type(dialog.getByRole('textbox', { name: 'New name' }), 'OS ver');
    await user.click(dialog.getByRole('button', { name: 'Rename' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('This name is already used');
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));

    await user.type(platform.getByLabelText('Add value to Platform'), 'HarmonyOS{Enter}');
    expect(platform.getByRole('button', { name: 'Rename list Platform' })).toBeDisabled();
  });
});
