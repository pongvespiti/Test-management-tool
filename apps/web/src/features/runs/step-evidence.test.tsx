import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { AttachmentDTO, RunCaseDTO } from '@tmt/shared';
import { renderRun, savedRow, wideScreen } from './run-test-setup';
import { alice, installFakeXhr, makeAttachment, makeDetail, makeRunCase } from './test-fixtures';

const STEPS = [
  { action: 'Open the app', expected: 'Home opens', sharedStepName: null },
  { action: 'Look at the card', expected: 'Set point shown', sharedStepName: null },
  { action: 'Switch to dark mode', expected: 'Readable', sharedStepName: null },
];

const rc: RunCaseDTO = makeRunCase({
  id: 105,
  displayId: 'UOT-005',
  title: 'Room card',
  template: 'steps',
  procedure: null,
  expected: null,
  steps: STEPS,
});

const caseFile = makeAttachment({ id: 'c1', entityId: 105, fileName: 'whole-case.png' });
const stepFile = (id: string, stepIndex: number, fileName: string) =>
  makeAttachment({ id, entityId: 105, stepIndex, fileName });

function openCase(attachments: AttachmentDTO[], role: 'tester' | 'viewer' = 'tester') {
  return renderRun('/projects/3/runs/7?case=105', {
    role,
    handlers: {
      'GET /projects/3/runs/7/cases': [rc],
      'GET /projects/3/run-cases/105': makeDetail(rc, { caseCreatedBy: alice, attachments }),
      'PUT /projects/3/run-cases/105/result': savedRow(rc),
    },
  });
}

const step = (n: number) => screen.getByRole('row', { name: `Step ${n}` });

describe('Step pictures and videos', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('offers Attach on the current step and uploads the file with its step index', async () => {
    const requests = installFakeXhr();
    const { user } = openCase([]);
    await screen.findByRole('heading', { name: 'Steps (3)' });
    expect(within(step(1)).getByText(/saved with this step/)).toBeInTheDocument();
    expect(within(step(2)).queryByText(/saved with this step/)).not.toBeInTheDocument();
    const input = document.querySelector('[data-step-file="0"]') as HTMLInputElement;
    expect(input.accept).toBe('image/*,video/*');
    await user.upload(input, new File(['x'], 'shot.png', { type: 'image/png' }));
    await waitFor(() => expect(requests).toHaveLength(1));
    const body = requests[0]!.body;
    expect(body.get('entityType')).toBe('run_case');
    expect(body.get('entityId')).toBe('105');
    expect(body.get('stepIndex')).toBe('0');
    await act(async () => requests[0]!.respond(201, stepFile('s9', 0, 'shot.png')));
  });

  it('shows the Attach button and the hint under an NG note, and pastes a picture to that step', async () => {
    const requests = installFakeXhr();
    const { user } = openCase([]);
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.keyboard('1');
    await user.keyboard('2');
    const note = await screen.findByLabelText(/What was different/);
    expect(screen.getByText('Pictures and videos are saved with')).toBeInTheDocument();
    expect(screen.getByText('Step 2')).toBeInTheDocument();
    expect(within(step(2)).queryByText(/saved with this step/)).not.toBeInTheDocument();
    expect(document.querySelector('[data-step-file="1"]')).not.toBeNull();
    const file = new File(['png'], 'image.png', { type: 'image/png' });
    fireEvent.paste(note, { clipboardData: { files: [file], types: ['Files'] } });
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]!.body.get('stepIndex')).toBe('1');
    expect((requests[0]!.body.get('file') as File).name).toMatch(/^screenshot-/);
  });

  it('pastes text normally when the clipboard carries text too', async () => {
    const requests = installFakeXhr();
    const { user } = openCase([]);
    await screen.findByRole('heading', { name: 'Steps (3)' });
    await user.keyboard('2');
    const note = await screen.findByLabelText(/What was different/);
    const file = new File(['png'], 'image.png', { type: 'image/png' });
    fireEvent.paste(note, { clipboardData: { files: [file], types: ['Files', 'text/plain'] } });
    expect(requests).toHaveLength(0);
  });

  it('shows each file under its own step with a count, and the case evidence only its own', async () => {
    openCase([caseFile, stepFile('s1', 1, 'step2-a.png'), stepFile('s2', 1, 'step2-b.png')]);
    await screen.findByRole('heading', { name: 'Steps (3)' });
    const tiles = await screen.findByRole('list', { name: 'Step 2 evidence' });
    expect(within(tiles).getByRole('link', { name: /^Open step2-a\.png/ })).toBeInTheDocument();
    expect(within(tiles).getByRole('link', { name: /^Open step2-b\.png/ })).toBeInTheDocument();
    expect(within(step(2)).getByLabelText('2 files')).toBeInTheDocument();
    expect(within(step(1)).queryByLabelText(/files/)).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Open whole-case.png' })).toHaveLength(1);
    expect(screen.getAllByRole('link', { name: /^Open step2-a\.png/ })).toHaveLength(1);
    expect(screen.getByText('Evidence (1)')).toBeInTheDocument();
  });

  it('shows tiles without upload or delete when the run is read-only', async () => {
    openCase([stepFile('s1', 0, 'step1.png')], 'viewer');
    await screen.findByRole('heading', { name: 'Steps (3)' });
    expect(await screen.findByRole('link', { name: /^Open step1\.png/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete step1.png' })).not.toBeInTheDocument();
    expect(screen.queryByText('Attach picture or video')).not.toBeInTheDocument();
    expect(document.querySelector('[data-step-file]')).toBeNull();
  });

  it('lets the uploader delete a step file', async () => {
    const { user } = openCase([stepFile('s1', 0, 'step1.png')]);
    await screen.findByRole('heading', { name: 'Steps (3)' });
    expect(await screen.findByRole('button', { name: 'Delete step1.png' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete step1.png' }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
  });
});
