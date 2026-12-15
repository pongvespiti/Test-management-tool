import { describe, expect, it } from '@jest/globals';
import { DEFAULT_DEVICE_TABLE_COLORS, DEFAULT_DEVICE_TABLE_SETTINGS } from '@tmt/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { makeProject, renderWithProviders } from '@/test/render';
import { apiError, mockApi, type ApiCall } from '../cases/test-utils';
import { makePlan } from '../plans/test-fixtures';
import { unknownTokens } from './doc-no-pattern-field';
import { GeneralSettingsPage } from './general-settings-page';

const plans = [makePlan({ id: 1, docNo: 'TR-1' }), makePlan({ id: 2, docNo: 'TR- 7' })];

function renderPage(project = makeProject({ docNoPattern: 'TR-{SEQ}' }), overrides = {}) {
  const api = mockApi({
    'GET /projects/3/plans': plans,
    'PATCH /projects/3': ({ body }: ApiCall) => ({ ...project, ...(body as object) }),
    ...overrides,
  });
  return { ...renderWithProviders(<GeneralSettingsPage />, { project }), api };
}

describe('GeneralSettingsPage', () => {
  it('previews the next document number from the pattern and the existing plans', async () => {
    const { user } = renderPage();
    expect(await screen.findByText('TR-8')).toBeInTheDocument();
    expect(screen.getByText(/after the 2 existing plans/)).toBeInTheDocument();

    const pattern = screen.getByLabelText('Document number pattern');
    await user.clear(pattern);
    await user.type(pattern, 'DOC-');
    expect(screen.getByText('DOC-')).toBeInTheDocument();
    expect(
      screen.getByText('Without {SEQ} every plan of a month gets the same suggestion.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Insert {SEQ}' }));
    expect(pattern).toHaveValue('DOC-{SEQ}');
    // The caret moves behind the inserted token in the next animation frame.
    await waitFor(() => expect(pattern).toHaveFocus());
    expect(screen.getByText('DOC-1')).toBeInTheDocument();
    await user.type(pattern, '{{X}');
    expect(screen.getByText('{X} is not a token and stays as text.')).toBeInTheDocument();
  });

  it('saves the settings and shows server validation errors next to the field', async () => {
    const { user, api } = renderPage(makeProject({ docNoPattern: 'TR-{SEQ}' }), {
      'PATCH /projects/3': apiError(400, 'VALIDATION_ERROR', 'invalid', {
        issues: [{ path: 'name', message: 'Name is reserved' }],
      }),
    });
    const name = await screen.findByLabelText('Name');
    expect(screen.getByRole('button', { name: 'Save settings' })).toBeDisabled();
    await user.clear(name);
    await user.type(name, 'Admin');
    expect(screen.getByText('You have unsaved changes.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(await screen.findByText('Name is reserved')).toBeInTheDocument();
    expect(api.find('PATCH', '/projects/3')[0]!.body).toEqual({
      name: 'Admin',
      description: null,
      docNoPattern: 'TR-{SEQ}',
      requireCaseReview: false,
      defectStuckDays: 3,
    });
    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(name).toHaveValue('ACS Smart control');
  });

  it('saves the review rule', async () => {
    const { user, api } = renderPage();
    await user.click(
      await screen.findByRole('switch', { name: 'Require review before cases are Ready' }),
    );
    expect(screen.getByText('On — only leads make cases Ready.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    await waitFor(() => expect(api.find('PATCH', '/projects/3')).toHaveLength(1));
    expect(api.find('PATCH', '/projects/3')[0]!.body).toMatchObject({ requireCaseReview: true });
    expect(await screen.findByText(/All changes saved/)).toBeInTheDocument();
  });

  it('saves the days after which an open defect counts as stuck, within the server limits', async () => {
    const { user, api } = renderPage();
    const days = await screen.findByLabelText('Stuck after (days)');
    await waitFor(() => expect(days).toBeEnabled());
    expect(days).toHaveValue(3);
    expect(days).toHaveAttribute('min', '1');
    expect(days).toHaveAttribute('max', '365');
    expect(screen.getByText(/1–365 days/)).toBeInTheDocument();
    await user.clear(days);
    await user.type(days, '400');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(api.find('PATCH', '/projects/3')).toHaveLength(0);
    await user.clear(days);
    await user.type(days, '5');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    await waitFor(() => expect(api.find('PATCH', '/projects/3')).toHaveLength(1));
    expect(api.find('PATCH', '/projects/3')[0]!.body).toMatchObject({ defectStuckDays: 5 });
  });

  it('archives after a confirmation and restores directly', async () => {
    const { user, api } = renderPage();
    await user.click(await screen.findByRole('button', { name: 'Archive project' }));
    const confirm = await screen.findByRole('alertdialog');
    expect(confirm).toHaveTextContent('Archive ACS?');
    await user.click(within(confirm).getByRole('button', { name: 'Archive project' }));
    await waitFor(() => expect(api.find('PATCH', '/projects/3')).toHaveLength(1));
    expect(api.find('PATCH', '/projects/3')[0]!.body).toEqual({ isArchived: true });
  });

  it('restores an archived project', async () => {
    const { user, api } = renderPage(makeProject({ isArchived: true }));
    expect(await screen.findByText(/This project is archived/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive project' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Restore project' }));
    await waitFor(() => expect(api.find('PATCH', '/projects/3')).toHaveLength(1));
    expect(api.find('PATCH', '/projects/3')[0]!.body).toEqual({ isArchived: false });
  });

  it('is read only for testers', async () => {
    renderPage(makeProject({ myRole: 'tester' }));
    expect(
      await screen.findByText('Only project leads can change these settings.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Document number pattern')).toHaveAttribute('readonly');
    expect(screen.getByRole('switch')).toBeDisabled();
    expect(screen.getByLabelText('Stuck after (days)')).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Save settings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Insert/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive project' })).not.toBeInTheDocument();
  });
});

describe('unknownTokens', () => {
  it('lists each unknown token once', () => {
    expect(unknownTokens('{YY}-{X}-{X}-{SEQ}-{MONTH}')).toEqual(['{X}', '{MONTH}']);
    expect(unknownTokens('{YYYY}{MM}')).toEqual([]);
  });

  it('saves the default view and the limits of the Device under test tables', async () => {
    const { user, api } = renderPage();
    const card = within(await screen.findByRole('generic', { name: 'Device under test tables' }));
    const rows = card.getByLabelText('A · Table: rows');
    await user.clear(rows);
    await user.click(card.getByRole('button', { name: 'Save view settings' }));
    expect(card.getByRole('alert')).toHaveTextContent('Every limit must be a whole number');
    await user.type(rows, '3');
    await user.click(card.getByRole('combobox', { name: 'Default view' }));
    await user.click(await screen.findByRole('option', { name: 'F · Matrix' }));
    await user.click(card.getByRole('button', { name: 'Save view settings' }));
    await waitFor(() => expect(api.find('PATCH', '/projects/3')).toHaveLength(1));
    expect(api.find('PATCH', '/projects/3')[0]!.body).toEqual({
      deviceTableSettings: {
        defaultView: 'F',
        colors: DEFAULT_DEVICE_TABLE_COLORS,
        limits: { A: 3, B: 6, C: 5, D: 8, fRows: 8, fCols: 4 },
      },
    });
  });

  it('saves the release quality gate and refuses numbers out of range', async () => {
    const { user, api } = renderPage();
    const card = within(await screen.findByRole('generic', { name: 'Release quality gate' }));
    const passRate = card.getByLabelText('Least pass rate (%)');
    expect(passRate).toHaveValue(95);
    await user.clear(passRate);
    await user.type(passRate, '101');
    await user.click(card.getByRole('button', { name: 'Save quality gate' }));
    expect(card.getByRole('alert')).toHaveTextContent('Use whole numbers');
    expect(api.find('PATCH', '/projects/3')).toHaveLength(0);
    await user.clear(passRate);
    await user.type(passRate, '90');
    await user.clear(card.getByLabelText('Most open Major defects'));
    await user.type(card.getByLabelText('Most open Major defects'), '5');
    await user.click(card.getByRole('button', { name: 'Save quality gate' }));
    await waitFor(() => expect(api.find('PATCH', '/projects/3')).toHaveLength(1));
    expect(api.find('PATCH', '/projects/3')[0]!.body).toEqual({
      releaseGate: { maxOpenCritical: 0, maxOpenMajor: 5, minExecutedPct: 95, minPassRatePct: 90 },
    });
  });

  it('shows the release quality gate read-only to non-leads', async () => {
    renderPage(makeProject({ myRole: 'tester' }));
    expect(await screen.findByLabelText('Least pass rate (%)')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save quality gate' })).not.toBeInTheDocument();
  });

  it('saves the table colours with the stored view settings and warns about low contrast', async () => {
    const { user, api } = renderPage();
    const card = within(await screen.findByRole('generic', { name: 'Device under test colours' }));
    // Presets come from the backend options.
    await user.click(await card.findByRole('button', { name: 'Header background: use #1B365D' }));
    // Dark header with the default grey text is hard to read.
    expect(card.getByRole('alert')).toHaveTextContent('Header text is hard to read');
    await user.click(card.getByRole('button', { name: 'Header text: use #F1F3F5' }));
    expect(card.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(card.getByRole('checkbox', { name: 'Striped rows' }));
    await user.click(card.getByRole('button', { name: 'Save colours' }));
    await waitFor(() => expect(api.find('PATCH', '/projects/3')).toHaveLength(1));
    expect(api.find('PATCH', '/projects/3')[0]!.body).toEqual({
      deviceTableSettings: {
        ...DEFAULT_DEVICE_TABLE_SETTINGS,
        colors: {
          ...DEFAULT_DEVICE_TABLE_COLORS,
          headerBg: '#1B365D',
          headerText: '#F1F3F5',
          stripe: '#F8F9FA',
        },
      },
    });
  });

  it('resets the colours to the defaults before saving', async () => {
    const { user } = renderPage();
    const card = within(await screen.findByRole('generic', { name: 'Device under test colours' }));
    const bg = await card.findByLabelText('Header background');
    await user.click(card.getByRole('button', { name: 'Header background: use #1B365D' }));
    expect(bg).toHaveValue('#1b365d');
    await user.click(card.getByRole('button', { name: 'Reset to default' }));
    expect(bg).toHaveValue('#f1f3f5');
  });

  it('shows the colour settings read-only to non-leads', async () => {
    renderPage(makeProject({ myRole: 'tester' }));
    expect(await screen.findByLabelText('Header background')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save colours' })).not.toBeInTheDocument();
  });

  it('shows the Device under test settings read-only to non-leads', async () => {
    renderPage(makeProject({ myRole: 'tester' }));
    expect(await screen.findByLabelText('A · Table: rows')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save view settings' })).not.toBeInTheDocument();
  });
});
