import { beforeEach, describe, expect, it } from '@jest/globals';
import type { ProjectRole, TestPlanRowDTO } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { mockApi, openUrl, userRef, type ApiCall } from '@/features/cases/test-utils';
import { setNavigation } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { PlanDetailPage } from './plan-detail-page';
import { draftReview, makePlan, makeRun } from './test-fixtures';

const notes = {
  docNo: '',
  purpose: 'Confirm unit operation',
  method: '',
  criteria: '',
  scope: '1. Offline\n2. Online',
  remarks: '',
  devices: '',
  pic: '',
  result: '',
  planRemark: '',
  copiedFrom: null,
  updatedAt: null,
  updatedBy: null,
};

function row(o: Partial<TestPlanRowDTO> = {}): TestPlanRowDTO {
  return {
    value: 'Unit operation test',
    no: '1',
    topic: 'System',
    subNo: '1.1',
    subTopic: 'Unit operation test',
    runs: 2,
    generated: { devices: 'KR_01: Android / 15', pic: 'Alice Tester', result: 'NOT PASS' },
    notes,
    shown: {
      purpose: 'Confirm unit operation',
      category: '1. Offline\n2. Online',
      devices: 'KR_01: Android / 15',
      pic: 'Alice Tester',
      result: 'NOT PASS',
      docNo: '',
      remark: '',
    },
    ...o,
  };
}

function stub() {
  return mockApi({
    'GET /projects/3/plans/7/reviews': [
      draftReview('Unit operation test', {
        id: 3,
        status: 'approved',
        approvedBy: userRef(6, 'Manager Bob'),
        approvedAt: '2026-11-24T02:00:00.000Z',
      }),
      draftReview('Special mode'),
      draftReview('@plan'),
    ],
    'GET /projects/3/plans/7': makePlan(),
    'GET /projects/3/plans/7/runs': [makeRun()],
    'GET /projects/3/plans/7/test-plan': {
      rows: [
        row(),
        row({
          value: 'Special mode',
          no: '',
          topic: '',
          subNo: '1.2',
          subTopic: 'Special mode',
          notes: { ...notes, pic: 'TEAM', result: 'PASS' },
          shown: { ...row().shown, pic: 'TEAM', result: 'PASS', docNo: 'TR-9' },
        }),
      ],
    },
    'PUT /projects/3/plans/7/topic-summary/notes': (c: ApiCall) => ({
      ...notes,
      ...(c.body as object),
    }),
  });
}

const as = (role: ProjectRole) => ({ project: makeProject({ myRole: role }) });

describe('Test plan form tab', () => {
  beforeEach(() => {
    setNavigation({ params: { planId: '7' } });
    openUrl('/projects/3/plans/7/form');
  });

  it('shows the rows as exported and marks typed-over values', async () => {
    stub();
    renderWithProviders(<PlanDetailPage view="form" />, as('viewer'));
    expect(await screen.findByRole('link', { name: 'Test plan' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const rows = await screen.findAllByRole('row');
    expect(rows[1]).toHaveTextContent('1System1.1Unit operation testConfirm unit operation');
    expect(rows[1]).toHaveTextContent('KR_01: Android / 15');
    expect(rows[2]).toHaveTextContent('TEAMedited');
    expect(rows[2]).toHaveTextContent('TR-9');
    // Review of each report and of the test plan document.
    expect(rows[1]).toHaveTextContent('Approved');
    expect(rows[2]).toHaveTextContent('Draft');
    expect(screen.getByRole('status', { name: 'Review status' })).toHaveTextContent('Draft');
    // Viewers cannot edit.
    expect(screen.queryByRole('button', { name: /^Edit 1\.1/ })).not.toBeInTheDocument();
  });

  it('saves the typed values of a row; empty overrides use the generated ones', async () => {
    const api = stub();
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, as('tester'));
    await user.click(await screen.findByRole('button', { name: 'Edit 1.1 Unit operation test' }));
    const dialog = await screen.findByRole('dialog', { name: '1.1 Unit operation test' });
    expect(within(dialog).getByLabelText('Device under test')).toHaveAttribute(
      'placeholder',
      'KR_01: Android / 15',
    );
    await user.type(within(dialog).getByLabelText('PIC'), 'TEAM/IoT');
    await user.click(within(dialog).getByRole('combobox', { name: 'Result' }));
    await user.click(await screen.findByRole('option', { name: 'PASS WITH CONDITION' }));
    await user.type(within(dialog).getByLabelText('Doc No. of the test report'), 'TR-10');
    await user.type(within(dialog).getByLabelText('Remark'), 'Retest done');
    await user.click(within(dialog).getByRole('button', { name: 'Save row' }));
    await waitFor(() =>
      expect(api.find('PUT', '/projects/3/plans/7/topic-summary/notes')).toHaveLength(1),
    );
    expect(api.find('PUT', '/projects/3/plans/7/topic-summary/notes')[0]!.body).toEqual({
      topic: 'Unit operation test',
      purpose: 'Confirm unit operation',
      scope: '1. Offline\n2. Online',
      devices: '',
      pic: 'TEAM/IoT',
      result: 'PASS WITH CONDITION',
      docNo: 'TR-10',
      planRemark: 'Retest done',
    });
  });

  it('lets managers edit rows but not on a completed plan', async () => {
    stub();
    const { unmount } = renderWithProviders(<PlanDetailPage view="form" />, as('manager'));
    expect(
      await screen.findByRole('button', { name: 'Edit 1.1 Unit operation test' }),
    ).toBeInTheDocument();
    unmount();
    mockApi({
      'GET /projects/3/plans/7': makePlan({ status: 'completed' }),
      'GET /projects/3/plans/7/runs': [makeRun()],
      'GET /projects/3/plans/7/reviews': [],
      'GET /projects/3/plans/7/test-plan': { rows: [row()] },
    });
    renderWithProviders(<PlanDetailPage view="form" />, as('lead'));
    await screen.findAllByRole('row');
    expect(screen.queryByRole('button', { name: /^Edit 1\.1/ })).not.toBeInTheDocument();
  });

  it('opens the export with the test plan form chosen', async () => {
    stub();
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, as('viewer'));
    await user.click(await screen.findByRole('button', { name: 'Export test plan' }));
    const dialog = await screen.findByRole('dialog', { name: 'Export' });
    expect(within(dialog).getByRole('combobox', { name: 'What to export' })).toHaveTextContent(
      /Test plan form/,
    );
  });
});
