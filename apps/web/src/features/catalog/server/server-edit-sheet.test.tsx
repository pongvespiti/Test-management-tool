import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { act, screen, waitFor, within } from '@testing-library/react';
import type {
  AppVersionDTO,
  CatalogModelDetailDTO,
  CatalogServerValueDTO,
  CatalogStaleServerValueDTO,
} from '@tmt/shared';
import { apiError, mockApi, openUrl, userRef, type ApiCall } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import {
  editorAuth,
  makeModel,
  makeServerValue,
  makeVersion,
  serverTeamAuth,
} from '../test-fixtures';
import { ServerTab } from './server-tab';

const V7 = makeVersion(7, '1.1.7', { releasedOn: '2026-12-01' });
const V8 = makeVersion(8, '1.1.8');
const T1 = '2026-12-05T00:00:00.000Z';
const T2 = '2026-12-20T07:05:00.000Z';
const OTHER = userRef(6, 'Demo Manager');
const SAVE = 'PUT /catalog/server-enablements';
/** Classes 25 (250) and 60 (600), markets TH and TW. */
const model = makeModel();
/** Class 25 is on from 1.1.8, for class 60 nothing is entered. */
const stored = [makeServerValue(250, V8, { updatedAt: T1 })];

interface Server {
  values: CatalogServerValueDTO[];
  versions: AppVersionDTO[];
  features: { id: number; name: string; nameTh: string | null }[];
}

async function open({
  of = model,
  auth = serverTeamAuth(),
  api = {},
  server = {},
}: {
  of?: CatalogModelDetailDTO;
  auth?: ReturnType<typeof editorAuth>;
  api?: Record<string, unknown>;
  server?: Partial<Server>;
} = {}) {
  openUrl('/catalog/7?tab=server');
  /** What the reads answer; a test changes it to play somebody else. */
  const now: Server = {
    values: stored,
    versions: [V7, V8],
    features: [{ id: 1, name: 'Air card', nameTh: 'แอร์การ์ด' }],
    ...server,
  };
  const { calls } = mockApi({
    'GET /app-versions': () => now.versions,
    'GET /catalog/server-support': () => ({
      features: now.features,
      models: [{ modelId: 7, values: now.values }],
    }),
    'GET /catalog/history': [],
    'GET /catalog/models': [],
    [SAVE]: [],
    ...api,
  });
  const view = renderWithProviders(<ServerTab model={of} />, { auth });
  await view.user.click(await screen.findByRole('button', { name: 'Edit Air card' }));
  return { calls, now, ...view, panel: within(await screen.findByRole('dialog')) };
}
type Panel = Awaited<ReturnType<typeof open>>['panel'];
type User = Awaited<ReturnType<typeof open>>['user'];

const line = (panel: Panel, name: string) => within(panel.getByRole('group', { name }));
const set = (user: User, panel: Panel, name: string, value: string) =>
  user.click(line(panel, name).getByRole('radio', { name: value }));
const pick = async (user: User, panel: Panel, name: string, version: string) => {
  await user.click(panel.getByRole('combobox', { name: `Start version of ${name}` }));
  await user.click(await screen.findByRole('option', { name: version }));
};
const forMarket = async (user: User, panel: Panel, code: string, market: string) => {
  await user.click(panel.getByRole('button', { name: `Set ${code} for one market` }));
  await user.click(await screen.findByRole('menuitem', { name: market }));
};
const save = (panel: Panel) => panel.getByRole('button', { name: 'Save' });
const bodies = (calls: ApiCall[]) => calls.filter((c) => c.method === 'PUT').map((c) => c.body);
const change = (classId: number, value: object, updatedAt: string | null, market = '') => ({
  classId,
  featureId: 1,
  market,
  updatedAt,
  value,
});
const effect = (panel: Panel) =>
  panel.getByRole('region', { name: 'What will change when you save' });

describe('edit panel of a server feature', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => window.localStorage.clear());

  it('shows what is stored, and cannot save without a change', async () => {
    const { panel } = await open();
    expect(panel.getByRole('heading', { name: /^Air card ?, ACU\*\*X$/ })).toBeInTheDocument();
    expect(line(panel, 'ACU25X').getByRole('radio', { name: 'On' })).toBeChecked();
    expect(line(panel, 'ACU25X').getByRole('combobox')).toHaveTextContent('From:1.1.8');
    expect(line(panel, 'ACU60X').getByRole('radio', { name: 'Not recorded' })).toBeChecked();
    expect(panel.getByText('Start version, all markets (TH, TW)')).toBeInTheDocument();
    expect(save(panel)).toBeDisabled();
    expect(panel.getByRole('button', { name: 'Discard' })).toBeDisabled();
  });

  it('asks for the start version of On, and sends what the person saw', async () => {
    const { user, panel, calls } = await open();
    await set(user, panel, 'ACU60X', 'On');
    expect(save(panel)).toBeDisabled();
    expect(panel.queryByRole('region')).not.toBeInTheDocument();
    await pick(user, panel, 'ACU60X', 'Every version');
    await set(user, panel, 'ACU25X', 'Off');
    expect(panel.getByText('2 unsaved changes')).toBeInTheDocument();
    expect(effect(panel)).toHaveTextContent(/ACU25XWill be on in 1\.1\.8.*Off/);
    expect(effect(panel)).toHaveTextContent(/ACU60XNot recorded.*On/);
    await user.type(panel.getByRole('textbox', { name: /Reason/ }), 'Seen in the lab.');
    await user.click(save(panel));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bodies(calls)).toEqual([
      {
        changes: [
          change(600, { state: 'on', fromVersionId: null }, null),
          change(250, { state: 'off' }, T1),
        ],
        reason: 'Seen in the lab.',
      },
    ]);
    expect(window.localStorage).toHaveLength(0);
  });

  it('sets a value and its start version with the keyboard only', async () => {
    const { user, panel, calls } = await open();
    act(() => line(panel, 'ACU60X').getByRole('radio', { name: 'Not recorded' }).focus());
    await user.keyboard('{ArrowLeft}{ArrowLeft} ');
    expect(line(panel, 'ACU60X').getByRole('radio', { name: 'On' })).toBeChecked();
    await user.tab();
    expect(panel.getByRole('combobox', { name: 'Start version of ACU60X' })).toHaveFocus();
    await user.keyboard('{Enter}');
    await screen.findByRole('option', { name: 'Every version' });
    await user.keyboard('{Home}{Enter}');
    await waitFor(() => expect(save(panel)).toBeEnabled());
    act(() => save(panel).focus());
    await user.keyboard('{Enter}');
    await waitFor(() =>
      expect(bodies(calls)).toEqual([
        { changes: [change(600, { state: 'on', fromVersionId: null }, null)] },
      ]),
    );
  });

  it('sets one market, tells what it had before, and takes the value away again', async () => {
    const { user, panel, calls } = await open();
    await forMarket(user, panel, 'ACU25X', 'TW');
    const own = line(panel, 'ACU25X, TW only');
    // Nothing is chosen for the person, and the focus waits there.
    expect(own.getAllByRole('radio').map((r) => r.textContent)).toEqual(['On', 'Off']);
    expect(own.getByRole('radio', { name: 'On' })).toHaveFocus();
    expect(save(panel)).toBeDisabled();
    await user.click(own.getByRole('radio', { name: 'Off' }));
    expect(effect(panel)).toHaveTextContent(/ACU25X, TW onlyWill be on in 1\.1\.8.*Off/);
    expect(effect(panel)).toHaveTextContent('ACU25X: Off in TW.');
    await user.click(panel.getByRole('button', { name: 'Remove the TW value of ACU25X' }));
    expect(panel.queryByRole('group', { name: 'ACU25X, TW only' })).not.toBeInTheDocument();
    expect(panel.getByRole('button', { name: 'Set ACU25X for one market' })).toHaveFocus();
    expect(save(panel)).toBeDisabled();
    expect(bodies(calls)).toEqual([]);
  });

  it('removes a stored value of a market, also of one the model no longer has', async () => {
    const { user, panel, calls } = await open({
      server: {
        values: [
          ...stored,
          makeServerValue(250, 'off', { market: 'TW', updatedAt: T1 }),
          makeServerValue(600, 'off', { market: 'VN', updatedAt: T2 }),
        ],
      },
    });
    expect(panel.getByText('VN, not a market of this model')).toBeInTheDocument();
    expect(line(panel, 'ACU60X, VN only').queryByRole('radio')).not.toBeInTheDocument();
    await user.click(panel.getByRole('button', { name: 'Remove the TW value of ACU25X' }));
    // One can think again.
    await user.click(panel.getByRole('button', { name: 'Keep the TW value of ACU25X' }));
    expect(line(panel, 'ACU25X, TW only').getByRole('radio', { name: 'Off' })).toBeChecked();
    await user.click(panel.getByRole('button', { name: 'Remove the TW value of ACU25X' }));
    await user.click(panel.getByRole('button', { name: 'Remove the VN value of ACU60X' }));
    // The model is not sold there, so no other value takes its place.
    expect(line(panel, 'ACU60X, VN only').getByText('Removed when you save.')).toBeInTheDocument();
    expect(effect(panel)).toHaveTextContent(/ACU60X, VN only.*Off.*changes to.*Not recorded/);
    await user.click(save(panel));
    await waitFor(() =>
      expect(bodies(calls)).toEqual([
        {
          changes: [
            change(250, { state: 'clear' }, T1, 'TW'),
            change(600, { state: 'clear' }, T2, 'VN'),
          ],
        },
      ]),
    );
  });

  it('has no line for one market when the model has one', async () => {
    const { panel } = await open({ of: makeModel({ markets: ['TH'] }) });
    expect(panel.queryByText('Set for one market')).not.toBeInTheDocument();
  });

  it('fills in all classes as unsaved changes and keeps the exceptions', async () => {
    const { user, panel, calls } = await open({
      server: { values: [...stored, makeServerValue(60 * 10, 'off', { market: 'TW' })] },
    });
    await user.click(panel.getByRole('button', { name: 'Set all 2 classes' }));
    const all = within(panel.getByRole('radiogroup', { name: 'Value of all 2 classes' }));
    await user.click(all.getByRole('radio', { name: 'On' }));
    const apply = panel.getByRole('button', { name: 'Apply' });
    expect(apply).toBeDisabled();
    await pick(user, panel, 'all 2 classes', '1.1.7');
    await user.click(apply);
    expect(bodies(calls)).toEqual([]);
    expect(panel.getAllByText('Not saved yet')).toHaveLength(2);
    expect(line(panel, 'ACU60X, TW only').getByRole('radio', { name: 'Off' })).toBeChecked();
    expect(effect(panel)).toHaveTextContent('ACU60X: Off in TW.');
    expect(panel.getByRole('button', { name: 'Set all 2 classes' })).toHaveFocus();
  });

  it('says what the other classes and markets are, so a missing value is not taken for Off', async () => {
    const { user, panel } = await open();
    await set(user, panel, 'ACU25X', 'Off');
    await forMarket(user, panel, 'ACU60X', 'TH');
    await user.click(line(panel, 'ACU60X, TH only').getByRole('radio', { name: 'On' }));
    await pick(user, panel, 'ACU60X, TH only', '1.1.7');
    expect(effect(panel)).toHaveTextContent(/1 of 2 classes from 1\.1\.7.*1 class Off/);
    await set(user, panel, 'ACU25X', 'Not recorded');
    expect(effect(panel)).toHaveTextContent(/1 of 2 classes from 1\.1\.7.*1 class not recorded/);
    expect(effect(panel)).toHaveTextContent('TW: Not recorded');
  });

  it('asks before closing, keeps the draft in the browser and brings it back', async () => {
    const { user, panel, unmount } = await open();
    await set(user, panel, 'ACU25X', 'Off');
    await user.keyboard('{Escape}');
    const question = within(await screen.findByRole('alertdialog'));
    expect(
      question.getByText(/This browser keeps them until you save or discard them/),
    ).toBeTruthy();
    await user.click(question.getByRole('button', { name: 'Close without saving' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    unmount();
    const again = await open();
    expect(again.panel.getByText(/Your unsaved changes are back/)).toBeInTheDocument();
    expect(line(again.panel, 'ACU25X').getByRole('radio', { name: 'Off' })).toBeChecked();
    await again.user.click(again.panel.getByRole('button', { name: 'Discard' }));
    expect(line(again.panel, 'ACU25X').getByRole('radio', { name: 'On' })).toBeChecked();
    expect(window.localStorage).toHaveLength(0);
    // Nothing to ask about any more.
    await again.user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  const theirs = makeServerValue(250, V7, { updatedAt: T2, updatedBy: OTHER });
  const stale: CatalogStaleServerValueDTO = {
    classId: 250,
    classCode: 'ACU25X',
    featureId: 1,
    featureName: 'Air card',
    market: '',
    value: theirs,
    changedBy: OTHER,
    changedAt: T2,
  };
  const conflicting = async () => {
    let refused = false;
    const view = await open({
      api: {
        [SAVE]: () => {
          if (refused) return [];
          refused = true;
          view.now.values = [theirs];
          return apiError(409, 'CATALOG_CHANGED', 'changed', { serverValues: [stale] });
        },
      },
    });
    await set(view.user, view.panel, 'ACU25X', 'Off');
    await set(view.user, view.panel, 'ACU60X', 'Off');
    await view.user.click(save(view.panel));
    await view.panel.findByText(/^ACU25X is now: On from 1\.1\.7 \(Demo Manager, Dec 20, 2026/);
    return view;
  };

  it('names what somebody else changed and saves mine on top of it', async () => {
    const { user, panel, calls } = await conflicting();
    expect(save(panel)).toBeDisabled();
    await user.click(panel.getByRole('button', { name: 'Keep mine' }));
    await user.click(save(panel));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bodies(calls)[1]).toEqual({
      changes: [change(250, { state: 'off' }, T2), change(600, { state: 'off' }, null)],
    });
  });

  it('takes theirs and keeps every other change', async () => {
    const { user, panel, calls } = await conflicting();
    await user.click(panel.getByRole('button', { name: 'Take theirs' }));
    expect(line(panel, 'ACU25X').getByRole('combobox')).toHaveTextContent('1.1.7');
    expect(panel.getByText('1 unsaved change')).toBeInTheDocument();
    await user.click(save(panel));
    await waitFor(() => expect(bodies(calls)).toHaveLength(2));
    expect(bodies(calls)[1]).toEqual({ changes: [change(600, { state: 'off' }, null)] });
  });

  it('has nothing left to save when somebody else saved the same value', async () => {
    const { user, panel, now, calls } = await open({
      api: {
        [SAVE]: () => {
          now.values = [makeServerValue(250, 'off', { updatedAt: T2, updatedBy: OTHER })];
          return apiError(409, 'CATALOG_CHANGED', 'Changed', {
            serverValues: [
              {
                classId: 250,
                classCode: 'ACU25X',
                featureId: 1,
                featureName: 'Air card',
                market: '',
                value: now.values[0],
                changedBy: OTHER,
                changedAt: T2,
              },
            ],
          });
        },
      },
    });
    await set(user, panel, 'ACU25X', 'Off');
    await user.click(save(panel));
    await waitFor(() => expect(panel.queryByText('Not saved yet')).not.toBeInTheDocument());
    // Both want the same: there is nothing to choose, to save or to ask about.
    expect(panel.queryByRole('button', { name: 'Keep mine' })).not.toBeInTheDocument();
    expect(panel.getByRole('button', { name: 'Discard' })).toBeDisabled();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(window.localStorage.length).toBe(0);
    expect(bodies(calls)).toHaveLength(1);
  });

  it('does not ask again about a line that starts from their value', async () => {
    const { user, panel, calls } = await conflicting();
    // Setting it to theirs answers the question; what comes after is a change of its own.
    await set(user, panel, 'ACU25X', 'On');
    await pick(user, panel, 'ACU25X', '1.1.7');
    expect(panel.queryByRole('button', { name: 'Keep mine' })).not.toBeInTheDocument();
    await set(user, panel, 'ACU25X', 'Off');
    expect(panel.queryByRole('button', { name: 'Keep mine' })).not.toBeInTheDocument();
    await user.click(save(panel));
    await waitFor(() => expect(bodies(calls)).toHaveLength(2));
    expect(bodies(calls)[1]).toMatchObject({
      changes: [change(600, { state: 'off' }, null), change(250, { state: 'off' }, T2)],
    });
  });

  it('does not show a draft to another person on the same browser', async () => {
    const first = await open();
    await set(first.user, first.panel, 'ACU25X', 'Off');
    expect(window.localStorage.length).toBe(1);
    first.unmount();
    const auth = serverTeamAuth();
    const second = await open({ auth: { ...auth, user: { ...auth.user!, id: 99 } } });
    expect(line(second.panel, 'ACU25X').getByRole('radio', { name: 'On' })).toBeChecked();
    expect(second.panel.queryByText(/changes are back/)).not.toBeInTheDocument();
  });

  it('says which version went away, and keeps the rest', async () => {
    const view = await open({
      api: {
        [SAVE]: () => {
          view.now.versions = [V7];
          return apiError(422, 'BAD_APP_VERSION', 'bad', { versionIds: [8] });
        },
      },
    });
    const { user, panel } = view;
    await set(user, panel, 'ACU60X', 'On');
    await pick(user, panel, 'ACU60X', '1.1.8');
    await user.click(save(panel));
    expect(
      await panel.findByText(
        'Version 1.1.8 was retired or deleted meanwhile. Choose another one for: ACU60X.',
      ),
    ).toBeInTheDocument();
    expect(save(panel)).toBeDisabled();
    await pick(user, panel, 'ACU60X', '1.1.7');
    expect(save(panel)).toBeEnabled();
  });

  it('stays open and says it when the feature goes away', async () => {
    const view = await open({
      api: {
        [SAVE]: () => {
          view.now.features = [];
          return apiError(404, 'CATALOG_SERVER_FEATURE_NOT_FOUND', 'gone', { featureIds: [1] });
        },
      },
    });
    await set(view.user, view.panel, 'ACU25X', 'Off');
    await view.user.click(save(view.panel));
    expect(
      await screen.findByText(
        'This feature was retired or deleted meanwhile. Nothing can be saved.',
      ),
    ).toBeInTheDocument();
    expect(save(view.panel)).toBeDisabled();
  });

  it('says who adds a missing version, and lets an editor of the catalog do it', async () => {
    const { panel, unmount } = await open();
    expect(
      panel.getByText(
        'Is a version missing? A lead, a manager or an administrator adds it under App versions.',
      ),
    ).toBeInTheDocument();
    unmount();
    const lead = await open({ auth: editorAuth() });
    await lead.user.click(lead.panel.getByRole('button', { name: 'App versions' }));
    expect(await screen.findByRole('dialog', { name: 'App versions' })).toBeInTheDocument();
  });

  it('offers a retired version only where it is stored', async () => {
    const { user, panel } = await open({
      server: { versions: [V7, { ...V8, retired: true, retiredAt: T1 }] },
    });
    await user.click(panel.getByRole('combobox', { name: 'Start version of ACU25X' }));
    const options = () => screen.getAllByRole('option').map((o) => o.textContent);
    expect(options()).toEqual(['Every version', '1.1.7', '1.1.8 (retired)']);
    await user.keyboard('{Escape}');
    await set(user, panel, 'ACU60X', 'On');
    await user.click(panel.getByRole('combobox', { name: 'Start version of ACU60X' }));
    expect(options()).toEqual(['Every version', '1.1.7']);
  });
});
