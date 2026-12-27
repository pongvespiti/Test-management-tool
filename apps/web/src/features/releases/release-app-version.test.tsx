import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { ReleaseDTO } from '@tmt/shared';
import { apiError, mockApi } from '@/features/cases/test-utils';
import { editorAuth, freezeToday, makeVersion } from '@/features/catalog/test-fixtures';
import { setCurrentLocale } from '@/lib/i18n/current';
import { makeProject, renderWithProviders } from '@/test/render';
import { ReleaseFormDialog } from './release-form-dialog';

const V10 = makeVersion(10, '1.0', { releasedOn: '2026-10-01' });
const V11 = makeVersion(11, '1.1');
const OLD = makeVersion(9, '0.9', { retired: true });
const VERSIONS = [OLD, V10, V11];

const release = (overrides: Partial<ReleaseDTO> = {}): ReleaseDTO => ({
  id: 5,
  projectId: 3,
  name: 'FW 2.4.0',
  description: null,
  startDate: null,
  endDate: null,
  status: 'active',
  appVersionId: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

function open(
  opened: ReleaseDTO | null,
  api: Record<string, unknown> = {},
  auth?: ReturnType<typeof editorAuth>,
) {
  const onClose = jest.fn();
  const mock = mockApi({
    'GET /app-versions': VERSIONS,
    'PATCH /projects/3/releases/5': release(),
    'POST /projects/3/releases': release(),
    ...api,
  });
  return {
    ...mock,
    onClose,
    ...renderWithProviders(
      <ReleaseFormDialog open projectId={3} release={opened} formKey={1} onClose={onClose} />,
      { project: makeProject(), ...(auth && { auth }) },
    ),
  };
}

const select = () => screen.getByRole('combobox', { name: 'App version' });
const ready = () => waitFor(() => expect(select()).toBeEnabled());
const save = (user: ReturnType<typeof open>['user'], name = 'Save') =>
  user.click(screen.getByRole('button', { name }));

describe('release form: app version', () => {
  beforeEach(() => {
    freezeToday();
  });
  afterEach(() => {
    jest.useRealTimers();
    window.localStorage.clear();
    setCurrentLocale('en');
  });

  it('offers None and the versions not retired, once the list is there', async () => {
    const { user } = open(release());
    expect(select()).toBeDisabled();
    await ready();
    await user.click(select());
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['None', '1.0', '1.1']);
  });

  it('keeps the linked version in the list and marks it when it is retired', async () => {
    const { user } = open(release({ appVersionId: 9 }));
    await ready();
    expect(select()).toHaveTextContent('0.9 (retired)');
    await user.click(select());
    expect(screen.getAllByRole('option')).toHaveLength(4);
  });

  it('leaves the version alone when something else is saved', async () => {
    const { user, find } = open(release({ appVersionId: 10 }));
    await ready();
    await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Spring');
    await save(user);
    await waitFor(() => expect(find('PATCH', '/projects/3/releases/5')).toHaveLength(1));
    expect(find('PATCH', '/projects/3/releases/5')[0]!.body).not.toHaveProperty('appVersionId');
  });

  it.each([
    ['1.1', 11],
    ['None', null],
  ])('sends the version after the select was changed to %s', async (option, appVersionId) => {
    const { user, find } = open(release({ appVersionId: 10 }));
    await ready();
    await user.click(select());
    await user.click(screen.getByRole('option', { name: option }));
    await save(user);
    await waitFor(() =>
      expect(find('PATCH', '/projects/3/releases/5')[0]?.body).toMatchObject({ appVersionId }),
    );
  });

  it('offers the version that the release is named after, and saves nothing by itself', async () => {
    const { user, find } = open(null);
    await ready();
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'v1.1');
    expect(screen.getByText('1.1 has this name.')).toBeInTheDocument();
    expect(select()).toHaveTextContent('None');
    await user.click(screen.getByRole('button', { name: 'Use 1.1' }));
    expect(select()).toHaveTextContent('1.1');
    expect(screen.queryByText('1.1 has this name.')).not.toBeInTheDocument();
    expect(find('POST', '/projects/3/releases')).toHaveLength(0);
    await save(user, 'Create release');
    await waitFor(() =>
      expect(find('POST', '/projects/3/releases')[0]?.body).toMatchObject({ appVersionId: 11 }),
    );
  });

  it.each(['FW 1.1', '1.1.7(2.0.0)', '0.9'])('offers nothing for the name %s', async (name) => {
    const { user } = open(null);
    await ready();
    await user.type(screen.getByRole('textbox', { name: 'Name' }), name);
    expect(screen.queryByRole('button', { name: /^Use/ })).not.toBeInTheDocument();
  });

  it('says that there is no version to choose yet', async () => {
    open(null, { 'GET /app-versions': [] });
    expect(await screen.findByText('There is no app version to choose yet.')).toBeInTheDocument();
  });

  it('lets a person who may add a version open the list; the release stays as typed', async () => {
    let list: typeof VERSIONS = [];
    const { user, find } = open(
      null,
      {
        'GET /app-versions': () => list,
        'GET /catalog/history': [],
        'POST /app-versions': () => {
          list = [V11];
          return V11;
        },
      },
      editorAuth(),
    );
    await user.type(screen.getByRole('textbox', { name: 'Name' }), '1.1');
    await user.click(await screen.findByRole('button', { name: 'App versions' }));
    const dialog = await screen.findByRole('dialog', { name: 'App versions' });
    const form = await within(dialog).findByRole('form', { name: 'Add version' });
    await user.type(within(form).getByRole('textbox', { name: 'Version' }), '1.1');
    await user.click(within(form).getByRole('button', { name: /Planned release/ }));
    await user.click(await screen.findByRole('button', { name: /December 31st, 2026/ }));
    await user.click(within(form).getByRole('button', { name: 'Add version' }));
    await within(dialog).findByRole('cell', { name: '1.1' });
    // A submit in the dialog must not save the release around it.
    expect(find('POST', '/projects/3/releases')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('1.1');
    await user.click(await screen.findByRole('button', { name: 'Use 1.1' }));
    expect(select()).toHaveTextContent('1.1');
  });

  it('says so when the version of the release is the only one', async () => {
    open(release({ appVersionId: 11 }), { 'GET /app-versions': [V11] }, editorAuth());
    expect(
      await screen.findByText('There is no other app version to choose yet.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'App versions' })).toBeEnabled();
  });

  it('does not offer the list to a person who may not add a version', async () => {
    open(null, { 'GET /app-versions': [] });
    await screen.findByText('There is no app version to choose yet.');
    expect(screen.queryByRole('button', { name: 'App versions' })).not.toBeInTheDocument();
  });

  it('words a refused version under the select and reads the list again', async () => {
    const { user, find, onClose } = open(release(), {
      'PATCH /projects/3/releases/5': () => apiError(422, 'CATALOG_VERSION_RETIRED', 'retired'),
    });
    await ready();
    await user.click(select());
    await user.click(screen.getByRole('option', { name: '1.1' }));
    const before = find('GET', '/app-versions').length;
    await save(user);
    expect(
      await screen.findByText('This version was retired meanwhile. Choose again.'),
    ).toBeInTheDocument();
    expect(find('GET', '/app-versions').length).toBeGreaterThan(before);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('goes back to the version of the release after a refused one, so a save works again', async () => {
    let retired = false;
    const { user, find } = open(release({ appVersionId: 10 }), {
      'GET /app-versions': () => (retired ? [OLD, V10, { ...V11, retired: true }] : VERSIONS),
      'PATCH /projects/3/releases/5': () => {
        if (retired) return release();
        retired = true;
        return apiError(422, 'CATALOG_VERSION_RETIRED', 'retired');
      },
    });
    await ready();
    await user.click(select());
    await user.click(screen.getByRole('option', { name: '1.1' }));
    await save(user);
    await screen.findByText('This version was retired meanwhile. Choose again.');
    expect(select()).toHaveTextContent('1.0');
    await save(user);
    await waitFor(() => expect(find('PATCH', '/projects/3/releases/5')).toHaveLength(2));
    expect(find('PATCH', '/projects/3/releases/5')[1]!.body).not.toHaveProperty('appVersionId');
  });

  it('moves the focus to the select when the offered version is taken', async () => {
    const { user } = open(release({ name: '1.1' }));
    await ready();
    await user.click(screen.getByRole('button', { name: 'Use 1.1' }));
    expect(select()).toHaveFocus();
  });

  it('words the field in Thai', async () => {
    window.localStorage.setItem('tmt.locale', 'th');
    const { user } = open(null);
    const field = await screen.findByRole('combobox', { name: 'เวอร์ชันของแอป' });
    await waitFor(() => expect(field).toBeEnabled());
    await user.type(screen.getByRole('textbox', { name: 'ชื่อ' }), '1.1');
    expect(screen.getByRole('button', { name: 'ใช้ 1.1' })).toBeInTheDocument();
  });
});

describe('release form: typed work', () => {
  beforeEach(() => {
    freezeToday();
  });
  afterEach(() => {
    jest.useRealTimers();
  });
  const leave = {
    Escape: (user: ReturnType<typeof open>['user']) => user.keyboard('{Escape}'),
    Cancel: (user: ReturnType<typeof open>['user']) => save(user, 'Cancel'),
  };

  it.each(['Escape', 'Cancel'] as const)('asks before %s takes it away', async (way) => {
    const { user, onClose } = open(release());
    await ready();
    await user.type(screen.getByRole('textbox', { name: 'Name' }), ' b');
    await leave[way](user);
    await user.click(await screen.findByRole('button', { name: 'Keep editing' }));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('FW 2.4.0 b');
    await leave[way](user);
    await user.click(await screen.findByRole('button', { name: 'Close without saving' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it.each(['Escape', 'Cancel'] as const)(
    'closes at once with %s when nothing was typed',
    async (way) => {
      const { user, onClose } = open(release());
      await ready();
      await leave[way](user);
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('alertdialog')).toBeNull();
    },
  );

  it('closes without a question after a save', async () => {
    const { user, onClose } = open(release());
    await ready();
    await user.type(screen.getByRole('textbox', { name: 'Name' }), ' b');
    await save(user);
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
