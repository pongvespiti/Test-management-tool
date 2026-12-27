import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { CatalogModelDetailDTO } from '@tmt/shared';
import { toast } from 'sonner';
import { apiError, mockApi, openUrl, userRef, type ApiCall } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { qk } from '@/services/keys';
import { createTestQueryClient, renderWithProviders } from '@/test/render';
import { ModelPage } from '../model-page';
import {
  editorAuth,
  freezeToday,
  makeModel,
  makeSupport,
  makeSupportEntry,
  makeVersion,
} from '../test-fixtures';

const T1 = '2026-12-20T07:05:00.000Z';
const V7 = makeVersion(7, '1.1.7', { targetOn: '2026-12-01', releasedOn: '2026-12-01' });
const V8 = makeVersion(8, '1.1.8', { targetOn: '2027-01-20' });
const V9 = makeVersion(9, '1.1.9', { targetOn: '2027-03-31' });
const VERSIONS = [V7, V8, V9];

const planned = makeModel({ appSupport: makeSupport('planned', V8) });
const notSet = makeModel();
/** The same model after somebody else saved. */
const theirs = (appSupport: CatalogModelDetailDTO['appSupport']) => ({ ...planned, appSupport });
const refusedWithChange = () =>
  apiError(409, 'CATALOG_CHANGED', 'Someone else changed this record first', {
    changedBy: userRef(6, 'Demo Manager'),
    changedAt: T1,
  });
/** Refuses the first save only. */
const onceRefused = (answer: () => Response) => {
  let n = 0;
  return () => (n++ === 0 ? answer() : []);
};

function open(
  model: CatalogModelDetailDTO = planned,
  api: Record<string, unknown> = {},
  queryClient = createTestQueryClient(),
) {
  openUrl('/catalog/7?tab=status');
  const mock = mockApi({
    'GET /catalog/models': [model],
    'GET /catalog/models/7': model,
    'GET /catalog/history': [],
    'GET /app-versions': VERSIONS,
    'PUT /catalog/app-support': [],
    ...api,
  });
  return {
    ...mock,
    ...renderWithProviders(<ModelPage modelId={7} />, { auth: editorAuth(), queryClient }),
  };
}

type User = ReturnType<typeof open>['user'];
const sent = (find: (m: string, p: string) => ApiCall[]) =>
  find('PUT', '/catalog/app-support').map((c) => c.body);
const panel = () => screen.getByRole('dialog');
const openPanel = async (user: User, name = 'Change plan') => {
  await user.click(await screen.findByRole('button', { name }));
  return screen.findByRole('dialog');
};
const newPlan = () => within(panel()).getByRole('combobox', { name: 'New plan' });
const pick = async (user: User, option: string) => {
  await waitFor(() => expect(newPlan()).toBeEnabled());
  await user.click(newPlan());
  await user.click(await screen.findByRole('option', { name: option }));
};
const offered = async (user: User) => {
  await waitFor(() => expect(newPlan()).toBeEnabled());
  await user.click(newPlan());
  const names = (await screen.findAllByRole('option')).map((o) => o.textContent);
  await user.keyboard('{Escape}');
  return names;
};
const button = (name: string) => within(panel()).getByRole('button', { name });
const reason = () => within(panel()).getByRole('textbox', { name: 'Reason' });

describe('change plan panel', () => {
  beforeEach(() => {
    freezeToday();
  });
  afterEach(() => {
    jest.useRealTimers();
    window.localStorage.clear();
    setCurrentLocale('en');
  });

  it('shows what is now and offers the choices that fit', async () => {
    const { user } = open();
    const sheet = await openPanel(user);
    expect(sheet).toHaveAccessibleName('Change the plan of ACU**X');
    expect(sheet).toHaveAccessibleDescription('The reason is kept in its history.');
    expect(within(sheet).getByText('Planned for 1.1.8')).toBeInTheDocument();
    expect(await offered(user)).toEqual([
      'Planned for 1.1.8',
      'Planned for 1.1.9',
      'Supported since 1.1.7',
      'Not planned',
      'Not set',
    ]);
    expect(button('Save')).toBeDisabled();
  });

  it('tells how much later a move is and saves it only with a reason', async () => {
    const { user, find } = open();
    await openPanel(user);
    await pick(user, 'Planned for 1.1.9');
    expect(panel()).toHaveTextContent('70 days later: Jan 20, 2027 becomes Mar 31, 2027.');
    expect(reason()).toBeRequired();
    expect(button('Move to 1.1.9')).toBeDisabled();
    await user.type(reason(), 'Eco must be tested again.');
    await user.click(button('Move to 1.1.9'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent(find)).toEqual([
      {
        models: [{ modelId: 7, updatedAt: planned.appSupport!.updatedAt }],
        status: 'planned',
        versionId: 9,
        reason: 'Eco must be tested again.',
      },
    ]);
  });

  it('asks no reason for the first plan of a model, which was Not set', async () => {
    const { user, find } = open(notSet);
    await openPanel(user, 'Choose version');
    expect(await offered(user)).not.toContain('Not set');
    await pick(user, 'Planned for 1.1.8');
    expect(reason()).not.toBeRequired();
    await user.click(button('Plan for 1.1.8'));
    await waitFor(() =>
      expect(sent(find)).toEqual([
        { models: [{ modelId: 7, updatedAt: null }], status: 'planned', versionId: 8 },
      ]),
    );
  });

  it('words the button after what it does', async () => {
    const { user } = open();
    await openPanel(user);
    for (const [option, label] of [
      ['Supported since 1.1.7', 'Set supported since 1.1.7'],
      ['Not planned', 'Set to Not planned'],
      ['Not set', 'Clear to Not set'],
    ] as const) {
      await pick(user, option);
      expect(button(label)).toBeDisabled();
    }
  });

  it('says that a released plan was missed, and confirms it without a reason', async () => {
    const { user } = open(makeModel({ appSupport: makeSupport('planned', V7) }));
    const sheet = await openPanel(user);
    expect(sheet).toHaveAccessibleDescription(
      'This model missed 1.1.7. The reason is kept in its history.',
    );
    await pick(user, 'Supported since 1.1.7');
    expect(button('Confirm support')).toBeEnabled();
  });

  it('shows the last three changes and leads to all of them', async () => {
    const history = [
      makeSupportEntry(1, null, ['planned', V7], { reason: 'Asked for.' }),
      makeSupportEntry(2, ['planned', V7], ['planned', V9]),
      makeSupportEntry(3, ['planned', V9], ['planned', V8]),
      makeSupportEntry(4, ['planned', V8], ['not_planned', null]),
    ];
    const { user } = open(planned, { 'GET /catalog/history': history });
    const sheet = await openPanel(user);
    const titles = await within(sheet).findAllByRole('listitem');
    expect(titles.map((li) => li.querySelector('p')!.textContent)).toEqual([
      'Plan changed',
      'Moved earlier, 1.1.9 to 1.1.8',
      'Moved later, 1.1.7 to 1.1.9',
    ]);
    await user.click(button('See all 4'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Changes of the plan' })).toHaveFocus(),
    );
  });

  it('closes at once when nothing was typed, and asks first when something was', async () => {
    const { user } = open();
    await openPanel(user);
    await user.click(button('Cancel'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await openPanel(user);
    await user.type(reason(), 'Late');
    await user.keyboard('{Escape}');
    const question = await screen.findByRole('alertdialog');
    expect(question).toHaveTextContent('Close without saving?');
    await user.click(within(question).getByRole('button', { name: 'Keep editing' }));
    expect(reason()).toHaveValue('Late');
    await user.click(button('Close'));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Close without saving',
      }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the typed values after a 409 and saves them on top when asked', async () => {
    let saved = false;
    const newest = theirs(makeSupport('not_planned', null, T1));
    const { user, find } = open(planned, {
      'GET /catalog/models': () => [saved ? newest : planned],
      'PUT /catalog/app-support': onceRefused(() => {
        saved = true;
        return refusedWithChange();
      }),
    });
    await openPanel(user);
    await pick(user, 'Planned for 1.1.9');
    await user.type(reason(), 'Late');
    await user.click(button('Move to 1.1.9'));
    await waitFor(() => expect(panel()).toHaveTextContent('Demo Manager saved a change on'));
    expect(reason()).toHaveValue('Late');
    expect(newPlan()).toHaveTextContent('Planned for 1.1.9');
    await waitFor(() => expect(button('Show the new value')).toBeEnabled());
    await user.click(button('Show the new value'));
    expect(panel()).toHaveTextContent('App supportNot planned');
    await user.click(button('Apply mine again'));
    await waitFor(() => expect(sent(find)).toHaveLength(2));
    expect(sent(find)[1]).toEqual({
      models: [{ modelId: 7, updatedAt: T1 }],
      status: 'planned',
      versionId: 9,
      reason: 'Late',
    });
  });

  it('applies on top of a value that was cleared to Not set meanwhile', async () => {
    let saved = false;
    const { user, find } = open(planned, {
      'GET /catalog/models': () => [saved ? theirs(null) : planned],
      'PUT /catalog/app-support': onceRefused(() => {
        saved = true;
        return refusedWithChange();
      }),
    });
    await openPanel(user);
    await pick(user, 'Planned for 1.1.9');
    await user.type(reason(), 'Late');
    await user.click(button('Move to 1.1.9'));
    await waitFor(() => expect(button('Apply mine again')).toBeEnabled());
    await user.click(button('Apply mine again'));
    await waitFor(() => expect(sent(find)).toHaveLength(2));
    expect(sent(find)[1]).toMatchObject({ models: [{ modelId: 7, updatedAt: null }] });
  });

  it('says that nothing was saved when somebody else saved the same plan', async () => {
    const warning = jest.spyOn(toast, 'warning');
    let saved = false;
    const { user, find } = open(planned, {
      'GET /catalog/models': () => [saved ? theirs(makeSupport('planned', V9, T1)) : planned],
      'PUT /catalog/app-support': onceRefused(() => {
        saved = true;
        return refusedWithChange();
      }),
    });
    await openPanel(user);
    await pick(user, 'Planned for 1.1.9');
    await user.type(reason(), 'Late');
    await user.click(button('Move to 1.1.9'));
    await waitFor(() => expect(button('Apply mine again')).toBeEnabled());
    await user.click(button('Apply mine again'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(warning).toHaveBeenCalledWith(
      'ACU**X: already as you chose. Nothing of yours was saved.',
      expect.anything(),
    );
    expect(sent(find)).toHaveLength(1);
    warning.mockRestore();
  });

  it('returns to the form when applying now needs a reason', async () => {
    let saved = false;
    const newest = { ...notSet, appSupport: makeSupport('planned', V8, T1) };
    const { user, find } = open(notSet, {
      'GET /catalog/models': () => [saved ? newest : notSet],
      'PUT /catalog/app-support': onceRefused(() => {
        saved = true;
        return refusedWithChange();
      }),
    });
    await openPanel(user, 'Choose version');
    await pick(user, 'Planned for 1.1.9');
    await user.click(button('Plan for 1.1.9'));
    await waitFor(() => expect(button('Apply mine again')).toBeEnabled());
    await user.click(button('Apply mine again'));
    expect(within(panel()).queryByText(/saved a change on/)).not.toBeInTheDocument();
    expect(panel()).toHaveTextContent('This change needs a reason.');
    expect(reason()).toBeRequired();
    expect(button('Move to 1.1.9')).toBeDisabled();
    expect(sent(find)).toHaveLength(1);
    await user.type(reason(), 'Late');
    expect(panel()).not.toHaveTextContent('This change needs a reason.');
    expect(button('Move to 1.1.9')).toBeEnabled();
  });

  it('reads the models again on request when that failed after a 409', async () => {
    let reads = 0;
    let refused = false;
    const { user } = open(planned, {
      // The model list cannot be read the first time after the refusal.
      'GET /catalog/models': () =>
        refused && reads++ === 0 ? apiError(500, 'INTERNAL', 'No answer') : [planned],
      'PUT /catalog/app-support': () => {
        refused = true;
        return refusedWithChange();
      },
    });
    await openPanel(user);
    await pick(user, 'Not planned');
    await user.type(reason(), 'Stopped');
    await user.click(button('Set to Not planned'));
    await user.click(await within(panel()).findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(button('Apply mine again')).toBeEnabled());
    expect(reason()).toHaveValue('Stopped');
  });

  it('keeps what it showed when the page refreshes behind it', async () => {
    let n = 0;
    const queryClient = createTestQueryClient();
    const { user, find } = open(
      planned,
      {
        'GET /catalog/models/7': () =>
          n++ === 0 ? planned : theirs(makeSupport('planned', V9, T1)),
      },
      queryClient,
    );
    await openPanel(user);
    await pick(user, 'Not planned');
    await queryClient.invalidateQueries({ queryKey: qk.catalog });
    await user.type(reason(), 'Stopped');
    await user.click(button('Set to Not planned'));
    await waitFor(() =>
      expect(sent(find)[0]).toMatchObject({
        models: [{ modelId: 7, updatedAt: planned.appSupport!.updatedAt }],
      }),
    );
  });

  it('gives a message when the version was released meanwhile, and keeps the reason', async () => {
    let released = false;
    const { user, find } = open(planned, {
      'GET /app-versions': () =>
        released ? [V7, V8, { ...V9, releasedOn: '2026-12-22' }] : VERSIONS,
      'PUT /catalog/app-support': () => {
        released = true;
        return apiError(422, 'CATALOG_VERSION_RELEASED', 'released');
      },
    });
    await openPanel(user);
    await pick(user, 'Planned for 1.1.9');
    await user.type(reason(), 'Late');
    await user.click(button('Move to 1.1.9'));
    await waitFor(() => expect(panel()).toHaveTextContent('This version is released now'));
    expect(reason()).toHaveValue('Late');
    await waitFor(() => expect(newPlan()).not.toHaveTextContent('1.1.9'));
    expect(button('Save')).toBeDisabled();
    expect(sent(find)).toHaveLength(1);
  });

  it('says that there is no version, and still lets the status be set', async () => {
    const { user } = open(notSet, { 'GET /app-versions': [] });
    await openPanel(user, 'Choose version');
    expect(await offered(user)).toEqual(['Not planned']);
    expect(panel()).toHaveTextContent('There is no app version to choose yet.');
  });

  it('opens App versions when the version of the model is the only one', async () => {
    const { user } = open(planned, { 'GET /app-versions': [V8] });
    await openPanel(user);
    expect(await offered(user)).toEqual(['Planned for 1.1.8', 'Not planned', 'Not set']);
    expect(panel()).toHaveTextContent('There is no other app version to choose yet.');
    await user.click(within(panel()).getByRole('button', { name: 'App versions' }));
    expect(await screen.findByRole('dialog', { name: 'App versions' })).toBeInTheDocument();
  });

  it('opens App versions when there is none, and then offers the new one; the reason stays', async () => {
    let list: typeof VERSIONS = [];
    const { user } = open(notSet, {
      'GET /app-versions': () => list,
      'POST /app-versions': () => {
        list = [V8];
        return V8;
      },
    });
    await openPanel(user, 'Choose version');
    await user.type(reason(), 'Asked for.');
    await user.click(await screen.findByRole('button', { name: 'App versions' }));
    const dialog = await screen.findByRole('dialog', { name: 'App versions' });
    const form = await within(dialog).findByRole('form', { name: 'Add version' });
    await user.type(within(form).getByRole('textbox', { name: 'Version' }), '1.1.8');
    await user.click(within(form).getByRole('button', { name: /Planned release/ }));
    await user.click(await screen.findByRole('button', { name: /December 31st, 2026/ }));
    await user.click(within(form).getByRole('button', { name: 'Add version' }));
    await within(dialog).findByRole('cell', { name: '1.1.8' });
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(panel()).toHaveAccessibleName('Change the plan of ACU**X'));
    await waitFor(() => expect(newPlan()).toHaveFocus());
    await waitFor(() =>
      expect(panel()).not.toHaveTextContent('There is no app version to choose yet.'),
    );
    expect(reason()).toHaveValue('Asked for.');
    await pick(user, 'Planned for 1.1.8');
    expect(button('Plan for 1.1.8')).toBeEnabled();
  });

  it('words the panel in Thai', async () => {
    window.localStorage.setItem('tmt.locale', 'th');
    const { user } = open();
    const sheet = await openPanel(user, 'เปลี่ยนแผน');
    expect(sheet).toHaveAccessibleName('เปลี่ยนแผนของ ACU**X');
    expect(within(sheet).getByText('ตอนนี้')).toBeInTheDocument();
    expect(within(sheet).getByText('แผนใหม่')).toBeInTheDocument();
  });
});
