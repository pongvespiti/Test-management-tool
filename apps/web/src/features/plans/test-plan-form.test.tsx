import { beforeEach, describe, expect, it } from '@jest/globals';
import type { ProjectRole, TestPlanDocDTO, TestPlanItemDTO } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import {
  makeComment,
  mockApi,
  openUrl,
  testOptions,
  userRef,
  type ApiCall,
} from '@/features/cases/test-utils';
import { setNavigation } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { PlanDetailPage } from './plan-detail-page';
import { draftReview, makePlan, makeRun } from './test-fixtures';

function item(o: Partial<TestPlanItemDTO> = {}): TestPlanItemDTO {
  return {
    id: 11,
    no: '1.1',
    subTopic: 'Unit operation test',
    purpose: 'Confirm unit operation',
    category: '1. Offline\n2. Online',
    environment: 'Remote → AC unit → Adapter',
    device: '',
    pic: '',
    result: '',
    docNo: '',
    remark: '',
    notTested: false,
    suiteIds: [1],
    generated: {
      device: 'KR_01: Android / 15',
      pic: 'Alice Tester',
      result: 'NOT PASS',
      docNo: 'TR-7',
    },
    shown: {
      device: 'KR_01: Android / 15',
      pic: 'Alice Tester',
      result: 'NOT PASS',
      docNo: 'TR-7',
    },
    pictures: { environment: [], device: [] },
    runs: 2,
    leadReviewed: null,
    managerReviewed: null,
    ...o,
  };
}

const DOC: TestPlanDocDTO = {
  topics: [
    {
      id: 1,
      no: '1',
      name: 'System',
      rows: [
        item(),
        item({
          id: 12,
          no: '1.2',
          subTopic: 'Special mode',
          pic: 'TEAM',
          shown: { ...item().shown, pic: 'TEAM' },
        }),
      ],
    },
    {
      id: 2,
      no: '2',
      name: 'Server',
      rows: [
        item({
          id: 21,
          no: '2.1',
          subTopic: 'API test',
          notTested: true,
          suiteIds: [],
          generated: { device: '', pic: '', result: '', docNo: '' },
          shown: { device: '-', pic: 'Partner', result: '', docNo: '' },
          device: '-',
          pic: 'Partner',
        }),
      ],
    },
  ],
  suites: [{ id: 1, name: 'Unit operation test', topic: 'System' }],
};

function stub(doc: TestPlanDocDTO = DOC, extra: Record<string, unknown> = {}) {
  return mockApi({
    'GET /projects/3/plans/7': makePlan(),
    'GET /projects/3/plans': [
      makePlan(),
      makePlan({
        id: 6,
        docNo: 'TR-6',
        title: 'Step 1.1.4',
        createdAt: '2026-01-01T00:00:00.000Z',
      }),
    ],
    'GET /projects/3/plans/7/runs': [makeRun()],
    'GET /projects/3/plans/7/reviews': [
      draftReview('Unit operation test', {
        id: 3,
        status: 'approved',
        approvedBy: userRef(6, 'Manager Bob'),
        approvedAt: '2026-11-24T02:00:00.000Z',
      }),
      draftReview('@plan', { id: 50 }),
    ],
    'GET /projects/3/plans/7/test-plan': doc,
    'POST /projects/3/plans/7/reviews': draftReview('@plan', { id: 50 }),
    'GET /projects/3/comments': (c: ApiCall) =>
      c.query.get('entityId') === '50'
        ? [
            makeComment({
              id: 70,
              entityType: 'topic_report',
              entityId: 50,
              anchor: 'row:12:pic',
              body: 'Who is TEAM?',
            }),
          ]
        : [],
    'POST /projects/3/comments': (c: ApiCall) => makeComment({ ...(c.body as object), id: 71 }),
    'GET /projects/3/attachments': [],
    'PATCH /projects/3/plans/7/test-plan/rows/11': doc,
    'PATCH /projects/3/plans/7/test-plan/rows/21': doc,
    'POST /projects/3/plans/7/test-plan/rows/12/move': doc,
    'POST /projects/3/plans/7/test-plan/copy': (c: ApiCall) => ({ ...doc, copied: c.body }),
    ...extra,
  });
}

const as = (role: ProjectRole) => ({ project: makeProject({ myRole: role }) });

describe('Test plan tab (own table)', () => {
  beforeEach(() => {
    setNavigation({ params: { planId: '7' } });
    openUrl('/projects/3/plans/7/form');
  });

  it('shows topics, numbering, generated values and grey rows; viewers get no tools', async () => {
    stub();
    renderWithProviders(<PlanDetailPage view="form" />, as('viewer'));
    const first = await screen.findByRole('row', { name: '1.1 Unit operation test' });
    expect(first).toHaveTextContent('1System');
    expect(first).toHaveTextContent('KR_01: Android / 15from runs');
    expect(first).toHaveTextContent('Approved');
    const api = screen.getByRole('row', { name: '2.1 API test' });
    expect(api).toHaveTextContent('Not tested in this step');
    expect(api).toHaveTextContent('Partner');
    expect(screen.queryByRole('button', { name: /^Move 1\.2/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy from step…' })).not.toBeInTheDocument();
  });

  it('edits a row in its dialog; empty PIC uses the generated one', async () => {
    const api = stub();
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, as('manager'));
    const row = await screen.findByRole('row', { name: '1.1 Unit operation test' });
    await user.click(within(row).getByText('Confirm unit operation'));
    const dialog = await screen.findByRole('dialog', { name: '1.1 Unit operation test' });
    expect(within(dialog).getByLabelText('PIC')).toHaveAttribute('placeholder', 'Alice Tester');
    await user.type(within(dialog).getByLabelText('PIC'), 'TEAM/IoT');
    await user.click(within(dialog).getByRole('checkbox', { name: 'Not tested in this step' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save row' }));
    await waitFor(() =>
      expect(api.find('PATCH', '/projects/3/plans/7/test-plan/rows/11')).toHaveLength(1),
    );
    expect(api.find('PATCH', '/projects/3/plans/7/test-plan/rows/11')[0]!.body).toMatchObject({
      subTopic: 'Unit operation test',
      pic: 'TEAM/IoT',
      notTested: true,
      suiteIds: [1],
    });
  });

  it('offers the row results from the server, disabled until they arrive', async () => {
    let answer: (v: unknown) => void = () => {};
    const options = new Promise((resolve) => (answer = resolve));
    stub(DOC, { 'GET /options': () => options });
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, as('manager'));
    const row = await screen.findByRole('row', { name: '1.1 Unit operation test' });
    await user.click(within(row).getByText('Confirm unit operation'));
    const dialog = await screen.findByRole('dialog', { name: '1.1 Unit operation test' });
    expect(within(dialog).getByRole('combobox', { name: 'Result' })).toBeDisabled();
    answer({ ...testOptions(), testPlanResults: ['PASS', 'ON HOLD'] });
    await waitFor(() =>
      expect(within(dialog).getByRole('combobox', { name: 'Result' })).toBeEnabled(),
    );
    await user.click(within(dialog).getByRole('combobox', { name: 'Result' }));
    expect(screen.getByRole('option', { name: 'ON HOLD' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'NOT PASS' })).not.toBeInTheDocument();
  });

  it('moves a row, greys it from the row tools and copies from an earlier step', async () => {
    const api = stub();
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, as('tester'));
    await user.click(await screen.findByRole('button', { name: 'Move 1.2 Special mode up' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/plans/7/test-plan/rows/12/move')[0]!.body).toEqual({
        direction: 'up',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Test 2.1 API test in this step' }));
    await waitFor(() =>
      expect(api.find('PATCH', '/projects/3/plans/7/test-plan/rows/21')[0]!.body).toEqual({
        notTested: false,
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Copy from step…' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Copy the test plan of another step',
    });
    expect(within(dialog).getByRole('combobox', { name: 'Copy from' })).toHaveTextContent('TR-6');
    await user.click(within(dialog).getByRole('button', { name: 'Copy' }));
    await waitFor(() =>
      expect(api.find('POST', '/projects/3/plans/7/test-plan/copy')[0]!.body).toEqual({
        fromPlanId: 6,
      }),
    );
  });

  it('comments on a cell in review mode; open comments make the cell yellow', async () => {
    const api = stub();
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, as('manager'));
    const special = await screen.findByRole('row', { name: '1.2 Special mode' });
    const pic = await within(special).findByLabelText('1 open comment');
    expect(pic.closest('td')).toHaveClass('bg-[#FFF3BF]');
    expect(
      await screen.findByRole('button', { name: '1.2 Special mode · PIC' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Review mode' }));
    const first = screen.getByRole('row', { name: '1.1 Unit operation test' });
    await user.click(within(first).getByText('Alice Tester'));
    const dialog = await screen.findByRole('dialog', {
      name: 'Comment on 1.1 Unit operation test · PIC',
    });
    await user.type(within(dialog).getByLabelText('Add a comment'), 'Use the team name');
    await user.click(within(dialog).getByRole('button', { name: 'Comment' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/comments')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/comments')[0]!.body).toEqual({
      entityType: 'topic_report',
      entityId: 50,
      body: 'Use the team name',
      anchor: 'row:11:pic',
    });
  });
});
