import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ProjectRole } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { followUrl, mockApi, openUrl, urlParams } from '@/features/cases/test-utils';
import { makeRelease } from '@/features/plans/test-fixtures';
import { makeProject, renderWithProviders } from '@/test/render';
import { ReportsPage } from './reports-page';
import { makeReleaseSummary, stubChartSize } from './test-fixtures';

function stub(extra: Record<string, unknown> = {}) {
  return mockApi({
    'GET /projects/3/plans': [],
    'GET /projects/3/releases': [
      makeRelease({ id: 6, name: 'FW 3.0', status: 'planned' }),
      makeRelease(),
    ],
    'GET /projects/3/reports/release-summary': makeReleaseSummary(),
    ...extra,
  });
}

const as = (role: ProjectRole = 'viewer') => ({ project: makeProject({ myRole: role }) });
const tile = (label: string) => screen.getByText(label, { selector: 'p' }).parentElement!;
const lastQuery = (api: ReturnType<typeof stub>) =>
  api.find('GET', '/projects/3/reports/release-summary').at(-1)!.query.toString();

describe('Reports › Release summary', () => {
  const realCreate = URL.createObjectURL;
  const realRevoke = URL.revokeObjectURL;
  beforeEach(() => {
    openUrl('/projects/3/reports');
    stubChartSize();
  });
  afterEach(() => {
    URL.createObjectURL = realCreate;
    URL.revokeObjectURL = realRevoke;
  });

  it('is the default tab and opens the active release', async () => {
    const api = stub();
    renderWithProviders(<ReportsPage />, as());
    expect(await screen.findByRole('tab', { name: /Release summary/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: /Release summary/ })).toHaveTextContent('new');
    await waitFor(() => expect(lastQuery(api)).toBe('releaseId=5'));
    // The shared scope bar of the other tabs is not shown.
    expect(screen.queryByRole('combobox', { name: 'Test plan' })).not.toBeInTheDocument();
  });

  it('shows the gate, the key figures, the sources and the per-build table', async () => {
    stub();
    const { user } = renderWithProviders(<ReportsPage />, as('lead'));
    const gate = await screen.findByRole('generic', { name: 'Quality gate · release FW 2.4.0' });
    expect(gate).toHaveTextContent('NOT READY');
    expect(gate).toHaveTextContent('3 of 4 criteria met · All builds, newest B2');
    expect(gate).toHaveTextContent('Open Critical = 00passed');
    expect(gate).toHaveTextContent('Pass rate ≥ 95%75%failed');
    expect(within(gate).getByRole('link', { name: 'Set the criteria' })).toHaveAttribute(
      'href',
      '/projects/3/settings/general#release-gate',
    );

    expect(tile('Test progress')).toHaveTextContent('100%');
    expect(tile('Test progress')).toHaveTextContent(
      '4 of 4 cases · 75% OK (incl. OK w/ cond.) · 25% NG',
    );
    expect(tile('Defects found')).toHaveTextContent('4in 2 builds · 1 not counted');
    expect(tile('Open Critical / Major')).toHaveTextContent('0 / 1gate: at most 0 / 2');
    expect(tile('Closure rate')).toHaveTextContent('25%1 of 4 closed');

    const sources = screen.getByRole('region', { name: 'Where defects come from' });
    expect(sources).toHaveTextContent('Unit operation › Mode2');
    expect(sources).toHaveTextContent('2 defects not linked to a case');

    const table = screen.getByRole('region', { name: 'Per build' });
    const rows = within(table).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('B1Nov 311002020%50%');
    expect(rows.at(-1)).toHaveTextContent('Total111031233%');
    expect(table).toHaveTextContent(
      'Not in the rows (not found in a build of this release): 1 defect',
    );

    const chart = screen.getByRole('region', { name: 'Defects per build' });
    await user.click(within(chart).getByRole('radio', { name: 'Table' }));
    expect(within(chart).getAllByRole('row')[2]).toHaveTextContent('B200102');
  });

  it('says what the gate pass rate and the OK share are made of', async () => {
    const base = makeReleaseSummary();
    // 3 OK + 1 OK w/ cond. + 1 NG = 5 with a verdict; N/T and Not tested stay out of it.
    const counts = { untested: 2, ok: 3, ng: 1, ok_cond: 1, blocked: 0, nt: 1, na: 0 };
    stub({
      'GET /projects/3/reports/release-summary': makeReleaseSummary({
        progress: { ...base.progress, total: 8, executed: 6, counts, passRate: 0.8 },
      }),
    });
    renderWithProviders(<ReportsPage />, as());
    const gate = await screen.findByRole('generic', { name: 'Quality gate · release FW 2.4.0' });
    const passRate = within(gate)
      .getByText(/Pass rate ≥/)
      .closest('li')!;
    expect(passRate).toHaveTextContent('All builds · OK + OK w/ cond. · 4 of 5 tested cases');
    // The other criteria carry no basis line.
    expect(gate.querySelectorAll('li p.text-xs')).toHaveLength(1);
    // The KPI share counts OK w/ cond. too and is a share of ALL cases (4 of 8 = 50%).
    expect(tile('Test progress')).toHaveTextContent(
      '6 of 8 cases · 50% OK (incl. OK w/ cond.) · 13% NG',
    );
  });

  it('names the chosen builds in the gate header and the pass-rate label', async () => {
    stub({
      'GET /projects/3/reports/release-summary': makeReleaseSummary({
        selectedBuildIds: [1],
        lastBuild: { id: 1, name: 'B1', builtDate: '2026-11-03' },
      }),
    });
    renderWithProviders(<ReportsPage />, as());
    const gate = await screen.findByRole('generic', { name: 'Quality gate · release FW 2.4.0' });
    expect(gate).toHaveTextContent('3 of 4 criteria met · 1 of 2 builds, newest B1');
    expect(gate).toHaveTextContent('1 of 2 builds · OK + OK w/ cond. · 3 of 4 tested cases');
    expect(gate).not.toHaveTextContent('All builds');
  });

  it('leaves the pass-rate label out when no case has a verdict', async () => {
    const base = makeReleaseSummary();
    stub({
      'GET /projects/3/reports/release-summary': makeReleaseSummary({
        gate: {
          ...base.gate,
          criteria: base.gate.criteria.map((c) =>
            c.key === 'passRatePct' ? { ...c, actual: null, passed: false } : c,
          ),
        },
        progress: {
          ...base.progress,
          counts: { untested: 4, ok: 0, ng: 0, ok_cond: 0, blocked: 0, nt: 0, na: 0 },
          executed: 0,
          passRate: null,
        },
      }),
    });
    renderWithProviders(<ReportsPage />, as());
    const gate = await screen.findByRole('generic', { name: 'Quality gate · release FW 2.4.0' });
    expect(gate).not.toHaveTextContent('tested cases');
  });

  it('rounds the closure rate tile like the per-build table', async () => {
    const base = makeReleaseSummary();
    stub({
      'GET /projects/3/reports/release-summary': makeReleaseSummary({
        defects: { ...base.defects, found: 9, closed: 5, closureRate: 5 / 9 },
        totals: { ...base.totals, closureRate: 5 / 9 },
      }),
    });
    renderWithProviders(<ReportsPage />, as());
    expect(await screen.findByText('5 of 9 closed')).toBeInTheDocument();
    expect(tile('Closure rate')).toHaveTextContent('56%');
    const rows = within(screen.getByRole('region', { name: 'Per build' })).getAllByRole('row');
    expect(rows.at(-1)).toHaveTextContent('56%');
  });

  it('draws each source bar against the largest group on a grey track', async () => {
    stub({
      'GET /projects/3/reports/release-summary': makeReleaseSummary({
        bySource: [
          { suite: 'Unit', section: 'Mode', closed: 3, open: 1 },
          { suite: 'Unit', section: 'Timer', closed: 0, open: 1 },
        ],
      }),
    });
    renderWithProviders(<ReportsPage />, as());
    const list = await screen.findByRole('list', { name: 'Where defects come from' });
    const tracks = within(list)
      .getAllByRole('listitem')
      .map((li) => li.querySelector('[aria-hidden]')!);
    // Each segment grows by its count; the grey rest fills up to the largest group.
    const parts = (el: Element) =>
      [...el.children].map((c) => [
        c.getAttribute('data-segment'),
        (c as HTMLElement).style.flexGrow,
      ]);
    expect(parts(tracks[0]!)).toEqual([
      ['closed', '3'],
      ['open', '1'],
    ]);
    expect(parts(tracks[1]!)).toEqual([
      ['open', '1'],
      ['rest', '3'],
    ]);
  });

  it('hides the criteria link from non-leads and the Excel button from nobody who may export', async () => {
    stub();
    renderWithProviders(<ReportsPage />, as('viewer'));
    await screen.findByText('NOT READY');
    expect(screen.queryByRole('link', { name: 'Set the criteria' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Excel' })).toBeEnabled();
  });

  it('keeps builds and not-counted statuses in the URL and sends them', async () => {
    const api = stub();
    const { user, rerender } = renderWithProviders(<ReportsPage />, as());
    await user.click(await screen.findByRole('button', { name: 'Builds: All 2' }));
    await user.click(await screen.findByRole('checkbox', { name: /B2/ }));
    followUrl();
    rerender(<ReportsPage />);
    expect(urlParams()).toEqual({ builds: '2' });
    await waitFor(() => expect(lastQuery(api)).toBe('releaseId=5&builds=2'));

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Not counted: Rejected (1)' }));
    await user.click(await screen.findByRole('checkbox', { name: 'Rejected' }));
    followUrl();
    rerender(<ReportsPage />);
    expect(urlParams()).toEqual({ builds: '2', exclude: 'none' });
    await waitFor(() => expect(lastQuery(api)).toBe('releaseId=5&builds=2&exclude=none'));
  });

  it('prints and downloads the workbook', async () => {
    URL.createObjectURL = jest.fn(() => 'blob:x');
    URL.revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const print = jest.spyOn(window, 'print').mockImplementation(() => undefined);
    const api = stub({
      'GET /projects/3/reports/release-summary.xlsx': () =>
        new Response('xlsx', {
          headers: { 'content-disposition': 'attachment; filename="r.xlsx"' },
        }),
    });
    const { user } = renderWithProviders(<ReportsPage />, as());
    await screen.findByText('NOT READY');
    await user.click(screen.getByRole('button', { name: 'Print / PDF' }));
    expect(print).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Excel' }));
    await waitFor(() =>
      expect(api.find('GET', '/projects/3/reports/release-summary.xlsx')).toHaveLength(1),
    );
    expect(
      api.find('GET', '/projects/3/reports/release-summary.xlsx')[0]!.query.get('releaseId'),
    ).toBe('5');
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
  });

  it('says so when the project has no releases', async () => {
    stub({ 'GET /projects/3/releases': [] });
    renderWithProviders(<ReportsPage />, as());
    expect(await screen.findByText('No releases yet')).toBeInTheDocument();
  });
});
