import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { RunCaseDTO, RunDTO } from '@tmt/shared';
import { toast } from 'sonner';
import { apiError, urlParams } from '../cases/test-utils';
import { cases, renderRun, run as baseRun, savedRow, wideScreen } from './run-test-setup';
import { alice, makeDetail, makeRun, makeRunCase } from './test-fixtures';

const STEPS = [
  { action: 'Open the app', expected: 'Home opens', sharedStepName: null },
  { action: 'Look at the card', expected: 'Set point shown', sharedStepName: null },
  { action: 'Switch to dark mode', expected: 'Readable', sharedStepName: null },
];

const stepCase = (patch: Partial<RunCaseDTO> = {}) =>
  makeRunCase({
    id: 105,
    displayId: 'UOT-005',
    title: 'Room card',
    template: 'steps',
    procedure: null,
    expected: null,
    steps: STEPS,
    ...patch,
  });

function openCase(
  rc: RunCaseDTO,
  opts: { role?: 'tester' | 'viewer'; runDto?: RunDTO; query?: string } = {},
) {
  return renderRun(`/projects/3/runs/7?case=${rc.id}${opts.query ?? ''}`, {
    ...opts,
    handlers: {
      'GET /projects/3/runs/7/cases': [rc],
      [`GET /projects/3/run-cases/${rc.id}`]: makeDetail(rc, { caseCreatedBy: alice }),
      [`PUT /projects/3/run-cases/${rc.id}/result`]: savedRow(rc),
    },
  });
}

const step = (n: number) => screen.getByRole('row', { name: `Step ${n}` });
/** A key press as a Thai keyboard sends it: the character differs, the physical key does not. */
const thaiKey = (code: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.body, { key: 'ๅ', code, ...init });

describe('Steps table (normal case panel)', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows the header, progress text, the columns and the current step', async () => {
    openCase(stepCase());
    expect(await screen.findByRole('heading', { name: 'Steps (3)' })).toBeInTheDocument();
    expect(screen.getByText('0 of 3 steps judged')).toBeInTheDocument();
    expect(
      within(screen.getByRole('table', { name: 'Steps' }))
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['#', 'Action', 'Expected', 'Result']);
    expect(within(step(1)).getByText('Current')).toBeInTheDocument();
    expect(within(step(2)).queryByText('Current')).not.toBeInTheDocument();
    // Later steps keep their buttons, clickable.
    expect(within(step(3)).getByRole('button', { name: 'Blocked' })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Mark all OK/ })).toBeInTheDocument();
    expect(screen.getByText(/Hint: step results are optional/)).toBeInTheDocument();
    expect(screen.getByText('NG needs a note · Blocked note is optional')).toBeInTheDocument();
  });

  it('keeps the layout narrow-safe: one-line heading, labels collapse to icon and key', async () => {
    openCase(stepCase());
    const heading = await screen.findByRole('heading', { name: 'Steps (3)' });
    expect(heading).toHaveClass('whitespace-nowrap');
    const group = within(step(1)).getByRole('group', { name: 'Result of step 1' });
    const ok = within(group).getByRole('button', { name: /OK/ });
    expect(ok).toHaveAttribute('title', 'OK');
    expect(within(ok).getByText('OK')).toHaveClass('sr-only', '@[40rem]:not-sr-only');
  });

  it('judges the current step with 1 / 2 / 3 and moves to the next untested step', async () => {
    const { user } = openCase(stepCase());
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.keyboard('1');
    expect(screen.getByText('1 of 3 steps judged')).toBeInTheDocument();
    expect(within(step(1)).getByText('Change step')).toBeInTheDocument();
    expect(within(step(2)).getByText('Current')).toBeInTheDocument();
    await user.keyboard('3');
    expect(within(step(2)).getByText('Change step')).toBeInTheDocument();
    expect(within(step(3)).getByText('Current')).toBeInTheDocument();
    // The hint goes away once a step is judged.
    expect(screen.queryByText(/Hint: step results are optional/)).not.toBeInTheDocument();
  });

  it('starts on the step named in the link (from a defect) and scrolls to it', async () => {
    const scroll = jest.fn();
    Element.prototype.scrollIntoView = scroll;
    try {
      openCase(stepCase(), { query: '&step=2' });
      await screen.findByRole('heading', { name: 'Steps (3)' });
      expect(within(step(2)).getByText('Current')).toBeInTheDocument();
      expect(within(step(1)).queryByText('Current')).not.toBeInTheDocument();
      expect(scroll).toHaveBeenCalled();
      expect(scroll.mock.contexts[0]).toBe(step(2));
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  });

  it('starts on the first untested step when the linked step does not exist', async () => {
    openCase(stepCase(), { query: '&step=9' });
    await screen.findByRole('heading', { name: 'Steps (3)' });
    expect(within(step(1)).getByText('Current')).toBeInTheDocument();
  });

  it('works with a Thai keyboard layout (physical keys)', async () => {
    openCase(stepCase());
    await screen.findByRole('heading', { name: 'Steps (3)' });
    thaiKey('Digit1');
    expect(screen.getByText('1 of 3 steps judged')).toBeInTheDocument();
    thaiKey('Digit1', { shiftKey: true, key: 'ฅ' });
    expect(screen.getByText('3 of 3 steps judged')).toBeInTheDocument();
  });

  it('moves the current step with the arrow keys, not the case', async () => {
    const { user } = openCase(stepCase());
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.keyboard('{ArrowDown}');
    expect(within(step(2)).getByText('Current')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(within(step(3)).getByText('Current')).toBeInTheDocument();
    await user.keyboard('{ArrowUp}');
    expect(within(step(2)).getByText('Current')).toBeInTheDocument();
    expect(urlParams().case).toBe('105');
  });

  it('lets the step count wrap under the title on a narrow panel', async () => {
    openCase(stepCase());
    // The card clips its overflow, so a header that cannot wrap cuts the text off.
    const count = await screen.findByText('0 of 3 steps judged');
    expect(count.parentElement).toHaveClass('flex-wrap');
  });

  it('reopens a judged step with Change', async () => {
    const { user } = openCase(stepCase());
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.keyboard('1');
    await user.click(within(step(1)).getByRole('button', { name: /Change/ }));
    expect(within(step(1)).getByText('Current')).toBeInTheDocument();
    expect(within(step(1)).getByRole('button', { name: 'OK', pressed: true })).toBeInTheDocument();
  });

  it('marks only the steps without a result OK, suggests the worst result and undoes', async () => {
    const { user } = openCase(stepCase());
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.keyboard('2');
    await user.type(screen.getByLabelText(/What was different/), 'Wrong value');
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: /Mark all OK/ }));
    expect(screen.getByText('3 of 3 steps judged')).toBeInTheDocument();
    expect(within(step(1)).getByText('NG')).toBeInTheDocument();
    expect(within(step(2)).getByText('OK')).toBeInTheDocument();
    expect(within(step(3)).getByText('OK')).toBeInTheDocument();
    expect(screen.getByText('Suggested result')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All steps judged' })).toBeDisabled();
    // The bar says which result the steps suggest and outlines its button.
    expect(screen.getByText('Suggested result: NG')).toBeInTheDocument();
    expect(document.querySelector('[data-suggested]')).toHaveTextContent('NG');
    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(screen.getByText('1 of 3 steps judged')).toBeInTheDocument();
    expect(within(step(1)).getByText('NG')).toBeInTheDocument();
    expect(screen.getByLabelText(/What was different/)).toHaveValue('Wrong value');
  });

  it('marks all OK with Shift+1 and undoes with Ctrl+Z', async () => {
    const { user } = openCase(stepCase());
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.keyboard('{Shift>}1{/Shift}');
    expect(screen.getByText('3 of 3 steps judged')).toBeInTheDocument();
    await user.keyboard('{Control>}z{/Control}');
    expect(screen.getByText('0 of 3 steps judged')).toBeInTheDocument();
  });

  it('ignores auto-repeat of a step key and Mark all OK key', async () => {
    const { user } = openCase(stepCase());
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.keyboard('1');
    fireEvent.keyDown(document.body, { key: '1', code: 'Digit1', repeat: true });
    fireEvent.keyDown(document.body, { key: '1', code: 'Digit1', repeat: true });
    expect(screen.getByText('1 of 3 steps judged')).toBeInTheDocument();
  });

  it('drops the Undo of Mark all OK once a note is edited, so typed text is kept', async () => {
    const { user } = openCase(stepCase());
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.keyboard('2');
    await user.type(screen.getByLabelText(/What was different/), 'A');
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: /Mark all OK/ }));
    await user.type(screen.getByLabelText(/What was different/), 'B');
    expect(screen.queryByRole('button', { name: /Undo/ })).not.toBeInTheDocument();
    await user.keyboard('{Control>}z{/Control}');
    expect(screen.getByLabelText(/What was different/)).toHaveValue('AB');
    expect(screen.getByText('3 of 3 steps judged')).toBeInTheDocument();
  });

  it('ignores the step keys while typing in a note', async () => {
    const { user } = openCase(stepCase());
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.keyboard('2');
    await user.type(screen.getByLabelText(/What was different/), '123');
    expect(screen.getByLabelText(/What was different/)).toHaveValue('123');
    expect(screen.getByText('1 of 3 steps judged')).toBeInTheDocument();
  });

  it('requires a note for NG: Enter stays, the required message shows after a refused save', async () => {
    const { user, api } = openCase(stepCase());
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.click(within(step(1)).getByRole('button', { name: 'NG' }));
    const note = screen.getByLabelText(/What was different/);
    expect(note).toBeInvalid();
    await waitFor(() => expect(note).toHaveFocus());
    const warn = jest.spyOn(toast, 'warning');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(api.find('PUT', '/projects/3/run-cases/105/result')).toHaveLength(0);
    expect(screen.getByRole('alert')).toHaveTextContent('Write what was different before saving.');
    expect(warn).toHaveBeenCalled();
    await user.type(note, 'Shows 25');
    expect(note).toBeValid();
    await user.keyboard('{Enter}');
    expect(note).not.toHaveFocus();
    expect(within(step(2)).getByText('Current')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api.find('PUT', '/projects/3/run-cases/105/result')).toHaveLength(1),
    );
    expect(api.find('PUT', '/projects/3/run-cases/105/result')[0]!.body).toMatchObject({
      stepResults: [
        { status: 'ng', actual: 'Shows 25' },
        { status: 'untested', actual: '' },
        { status: 'untested', actual: '' },
      ],
    });
  });

  it('shows the server message when the API refuses an NG step without a note', async () => {
    const rc = stepCase();
    const { user, api } = renderRun('/projects/3/runs/7?case=105', {
      handlers: {
        'GET /projects/3/runs/7/cases': [rc],
        'GET /projects/3/run-cases/105': makeDetail(rc, { caseCreatedBy: alice }),
        'PUT /projects/3/run-cases/105/result': () =>
          apiError(
            422,
            'STEP_NOTE_REQUIRED',
            'Step 1 is NG: write what was different before saving',
            { steps: [1] },
          ),
      },
    });
    const error = jest.spyOn(toast, 'error');
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.click(within(step(1)).getByRole('button', { name: 'NG' }));
    await user.type(screen.getByLabelText(/What was different/), 'Shows 25');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        'Could not save UOT-005',
        expect.objectContaining({
          description: 'Step 1 is NG: write what was different before saving',
        }),
      ),
    );
    expect(api.find('PUT', '/projects/3/run-cases/105/result')).toHaveLength(1);
  });

  it('keeps the note of a Blocked step optional', async () => {
    const { user, api } = openCase(stepCase());
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.keyboard('3');
    expect(screen.getByLabelText(/^Note/)).toBeValid();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api.find('PUT', '/projects/3/run-cases/105/result')).toHaveLength(1),
    );
  });

  it('lets the case result be saved without judging any step', async () => {
    const { user, api } = openCase(stepCase());
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.keyboard('o');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api.find('PUT', '/projects/3/run-cases/105/result')).toHaveLength(1),
    );
    expect(api.find('PUT', '/projects/3/run-cases/105/result')[0]!.body).toEqual({
      status: 'ok',
      actualResult: '',
      remark: '',
      lastResultId: null,
      clientKey: expect.any(String),
      savedBy: 1,
    });
  });

  it('shows the results without buttons when the run cannot be edited', async () => {
    openCase(
      stepCase({
        stepResults: [
          { status: 'ok', actual: '' },
          { status: 'ng', actual: 'Shows 25' },
          { status: 'untested', actual: '' },
        ],
      }),
      { role: 'viewer' },
    );
    expect(await screen.findByRole('heading', { name: 'Steps (3)' })).toBeInTheDocument();
    expect(screen.getByText('2 of 3 steps judged')).toBeInTheDocument();
    expect(screen.getByText('Shows 25')).toBeInTheDocument();
    expect(within(step(1)).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mark all OK/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/What was different/)).not.toBeInTheDocument();
  });

  it('keeps the older step boxes in a GUI-test suite', async () => {
    const rc = stepCase();
    openCase(rc, { runDto: makeRun({ suite: { ...baseRun.suite, isGuiTest: true } }) });
    expect(await screen.findByRole('listitem', { name: 'Step 1' })).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Steps' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mark all OK/ })).not.toBeInTheDocument();
  });

  it('keeps the arrows for moving between cases when the case has no steps', async () => {
    const { user } = renderRun('/projects/3/runs/7?case=102');
    await screen.findByRole('heading', { name: 'Fan speed' });
    expect(cases.length).toBeGreaterThan(2);
    await user.keyboard('{ArrowDown}');
    expect(urlParams().case).toBe('103');
  });
});
