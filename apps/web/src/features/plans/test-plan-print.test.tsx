import { beforeEach, describe, expect, it } from '@jest/globals';
import { DEFAULT_PRINT_SETUP, type TestPlanDocDTO, type TestPlanItemDTO } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { mockApi, openUrl, userRef, type ApiCall } from '@/features/cases/test-utils';
import { setNavigation } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { buildDiff } from './test-plan-form';
import { pageRule, printableWidth, TestPlanPrintPage } from './test-plan-print';
import { draftReview, makePlan } from './test-fixtures';

function item(o: Partial<TestPlanItemDTO> = {}): TestPlanItemDTO {
  const shown = { device: 'KR_01', pic: 'TEAM', result: 'PASS', docNo: 'TR-7' };
  return {
    id: 11,
    no: '1.1',
    subTopic: 'Unit operation test',
    purpose: 'Confirm',
    category: '',
    environment: '',
    device: '',
    pic: '',
    result: '',
    docNo: '',
    remark: '',
    notTested: false,
    suiteIds: [],
    generated: shown,
    shown,
    pictures: { environment: [], device: [] },
    runs: 1,
    deviceTable: null,
    generatedDeviceTable: { columns: [], rows: [] },
    deviceRuns: [],
    deviceTableEdited: null,
    leadReviewed: null,
    managerReviewed: null,
    ...o,
  };
}

const doc = (rows: TestPlanItemDTO[], printSetup = DEFAULT_PRINT_SETUP): TestPlanDocDTO => ({
  topics: [{ id: 1, no: '1', name: 'System', rows }],
  suites: [],
  printSetup,
});

describe('compare with another step', () => {
  it('tags new rows and the cells that changed', () => {
    const diff = buildDiff(doc([item({ purpose: 'Old purpose' })]));
    expect(diff('System', item())).toEqual({ isNew: false, changed: new Set(['purpose']) });
    expect(diff('system ', item({ subTopic: 'unit  operation test' }))!.isNew).toBe(false);
    expect(diff('System', item({ subTopic: 'Scene control' }))).toEqual({
      isNew: true,
      changed: new Set(),
    });
    expect(buildDiff(null)('System', item())).toBeNull();
  });
});

describe('printed test plan', () => {
  beforeEach(() => {
    setNavigation({ params: { planId: '7' } });
    openUrl('/projects/3/plans/7/form/print');
  });

  it('prints a Device under test table in the formal style', async () => {
    mockApi({
      'GET /projects/3/plans/7': makePlan(),
      'GET /projects/3/plans/7/test-plan': doc([
        item({
          deviceTable: {
            columns: [
              { label: 'Unit', typeId: null },
              { label: 'Phone', typeId: null },
            ],
            rows: [
              ['ACU-01', 'Phone A'],
              ['ACU-01', 'Phone B'],
            ],
          },
        }),
      ]),
      'GET /projects/3/plans/7/reviews': [],
    });
    renderWithProviders(<TestPlanPrintPage />, { project: makeProject() });
    const table = await screen.findByRole('table', {
      name: 'Device under test of 1.1 Unit operation test',
    });
    expect(within(table).getByRole('columnheader', { name: 'Phone' })).toHaveClass('border-black');
    expect(within(table).getByRole('cell', { name: 'ACU-01' })).toHaveAttribute('rowspan', '2');
  });

  it('shows the signatures, or blank boxes to sign by hand', async () => {
    mockApi({
      'GET /projects/3/plans/7': makePlan(),
      'GET /projects/3/plans/7/test-plan': doc([
        item(),
        item({ id: 12, no: '1.2', subTopic: 'API test', notTested: true }),
      ]),
      'GET /projects/3/plans/7/reviews': [
        draftReview('@plan', {
          id: 50,
          status: 'approved',
          approved: { by: userRef(6, 'Manager Bob'), at: '2026-11-24T02:00:00.000Z', for: null },
        }),
      ],
    });
    const { unmount } = renderWithProviders(<TestPlanPrintPage />, { project: makeProject() });
    const page = await screen.findByRole('article', { name: 'Printed test plan' });
    expect(within(page).getByRole('img', { name: 'Signature of Manager Bob' })).toBeInTheDocument();
    expect(within(page).getByText('API test').closest('td')).toHaveStyle({ background: '#D9D9D9' });
    unmount();

    openUrl('/projects/3/plans/7/form/print?blank=1');
    renderWithProviders(<TestPlanPrintPage />, { project: makeProject() });
    const blank = await screen.findByRole('article', { name: 'Printed test plan' });
    expect(within(blank).queryByRole('img', { name: /Signature/ })).not.toBeInTheDocument();
  });

  it('prints a row that is not tested in this step short, without its pictures', async () => {
    const picture: TestPlanItemDTO['pictures']['device'][number] = {
      id: 'att-77',
      entityType: 'plan_row_device',
      entityId: 11,
      stepIndex: null,
      role: null,
      fileName: 'rack.png',
      mimeType: 'image/png',
      sizeBytes: 10,
      createdBy: null,
      originalBy: null,
      createdAt: '2026-11-30T00:00:00.000Z',
      url: '/attachments/att-77',
    };
    mockApi({
      'GET /projects/3/plans/7': makePlan(),
      'GET /projects/3/plans/7/test-plan': doc([
        item({ id: 11, subTopic: 'Tested', pictures: { environment: [], device: [picture] } }),
        item({
          id: 12,
          no: '1.2',
          subTopic: 'Skipped',
          notTested: true,
          pictures: { environment: [], device: [picture] },
        }),
      ]),
      'GET /projects/3/plans/7/reviews': [],
    });
    renderWithProviders(<TestPlanPrintPage />, { project: makeProject() });
    const page = await screen.findByRole('article', { name: 'Printed test plan' });
    expect(within(page).getAllByRole('img', { name: 'rack.png' })).toHaveLength(1);
    expect(within(page).getByText('Skipped')).toHaveClass('max-h-12');
  });

  it('saves the page setup, page breaks and prints Device under test in the chosen style', async () => {
    const table = {
      columns: [
        { label: 'Unit', typeId: null },
        { label: 'Phone', typeId: null },
      ],
      rows: [['ACU-01', 'Phone A']],
    };
    const api = mockApi({
      'GET /projects/3/plans/7': makePlan(),
      'GET /projects/3/plans/7/test-plan': doc([
        item({ deviceTable: table }),
        item({ id: 12, no: '1.2', subTopic: 'API test' }),
      ]),
      'GET /projects/3/plans/7/reviews': [],
      'GET /projects/3/device-library': { types: [], items: [] },
      'PUT /projects/3/plans/7/test-plan/print-setup': ({ body }: ApiCall) => body,
    });
    const { user } = renderWithProviders(<TestPlanPrintPage />, {
      project: makeProject({ myRole: 'tester' }),
    });
    const panel = await screen.findByRole('region', { name: 'Page setup' });
    await user.click(within(panel).getByRole('combobox', { name: 'Paper' }));
    await user.click(await screen.findByRole('option', { name: 'A3' }));
    await waitFor(() =>
      expect(api.find('PUT', '/projects/3/plans/7/test-plan/print-setup')).toHaveLength(1),
    );
    expect(document.querySelector('style[data-page-setup]')!.textContent).toContain(
      'size: A3 landscape',
    );

    await user.click(screen.getByRole('button', { name: 'Page break before 1.2' }));
    await waitFor(() =>
      expect(
        api.find('PUT', '/projects/3/plans/7/test-plan/print-setup').at(-1)!.body,
      ).toMatchObject({
        paper: 'A3',
        breaks: [12],
      }),
    );
    expect(screen.getByRole('row', { name: 'Row 1.2' })).toHaveAttribute('data-page-break', 'true');

    await user.click(within(panel).getByRole('combobox', { name: 'Device under test' }));
    await user.click(await screen.findByRole('option', { name: 'As on screen · B Cards' }));
    expect(
      await screen.findByRole('list', { name: 'Device under test of 1.1 Unit operation test' }),
    ).toHaveTextContent('ACU-01');
  });

  it('shows the setup to viewers without saving it', async () => {
    const api = mockApi({
      'GET /projects/3/plans/7': makePlan(),
      'GET /projects/3/plans/7/test-plan': doc([item()], {
        ...DEFAULT_PRINT_SETUP,
        signBoxes: 'last',
      }),
      'GET /projects/3/plans/7/reviews': [],
      'GET /projects/3/device-library': { types: [], items: [] },
    });
    renderWithProviders(<TestPlanPrintPage />, { project: makeProject({ myRole: 'viewer' }) });
    const panel = await screen.findByRole('region', { name: 'Page setup' });
    expect(within(panel).getByRole('combobox', { name: 'Paper' })).toBeDisabled();
    // Signature boxes after the table.
    const page = screen.getByRole('article', { name: 'Printed test plan' });
    const tables = within(page).getAllByRole('table');
    expect(tables.at(-1)).toHaveAccessibleName('Signatures');
    expect(api.find('PUT', '/projects/3/plans/7/test-plan/print-setup')).toHaveLength(0);
  });
});

describe('page setup rules', () => {
  it('builds the @page rule and the printable width', () => {
    expect(pageRule(DEFAULT_PRINT_SETUP)).toBe(
      '@page { size: A4 landscape; margin: 10mm; @bottom-right { content: "Page " counter(page) " / " counter(pages); font-size: 8pt; } }',
    );
    expect(pageRule({ ...DEFAULT_PRINT_SETUP, pageNumbers: false, margins: 'wide' })).toBe(
      '@page { size: A4 landscape; margin: 18mm; }',
    );
    // A4 landscape: 297 mm - 2 × 10 mm at 96 dpi.
    expect(printableWidth(DEFAULT_PRINT_SETUP)).toBe(1046);
    expect(printableWidth({ ...DEFAULT_PRINT_SETUP, paper: 'A3', orientation: 'portrait' })).toBe(
      1046,
    );
  });
});
