import { beforeEach, describe, expect, it } from '@jest/globals';
import {
  DEFAULT_DEVICE_TABLE_COLORS,
  DEFAULT_PRINT_SETUP,
  type ProjectRole,
  type TestPlanDocDTO,
  type TestPlanItemDTO,
} from '@tmt/shared';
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
import { makeProject, makeUser, renderWithProviders } from '@/test/render';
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
    deviceTable: null,
    generatedDeviceTable: { columns: [], rows: [] },
    deviceRuns: [],
    deviceTableEdited: null,
    leadReviewed: null,
    managerReviewed: null,
    ...o,
  };
}

const DOC: TestPlanDocDTO = {
  printSetup: DEFAULT_PRINT_SETUP,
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
    expect(api).not.toHaveTextContent('Partner');
    expect(screen.queryByRole('button', { name: /^Move 1\.2/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Copy from step…' })).not.toBeInTheDocument();
  });

  it('collapses a not-tested row to one line and opens it on request', async () => {
    stub();
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, as('viewer'));
    const row = await screen.findByRole('row', { name: '2.1 API test' });
    expect(row).not.toHaveTextContent('Partner');

    await user.click(within(row).getByRole('button', { name: 'Show 2.1 API test' }));
    expect(screen.getByRole('row', { name: '2.1 API test' })).toHaveTextContent('Partner');

    await user.click(screen.getByRole('button', { name: 'Hide 2.1 API test' }));
    expect(screen.getByRole('row', { name: '2.1 API test' })).not.toHaveTextContent('Partner');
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

describe('Device under test table', () => {
  beforeEach(() => {
    setNavigation({ params: { planId: '7' } });
    openUrl('/projects/3/plans/7/form');
  });

  const generated = {
    columns: [
      { label: 'Unit', typeId: null },
      { label: 'Phone', typeId: null },
    ],
    rows: [
      ['ACU-01', 'Phone A'],
      ['ACU-01', 'Phone B'],
    ],
  };
  const withRow = (o: Partial<TestPlanItemDTO>): TestPlanDocDTO => ({
    ...DOC,
    topics: DOC.topics.map((t) => ({
      ...t,
      rows: t.rows.map((r) => (r.id === 11 ? { ...r, ...o } : r)),
    })),
  });
  const patches = (api: ReturnType<typeof stub>) =>
    api.find('PATCH', '/projects/3/plans/7/test-plan/rows/11').map((c) => c.body);

  it('shows the table from the runs with merged cells and edits a value in place', async () => {
    const api = stub(withRow({ generatedDeviceTable: generated }));
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, as('manager'));
    const table = await screen.findByRole('table', {
      name: 'Device under test of 1.1 Unit operation test',
    });
    const unit = within(table).getByRole('cell', { name: 'ACU-01' });
    expect(unit).toHaveAttribute('rowspan', '2');
    expect(within(table).getAllByRole('cell', { name: 'ACU-01' })).toHaveLength(1);
    expect(table.closest('td')).toHaveTextContent('from runs');

    // A single click does not open the row; a double click edits the value.
    await user.click(unit);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.dblClick(unit);
    const input = within(table).getByRole('textbox', { name: 'Edit Unit ACU-01' });
    await user.clear(input);
    await user.type(input, 'ACU-02{Escape}');
    expect(patches(api)).toHaveLength(0);
    await user.dblClick(within(table).getByRole('cell', { name: 'ACU-01' }));
    const again = within(table).getByRole('textbox', { name: 'Edit Unit ACU-01' });
    await user.clear(again);
    await user.type(again, 'ACU-02{Enter}');
    await waitFor(() => expect(patches(api)).toHaveLength(1));
    expect(patches(api)[0]).toEqual({
      deviceTable: {
        columns: generated.columns,
        rows: [
          ['ACU-02', 'Phone A'],
          ['ACU-02', 'Phone B'],
        ],
      },
    });
  });

  it('edits the table in its dialog and resets it to the runs', async () => {
    const api = stub(
      withRow({
        generatedDeviceTable: generated,
        deviceTable: generated,
        deviceTableEdited: { by: userRef(4, 'Alice Tester'), at: '2026-11-26T01:00:00.000Z' },
      }),
    );
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, as('manager'));
    const row = await screen.findByRole('row', { name: '1.1 Unit operation test' });
    expect(row).toHaveTextContent('edited by Alice Tester');
    await user.click(within(row).getByText('Confirm unit operation'));
    const dialog = await screen.findByRole('dialog', { name: '1.1 Unit operation test' });
    await user.click(within(dialog).getByRole('button', { name: 'Edit table…' }));
    const editor = await screen.findByRole('dialog', {
      name: 'Device under test',
    });
    await user.click(within(editor).getByRole('button', { name: 'Add column' }));
    await user.type(within(editor).getByLabelText('Column 3 header'), 'OS');
    await user.type(within(editor).getByLabelText('Row 1 OS'), '15');
    await user.click(within(editor).getByRole('button', { name: 'Add row' }));
    await user.click(within(editor).getByRole('button', { name: 'Save table' }));
    await waitFor(() => expect(patches(api)).toHaveLength(1));
    expect(patches(api)[0]).toEqual({
      deviceTable: {
        columns: [...generated.columns, { label: 'OS', typeId: null }],
        rows: [
          ['ACU-01', 'Phone A', '15'],
          ['ACU-01', 'Phone B', ''],
        ],
      },
    });

    await user.click(within(dialog).getByRole('button', { name: 'Edit table…' }));
    const editor2 = await screen.findByRole('dialog', {
      name: 'Device under test',
    });
    await user.click(within(editor2).getByRole('button', { name: 'Reset to values from runs' }));
    await waitFor(() => expect(patches(api)).toHaveLength(2));
    expect(patches(api)[1]).toEqual({ deviceTable: null });
  });

  it('turns typed text into a table, one row per line; headers are required', async () => {
    const api = stub(
      withRow({ device: 'ACU-01 / Phone A\nACU-02 / Phone B', generatedDeviceTable: generated }),
    );
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, as('manager'));
    const row = await screen.findByRole('row', { name: '1.1 Unit operation test' });
    await user.click(within(row).getByText('Confirm unit operation'));
    const dialog = await screen.findByRole('dialog', { name: '1.1 Unit operation test' });
    await user.click(within(dialog).getByRole('button', { name: 'Turn into a table…' }));
    const editor = await screen.findByRole('dialog', {
      name: 'Device under test',
    });
    expect(within(editor).getByLabelText('Row 2 Device')).toHaveValue('ACU-02 / Phone B');
    await user.clear(within(editor).getByLabelText('Column 1 header'));
    await user.click(within(editor).getByRole('button', { name: 'Save table' }));
    expect(within(editor).getByRole('alert')).toHaveTextContent('Every column needs a header.');
    await user.type(within(editor).getByLabelText('Column 1 header'), 'Unit / Phone');
    await user.click(within(editor).getByRole('button', { name: 'Save table' }));
    await waitFor(() => expect(patches(api)).toHaveLength(1));
    expect(patches(api)[0]).toEqual({
      deviceTable: {
        columns: [{ label: 'Unit / Phone', typeId: null }],
        rows: [['ACU-01 / Phone A'], ['ACU-02 / Phone B']],
      },
    });
  });

  it('is read-only for viewers', async () => {
    stub(withRow({ generatedDeviceTable: generated }));
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, as('viewer'));
    const table = await screen.findByRole('table', {
      name: 'Device under test of 1.1 Unit operation test',
    });
    await user.dblClick(within(table).getByRole('cell', { name: 'ACU-01' }));
    expect(within(table).queryByRole('textbox')).not.toBeInTheDocument();
  });
});

describe('Device under test views', () => {
  beforeEach(() => {
    setNavigation({ params: { planId: '7' } });
    openUrl('/projects/3/plans/7/form');
    window.localStorage.clear();
  });

  const big: TestPlanItemDTO['generatedDeviceTable'] = {
    columns: [
      { label: 'Unit', typeId: 'tu' },
      { label: 'Mobile', typeId: 'tm' },
    ],
    rows: [
      ['ACU-01', 'Phone A'],
      ['ACU-01', 'Phone B'],
      ['ACU-02', 'Phone A'],
    ],
  };
  const library = {
    types: [
      { id: 'tu', label: 'Unit', color: null },
      { id: 'tm', label: 'Mobile', color: null },
    ],
    items: [
      { id: 'u1', typeId: 'tu', value: 'ACU-01', parentId: null, note: '' },
      { id: 'u2', typeId: 'tu', value: 'ACU-02', parentId: null, note: '' },
      { id: 'm1', typeId: 'tm', value: 'Phone A', parentId: null, note: '' },
      { id: 'm2', typeId: 'tm', value: 'Phone B', parentId: null, note: '' },
    ],
  };
  const doc = (): TestPlanDocDTO => ({
    ...DOC,
    topics: DOC.topics.map((t) => ({
      ...t,
      rows: t.rows.map((r) =>
        r.id === 11
          ? {
              ...r,
              generatedDeviceTable: big,
              deviceRuns: [
                {
                  code: 'R1',
                  environment: [
                    { label: 'Unit', value: 'ACU-01' },
                    { label: 'Mobile', value: 'Phone A' },
                  ],
                  result: 'not_pass' as const,
                },
              ],
            }
          : r,
      ),
    })),
  });
  const extra = {
    'GET /projects/3/device-library': library,
    'PUT /auth/me/preferences': undefined,
  };
  const name = { name: 'Device under test of 1.1 Unit operation test' };

  it('starts in the project default view and saves the view a user picks', async () => {
    const api = stub(doc(), extra);
    const project = makeProject({
      myRole: 'manager',
      deviceTableSettings: {
        colors: DEFAULT_DEVICE_TABLE_COLORS,
        defaultView: 'B',
        limits: { A: 5, B: 6, C: 5, D: 8, fRows: 8, fCols: 4 },
      },
    });
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, { project });
    const cards = await screen.findByRole('list', name);
    expect(within(cards).getByText('ACU-02')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'C · Grouped' }));
    const grouped = await screen.findByRole('table', name);
    // Group row (library branches) above the column headers.
    expect(within(grouped).getAllByRole('columnheader', { name: 'Mobile' })).toHaveLength(2);
    expect(api.find('PUT', '/auth/me/preferences')[0]!.body).toEqual({ deviceTableView: 'C' });

    await user.click(screen.getByRole('radio', { name: 'D · Tree' }));
    expect(within(await screen.findByRole('list', name)).getAllByText('Phone A')).toHaveLength(2);
  });

  it('follows the saved view of the user and shows results in the matrix', async () => {
    stub(doc(), extra);
    renderWithProviders(<PlanDetailPage view="form" />, {
      project: makeProject({ myRole: 'viewer' }),
      auth: {
        me: {
          user: makeUser(),
          memberships: [],
          hasSignature: false,
          preferences: { deviceTableView: 'F', runListPercent: null },
          catalog: { read: true, edit: false, editServerFeatures: false, propose: false },
        },
      },
    });
    const matrix = await screen.findByRole('table', name);
    const acu01 = within(matrix).getByRole('rowheader', { name: 'ACU-01' }).closest('tr')!;
    expect(acu01).toHaveTextContent('NOT PASS');
    expect(acu01).toHaveTextContent('—');
  });

  it('cuts the table at the project limit, shows all in the side panel and collapses', async () => {
    stub(doc(), extra);
    const project = makeProject({
      myRole: 'manager',
      deviceTableSettings: {
        colors: DEFAULT_DEVICE_TABLE_COLORS,
        defaultView: 'A',
        limits: { A: 2, B: 6, C: 5, D: 8, fRows: 8, fCols: 4 },
      },
    });
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, { project });
    const table = await screen.findByRole('table', name);
    expect(within(table).queryByRole('cell', { name: 'ACU-02' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show all (+1)' }));
    const panel = await screen.findByRole('dialog', {
      name: 'Device under test · 1.1 Unit operation test',
    });
    expect(within(panel).getByRole('cell', { name: 'ACU-02' })).toBeInTheDocument();
    await user.type(within(panel).getByLabelText('Search'), 'phone b');
    expect(within(panel).getByText('1 of 3 rows')).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect(await screen.findByText('2 units · 2 mobiles · 3 combinations')).toBeInTheDocument();
    expect(window.localStorage.getItem('tmt:dutCollapsed')).toBe('1');

    // One row can be opened again on its own.
    await user.click(screen.getByRole('button', { name: 'Expand' }));
    expect(await screen.findByRole('table', name)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Collapse' }));
    expect(screen.queryByRole('table', name)).not.toBeInTheDocument();
  });

  it('adds every combination of picked units and phones to the table', async () => {
    const api = stub(
      {
        ...doc(),
        topics: doc().topics.map((t) => ({
          ...t,
          rows: t.rows.map((r) => (r.id === 11 ? { ...r, deviceTable: big } : r)),
        })),
      },
      extra,
    );
    const { user } = renderWithProviders(<PlanDetailPage view="form" />, {
      project: makeProject({ myRole: 'manager' }),
    });
    const row = await screen.findByRole('row', { name: '1.1 Unit operation test' });
    await user.click(within(row).getByText('Confirm unit operation'));
    const dialog = await screen.findByRole('dialog', { name: '1.1 Unit operation test' });
    await user.click(within(dialog).getByRole('button', { name: 'Edit table…' }));
    const editor = await screen.findByRole('dialog', {
      name: 'Device under test',
    });
    await user.click(await within(editor).findByRole('button', { name: 'Pick from library' }));
    const pick = await screen.findByRole('dialog', { name: 'Pick from library' });
    for (const n of ['Unit ACU-01', 'Unit ACU-02', 'Mobile Phone B'])
      await user.click(within(pick).getByRole('checkbox', { name: n }));
    expect(within(pick).getByRole('radio', { name: 'Every combination' })).toBeChecked();
    await user.click(within(pick).getByRole('button', { name: 'Add' }));
    await user.click(within(editor).getByRole('button', { name: 'Save table' }));
    await waitFor(() =>
      expect(api.find('PATCH', '/projects/3/plans/7/test-plan/rows/11')).toHaveLength(1),
    );
    const body = api.find('PATCH', '/projects/3/plans/7/test-plan/rows/11')[0]!.body as {
      deviceTable: { rows: string[][] };
    };
    expect(body.deviceTable.rows.slice(3)).toEqual([
      ['ACU-01', 'Phone B'],
      ['ACU-02', 'Phone B'],
    ]);
  });
});
