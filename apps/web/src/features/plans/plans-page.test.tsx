import { beforeEach, describe, expect, it } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import {
  apiError,
  followUrl,
  mockApi,
  openUrl,
  urlParams,
  type ApiCall,
} from '@/features/cases/test-utils';
import { mockRouter } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { PlansPage } from './plans-page';
import { makePlan, makeRelease, makeRunSummary, makeTemplate } from './test-fixtures';

const fw24 = makeRelease();
const fw30 = makeRelease({ id: 6, name: 'FW 3.0', status: 'planned' });
const unitPlan = makePlan();
const adapterPlan = makePlan({
  id: 8,
  docNo: '26TR-TEAM-10-002',
  title: 'Adapter test',
  status: 'completed',
  completedAt: '2026-10-05T00:00:00.000Z',
  overallJudgement: 'pass',
  release: { id: 6, name: 'FW 3.0' },
  runs: [makeRunSummary({ id: 22, code: 'AD_01', suiteName: 'Adapter' })],
});

function stubApi(extra: Record<string, unknown> = {}) {
  return mockApi({
    'GET /projects/3/plans': (c: ApiCall) => {
      const release = c.query.get('releaseId');
      if (release === '5') return [unitPlan];
      if (release === '6') return [adapterPlan];
      return [unitPlan, adapterPlan];
    },
    'GET /projects/3/releases': [fw24, fw30],
    'GET /projects/3/templates': [makeTemplate()],
    'GET /projects/3/plans/doc-no-suggestion': { docNo: '26TR-TEAM-11-003' },
    ...extra,
  });
}

const tester = { project: makeProject({ myRole: 'tester' }) };

describe('PlansPage', () => {
  beforeEach(() => openUrl('/projects/3/plans'));

  it('lists the plans grouped by release, with progress, judgement and status', async () => {
    stubApi();
    renderWithProviders(<PlansPage />, tester);
    const link = await screen.findByRole('link', { name: 'Unit operation test — ACU18' });
    expect(link).toHaveAttribute('href', '/projects/3/plans/7');
    const row = link.closest('tr')!;
    expect(row).toHaveTextContent('26TR-TEAM-10-001 · 1 run');
    expect(row).toHaveTextContent('Suite: Unit operation test');
    // The percentage says what it measures; the per-status counts are in the tooltip.
    expect(row).toHaveTextContent('90%9 of 10 cases tested');
    expect(within(row).getByText('9 of 10 cases tested')).toHaveAttribute(
      'title',
      '8 OK · 1 NG · 1 untested',
    );
    expect(within(row).getByText('90%')).toHaveAttribute('title', '9 of 10 cases tested');
    expect(row).toHaveTextContent('Suggested: NOT PASS');
    expect(row).toHaveTextContent('In progress');
    const done = screen.getByRole('link', { name: 'Adapter test' }).closest('tr')!;
    expect(done).toHaveTextContent('PASS');
    expect(done).toHaveTextContent('Oct 5, 2026');
    expect(screen.getByText('2 plans')).toBeInTheDocument();
    expect(screen.getByText('1 in progress')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();

    // Release groups in the order of the release list, with their dates; a group folds.
    const groups = screen.getAllByRole('button', { name: /^Collapse / });
    expect(groups.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Collapse FW 2.4.0',
      'Collapse FW 3.0',
    ]);
    expect(groups[0]!.closest('tr')).toHaveTextContent('Oct 1, 2026 – Oct 31, 2026');
  });

  it('folds a release group and lists without groups on request', async () => {
    stubApi();
    const { user } = renderWithProviders(<PlansPage />, tester);
    await screen.findByText('Adapter test');
    await user.click(screen.getByRole('button', { name: 'Collapse FW 3.0' }));
    expect(screen.queryByText('Adapter test')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Expand FW 3.0' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /View options/ }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'None' }));
    expect(screen.queryByRole('button', { name: /^(Collapse|Expand) / })).not.toBeInTheDocument();
    expect(screen.getByText('Adapter test')).toBeInTheDocument();
    expect(window.localStorage.getItem('tmt:plansGroupBy')).toBe('none');
    window.localStorage.clear();
  });

  it('keeps a release from a link and the status filter in the URL, without "+ Filter"', async () => {
    openUrl('/projects/3/plans?release=5');
    stubApi();
    const { user, rerender } = renderWithProviders(<PlansPage />, tester);
    expect(await screen.findByText('Unit operation test — ACU18')).toBeInTheDocument();
    expect(screen.queryByText('Adapter test')).not.toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: 'Remove filter Release' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/FW 2\.4\.0/, { selector: 'button *, button' })).toBeInTheDocument();

    // Per board 4A the list is grouped by release: no "+ Filter" and no project name on top.
    expect(screen.queryByRole('button', { name: 'Filter' })).not.toBeInTheDocument();
    expect(screen.queryByText('ACS Smart control')).not.toBeInTheDocument();
    // The chip of the release given by the link still opens its menu.
    await user.click(screen.getByRole('button', { name: 'Change filter Release' }));
    await user.click(await screen.findByRole('checkbox', { name: /FW 3\.0/ }));
    expect(urlParams()).toEqual({ release: '6' });
    followUrl();
    rerender(<PlansPage />);
    expect(await screen.findByText('Adapter test')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Completed' }));
    expect(urlParams()).toEqual({ release: '6', status: 'completed' });
  });

  it('duplicates, exports and deletes from the row menu', async () => {
    const api = stubApi({
      'POST /projects/3/plans': (c: ApiCall) => makePlan({ id: 30, ...(c.body as object) }),
      'DELETE /projects/3/plans/7': undefined,
    });
    const lead = { project: makeProject() };
    const { user } = renderWithProviders(<PlansPage />, lead);
    await screen.findByText('Adapter test');
    const menu = () =>
      user.click(screen.getByRole('button', { name: 'Actions for 26TR-TEAM-10-001' }));

    await menu();
    await user.click(await screen.findByRole('menuitem', { name: 'Duplicate…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Duplicate 26TR-TEAM-10-001' });
    expect(within(dialog).getByRole('textbox', { name: 'Doc No.' })).toHaveValue('');
    expect(within(dialog).getByRole('textbox', { name: 'Title' })).toHaveValue(
      'Unit operation test — ACU18',
    );
    await user.type(within(dialog).getByRole('textbox', { name: 'Doc No.' }), '26TR-TEAM-11-009');
    await user.click(within(dialog).getByRole('button', { name: 'Create test plan' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/plans')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/plans')[0]!.body).toMatchObject({
      docNo: '26TR-TEAM-11-009',
      title: 'Unit operation test — ACU18',
      releaseId: 5,
    });
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/plans/30'));

    await menu();
    await user.click(await screen.findByRole('menuitem', { name: 'Export Excel…' }));
    expect(await screen.findByRole('dialog', { name: /Export/ })).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await menu();
    await user.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(api.find('DELETE', '/projects/3/plans/7')).toHaveLength(1));
  });

  it('cannot delete a completed plan and hides Duplicate and Delete from viewers', async () => {
    stubApi();
    const lead = { project: makeProject() };
    const { user, unmount } = renderWithProviders(<PlansPage />, lead);
    await screen.findByText('Adapter test');
    await user.click(screen.getByRole('button', { name: 'Actions for 26TR-TEAM-10-002' }));
    expect(await screen.findByRole('menuitem', { name: 'Delete' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await user.keyboard('{Escape}');
    unmount();

    renderWithProviders(<PlansPage />, { project: makeProject({ myRole: 'viewer' }) });
    await screen.findByText('Adapter test');
    await user.click(screen.getByRole('button', { name: 'Actions for 26TR-TEAM-10-002' }));
    expect(await screen.findByRole('menuitem', { name: 'Export Excel…' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Duplicate…' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('searches instantly and writes the text to the URL after a pause', async () => {
    stubApi();
    const { user } = renderWithProviders(<PlansPage />, tester);
    await screen.findByText('Adapter test');
    await user.type(screen.getByRole('textbox', { name: 'Search test plans' }), 'ad_01');
    expect(screen.queryByText('Unit operation test — ACU18')).not.toBeInTheDocument();
    expect(screen.getByText('Adapter test')).toBeInTheDocument();
    await waitFor(() => expect(urlParams().q).toBe('ad_01'));

    await user.type(screen.getByRole('textbox', { name: 'Search test plans' }), 'zzz');
    expect(await screen.findByText('No test plans match your filters')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByRole('textbox', { name: 'Search test plans' })).toHaveValue('');
    expect(urlParams()).toEqual({});
  });

  it('invites to create the first plan', async () => {
    stubApi({ 'GET /projects/3/plans': [] });
    renderWithProviders(<PlansPage />, tester);
    expect(await screen.findByText('No test plans yet')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'New test plan' })).toHaveLength(2);
  });

  it('creates a plan with the Doc No. typed by hand and opens it', async () => {
    const api = stubApi({
      'POST /projects/3/plans': (c: ApiCall) =>
        (c.body as { docNo: string }).docNo === '26TR-TAKEN'
          ? apiError(409, 'DOC_NO_TAKEN')
          : makePlan({ id: 9, docNo: '26TR-TEAM-11-003' }),
    });
    const { user } = renderWithProviders(<PlansPage />, tester);
    await screen.findByText('Adapter test');
    await user.click(screen.getByRole('button', { name: 'New test plan' }));
    const dialog = await screen.findByRole('dialog', { name: 'New test plan' });
    const docNo = within(dialog).getByRole('textbox', { name: 'Doc No.' });
    // No number is filled in: it comes from the company document system.
    expect(docNo).toHaveValue('');
    // The active release is preselected.
    await waitFor(() =>
      expect(within(dialog).getByRole('combobox', { name: 'Release' })).toHaveTextContent(
        'FW 2.4.0 (active)',
      ),
    );

    await user.click(within(dialog).getByRole('button', { name: 'Create test plan' }));
    expect((await within(dialog).findAllByText('Required')).length).toBeGreaterThan(0);
    expect(api.find('POST', '/projects/3/plans')).toHaveLength(0);

    await user.type(within(dialog).getByRole('textbox', { name: 'Title' }), 'Timer test');
    await user.clear(docNo);
    await user.type(docNo, '26TR-TAKEN');
    await user.click(within(dialog).getByRole('button', { name: 'Create test plan' }));
    expect(
      await within(dialog).findByText('Another test plan in this project uses this Doc No.'),
    ).toBeInTheDocument();

    await user.clear(docNo);
    await user.type(docNo, '26TR-TEAM-11-003');
    await user.type(within(dialog).getByRole('textbox', { name: 'Purpose' }), 'To confirm');
    await user.click(within(dialog).getByRole('combobox', { name: 'Test reports' }));
    await user.click(
      await screen.findByRole('option', {
        name: 'One report per sub-topic (a sheet per test run)',
      }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Create test plan' }));
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledWith('/projects/3/plans/9'));
    expect(api.find('POST', '/projects/3/plans')[1]!.body).toEqual({
      docNo: '26TR-TEAM-11-003',
      title: 'Timer test',
      releaseId: 5,
      templateId: null,
      purpose: 'To confirm',
      testMethod: '',
      judgementCriteria: '',
      rawDataPath: '',
      reportMode: 'per_suite',
      startDate: '',
      dueDate: '',
    });
  });

  it('hides "New test plan" from viewers', async () => {
    stubApi();
    renderWithProviders(<PlansPage />, { project: makeProject({ myRole: 'viewer' }) });
    await screen.findByText('Adapter test');
    expect(screen.queryByRole('button', { name: 'New test plan' })).not.toBeInTheDocument();
  });
});
