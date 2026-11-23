import { beforeEach, describe, expect, it } from '@jest/globals';
import type { TestPlanDocDTO, TestPlanItemDTO } from '@tmt/shared';
import { screen, within } from '@testing-library/react';
import { mockApi, openUrl, userRef } from '@/features/cases/test-utils';
import { setNavigation } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { buildDiff } from './test-plan-form';
import { TestPlanPrintPage } from './test-plan-print';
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
    leadReviewed: null,
    managerReviewed: null,
    ...o,
  };
}

const doc = (rows: TestPlanItemDTO[]): TestPlanDocDTO => ({
  topics: [{ id: 1, no: '1', name: 'System', rows }],
  suites: [],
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
});
