import { describe, expect, it } from '@jest/globals';
import type { DefectDTO } from '@tmt/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeProject, renderWithProviders } from '@/test/render';
import { mockApi } from '../cases/test-utils';
import { DefectInspector } from './defect-inspector';
import { stepDefect } from './step-defect.test-utils';

function renderPane(defect: DefectDTO) {
  mockApi({ 'GET /projects/3/defects/12': defect, 'GET /projects/3/members': [] });
  renderWithProviders(<DefectInspector projectId={3} defectId={12} canEdit={false} width={420} />, {
    project: makeProject({ myRole: 'tester' }),
  });
  return screen.findByRole('complementary', { name: 'Defect details' });
}

describe('Defect side pane for a step defect', () => {
  it('shows the failing step, both screens and a link to the step in the run', async () => {
    const pane = await renderPane(stepDefect);
    expect(await within(pane).findByText('Failed at step 2')).toBeInTheDocument();
    const failed = pane.querySelector('[data-failed="true"]')!;
    expect(failed).toHaveTextContent('2. Look at the room card');
    // Only the failing line, not the whole steps text.
    expect(pane).not.toHaveTextContent('Switch to dark mode');
    expect(within(pane).getByRole('button', { name: 'Enlarge Expected screen' })).toBeVisible();
    expect(within(pane).getByRole('button', { name: 'Enlarge Actual screen' })).toBeVisible();
    expect(within(pane).getByRole('link', { name: 'Open this step in the run' })).toHaveAttribute(
      'href',
      '/projects/3/runs/7?case=103&step=2',
    );
  });

  it('enlarges a picture on click', async () => {
    const pane = await renderPane(stepDefect);
    await userEvent.click(
      await within(pane).findByRole('button', { name: 'Enlarge Actual screen' }),
    );
    expect(await screen.findByRole('dialog', { name: 'evidence.png' })).toBeInTheDocument();
  });

  it('shows none of it for a defect without step or pictures', async () => {
    const pane = await renderPane({
      ...stepDefect,
      steps: null,
      attachments: [],
      sourceStepIndex: null,
      links: [],
    });
    await within(pane).findByRole('heading', { name: stepDefect.title });
    expect(within(pane).queryByText(/Failed at step/)).not.toBeInTheDocument();
    expect(within(pane).queryByRole('button', { name: /Enlarge/ })).not.toBeInTheDocument();
    expect(within(pane).queryByRole('link', { name: /in the run/ })).not.toBeInTheDocument();
  });
});
