import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { AppVersionRefDTO, CatalogModelDTO } from '@tmt/shared';
import { apiError, mockApi, userRef } from '@/features/cases/test-utils';
import { qk } from '@/services/keys';
import { createTestQueryClient, renderWithProviders } from '@/test/render';
import { editorAuth, freezeToday, makeModel, makeSupport, makeVersion } from '../test-fixtures';
import { AppPlanModelsSheet } from './app-plan-models-sheet';

const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T00:00:00.000Z`;
const V7 = makeVersion(7, '1.1.7', { targetOn: '2026-12-01', releasedOn: '2026-12-01' });
const V8 = makeVersion(8, '1.1.8', { targetOn: '2027-01-20' });
const V9 = makeVersion(9, '1.1.9', { targetOn: '2027-03-31' });
const planned = (v: AppVersionRefDTO, day: number) => makeSupport('planned', v, at(day));

const model = (id: number, code: string, support: CatalogModelDTO['appSupport'], more = {}) =>
  makeModel({ id, code, appSupport: support, ...more });
const FIRST = model(1, 'ACA**H', planned(V9, 1));
const NOT_SET = model(2, 'ACB**H', null);
const THERE = model(3, 'ACC**H', planned(V8, 3));
const SINCE = model(4, 'ACD**H', makeSupport('supported', V7, at(4)));
const OUT = model(5, 'ACE**H', planned(V7, 5));
const ALL = [FIRST, NOT_SET, THERE, SINCE, OUT];

function open(models: CatalogModelDTO[], api: Record<string, unknown> = {}) {
  const onClose = jest.fn();
  const mock = mockApi({
    'GET /catalog/models': ALL,
    'GET /app-versions': [V7, V8, V9],
    'PUT /catalog/app-support': [],
    ...api,
  });
  const view = renderWithProviders(
    <AppPlanModelsSheet modelIds={models.map((m) => m.id)} onClose={onClose} />,
    { auth: editorAuth() },
  );
  return { ...mock, ...view, onClose };
}
type Page = ReturnType<typeof open>;
const sent = ({ find }: Page) => find('PUT', '/catalog/app-support').map((c) => c.body);
const newPlan = () => screen.findByRole('combobox', { name: 'New plan' });
const pick = async ({ user }: Page, option: string) => {
  const field = await newPlan();
  await waitFor(() => expect(field).toBeEnabled());
  await user.click(field);
  await user.click(await screen.findByRole('option', { name: option }));
};
const rows = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      [within(row).getByRole('rowheader'), ...within(row).getAllByRole('cell')].map(
        (c) => c.textContent,
      ),
    );
const reason = () => screen.getByRole('textbox', { name: 'Reason' });
const button = (name: string) => screen.getByRole('button', { name });

describe('Set app support of several models', () => {
  beforeEach(() => {
    freezeToday();
  });
  afterEach(() => {
    jest.useRealTimers();
    window.localStorage.clear();
  });

  it('shows what is now, then the effect on each model, and saves all with one reason', async () => {
    const page = open([FIRST, NOT_SET, THERE, SINCE]);
    expect(
      await screen.findByRole('dialog', { name: 'Set app support of 4 models' }),
    ).toBeVisible();
    await newPlan();
    expect(rows()).toEqual([
      ['ACA**H', 'Planned for 1.1.9'],
      ['ACB**H', 'Not set'],
      ['ACC**H', 'Planned for 1.1.8'],
      ['ACD**H', 'Supported since 1.1.7'],
    ]);
    expect(button('Save')).toBeDisabled();
    await pick(page, 'Planned for 1.1.8');
    expect(rows()).toEqual([
      ['ACA**H', 'Planned for 1.1.9', 'Planned for 1.1.8', 'Moved earlier'],
      ['ACB**H', 'Not set', 'Planned for 1.1.8', 'New plan'],
      ['ACD**H', 'Supported since 1.1.7', 'Planned for 1.1.8', 'New plan'],
    ]);
    // The one that is there already is folded, with its count.
    expect(screen.queryByText('ACC**H')).not.toBeInTheDocument();
    await page.user.click(button('1 model stays as it is'));
    expect(screen.getByText('ACC**H')).toBeInTheDocument();
    expect(reason()).toBeRequired();
    expect(reason()).toHaveAccessibleDescription(/A reason is needed/);
    expect(button('Save 3 changes')).toBeDisabled();
    expect(sent(page)).toEqual([]);
    await page.user.type(reason(), 'The adapter is ready.');
    await page.user.click(button('Save 3 changes'));
    await waitFor(() => expect(page.onClose).toHaveBeenCalled());
    expect(sent(page)).toEqual([
      {
        models: [
          { modelId: 1, updatedAt: at(1) },
          { modelId: 2, updatedAt: null },
          { modelId: 3, updatedAt: at(3) },
          { modelId: 4, updatedAt: at(4) },
        ],
        status: 'planned',
        versionId: 8,
        reason: 'The adapter is ready.',
      },
    ]);
  });

  it('asks no reason when none of the changes needs one', async () => {
    const page = open([NOT_SET, OUT]);
    await pick(page, 'Supported since 1.1.7');
    expect(rows().map((r) => r[3])).toEqual(['Set to Supported', 'Support confirmed']);
    expect(reason()).not.toBeRequired();
    expect(button('Save 2 changes')).toBeEnabled();
  });

  it('offers nothing to save when every model is there already', async () => {
    const page = open([THERE]);
    await pick(page, 'Planned for 1.1.8');
    expect(button('Save')).toBeDisabled();
    expect(button('1 model stays as it is')).toBeInTheDocument();
  });

  it('asks before typed work goes', async () => {
    const page = open([NOT_SET, THERE]);
    await newPlan();
    await waitFor(() => expect(reason()).toBeEnabled());
    await page.user.type(reason(), 'Because');
    await page.user.click(button('Cancel'));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Close without saving?');
    expect(page.onClose).not.toHaveBeenCalled();
    await page.user.click(button('Keep editing'));
    await page.user.keyboard('{Escape}');
    await page.user.click(await screen.findByRole('button', { name: 'Close without saving' }));
    expect(page.onClose).toHaveBeenCalledTimes(1);
  });

  it('names every model that was changed meanwhile, and shows the new effect before it saves', async () => {
    const who = (modelId: number, code: string, name: string) => ({
      modelId,
      code,
      changedBy: userRef(modelId + 50, name),
      changedAt: at(20),
    });
    let refused = false;
    const now = [
      { ...FIRST, appSupport: planned(V8, 20) },
      { ...NOT_SET, appSupport: makeSupport('not_planned', null, at(20)) },
      THERE,
    ];
    const page = open([FIRST, NOT_SET, THERE], {
      'GET /catalog/models': () => (refused ? now : ALL),
      'PUT /catalog/app-support': () => {
        if (refused) return [];
        refused = true;
        return apiError(409, 'CATALOG_CHANGED', 'changed', {
          changedBy: userRef(51, 'Demo Manager'),
          changedAt: at(20),
          appSupports: [who(1, 'ACA**H', 'Demo Manager'), who(2, 'ACB**H', 'Demo Lead')],
        });
      },
    });
    await pick(page, 'Not planned');
    await page.user.type(reason(), 'Out of scope.');
    await page.user.click(button('Save 3 changes'));
    await page.user.click(await screen.findByRole('button', { name: 'Show the new value' }));
    expect(screen.getByText(/^Planned for 1\.1\.8 \(Demo Manager, /)).toBeInTheDocument();
    expect(screen.getByText(/^Not planned \(Demo Lead, /)).toBeInTheDocument();
    expect(button('Save 3 changes')).toBeDisabled();
    await page.user.click(button('Apply mine again'));
    // Nothing goes out before the person has seen the new effect.
    expect(sent(page)).toHaveLength(1);
    expect(rows().map((r) => r.slice(0, 2))).toEqual([
      ['ACA**H', 'Planned for 1.1.8'],
      ['ACC**H', 'Planned for 1.1.8'],
    ]);
    expect(reason()).toHaveValue('Out of scope.');
    await page.user.click(button('Save 2 changes'));
    await waitFor(() => expect(page.onClose).toHaveBeenCalled());
    expect(sent(page)[1]).toMatchObject({
      models: [
        { modelId: 1, updatedAt: at(20) },
        { modelId: 2, updatedAt: at(20) },
        { modelId: 3, updatedAt: at(3) },
      ],
    });
  });

  it('leaves out a model that was retired meanwhile and names it', async () => {
    let refused = false;
    const page = open([NOT_SET, THERE], {
      'GET /catalog/models': () => (refused ? [NOT_SET, { ...THERE, retiredAt: at(20) }] : ALL),
      'PUT /catalog/app-support': () => {
        refused = true;
        return apiError(422, 'CATALOG_MODEL_RETIRED');
      },
    });
    await pick(page, 'Not planned');
    await page.user.type(reason(), 'Out of scope.');
    await page.user.click(button('Save 2 changes'));
    expect(await screen.findByText(/^Left out, .*: ACC\*\*H\./)).toBeInTheDocument();
    expect(rows().map((r) => r[0])).toEqual(['ACB**H']);
    expect(button('Save 1 change')).toBeEnabled();
    expect(page.onClose).not.toHaveBeenCalled();
  });

  it('reads the models again when it opens, also when a list of a moment ago is there', async () => {
    const queryClient = createTestQueryClient();
    queryClient.setDefaultOptions({ queries: { staleTime: 15_000, retry: false } });
    queryClient.setQueryData(qk.catalogModels, [{ ...FIRST, appSupport: planned(V8, 1) }]);
    const { find } = mockApi({ 'GET /catalog/models': ALL, 'GET /app-versions': [V7, V8, V9] });
    renderWithProviders(<AppPlanModelsSheet modelIds={[FIRST.id]} onClose={jest.fn()} />, {
      auth: editorAuth(),
      queryClient,
    });
    await newPlan();
    expect(rows()).toEqual([['ACA**H', 'Planned for 1.1.9']]);
    expect(find('GET', '/catalog/models')).toHaveLength(1);
  });
});
