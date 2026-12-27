import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { ApiCall } from '../cases/test-utils';
import { renderRun, wideScreen } from './run-test-setup';
import { alice, makeAttachment, makeDetail } from './test-fixtures';
import { evidence, ng, open } from './step-log-defect-setup';

const step = (n: number) => screen.getByRole('row', { name: `Step ${n}` });

describe('Log defect from an NG step', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows the button on an NG step only, for a user who may write defects', async () => {
    open(ng());
    await screen.findByRole('heading', { name: 'Steps (2)' });
    expect(screen.getByRole('button', { name: 'Log defect 2' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Log defect 1' })).not.toBeInTheDocument();
    expect(step(2)).toBeInTheDocument();
  });

  it('hides the button for a viewer', async () => {
    open(ng(), 'viewer');
    await screen.findByRole('heading', { name: 'Steps (2)' });
    expect(screen.queryByRole('button', { name: /^Log defect/ })).not.toBeInTheDocument();
  });

  it('opens the dialog prefilled for the step, with the files ticked as designed', async () => {
    const { user } = open(ng());
    await user.click(await screen.findByRole('button', { name: 'Log defect 2' }));
    const dialog = await screen.findByRole('dialog', { name: 'New defect' });
    expect(within(dialog).getByText('KR_01')).toBeInTheDocument();
    expect(within(dialog).getByText('Step 2 (NG)')).toBeInTheDocument();
    expect(within(dialog).getByText('Failed at step 2')).toBeInTheDocument();
    expect(within(dialog).getByRole('textbox', { name: 'Title' })).toHaveValue(
      '[UI-021] Home shows the room temperature',
    );
    const steps = within(dialog).getByRole('group', { name: 'Steps to reproduce' });
    expect(steps).toHaveTextContent('Unit is installed');
    expect(steps).toHaveTextContent('2. Look at the room card');
    expect(steps).not.toHaveTextContent('[FAILED]');
    expect(within(dialog).getByText('Failed here')).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Actual result')).toHaveValue(
      'Step 2 (NG): Shows 25 without the decimal',
    );
    expect(await within(dialog).findByText('Attachments (3 selected)')).toBeInTheDocument();
    expect(within(dialog).getByText('Expected screen')).toBeInTheDocument();
    expect(within(dialog).getByText('Actual screen')).toBeInTheDocument();
    expect(within(dialog).getByRole('checkbox', { name: /o\.png/ })).not.toBeChecked();
  });

  it('does not open the dialog while the NG note is empty and asks for the note first', async () => {
    const { user } = open(
      ng({
        stepResults: [
          { status: 'ok', actual: '' },
          { status: 'ng', actual: '' },
        ],
      }),
    );
    const button = await screen.findByRole('button', { name: 'Log defect 2' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await user.click(button);
    expect(screen.queryByRole('dialog', { name: 'New defect' })).not.toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Write what was different first, then log the defect.',
    );
    const note = screen.getByLabelText(/What was different\?/);
    expect(note).toHaveFocus();
    await user.type(note, 'Wrong value');
    expect(screen.queryByText('Write what was different first, then log the defect.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Log defect 2' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
    await user.click(screen.getByRole('button', { name: 'Log defect 2' }));
    const dialog = await screen.findByRole('dialog', { name: 'New defect' });
    expect(within(dialog).getByLabelText('Actual result')).toHaveValue('Step 2 (NG): Wrong value');
  });

  it('asks for the NG notes before "Create defect from this result" as well', async () => {
    const { user } = open(
      ng({
        stepResults: [
          { status: 'ok', actual: '' },
          { status: 'ng', actual: '' },
        ],
      }),
    );
    await user.click(await screen.findByRole('tab', { name: /^Defects/ }));
    await user.click(screen.getByRole('button', { name: 'Create defect from this result' }));
    expect(screen.queryByRole('dialog', { name: /New defect/ })).not.toBeInTheDocument();
    expect(
      await screen.findByText(/Write what was different for every NG step first/),
    ).toBeVisible();
  });

  it('sends the step and the ticked files, minus the one that was unticked', async () => {
    const { user, api } = open(ng());
    await user.click(await screen.findByRole('button', { name: 'Log defect 2' }));
    const dialog = await screen.findByRole('dialog', { name: 'New defect' });
    await within(dialog).findByText('Attachments (3 selected)');
    await user.click(within(dialog).getByRole('checkbox', { name: /rec\.mp4/ }));
    await user.click(within(dialog).getByRole('checkbox', { name: /o\.png/ }));
    expect(within(dialog).getByText('Attachments (3 selected)')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('checkbox', { name: /ref\.png/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Create defect' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/defects')).toHaveLength(1));
    expect(api.find('POST', '/projects/3/defects')[0]!.body).toMatchObject({
      runCaseId: 105,
      stepIndex: 1,
      copyAttachmentIds: ['ev1', 'oth1'],
    });
  });

  it('moves the Actual screen label to the next picture when the first is unticked', async () => {
    const second = makeAttachment({ id: 'ev2', entityId: 105, stepIndex: 1, fileName: 'ev2.png' });
    const { user } = renderRun('/projects/3/runs/7?case=105', {
      role: 'tester',
      handlers: {
        'GET /projects/3/runs/7/cases': [ng()],
        'GET /projects/3/run-cases/105': makeDetail(ng(), { caseCreatedBy: alice }),
        'GET /projects/3/attachments': (c: ApiCall) =>
          c.query.get('entityType') === 'test_case' ? [] : [evidence, second],
      },
    });
    await user.click(await screen.findByRole('button', { name: 'Log defect 2' }));
    const dialog = await screen.findByRole('dialog', { name: 'New defect' });
    await within(dialog).findByText('Attachments (2 selected)');
    await user.click(within(dialog).getByRole('checkbox', { name: /ev\.png/ }));
    const row = within(dialog)
      .getByRole('checkbox', { name: /ev2\.png/ })
      .closest('label')!;
    expect(within(row).getByText('Actual screen')).toBeInTheDocument();
  });

  it('lays the dialog out in two columns with every field, main text first', async () => {
    const { user } = open(ng());
    await user.click(await screen.findByRole('button', { name: 'Log defect 2' }));
    const dialog = await screen.findByRole('dialog', { name: 'New defect' });
    await within(dialog).findByText('Attachments (3 selected)');
    const main = dialog.querySelector('[data-slot="defect-main"]') as HTMLElement;
    const side = dialog.querySelector('[data-slot="defect-side"]') as HTMLElement;
    for (const label of ['Title', 'Description', 'Expected result', 'Actual result'])
      expect(within(main).getByRole('textbox', { name: label })).toBeInTheDocument();
    expect(within(main).getByRole('group', { name: 'Steps to reproduce' })).toBeInTheDocument();
    expect(within(main).getByText('Attachments (3 selected)')).toBeInTheDocument();
    for (const label of ['Priority', 'Assignee', 'Found in', 'Environment', 'External key'])
      expect(within(side).getByText(label)).toBeInTheDocument();
    // Tab order = document order: the title first (autofocus), the side fields after the main text.
    expect(within(dialog).getByRole('textbox', { name: 'Title' })).toHaveFocus();
    expect(main.compareDocumentPosition(side) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      within(dialog).getByText('Filled from the run case. Every field can be edited.'),
    ).toBeVisible();
  });

  it('keeps the case-level "Create defect" working without a step', async () => {
    const { user, api } = open(ng());
    await user.click(await screen.findByRole('tab', { name: /Defects/ }));
    await user.click(await screen.findByRole('button', { name: /Create defect/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByText(/Attachments \(/)).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Create defect' }));
    await waitFor(() => expect(api.find('POST', '/projects/3/defects')).toHaveLength(1));
    const body = api.find('POST', '/projects/3/defects')[0]!.body as Record<string, unknown>;
    expect(body.runCaseId).toBe(105);
    expect(body).not.toHaveProperty('stepIndex');
    expect(body).not.toHaveProperty('copyAttachmentIds');
  });
});
