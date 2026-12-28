import { describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { apiError, mockApi, userRef } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import {
  editorAuth,
  makeClass,
  makeModel,
  makeServerValue,
  makeVersion,
  serverTeamAuth,
} from '../test-fixtures';
import { ServerModelsSheet } from './server-models-sheet';
import { SetServerFeatureButton } from './set-server-feature-button';

const V7 = makeVersion(7, '1.1.7', { releasedOn: '2026-12-01' });
const V8 = makeVersion(8, '1.1.8');
const T1 = '2026-12-05T00:00:00.000Z';
const T2 = '2026-12-20T07:05:00.000Z';
const SAVE = 'PUT /catalog/server-enablements';

/** Classes 25 (250) and 60 (600), markets TH and TW. */
const acu = makeModel();
const ack = makeModel({
  id: 8,
  code: 'ACK**D',
  markets: ['VN'],
  classes: [makeClass({ id: 350, size: 35, code: 'ACK35D' })],
});
const empty = makeModel({ id: 9, code: 'ACN**E', classes: [] });
const values = [
  makeServerValue(250, 'off', { updatedAt: T1 }),
  makeServerValue(600, V7, { updatedAt: T1 }),
  makeServerValue(250, 'off', { market: 'TW', updatedAt: T1 }),
];

/** As the 409 names a value; `value` is what is stored now. */
const stale = {
  classId: 250,
  classCode: 'ACU25X',
  featureId: 1,
  featureName: 'Air card',
  market: '',
  value: null,
  changedBy: userRef(6, 'Demo Manager'),
  changedAt: T2,
};

function open(api: Record<string, unknown> = {}) {
  /** What the reads answer; a test changes it to play somebody else. */
  const now = {
    models: [acu, ack, empty],
    features: [
      { id: 1, name: 'Air card', nameTh: null },
      { id: 2, name: 'Usage tips', nameTh: null },
    ],
    versions: [V7, V8],
    values,
  };
  const mocked = mockApi({
    'GET /catalog/models': () => now.models,
    'GET /catalog/server-support': () => ({
      features: now.features,
      models: [{ modelId: 7, values: now.values }],
    }),
    'GET /app-versions': () => now.versions,
    [SAVE]: [],
    ...api,
  });
  const onClose = jest.fn();
  const view = renderWithProviders(
    <ServerModelsSheet chosen={[acu, ack, empty]} onClose={onClose} />,
    { auth: serverTeamAuth() },
  );
  return { now, onClose, ...mocked, ...view };
}
type User = ReturnType<typeof open>['user'];

const feature = async (user: User, name = 'Air card') => {
  await user.click(await screen.findByRole('combobox', { name: 'Server feature' }));
  await user.click(await screen.findByRole('option', { name }));
};
const value = (user: User, name: string) => user.click(screen.getByRole('radio', { name }));
const start = async (user: User, name: string) => {
  await user.click(screen.getByRole('combobox', { name: /Start version/ }));
  await user.click(await screen.findByRole('option', { name }));
};
const row = (code: string) =>
  screen.getByRole('row', { name: new RegExp(code.replaceAll('*', '\\*')) });
const saveButton = () => screen.getByRole('button', { name: /^Save/ });
const change = (classId: number, updatedAt: string | null, fromVersionId = 8) => ({
  classId,
  featureId: 1,
  market: '',
  updatedAt,
  value: { state: 'on', fromVersionId },
});

describe('panel "Set server feature"', () => {
  it('shows now, new and the exceptions that stay, and saves every class in one call', async () => {
    const { user, find, onClose } = open();
    expect(
      await screen.findByText('Left out, because they have no classes: ACN**E.'),
    ).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
    await feature(user);
    expect(row('ACU**X')).toHaveTextContent('ACU25X: Off in TW.');
    await value(user, 'On');
    expect(saveButton()).toBeDisabled();
    await start(user, '1.1.8');
    expect(row('ACU**X')).toHaveTextContent('ACU25X: Off in TW.');
    expect(row('ACK**D')).toHaveTextContent(/Not recorded.*1\.1\.8/);
    await user.type(screen.getByRole('textbox', { name: /Reason/ }), 'Agreed.');
    await user.click(screen.getByRole('button', { name: 'Save 3 changes' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(find('PUT', '/catalog/server-enablements').map((c) => c.body)).toEqual([
      { changes: [change(250, T1), change(600, T1), change(350, null)], reason: 'Agreed.' },
    ]);
  });

  it('says what the short text of now leaves out, before and after a value is chosen', async () => {
    const { user } = open({
      'GET /catalog/server-support': {
        features: [{ id: 1, name: 'Air card', nameTh: null }],
        models: [{ modelId: 7, values: [makeServerValue(250, V7, { updatedAt: T1 })] }],
      },
    });
    await feature(user);
    // Class 60 has no value: "1 of 2 classes" alone could be read as Off.
    const nowCell = () => within(row('ACU**X')).getAllByRole('cell')[0]!;
    expect(nowCell()).toHaveTextContent('1 of 2 classes from 1.1.7');
    expect(nowCell()).toHaveTextContent('1 class not recorded');
    await value(user, 'Off');
    expect(nowCell()).toHaveTextContent('1 class not recorded');
  });

  it('folds models that it leaves alone, and has nothing to save then', async () => {
    const { user } = open();
    await feature(user);
    await value(user, 'Not recorded');
    expect(screen.getByRole('button', { name: /1 model/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save 2 changes' })).toBeEnabled();
    await feature(user, 'Usage tips');
    expect(saveButton()).toBeDisabled();
  });

  it('asks before it throws the typed value away', async () => {
    const { user, onClose } = open();
    await feature(user);
    await value(user, 'Off');
    await user.keyboard('{Escape}');
    const question = within(await screen.findByRole('alertdialog'));
    expect(onClose).not.toHaveBeenCalled();
    await user.click(question.getAllByRole('button')[0]!);
    expect(screen.getByRole('radio', { name: 'Off' })).toBeChecked();
  });

  it('names a value that somebody else changed, keeps the input, and saves after a look', async () => {
    const newer = makeServerValue(250, null, {
      updatedAt: T2,
      updatedBy: userRef(6, 'Demo Manager'),
    });
    const { user, now, find, onClose } = open({
      [SAVE]: (call: { body: { changes: { updatedAt: string | null }[] } }) =>
        call.body.changes[0]!.updatedAt === T2
          ? []
          : apiError(409, 'CATALOG_CHANGED', 'changed', {
              serverValues: [{ ...stale, value: newer, changedBy: newer.updatedBy, changedAt: T2 }],
            }),
    });
    await feature(user);
    await value(user, 'Off');
    now.values = [newer, ...values.slice(1)];
    await user.click(saveButton());
    const notice = await screen.findByText(/^Nothing was saved\. Somebody else changed/);
    const alert = within(notice.closest('[role="alert"]') as HTMLElement);
    expect(alert.getByText(/ACU25X/)).toHaveTextContent(/On.*Demo Manager/);
    expect(saveButton()).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Off' })).toBeChecked();
    await user.click(await alert.findByRole('button', { name: 'Apply mine again' }));
    expect(
      screen.getByText('The list shows what is there now. Check it, then save again.'),
    ).toBeInTheDocument();
    await user.click(saveButton());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const [first, second] = find('PUT', '/catalog/server-enablements').map(
      (c) => (c.body as { changes: { updatedAt: string | null }[] }).changes[0]!.updatedAt,
    );
    expect([first, second]).toEqual([T1, T2]);
  });

  it('also names after a 409 what went away meanwhile', async () => {
    const { user, now } = open({
      [SAVE]: () => apiError(409, 'CATALOG_CHANGED', 'changed', { serverValues: [stale] }),
    });
    await feature(user);
    await value(user, 'On');
    await start(user, '1.1.8');
    now.models = [acu, { ...ack, retiredAt: T2 }, empty];
    now.versions = [V7, { ...V8, retired: true, retiredAt: T2 }];
    await user.click(saveButton());
    await user.click(await screen.findByRole('button', { name: 'Apply mine again' }));
    expect(
      screen.getByText('Left out, because retired or deleted meanwhile: ACK**D.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Version 1.1.8 was retired or deleted meanwhile. Choose another one.'),
    ).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
  });

  it('names a model and a version that went away, and keeps the rest', async () => {
    const { user, now, onClose } = open({
      [SAVE]: () => apiError(404, 'NOT_FOUND', 'Class not found'),
    });
    await feature(user);
    await value(user, 'On');
    await start(user, '1.1.8');
    now.models = [acu, { ...ack, retiredAt: T2 }, empty];
    now.versions = [V7, { ...V8, retired: true, retiredAt: T2 }];
    await user.click(saveButton());
    expect(
      await screen.findByText('Left out, because retired or deleted meanwhile: ACK**D.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Version 1.1.8 was retired or deleted meanwhile. Choose another one.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'On' })).toBeChecked();
    expect(saveButton()).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('names the last class of a model that went away, and saves the rest', async () => {
    const { user, now, find, onClose } = open({
      [SAVE]: (call: { body: { changes: { classId: number }[] } }) =>
        call.body.changes.some((c) => c.classId === 350)
          ? apiError(422, 'CATALOG_CLASS_RETIRED', 'Class ACK35D is retired', { classIds: [350] })
          : [],
    });
    await feature(user);
    await value(user, 'Off');
    now.models = [
      acu,
      { ...ack, classes: [makeClass({ id: 350, size: 35, code: 'ACK35D', retiredAt: T2 })] },
      empty,
    ];
    await user.click(saveButton());
    expect(
      await screen.findByText('Left out, because retired or deleted meanwhile: ACK35D.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Left out, because they have no classes: ACK**D, ACN**E.'),
    ).toBeInTheDocument();
    await user.click(saveButton());
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(find('PUT', '/catalog/server-enablements')).toHaveLength(2);
  });
});

describe('button "Set server feature"', () => {
  it.each([
    [2500, true],
    [2501, false],
  ])('with %s models of 2 classes', async (count, enabled) => {
    mockApi({});
    const onClick = jest.fn();
    const models = Array.from({ length: count }, () => acu);
    const { user } = renderWithProviders(
      <SetServerFeatureButton models={models} onClick={onClick} />,
      { auth: editorAuth() },
    );
    const button = screen.getByRole('button', { name: 'Set server feature' });
    if (enabled) await waitFor(() => expect(button).toBeEnabled());
    else {
      await screen.findByText(
        'At most 5000 classes can be saved at once. The ticked models have 5002.',
      );
      expect(button).toHaveAccessibleDescription(/5000/);
    }
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(enabled ? 1 : 0);
  });
});
