import { beforeEach, describe, expect, it } from '@jest/globals';
import type { ProjectRole, TopicSummaryDTO, TopicSummaryPartDTO } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { mockApi, openUrl, urlParams, userRef, type ApiCall } from '@/features/cases/test-utils';
import { setNavigation } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { makePlan } from './test-fixtures';
import { PlanDetailPage } from './plan-detail-page';

const totals = (o: Partial<TopicSummaryPartDTO['totals']> = {}) => ({
  configs: 1,
  checkpoints: 3,
  pass: 2,
  ng: 0,
  na: 1,
  nt: 0,
  open: 0,
  passRate: 1,
  judgement: 'pass' as const,
  ...o,
});

function part(docNo = '26TR-TEAM-10-001', planId = 7): TopicSummaryPartDTO {
  return {
    plan: { id: planId, docNo, title: 'Step 1.1.6', release: { id: 5, name: 'Step 1.1.6' } },
    builds: ['1.1.6 (build 2.0.0)'],
    commonEnvironment: [{ label: 'Adapter', value: 'v4' }],
    totals: totals({
      configs: 2,
      checkpoints: 6,
      pass: 4,
      ng: 1,
      passRate: 0.8,
      judgement: 'not_pass',
    }),
    groups: [
      {
        letter: 'A',
        title: 'New models',
        suite: { id: 1, name: 'Room AC' },
        value: 'New models',
        envLabels: ['Platform', 'Adapter'],
        columns: ['Operation ON-OFF', 'Set Temperature', 'Child lock'],
        rows: [
          {
            run: { id: 21, code: 'RA_01', scenario: null },
            build: '1.1.6 (build 2.0.0)',
            env: ['Android', 'v4'],
            cells: ['pass', 'pass', 'na'],
            overall: 'pass',
          },
        ],
        totals: totals(),
      },
      {
        letter: 'B',
        title: 'Regression',
        suite: { id: 1, name: 'Room AC' },
        value: 'Regression',
        envLabels: ['Platform', 'Adapter'],
        columns: ['Operation ON-OFF', 'Set Temperature', 'Child lock'],
        rows: [
          {
            run: { id: 22, code: 'RA_02', scenario: null },
            build: '1.1.6 (build 2.0.0)',
            env: ['iOS', 'v4'],
            cells: ['ng', 'pass', 'pass'],
            overall: 'ng',
          },
        ],
        totals: totals({ pass: 2, ng: 1, na: 0, passRate: 2 / 3, judgement: 'not_pass' }),
      },
    ],
  };
}

function summary(o: Partial<TopicSummaryDTO> = {}): TopicSummaryDTO {
  return {
    topic: 'Unit operation',
    scopes: [
      { value: 'Unit operation', number: '1', level: 1 },
      { value: 'Room AC', number: '1.1', level: 2 },
      { value: 'App install', number: '2', level: 1 },
    ],
    columns: 'summary',
    groupBy: 'Group',
    groupByOptions: ['Group', 'Platform', 'Adapter'],
    project: { id: 3, key: 'ACS', name: 'Smart AC' },
    current: part(),
    reference: null,
    notes: {
      docNo: '',
      devices: '',
      pic: '',
      result: '',
      planRemark: '',
      purpose: 'Confirm the unit operation',
      method: '',
      criteria: '',
      scope: '',
      remarks: '',
      copiedFrom: { planId: 6, docNo: '26TR-TEAM-07-044', title: 'Step 1.1.4' },
      updatedAt: null,
      updatedBy: null,
    },
    generatedAt: '2026-11-22T03:00:00.000Z',
    ...o,
  };
}

function stub(data: TopicSummaryDTO = summary()) {
  return mockApi({
    'GET /projects/3/plans/7': makePlan(),
    'GET /projects/3/plans': [
      makePlan(),
      makePlan({ id: 6, docNo: '26TR-TEAM-07-044', title: 'Step 1.1.4' }),
    ],
    'GET /projects/3/plans/7/topic-summary': (c: ApiCall) =>
      c.query.get('refPlanId') === '6' ? { ...data, reference: part('26TR-TEAM-07-044', 6) } : data,
    'PUT /projects/3/plans/7/topic-summary/notes': (c: ApiCall) => ({
      ...data.notes,
      ...(c.body as object),
      copiedFrom: null,
      updatedAt: '2026-11-22T03:00:00.000Z',
      updatedBy: userRef(1, 'Alice Tester'),
    }),
  });
}

const as = (role: ProjectRole) => ({ project: makeProject({ myRole: role }) });

describe('Summary report — team form', () => {
  beforeEach(() => {
    setNavigation({ params: { planId: '7' } });
    openUrl('/projects/3/plans/7/summary?mode=form&topic=Unit+operation&groupBy=Group');
  });

  it('shows the overall result and one table per group with the functions as columns', async () => {
    const api = stub();
    renderWithProviders(<PlanDetailPage view="summary" />, as('tester'));
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Unit operation — team form' }),
    ).toBeInTheDocument();
    const call = api.find('GET', '/projects/3/plans/7/topic-summary')[0]!;
    expect(call.query.get('topic')).toBe('Unit operation');
    expect(call.query.get('groupBy')).toBe('Group');

    const overall = screen.getByRole('region', { name: 'Overall result' });
    expect(within(overall).getByRole('link', { name: 'A. New models' })).toHaveAttribute(
      'href',
      '#group-7-A',
    );
    expect(within(overall).getByText('80.0%')).toBeInTheDocument();
    expect(within(overall).getAllByText('NOT PASS').length).toBeGreaterThan(0);

    const a = screen.getByRole('region', { name: 'A. New models' });
    expect(within(a).getByRole('columnheader', { name: 'Operation ON-OFF' })).toBeInTheDocument();
    expect(within(a).getByRole('link', { name: 'RA_01' })).toHaveAttribute(
      'href',
      '/projects/3/runs/21',
    );
    expect(within(a).getByText('Android')).toBeInTheDocument();
    expect(screen.getByText('Confirm the unit operation')).toBeInTheDocument();
    expect(screen.getByText(/Copied from 26TR-TEAM-07-044/)).toBeInTheDocument();
    expect(screen.getByText('v4', { selector: 'dd' })).toBeInTheDocument();
  });

  it('changes the settings through the address and adds a reference plan', async () => {
    stub();
    const { user } = renderWithProviders(<PlanDetailPage view="summary" />, as('viewer'));
    await screen.findByRole('heading', { level: 2, name: 'Unit operation — team form' });
    expect(screen.queryByRole('button', { name: 'Edit texts' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: 'Topic' }));
    await user.click(await screen.findByRole('option', { name: '1.1 Room AC' }));
    expect(urlParams()).toEqual({ mode: 'form', topic: 'Room AC', groupBy: 'Group' });

    // Back on the first topic (the navigation mock does not follow the address bar).
    openUrl('/projects/3/plans/7/summary?mode=form&topic=Unit+operation&groupBy=Group');
    await user.click(screen.getByRole('combobox', { name: 'Reference plan' }));
    await user.click(await screen.findByRole('option', { name: '26TR-TEAM-07-044 · Step 1.1.4' }));
    expect(urlParams()).toEqual({
      mode: 'form',
      topic: 'Unit operation',
      groupBy: 'Group',
      ref: '6',
    });
  });

  it('shows the reference plan below the current results', async () => {
    openUrl('/projects/3/plans/7/summary?topic=Unit+operation&ref=6');
    stub();
    renderWithProviders(<PlanDetailPage view="summary" />, as('viewer'));
    expect(
      await screen.findByRole('region', { name: 'Reference — 26TR-TEAM-07-044 · Step 1.1.6' }),
    ).toBeInTheDocument();
  });

  it('lets a tester save the texts of the report', async () => {
    const api = stub();
    const { user } = renderWithProviders(<PlanDetailPage view="summary" />, as('tester'));
    await user.click(await screen.findByRole('button', { name: 'Edit texts' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Texts of the Unit operation summary report',
    });
    await user.type(
      within(dialog).getByLabelText('Document No. of this report'),
      '26TR-TEAM-11-047',
    );
    const method = within(dialog).getByLabelText('Test method');
    await user.type(method, 'Operate from the app');
    await user.click(within(dialog).getByRole('button', { name: 'Save texts' }));
    await waitFor(() =>
      expect(api.find('PUT', '/projects/3/plans/7/topic-summary/notes')).toHaveLength(1),
    );
    expect(api.find('PUT', '/projects/3/plans/7/topic-summary/notes')[0]!.body).toEqual({
      topic: 'Unit operation',
      docNo: '26TR-TEAM-11-047',
      result: '',
      purpose: 'Confirm the unit operation',
      method: 'Operate from the app',
      criteria: '',
      scope: '',
      remarks: '',
    });
  });

  it('downloads the Excel workbook with the same settings', async () => {
    const api = stub();
    const { user } = renderWithProviders(<PlanDetailPage view="summary" />, as('viewer'));
    await user.click(await screen.findByRole('button', { name: 'Export Excel' }));
    await waitFor(() =>
      expect(api.find('GET', '/projects/3/plans/7/topic-summary.xlsx')).toHaveLength(1),
    );
    const call = api.find('GET', '/projects/3/plans/7/topic-summary.xlsx')[0]!;
    expect(call.query.get('topic')).toBe('Unit operation');
    expect(call.query.get('groupBy')).toBe('Group');
  });
});
