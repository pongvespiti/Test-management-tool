import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { AppVersionDTO } from '@tmt/shared';
import { toast } from 'sonner';
import { apiError, mockApi, userRef } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { qk } from '@/services/keys';
import { createTestQueryClient, renderWithProviders } from '@/test/render';
import {
  editorAuth,
  freezeToday,
  makeEntry,
  makeModel,
  makeSupport,
  makeVersion,
} from '../test-fixtures';
import { AppVersionsDialog } from './app-versions-dialog';

const V3 = makeVersion(3, '1.1.3', {
  targetOn: '2025-12-15',
  releasedOn: '2025-12-15',
  retired: true,
});
const V7 = makeVersion(7, '1.1.7', {
  targetOn: '2026-11-30',
  releasedOn: '2026-12-01',
  supportedModels: 7,
  used: true,
});
const V8 = makeVersion(8, '1.1.8', { plannedModels: 2, used: true, note: 'First models for VN.' });
const V10 = makeVersion(10, '1.1.10', { targetOn: '2027-03-31' });
const VERSIONS = [V3, V7, V8, V10];
const T1 = '2026-12-20T07:05:00.000Z';

function open({ editor = true, ...api }: Record<string, unknown> & { editor?: boolean } = {}) {
  const onClose = jest.fn();
  const queryClient = createTestQueryClient();
  const mock = mockApi({
    'GET /app-versions': VERSIONS,
    'GET /catalog/history': [],
    'GET /catalog/models': [],
    'PATCH /app-versions/8': V8,
    ...api,
  });
  return {
    ...mock,
    onClose,
    ...renderWithProviders(<AppVersionsDialog onClose={onClose} />, {
      queryClient,
      ...(editor && { auth: editorAuth() }),
    }),
    queryClient,
  };
}
type User = ReturnType<typeof open>['user'];

const button = (name: string | RegExp) => screen.findByRole('button', { name });
const row = async (name: string) => (await screen.findByRole('cell', { name })).closest('tr')!;
const editor = (name = '1.1.8') => screen.getByRole('form', { name: `Edit ${name}` });
const field = (name: string | RegExp, form = editor()) =>
  within(form).getByRole('textbox', { name });
const startEdit = async (user: User, name = '1.1.8') => {
  await user.click(await button(`Edit ${name}`));
  return editor(name);
};
/** Chooses a day of the month that the calendar of the field opens with, `ahead` months later. */
const pickDay = async (user: User, form: HTMLElement, label: RegExp, day: RegExp, ahead = 0) => {
  await user.click(within(form).getByRole('button', { name: label }));
  for (let i = 0; i < ahead; i++) await user.click(await button(/next month/i));
  await user.click(await button(day));
};
const save = (form = editor()) => within(form).getByRole('button', { name: 'Save' });
const question = () => screen.findByRole('alertdialog');

describe('App versions', () => {
  beforeEach(() => {
    freezeToday();
  });
  afterEach(() => {
    jest.useRealTimers();
    window.localStorage.clear();
    setCurrentLocale('en');
  });

  it('lists the versions newest first with dates, models and note, retired ones closed', async () => {
    const { user } = open();
    await row('1.1.8');
    const names = () =>
      screen
        .getAllByRole('row')
        .map((r) => r.querySelector('td')?.textContent)
        .filter(Boolean);
    expect(names()).toEqual(['1.1.10', '1.1.8', '1.1.7', 'Retired1']);
    expect(await row('1.1.8')).toHaveTextContent(
      '1.1.8Jan 20, 2027Not yet2 models00First models for VN.',
    );
    expect(await row('1.1.7')).toHaveTextContent('1.1.7Nov 30, 2026Dec 1, 202607 models');
    await user.click(await button('Expand Retired'));
    expect(within(await row('1.1.3')).getByRole('button', { name: 'Restore 1.1.3' })).toBeEnabled();
  });

  it('offers Mark as released only before the release, and Delete in place of Retire when unused', async () => {
    const { user } = open();
    const actions = async (name: string) =>
      within(await row(name))
        .getAllByRole('button')
        .map((b) => b.textContent);
    expect(await actions('1.1.10')).toEqual(['Mark as released', 'Edit', 'Delete']);
    expect(await actions('1.1.8')).toEqual(['Mark as released', 'Edit', 'Retire']);
    expect(await actions('1.1.7')).toEqual(['Edit', 'Retire']);
    await user.click(await button('Expand Retired'));
    expect(await actions('1.1.3')).toEqual(['Restore', 'Delete']);
  });

  it('shows a viewer the list and its history without any action', async () => {
    const { user } = open({
      editor: false,
      'GET /catalog/history': [
        makeEntry({
          entityType: 'app_version',
          modelId: null,
          action: 'created',
          before: null,
          after: { versionName: '1.1.8' },
        }),
      ],
    });
    await row('1.1.8');
    expect(screen.queryByRole('button', { name: /Edit|Retire \d|Delete|Mark|Add/ })).toBeNull();
    expect(screen.queryByRole('form')).toBeNull();
    await user.click(await button('Expand Retired'));
    expect(within(await row('1.1.3')).queryByRole('button')).toBeNull();
    const toggle = await button('History of this list');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(await screen.findByText('Version 1.1.8 added')).toBeInTheDocument();
  });

  it('asks for a reason as soon as the planned date differs, and says what the date does', async () => {
    const { user, find } = open();
    const form = await startEdit(user);
    expect(field('Version')).toHaveFocus();
    expect(save()).toBeDisabled();
    expect(within(await row('1.1.8')).getByRole('button', { name: 'Edit 1.1.8' })).toBeDisabled();
    expect(field(/Reason/)).not.toBeRequired();
    await pickDay(user, form, /Planned release/, /February 3rd, 2027/, 1);
    expect(form).toHaveTextContent(
      '14 days later than Jan 20, 2027. The new date moves all 2 models planned for 1.1.8.',
    );
    expect(form).toHaveTextContent('None becomes Supported by itself.');
    expect(field('Reason')).toBeRequired();
    expect(save()).toBeDisabled();
    await user.type(field('Reason'), '   ');
    expect(save()).toBeDisabled();
    await user.type(field('Reason'), 'One more test round.');
    await user.click(save());
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Edit 1.1.8' })).toBeNull());
    expect(find('PATCH', '/app-versions/8').map((c) => c.body)).toEqual([
      { targetOn: '2027-02-03', reason: 'One more test round.', updatedAt: V8.updatedAt },
    ]);
    await waitFor(async () => expect(await button('Edit 1.1.8')).toHaveFocus());
  });

  it('speaks of one model when only one is planned', async () => {
    const { user } = open({ 'GET /app-versions': [{ ...V8, plannedModels: 1 }] });
    expect(await startEdit(user)).toHaveTextContent(
      'this model waits for someone to confirm support. It does not become Supported by itself.',
    );
  });

  it('opens Mark as released at the release date, which needs no reason and is not in the future', async () => {
    const { user, find } = open();
    await user.click(await button('Mark 1.1.8 as released'));
    const date = within(editor()).getByRole('button', { name: /Released on/ });
    expect(date).toHaveFocus();
    expect(date).toHaveTextContent('Not yet');
    await user.click(date);
    expect(await button(/December 23rd, 2026/)).toBeDisabled();
    await user.click(await button(/December 21st, 2026/));
    await user.click(save());
    await waitFor(() =>
      expect(find('PATCH', '/app-versions/8').map((c) => c.body)).toEqual([
        { releasedOn: '2026-12-21', updatedAt: V8.updatedAt },
      ]),
    );
  });

  it('moves the focus to Edit when Mark as released is gone after the save', async () => {
    let saved = V8;
    const { user } = open({
      'GET /app-versions': () => [saved],
      'PATCH /app-versions/8': () => (saved = { ...V8, releasedOn: '2026-12-21', updatedAt: T1 }),
    });
    await user.click(await button('Mark 1.1.8 as released'));
    await pickDay(user, editor(), /Released on/, /December 21st, 2026/);
    await user.click(save());
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Mark 1.1.8 as released' })).toBeNull(),
    );
    await waitFor(async () => expect(await button('Edit 1.1.8')).toHaveFocus());
  });

  it.each([
    [{ retired: false }, '1.1.7 is already in the list.'],
    [{ retired: true }, '1.1.7 is in the list and retired. Restore it instead.'],
  ])('words a name that is taken (%j)', async (details, text) => {
    const { user } = open({
      'PATCH /app-versions/8': () =>
        apiError(409, 'CATALOG_VERSION_TAKEN', 'taken', { id: 7, name: '1.1.7', ...details }),
    });
    await startEdit(user);
    await user.clear(field('Version'));
    await user.type(field('Version'), '1.1.7');
    await user.click(save());
    expect(await within(editor()).findByText(text)).toBeInTheDocument();
    expect(field('Version')).toHaveValue('1.1.7');
  });

  it('refuses the name of a build without asking the server', async () => {
    const { user, find } = open();
    await startEdit(user);
    await user.type(field('Version'), '(2.0.0)');
    await user.click(save());
    expect(
      await screen.findByText('This is the name of a build. Type the app version, 1.1.8'),
    ).toBeInTheDocument();
    expect(find('PATCH', '/app-versions/8')).toHaveLength(0);
  });

  it('names the models that keep a release date', async () => {
    const { user } = open({
      'PATCH /app-versions/7': () =>
        apiError(409, 'CATALOG_VERSION_SUPPORTED', 'supported', {
          models: [
            { id: 7, code: 'ACU**X', retired: false },
            { id: 9, code: 'ACU**Y', retired: true },
          ],
        }),
    });
    const form = await startEdit(user, '1.1.7');
    await user.click(within(form).getByRole('button', { name: 'Clear date' }));
    await user.click(save(form));
    expect(
      await within(form).findByText(/supported since this version: ACU\*\*X, ACU\*\*Y \(retired\)/),
    ).toBeInTheDocument();
    // Save is off while it runs and would drop the focus; the person goes on at the date.
    expect(within(form).getByRole('button', { name: /Released on/ })).toHaveFocus();
  });

  it('keeps the typed values when somebody else saved first, and applies them on top', async () => {
    let theirs: AppVersionDTO | null = null;
    const { user, find } = open({
      'GET /app-versions': () => (theirs ? [V7, theirs] : VERSIONS),
      'PATCH /app-versions/8': () => {
        if (theirs) return theirs;
        theirs = { ...V8, targetOn: '2027-02-10', updatedAt: T1 };
        return apiError(409, 'CATALOG_CHANGED', 'changed', {
          changedBy: userRef(6, 'Demo Manager'),
          changedAt: T1,
        });
      },
    });
    await startEdit(user);
    await user.type(field(/Note/), ' Later.');
    await user.click(save());
    expect(await screen.findByText(/Demo Manager saved a change on/)).toBeInTheDocument();
    expect(save()).toBeDisabled();
    await waitFor(async () => expect(await button('Show the new value')).toBeEnabled());
    await user.click(await button('Show the new value'));
    expect(within(editor()).getByText('Feb 10, 2027', { selector: 'dd' })).toBeInTheDocument();
    await user.click(await button('Apply mine again'));
    await waitFor(() => expect(find('PATCH', '/app-versions/8')).toHaveLength(2));
    expect(find('PATCH', '/app-versions/8')[1]!.body).toEqual({
      note: 'First models for VN. Later.',
      updatedAt: T1,
    });
  });

  it('meets a change that arrived in the background with the updatedAt it was opened with', async () => {
    let list = VERSIONS;
    const { user, find, queryClient } = open({ 'GET /app-versions': () => list });
    await startEdit(user);
    await user.type(field(/Note/), '!');
    list = [V7, { ...V8, note: 'Theirs', updatedAt: T1 }];
    await queryClient.invalidateQueries({ queryKey: qk.appVersions });
    expect(within(await row('1.1.8')).getByText('Theirs')).toBeInTheDocument();
    expect(field(/Note/)).toHaveValue('First models for VN.!');
    await user.click(save());
    await waitFor(() =>
      expect(find('PATCH', '/app-versions/8')[0]?.body).toMatchObject({ updatedAt: V8.updatedAt }),
    );
  });

  it.each([
    ['retired', 422, 'CATALOG_VERSION_RETIRED', [{ ...V8, retired: true }]],
    ['deleted', 404, 'CATALOG_VERSION_NOT_FOUND', []],
  ] as const)(
    'keeps the editor when the version was %s meanwhile',
    async (what, status, code, after) => {
      let refused = false;
      const { user } = open({
        'GET /app-versions': () => (refused ? [V7, ...after] : VERSIONS),
        'PATCH /app-versions/8': () => {
          refused = true;
          return apiError(status, code, what);
        },
      });
      await startEdit(user);
      await user.type(field(/Note/), ' More.');
      await user.click(save());
      expect(
        await screen.findByText(new RegExp(`This version was ${what} meanwhile`)),
      ).toBeInTheDocument();
      expect(field(/Note/)).toHaveValue('First models for VN. More.');
    },
  );

  it('names the planned models before it retires', async () => {
    const { user, find } = open({
      'GET /catalog/models': [
        makeModel({ id: 1, code: 'ACU**X', appSupport: makeSupport('planned', V8) }),
        makeModel({ id: 2, code: 'ACU**Y', appSupport: makeSupport('planned', V8) }),
        makeModel({ id: 3, code: 'ACU**Z', appSupport: makeSupport('planned', V10) }),
        makeModel({ id: 4, code: 'OLD', retiredAt: T1, appSupport: makeSupport('planned', V8) }),
      ],
      'POST /app-versions/8/retire': { ...V8, retired: true },
    });
    await user.click(await button('Retire 1.1.8'));
    expect(await screen.findByText(/2 models \(ACU\*\*X, ACU\*\*Y\)/)).toHaveTextContent(
      'This plan stays until somebody changes it.',
    );
    // The button that asked is off now: the focus is on the question, which is read out.
    expect(screen.getByRole('group', { name: /^Retire 1\.1\.8\? Planned for it/ })).toHaveFocus();
    expect(find('POST', '/app-versions/8/retire')).toHaveLength(0);
    // The button of the row is off; the one of the question retires.
    await user.click(screen.getAllByRole('button', { name: 'Retire 1.1.8' }).at(-1)!);
    await waitFor(() => expect(find('POST', '/app-versions/8/retire')).toHaveLength(1));
    await waitFor(() => expect(screen.queryByText(/This plan stays/)).toBeNull());
  });

  it('restores a retired version', async () => {
    const { user, find } = open({ 'POST /app-versions/3/restore': V3 });
    await user.click(await button('Expand Retired'));
    await user.click(await button('Restore 1.1.3'));
    await waitFor(() => expect(find('POST', '/app-versions/3/restore')).toHaveLength(1));
  });

  it('says in the list and before retiring that server features start in the version', async () => {
    const { user } = open({
      'GET /app-versions': [{ ...V8, plannedModels: 0, serverModels: 3 }],
    });
    const row = (await screen.findByRole('cell', { name: '1.1.8' })).closest('tr')!;
    const titles = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(
      within(row).getAllByRole('cell')[titles.indexOf('Server features start')],
    ).toHaveTextContent('3 models');
    await user.click(await button('Retire 1.1.8'));
    expect(screen.getByRole('group', { name: /^Retire 1\.1\.8\?/ })).toHaveTextContent(
      'Server features start in it in 3 models. These values stay.',
    );
  });

  it('names a model once that uses the version by its app support and its server features', async () => {
    const warning = jest.spyOn(toast, 'warning');
    const both = { id: 7, code: 'ACU**X', retired: false };
    const { user } = open({
      'DELETE /app-versions/10': () =>
        apiError(409, 'CATALOG_IN_USE', 'used', {
          count: 2,
          models: [both],
          serverModels: [both, { id: 8, code: 'ACN**F', retired: false }],
          releases: 0,
        }),
    });
    await user.click(await button('Delete 1.1.10'));
    await user.click(within(await question()).getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(JSON.stringify(warning.mock.calls)).toContain(
        '1.1.10 is used by ACU**X, ACN**F. Retire it instead.',
      ),
    );
  });

  it('asks before it deletes, and says what uses the version by then', async () => {
    const warning = jest.spyOn(toast, 'warning');
    const { user } = open({
      'DELETE /app-versions/10': () =>
        apiError(409, 'CATALOG_IN_USE', 'used', {
          count: 3,
          models: [{ id: 7, code: 'ACU**X', retired: true }],
          releases: 2,
        }),
    });
    await user.click(await button('Delete 1.1.10'));
    const asked = await question();
    expect(asked).toHaveTextContent('Delete version 1.1.10?');
    await user.click(within(asked).getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(JSON.stringify(warning.mock.calls)).toContain(
        '1.1.10 is used by ACU**X (retired), 2 releases. Retire it instead.',
      ),
    );
  });

  it('adds a version and is ready for the next one', async () => {
    const { user, find } = open({ 'POST /app-versions': makeVersion(11, '1.2.1') });
    const form = await screen.findByRole('form', { name: 'Add version' });
    await user.click(within(form).getByRole('button', { name: 'Add version' }));
    expect(await within(form).findByText('Required')).toBeInTheDocument();
    expect(find('POST', '/app-versions')).toHaveLength(0);
    await user.type(field('Version', form), 'v1.2.1');
    await pickDay(user, form, /Planned release/, /December 31st, 2026/);
    await user.click(within(form).getByRole('button', { name: 'Add version' }));
    await waitFor(() =>
      expect(find('POST', '/app-versions').map((c) => c.body)).toEqual([
        { name: '1.2.1', targetOn: '2026-12-31', releasedOn: null, note: null },
      ]),
    );
    await waitFor(() => expect(field('Version', form)).toHaveValue(''));
    expect(field('Version', form)).toHaveFocus();
  });

  it('takes the person to a planned date that is missing', async () => {
    const { user } = open();
    const form = await screen.findByRole('form', { name: 'Add version' });
    await user.type(field('Version', form), '1.2.1{Enter}');
    await waitFor(() =>
      expect(within(form).getByRole('button', { name: /Planned release/ })).toHaveFocus(),
    );
  });

  it('invites to add the first version, and tells others who does', async () => {
    const { unmount } = open({ 'GET /app-versions': [] });
    expect(await screen.findByText('Add the first one below.')).toBeInTheDocument();
    unmount();
    open({ editor: false, 'GET /app-versions': [] });
    expect(await screen.findByText('A lead or manager adds the versions.')).toBeInTheDocument();
  });

  it.each([
    ['Escape', (user: User) => user.keyboard('{Escape}')],
    ['the ×', async (user: User) => user.click(await button('Close'))],
  ])('asks first when %s would lose the typed text of either form', async (_how, leave) => {
    const { user, onClose } = open();
    const form = await screen.findByRole('form', { name: 'Add version' });
    await user.type(field('Version', form), '1.3');
    await leave(user);
    await user.click(within(await question()).getByRole('button', { name: 'Keep editing' }));
    expect(onClose).not.toHaveBeenCalled();
    expect(field('Version', form)).toHaveValue('1.3');
    await user.clear(field('Version', form));
    await startEdit(user);
    await user.type(field(/Note/), '!');
    await leave(user);
    await user.click(
      within(await question()).getByRole('button', { name: 'Close without saving' }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes at once when nothing was typed', async () => {
    const { user, onClose } = open();
    await startEdit(user);
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks before Cancel or another row takes typed values away', async () => {
    const { user } = open();
    await startEdit(user);
    await user.type(field(/Note/), '!');
    await user.click(await button('Edit 1.1.7'));
    await user.click(within(await question()).getByRole('button', { name: 'Keep editing' }));
    expect(field(/Note/)).toHaveValue('First models for VN.!');
    await user.click(within(editor()).getByRole('button', { name: 'Cancel' }));
    await user.click(
      within(await question()).getByRole('button', { name: 'Close without saving' }),
    );
    expect(screen.queryByRole('form', { name: 'Edit 1.1.8' })).toBeNull();
  });

  it('words the dialog in Thai', async () => {
    window.localStorage.setItem('tmt.locale', 'th');
    const { user } = open();
    expect(await screen.findByRole('dialog', { name: 'เวอร์ชันของแอป' })).toBeInTheDocument();
    expect(await row('1.1.8')).toHaveTextContent('1.1.820 ม.ค. 2027ยังไม่ออก2 รุ่น0');
    await user.click(await button('แก้ไข 1.1.8'));
    const form = screen.getByRole('form', { name: 'แก้ไข 1.1.8' });
    expect(form).toHaveTextContent('ระบบไม่เปลี่ยนเป็นรองรับแล้วให้เอง');
    expect(screen.getByRole('button', { name: 'เพิ่มเวอร์ชัน' })).toBeInTheDocument();
  });
});
