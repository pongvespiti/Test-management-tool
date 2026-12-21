import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { RunCaseDTO } from '@tmt/shared';
import type { ApiCall } from '../cases/test-utils';
import { renderRun, savedRow, wideScreen } from './run-test-setup';
import { alice, makeAttachment, makeDefect, makeDetail, makeRunCase } from './test-fixtures';

const STEPS = [
  { action: 'Open the app', expected: 'Home opens', sharedStepName: null },
  { action: 'Look at the room card', expected: 'Set point shown', sharedStepName: null },
];
const ng = (patch: Partial<RunCaseDTO> = {}) =>
  makeRunCase({
    id: 105,
    displayId: 'UI-021',
    title: 'Home shows the room temperature',
    template: 'steps',
    procedure: null,
    expected: null,
    testCaseId: 9,
    steps: STEPS,
    stepResults: [
      { status: 'ok', actual: '' },
      { status: 'ng', actual: 'Shows 25 without the decimal' },
    ],
    status: 'ng',
    ...patch,
  });

const reference = makeAttachment({ id: 'ref1', entityType: 'test_case', fileName: 'ref.png' });
const evidence = makeAttachment({ id: 'ev1', entityId: 105, stepIndex: 1, fileName: 'ev.png' });
const video = makeAttachment({
  id: 'vid1',
  entityId: 105,
  stepIndex: 1,
  mimeType: 'video/mp4',
  fileName: 'rec.mp4',
});
const elsewhere = makeAttachment({ id: 'oth1', entityId: 105, stepIndex: 0, fileName: 'o.png' });

function open(rc: RunCaseDTO, role: 'tester' | 'viewer' = 'tester') {
  return renderRun(`/projects/3/runs/7?case=${rc.id}`, {
    role,
    handlers: {
      'GET /projects/3/runs/7/cases': [rc],
      [`GET /projects/3/run-cases/${rc.id}`]: makeDetail(rc, { caseCreatedBy: alice }),
      [`PUT /projects/3/run-cases/${rc.id}/result`]: savedRow(rc),
      'GET /projects/3/attachments': (c: ApiCall) =>
        c.query.get('entityType') === 'test_case' ? [reference] : [evidence, video, elsewhere],
      'POST /projects/3/defects': makeDefect({ id: 40, key: 'BUG-40' }),
    },
  });
}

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
    expect(within(dialog).getByLabelText('Title')).toHaveValue(
      '[UI-021] Home shows the room temperature',
    );
    expect(within(dialog).getByLabelText('Steps to reproduce')).toHaveValue(
      'Precondition:\nUnit is installed\n\n1. Open the app\n→ 2. Look at the room card  [FAILED]',
    );
    expect(within(dialog).getByLabelText('Actual result')).toHaveValue(
      'Step 2 (NG): Shows 25 without the decimal',
    );
    expect(await within(dialog).findByText('Attachments (3 selected)')).toBeInTheDocument();
    expect(within(dialog).getByText('Expected screen')).toBeInTheDocument();
    expect(within(dialog).getByText('Actual screen')).toBeInTheDocument();
    expect(within(dialog).getByRole('checkbox', { name: /o\.png/ })).not.toBeChecked();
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
