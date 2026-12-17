import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import type { AttachmentDTO, RunCaseDTO } from '@tmt/shared';
import type { ApiCall } from '../cases/test-utils';
import { referencePictures } from './use-reference-pictures';
import { renderRun, wideScreen } from './run-test-setup';
import { makeAttachment, makeDetail, makeRunCase } from './test-fixtures';

const picture = (id: string, fileName: string, patch: Partial<AttachmentDTO> = {}) =>
  makeAttachment({
    id,
    fileName,
    entityType: 'test_case',
    entityId: 9,
    url: `/api/v1/projects/3/attachments/${id}/download`,
    ...patch,
  });

const front = picture('p1', 'front-panel.png');
const back = picture('p2', 'back-panel.png');
const manual = picture('d1', 'manual.pdf', { mimeType: 'application/pdf' });
const clip = picture('v1', 'clip.mp4', { mimeType: 'video/mp4' });

/** Opens one case; `GET …/attachments` answers with `files` for the library case only. */
function openCase(files: AttachmentDTO[], patch: Partial<RunCaseDTO> = {}) {
  const rc = makeRunCase({
    id: 105,
    displayId: 'UOT-005',
    title: 'Cold start',
    precondition: 'Unit installed',
    ...patch,
  });
  return renderRun('/projects/3/runs/7?case=105', {
    handlers: {
      'GET /projects/3/runs/7/cases': [rc],
      'GET /projects/3/run-cases/105': makeDetail(rc),
      'GET /projects/3/attachments': (c: ApiCall) =>
        c.query.get('entityType') === 'test_case' && c.query.get('entityId') === '9' ? files : [],
    },
  });
}

/** A promise that the test settles by hand. */
function deferred() {
  let resolve!: (files: AttachmentDTO[]) => void;
  const promise = new Promise<AttachmentDTO[]>((r) => (resolve = r));
  return { promise, resolve };
}

const strip = () => screen.getByText('Precondition').parentElement!;

describe('referencePictures', () => {
  it('keeps pictures only, in the order given', () => {
    expect(referencePictures([manual, front, clip, back])).toEqual([front, back]);
    expect(referencePictures([manual, clip])).toEqual([]);
  });
});

describe('Reference pictures in the precondition strip', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows the count, the first picture as a thumbnail and "Click to enlarge"', async () => {
    openCase([front, back]);
    const open = await screen.findByRole('button', { name: /Reference pictures \(2\)/ });
    expect(open).toHaveTextContent('Click to enlarge');
    expect(strip()).toContainElement(open);
    const thumb = open.querySelector('img')!;
    expect(thumb).toHaveAttribute('src', expect.stringContaining('/attachments/p1/download'));
    expect(screen.getByText('Unit installed')).toBeInTheDocument();
  });

  it('asks for the attachments of the library case', async () => {
    const { api } = openCase([front]);
    await screen.findByRole('button', { name: /Reference pictures \(1\)/ });
    const call = api
      .find('GET', '/projects/3/attachments')
      .find((c) => c.query.get('entityId') === '9');
    expect(call?.query.get('entityType')).toBe('test_case');
  });

  it('is not drawn at all for a case without pictures', async () => {
    openCase([]);
    await screen.findByRole('heading', { name: 'Cold start' });
    await screen.findByText('Unit installed');
    expect(screen.queryByText(/Reference pictures/)).not.toBeInTheDocument();
    expect(screen.queryByText('Click to enlarge')).not.toBeInTheDocument();
    expect(screen.queryByTestId('reference-loading')).not.toBeInTheDocument();
  });

  it('ignores a pdf or a video among the files', async () => {
    openCase([manual, clip, back]);
    const open = await screen.findByRole('button', { name: /Reference pictures \(1\)/ });
    expect(open.querySelector('img')).toHaveAttribute('src', expect.stringContaining('/p2/'));
  });

  it('is hidden when the library only holds a pdf and a video', async () => {
    openCase([manual, clip]);
    await screen.findByText('Unit installed');
    await waitFor(() => expect(screen.queryByTestId('reference-loading')).not.toBeInTheDocument());
    expect(screen.queryByText(/Reference pictures/)).not.toBeInTheDocument();
  });

  it('does not ask for pictures of a case deleted from the library', async () => {
    const { api } = openCase([front], { testCaseId: null });
    await screen.findByText('Unit installed');
    expect(screen.queryByText(/Reference pictures/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('reference-loading')).not.toBeInTheDocument();
    expect(
      api
        .find('GET', '/projects/3/attachments')
        .filter((c) => c.query.get('entityType') === 'test_case'),
    ).toHaveLength(0);
  });

  it('holds the room with a placeholder while the pictures load', async () => {
    const gate = deferred();
    const rc = makeRunCase({ id: 105, title: 'Cold start', precondition: 'Unit installed' });
    renderRun('/projects/3/runs/7?case=105', {
      handlers: {
        'GET /projects/3/runs/7/cases': [rc],
        'GET /projects/3/run-cases/105': makeDetail(rc),
        'GET /projects/3/attachments': () => gate.promise,
      },
    });
    const holder = await screen.findByTestId('reference-loading');
    expect(holder).toHaveAttribute('aria-busy', 'true');
    gate.resolve([front]);
    expect(await screen.findByRole('button', { name: /Reference pictures \(1\)/ })).toBeVisible();
    expect(screen.queryByTestId('reference-loading')).not.toBeInTheDocument();
  });

  it('shows the strip without a precondition when there are pictures', async () => {
    openCase([front], { precondition: null });
    await screen.findByRole('button', { name: /Reference pictures \(1\)/ });
    expect(screen.getByText('Precondition')).toBeInTheDocument();
  });

  it('opens one picture large, closes with Escape and is the same for a viewer', async () => {
    const { user } = openCase([front]);
    await user.click(await screen.findByRole('button', { name: /Reference pictures \(1\)/ }));
    const dialog = await screen.findByRole('dialog', { name: 'front-panel.png' });
    expect(within(dialog).getByRole('img', { name: 'front-panel.png' })).toHaveAttribute(
      'src',
      expect.stringContaining('/attachments/p1/download'),
    );
    expect(within(dialog).getByText('Picture 1 of 1')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Next picture' })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('goes through several pictures with the buttons and the arrow keys', async () => {
    const { user } = openCase([front, manual, back]);
    await user.click(await screen.findByRole('button', { name: /Reference pictures \(2\)/ }));
    const dialog = await screen.findByRole('dialog');
    const prev = within(dialog).getByRole('button', { name: 'Previous picture' });
    const next = within(dialog).getByRole('button', { name: 'Next picture' });
    expect(within(dialog).getByText('Picture 1 of 2')).toBeInTheDocument();
    expect(prev).toBeDisabled();
    await user.click(next);
    expect(within(dialog).getByRole('img', { name: 'back-panel.png' })).toBeInTheDocument();
    expect(within(dialog).getByText('Picture 2 of 2')).toBeInTheDocument();
    expect(next).toBeDisabled();
    await user.keyboard('{ArrowLeft}');
    expect(within(dialog).getByRole('img', { name: 'front-panel.png' })).toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    expect(within(dialog).getByText('Picture 2 of 2')).toBeInTheDocument();
    await user.click(prev);
    expect(within(dialog).getByText('Picture 1 of 2')).toBeInTheDocument();
  });

  it('does not move the page shortcuts behind the open picture', async () => {
    const { user } = openCase([front, back]);
    await user.click(await screen.findByRole('button', { name: /Reference pictures \(2\)/ }));
    await screen.findByRole('dialog');
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('dialog')).toHaveTextContent('Picture 2 of 2');
    expect(window.location.search).toContain('case=105');
  });
});
