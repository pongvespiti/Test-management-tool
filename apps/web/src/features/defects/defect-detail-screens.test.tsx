import { describe, expect, it } from '@jest/globals';
import type { DefectDTO } from '@tmt/shared';
import { screen, within } from '@testing-library/react';
import { formatDateTime } from '@/lib/format';
import { translate } from '@/lib/i18n';
import { setNavigation } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { member, mockApi } from '../cases/test-utils';
import { DefectDetailPage } from './defect-detail-page';
import { stepDefect, stepDefectApi } from './step-defect.test-utils';

function renderDetail(defect: DefectDTO, extra: Record<string, unknown> = stepDefectApi) {
  setNavigation({ pathname: '/projects/3/defects/12', params: { projectId: '3', defectId: '12' } });
  mockApi({
    'GET /projects/3/defects/12': defect,
    'GET /projects/3/integrations': { jira: null },
    'GET /projects/3/comments': [],
    'GET /projects/3/activity': [],
    'GET /projects/3/members': [member(1, 'Alice Tester', 'tester')],
    'GET /projects/3/releases': [],
    ...extra,
  });
  return renderWithProviders(<DefectDetailPage />, { project: makeProject({ myRole: 'tester' }) });
}

const region = (name: string) => screen.findByRole('region', { name });

describe('Defect page of a defect logged from a failing step', () => {
  it('shows the steps with the failing one marked and the Failed at step chip', async () => {
    renderDetail(stepDefect);
    const repro = await region('Reproduction');
    expect(within(repro).getByText('Failed at step 2')).toBeInTheDocument();
    const steps = within(repro).getByRole('group', { name: 'Steps to reproduce' });
    const failed = steps.querySelector('[data-failed="true"]')!;
    expect(failed).toHaveTextContent('2. Look at the room card');
    expect(within(failed as HTMLElement).getByText('Failed here')).toBeInTheDocument();
    expect(steps).not.toHaveTextContent('[FAILED]');
    expect(steps).toHaveTextContent('Phone A is signed in');
  });

  it('shows the expected and the actual screen side by side with where each is from', async () => {
    const { user } = renderDetail(stepDefect);
    const screens = await region('Expected screen vs Actual screen');
    const images = within(screens).getAllByRole('img');
    expect(images.map((i) => i.getAttribute('alt'))).toEqual(['reference.png', 'evidence.png']);
    expect(images[0]).toHaveAttribute('src', expect.stringContaining('/attachments/ref1/'));
    // A reference picture belongs to the whole case, so no step is named.
    expect(screens).toHaveTextContent('Reference picture from UOT-003 · Bob Lead');
    expect(screens).not.toHaveTextContent('step 2');
    expect(screens).toHaveTextContent('Evidence from RUN-2 · Alice Tester');
    expect(screens).toHaveTextContent('Both pictures are files in Evidence below.');

    await user.click(within(screens).getByRole('button', { name: 'Enlarge Actual screen' }));
    const viewer = await screen.findByRole('dialog', { name: 'evidence.png' });
    expect(within(viewer).getByRole('img', { name: 'evidence.png' })).toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(within(screens).getByRole('button', { name: 'Open side by side' }));
    const both = await screen.findByRole('dialog', { name: 'Expected screen vs Actual screen' });
    expect(within(both).getAllByRole('img')).toHaveLength(2);
  });

  it('names who attached the original of a copied file; who copied it may delete it', async () => {
    renderDetail(stepDefect);
    const evidence = await region('Evidence (3)');
    const copied = `Copied by Alice Tester, ${formatDateTime(stepDefect.attachments[0]!.createdAt)}`;
    expect(within(evidence).getByText('2.0 KB · Bob Lead')).toHaveAttribute(
      'title',
      `Bob Lead · ${copied}`,
    );
    expect(within(evidence).getAllByText('2.0 KB · Alice Tester')).toHaveLength(2);
    expect(
      within(evidence).getByRole('button', { name: 'Delete reference.png' }),
    ).toBeInTheDocument();
  });

  it('tells which file in Evidence is which screen', async () => {
    renderDetail(stepDefect);
    const evidence = await region('Evidence (3)');
    expect(within(evidence).getByText('Expected screen')).toBeInTheDocument();
    expect(within(evidence).getByText('Actual screen')).toBeInTheDocument();
    // The whole picture, not a cut-out of it.
    const thumbs = [...evidence.querySelectorAll('img')];
    expect(thumbs).toHaveLength(2);
    for (const img of thumbs) expect(img).toHaveClass('object-contain');
  });

  it('shows Found in run with tester, time, result and build, and opens the step in the run', async () => {
    renderDetail(stepDefect);
    const card = await region('Found in run');
    expect(await within(card).findByText('Unit operation test')).toBeInTheDocument();
    expect(within(card).getByText('Step 2 (NG)')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /UOT-003/ })).toHaveAttribute(
      'href',
      '/projects/3/runs/7?case=103',
    );
    expect(within(card).getByRole('link', { name: /RUN-2/ })).toHaveAttribute(
      'href',
      '/projects/3/runs/7',
    );
    expect(await within(card).findByText('Alice Tester')).toBeInTheDocument();
    expect(within(card).getByText('1.0.0(2.0.0)')).toBeInTheDocument();
    expect(within(card).getByText('NG')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Open this step in the run' })).toHaveAttribute(
      'href',
      '/projects/3/runs/7?case=103&step=2',
    );
  });

  it('shows the step result as it is saved now, not as it was when logged', async () => {
    const saved = stepDefectApi['GET /projects/3/run-cases/103'];
    renderDetail(stepDefect, {
      ...stepDefectApi,
      'GET /projects/3/run-cases/103': {
        ...saved,
        stepResults: [
          { status: 'ok', actual: '' },
          { status: 'ok', actual: '' },
          { status: 'ok', actual: '' },
        ],
      },
    });
    const card = await region('Found in run');
    expect(await within(card).findByText('Step 2 (OK)')).toBeInTheDocument();
  });

  it('keeps the card, with the path and the button, when the run cannot be read', async () => {
    renderDetail(stepDefect, {});
    const card = await region('Found in run');
    expect(within(card).getByText('Step 2 (NG)')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Open this step in the run' })).toBeVisible();
  });

  it('reads in Thai', async () => {
    window.localStorage.setItem('tmt.locale', 'th');
    try {
      renderDetail(stepDefect);
      const th = (s: string) => translate('th', s);
      expect(await region(th('Expected screen vs Actual screen'))).toBeInTheDocument();
      const card = await region(th('Found in run'));
      expect(
        within(card).getByRole('link', { name: th('Open this step in the run') }),
      ).toBeInTheDocument();
      expect(screen.getAllByText(th('Failed here')).length).toBeGreaterThan(0);
    } finally {
      window.localStorage.removeItem('tmt.locale');
    }
  });
});

describe('Defect page without step data', () => {
  const caseLevel: DefectDTO = {
    ...stepDefect,
    steps: '1. Open the app\n2. Look at the room card',
    sourceStepIndex: null,
    links: [{ ...stepDefect.links[0]!, sourceStepIndex: null }],
    attachments: [],
  };

  it('shows plain steps, no screens, and opens the case instead of a step', async () => {
    renderDetail(caseLevel);
    const repro = await region('Reproduction');
    expect(repro).toHaveTextContent('2. Look at the room card');
    expect(within(repro).queryByText('Failed at step 2')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Expected screen vs Actual screen' }),
    ).not.toBeInTheDocument();
    const card = await region('Found in run');
    expect(within(card).getByRole('link', { name: 'Open this case in the run' })).toHaveAttribute(
      'href',
      '/projects/3/runs/7?case=103',
    );
    expect(within(card).queryByText(/^Step \d/)).not.toBeInTheDocument();
  });

  it('shows no Found in run card when the run case was deleted', async () => {
    renderDetail({
      ...caseLevel,
      links: [{ ...caseLevel.links[0]!, runCaseId: null, runId: null }],
    });
    await region('Reproduction');
    expect(screen.queryByRole('region', { name: 'Found in run' })).not.toBeInTheDocument();
  });

  it('shows one screen with a placeholder for the other', async () => {
    renderDetail({ ...stepDefect, attachments: [stepDefect.attachments[1]!] });
    const screens = await region('Expected screen vs Actual screen');
    expect(within(screens).getByText('No expected screen')).toBeInTheDocument();
    expect(within(screens).getAllByRole('img')).toHaveLength(1);
    expect(
      within(screens).queryByRole('button', { name: 'Open side by side' }),
    ).not.toBeInTheDocument();
  });
});
