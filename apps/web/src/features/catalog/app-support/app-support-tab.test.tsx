import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { CatalogModelDetailDTO } from '@tmt/shared';
import { apiError, mockApi, openUrl, userRef } from '@/features/cases/test-utils';
import { setCurrentLocale } from '@/lib/i18n/current';
import { renderWithProviders } from '@/test/render';
import { ModelPage } from '../model-page';
import {
  editorAuth,
  freezeToday,
  makeClass,
  makeModel,
  makeSupport,
  makeSupportEntry,
  makeVersion,
} from '../test-fixtures';

const V6 = makeVersion(6, '1.1.6', { targetOn: '2026-09-01', releasedOn: '2026-09-15' });
const V7 = makeVersion(7, '1.1.7', { targetOn: '2026-12-01', releasedOn: '2026-12-01' });
const V8 = makeVersion(8, '1.1.8', { targetOn: '2027-01-21' });
const V9 = makeVersion(9, '1.1.9', { targetOn: '2027-03-31' });
const VERSIONS = [V6, V7, V8, V9];
const HISTORY = [
  makeSupportEntry(20, null, ['not_planned', null], { reason: 'Entered at the start.' }),
  makeSupportEntry(19, ['planned', V9], ['planned', V8], {
    at: '2026-12-21T05:00:00.000Z',
    reason: 'The adapter is ready earlier.',
  }),
  makeSupportEntry(1, ['not_planned', null], ['planned', V7]),
  makeSupportEntry(2, ['planned', V7], ['planned', V9]),
].map((e) => (e.id === 20 ? { ...e, at: '2026-11-14T05:00:00.000Z' } : e));

const classes = [makeClass(), makeClass({ size: 35 }), makeClass({ size: 60 })];
const planned = makeModel({ classes, appSupport: makeSupport('planned', V8) });

function open(
  model: CatalogModelDetailDTO = planned,
  { editor = true, api = {} }: { editor?: boolean; api?: Record<string, unknown> } = {},
) {
  openUrl('/catalog/7?tab=status');
  const mock = mockApi({
    'GET /catalog/models': [model],
    'GET /catalog/models/7': model,
    'GET /catalog/history': HISTORY,
    'GET /app-versions': VERSIONS,
    ...api,
  });
  return {
    ...mock,
    ...renderWithProviders(<ModelPage modelId={7} />, editor ? { auth: editorAuth() } : {}),
  };
}

/** The card with this heading. */
const card = async (name: string) =>
  (await screen.findByRole('heading', { level: 2, name })).closest<HTMLElement>(
    '[data-slot="card"]',
  )!;

describe('tab Status and app plan', () => {
  beforeEach(() => {
    freezeToday();
  });
  afterEach(() => {
    jest.useRealTimers();
    window.localStorage.clear();
    setCurrentLocale('en');
  });

  it('keeps its address and says what is planned, by when and for what', async () => {
    open();
    expect(await screen.findByRole('link', { name: 'Status and app plan' })).toHaveAttribute(
      'href',
      '/catalog/7?tab=status',
    );
    const app = await card('App support');
    expect(within(app).getByText('Planned for 1.1.8')).toBeInTheDocument();
    expect(app).toHaveTextContent('Target dateJan 21, 2027, in 30 days');
    expect(app).toHaveTextContent('Applies toThe whole model, all 3 classes');
    expect(within(app).getByRole('button', { name: 'Change plan' })).toBeEnabled();
    expect(within(app).queryByRole('button', { name: 'Confirm support' })).not.toBeInTheDocument();
    // The model header shows it too.
    const title = screen.getByRole('heading', { level: 1 }).closest('header')!;
    expect(within(title).getByText('Planned for 1.1.8')).toBeInTheDocument();
  });

  it('draws the versions with their dates, today, the plan and the numbered changes', async () => {
    open();
    const timeline = await card('Timeline by app version');
    const stops = await within(timeline).findAllByTestId('timeline-stop');
    expect(stops.map((s) => s.textContent)).toEqual([
      '1.1.6Released Sep 15',
      '1.1.7Released Dec 11First plan Dec 1Today',
      '1.1.8Target Jan 21, 20273Moved earlier Dec 21',
      '1.1.9Target Mar 31, 20272Moved later Dec 2',
    ]);
    expect(
      within(timeline)
        .getAllByTestId('timeline-segment')
        .map((s) => s.textContent),
    ).toEqual(['Not supported in the app yet', 'Plan: supported from 1.1.8']);
    expect(within(timeline).getByText('The numbers match the table below.')).toBeInTheDocument();
  });

  it('lists the changes newest first, numbered when they set a version', async () => {
    open();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('cell')[0]!.textContent)).toEqual([
      '3',
      '2',
      '1',
      '',
    ]);
    expect(rows[0]).toHaveTextContent(
      'Planned for 1.1.9→toPlanned for 1.1.8The adapter is ready earlier.',
    );
    expect(rows[0]).toHaveTextContent('Demo Lead');
    expect(rows[3]).toHaveTextContent('Not plannedEntered at the start.');
  });

  it('shows when a version came out in place of its target, also when it came early', async () => {
    const early = makeVersion(8, '1.1.8', { targetOn: '2027-01-21', releasedOn: '2026-12-15' });
    open(makeModel({ appSupport: makeSupport('planned', early) }));
    const app = await card('App support');
    expect(app).toHaveTextContent('Release dateDec 15, 2026, 7 days ago');
    expect(app).not.toHaveTextContent('Target date');
    expect(app).not.toHaveTextContent('Jan 21, 2027');
  });

  it('asks before it confirms a released plan, naming the model, with no reason field', async () => {
    const out = makeModel({
      appSupport: makeSupport('planned', V7, '2026-12-05T00:00:00.000Z'),
    });
    const { user, find } = open(out, { api: { 'PUT /catalog/app-support': [out] } });
    const app = await card('App support');
    expect(within(app).getByText('1.1.7 is out, confirm support')).toBeInTheDocument();
    expect(app).toHaveTextContent('Dec 1, 2026, 21 days ago');
    await user.click(within(app).getByRole('button', { name: 'Confirm support' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Confirm support for ACU**X?');
    expect(dialog).toHaveTextContent('The app supports ACU**X since 1.1.7.');
    expect(within(dialog).queryByRole('textbox')).not.toBeInTheDocument();
    expect(find('PUT', '/catalog/app-support')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Confirm support' }));
    await waitFor(() =>
      expect(find('PUT', '/catalog/app-support').map((c) => c.body)).toEqual([
        {
          models: [{ modelId: 7, updatedAt: '2026-12-05T00:00:00.000Z' }],
          status: 'supported',
          versionId: 7,
        },
      ]),
    );
  });

  it('closes the question after a refused confirm and reads the model again', async () => {
    const out = makeModel({ appSupport: makeSupport('planned', V7) });
    const { user, find } = open(out, {
      api: {
        'PUT /catalog/app-support': () =>
          apiError(409, 'CATALOG_CHANGED', 'changed', {
            changedBy: userRef(6, 'Demo Manager'),
            changedAt: '2026-12-21T05:00:00.000Z',
          }),
      },
    });
    const app = await card('App support');
    await user.click(within(app).getByRole('button', { name: 'Confirm support' }));
    const before = find('GET', '/catalog/models/7').length;
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Confirm support',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(find('GET', '/catalog/models/7').length).toBeGreaterThan(before);
  });

  it('offers Choose version while nothing is set, and says so where there are no rows', async () => {
    open(makeModel(), { api: { 'GET /catalog/history': [] } });
    const app = await card('App support');
    expect(within(app).getByRole('button', { name: 'Choose version' })).toBeInTheDocument();
    expect(app).toHaveTextContent('Not set');
    expect(app).not.toHaveTextContent('Target date');
    expect(await screen.findByText('No changes yet')).toBeInTheDocument();
    const bar = await within(await card('Timeline by app version')).findAllByTestId(
      'timeline-segment',
    );
    expect(bar.map((s) => s.textContent)).toEqual(['Not set']);
  });

  it('leaves the timeline out while there is no version at all', async () => {
    const { find } = open(makeModel(), {
      api: { 'GET /app-versions': [], 'GET /catalog/history': [] },
    });
    await card('App support');
    await waitFor(() => expect(find('GET', '/app-versions').length).toBeGreaterThan(0));
    await waitFor(() =>
      expect(
        screen.queryByRole('heading', { name: 'Timeline by app version' }),
      ).not.toBeInTheDocument(),
    );
  });

  it.each([
    ['a viewer', planned, false],
    ['a retired model', { ...planned, retiredAt: '2026-12-20T00:00:00.000Z' }, true],
  ])(
    'has no button to change the plan for %s, but the list of versions',
    async (_who, model, editor) => {
      open(model, { editor });
      const app = await card('App support');
      expect(within(app).getByText('Planned for 1.1.8')).toBeInTheDocument();
      expect(
        within(app)
          .getAllByRole('button')
          .map((b) => b.textContent?.trim()),
      ).toEqual(['App versions']);
    },
  );

  it('opens the list of app versions from the card', async () => {
    const { user } = open();
    await user.click(
      within(await card('App support')).getByRole('button', { name: 'App versions' }),
    );
    expect(await screen.findByRole('dialog', { name: 'App versions' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows app support rows on the History tab with their words and pills', async () => {
    openUrl('/catalog/7?tab=history');
    mockApi({
      'GET /catalog/models/7': planned,
      'GET /catalog/history': [HISTORY[1], HISTORY[2], HISTORY[0]],
    });
    renderWithProviders(<ModelPage modelId={7} />);
    const row = (await screen.findByText('Moved earlier')).closest('tr')!;
    expect(within(row).getByText('App support')).toBeInTheDocument();
    expect(within(row).getByText('Planned for 1.1.9')).toBeInTheDocument();
    expect(within(row).getByText('Planned for 1.1.8')).toBeInTheDocument();
    expect(row).toHaveTextContent('The adapter is ready earlier.');
    expect(screen.getByText('First plan')).toBeInTheDocument();
    expect(screen.getByText('Set to Not planned')).toBeInTheDocument();
  });

  it('words the tab in Thai', async () => {
    window.localStorage.setItem('tmt.locale', 'th');
    open();
    const app = await card('รองรับในแอป');
    expect(within(app).getByText('มีแผนรองรับใน 1.1.8')).toBeInTheDocument();
    expect(app).toHaveTextContent('กำหนดออก');
    expect(within(app).getByRole('button', { name: 'เปลี่ยนแผน' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'สถานะและแผนแอป' })).toBeInTheDocument();
    expect(await screen.findByText('เส้นเวลาตามเวอร์ชันของแอป')).toBeInTheDocument();
  });
});
