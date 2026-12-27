import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { apiError, type ApiCall } from '../cases/test-utils';
import { wideScreen } from './run-test-setup';
import { evidence, elsewhere, ng, open, reference, video } from './step-log-defect-setup';
import { makeAttachment, makeDefect } from './test-fixtures';

async function openForm(view: ReturnType<typeof open>) {
  await view.user.click(await screen.findByRole('button', { name: 'Log defect 2' }));
  const dialog = await screen.findByRole('dialog', { name: 'New defect' });
  await within(dialog).findByText(/Attachments \(\d+ selected\)/);
  return dialog;
}

describe('Log defect from an NG step: form', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows the Tip with the real case id under the title', async () => {
    const dialog = await openForm(open(ng()));
    expect(
      within(dialog).getByText(
        'Tip: make the title say what is wrong, e.g. "[UI-021] Set point shows 25° instead of 25.5°"',
      ),
    ).toBeInTheDocument();
  });

  it('keeps the marker in the saved text and saves what the tester edited', async () => {
    const view = open(ng());
    const dialog = await openForm(view);
    expect(within(dialog).getByText('Failed here')).toBeInTheDocument();
    await view.user.click(within(dialog).getByRole('button', { name: 'Edit' }));
    const box = within(dialog).getByLabelText('Steps to reproduce');
    expect(box).toHaveValue(
      'Precondition:\nUnit is installed\n\n1. Open the app\n→ 2. Look at the room card  [FAILED]',
    );
    await view.user.type(box, '\n3. Extra line');
    await view.user.click(within(dialog).getByRole('button', { name: 'Done' }));
    expect(within(dialog).getByText('3. Extra line')).toBeInTheDocument();
    await view.user.click(within(dialog).getByRole('button', { name: 'Create defect' }));
    await waitFor(() => expect(view.api.find('POST', '/projects/3/defects')).toHaveLength(1));
    const body = view.api.find('POST', '/projects/3/defects')[0]!.body as { steps: string };
    expect(body.steps).toContain('[FAILED]');
    expect(body.steps.endsWith('3. Extra line')).toBe(true);
  });

  it('drops the Failed chip when the tester removes the marker', async () => {
    const view = open(ng());
    const dialog = await openForm(view);
    expect(within(dialog).getByText('Failed at step 2')).toBeInTheDocument();
    await view.user.click(within(dialog).getByRole('button', { name: 'Edit' }));
    const box = within(dialog).getByLabelText('Steps to reproduce');
    await view.user.clear(box);
    await view.user.type(box, '1. Open the app');
    await view.user.click(within(dialog).getByRole('button', { name: 'Done' }));
    expect(within(dialog).queryByText('Failed at step 2')).not.toBeInTheDocument();
    expect(within(dialog).queryByText('Failed here')).not.toBeInTheDocument();
  });

  it('keeps the plain text box for a defect without a step', async () => {
    const view = open(ng());
    await view.user.click(await screen.findByRole('tab', { name: /Defects/ }));
    await view.user.click(await screen.findByRole('button', { name: /Create defect/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Steps to reproduce').tagName).toBe('TEXTAREA');
    expect(within(dialog).queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/^Tip:/)).not.toBeInTheDocument();
  });

  it('gives the Actual screen tag to the first ticked picture, not to a video before it', async () => {
    const early = makeAttachment({
      id: 'vid0',
      entityId: 105,
      stepIndex: 1,
      mimeType: 'video/mp4',
      fileName: 'first.mp4',
    });
    const dialog = await openForm(
      open(ng(), 'tester', {
        'GET /projects/3/attachments': (c: ApiCall) =>
          c.query.get('entityType') === 'test_case' ? [reference] : [early, evidence, video],
      }),
    );
    const tagOf = (name: RegExp) =>
      within(dialog).getByRole('checkbox', { name }).closest('label')!;
    expect(within(tagOf(/ev\.png/)).getByText('Actual screen')).toBeInTheDocument();
    expect(within(tagOf(/first\.mp4/)).queryByText('Actual screen')).not.toBeInTheDocument();
    expect(within(tagOf(/rec\.mp4/)).queryByText('Actual screen')).not.toBeInTheDocument();
  });

  it('gives no Actual screen tag when the step has only videos', async () => {
    const dialog = await openForm(
      open(ng(), 'tester', {
        'GET /projects/3/attachments': (c: ApiCall) =>
          c.query.get('entityType') === 'test_case' ? [reference] : [video, elsewhere],
      }),
    );
    expect(within(dialog).queryByText('Actual screen')).not.toBeInTheDocument();
    expect(within(dialog).getByText('Expected screen')).toBeInTheDocument();
  });

  it('draws the picker files as 64 px thumbnails with the uploader and time on their own line', async () => {
    const dialog = await openForm(open(ng()));
    const card = within(dialog)
      .getByRole('checkbox', { name: /rec\.mp4/ })
      .closest('label')!;
    expect(card.querySelector('video')).not.toBeNull();
    expect(within(card).getByTestId('play-badge')).toBeInTheDocument();
    expect(card.querySelector('.size-16')).not.toBeNull();
    const ref = within(dialog)
      .getByRole('checkbox', { name: /ref\.png/ })
      .closest('label')!;
    expect(within(ref).getByText('From UI-021')).toBeInTheDocument();
    // The whole picture, so that two screens can be told apart.
    expect(ref.querySelector('img')).toHaveClass('object-contain');
    expect(card.querySelector('video')).toHaveClass('object-contain');
  });

  it('names the step of a video only when it belongs to one', async () => {
    const whole = makeAttachment({ ...video, id: 'vid2', stepIndex: null, fileName: 'all.mp4' });
    const first = makeAttachment({ ...video, id: 'vid3', stepIndex: 0, fileName: 'one.mp4' });
    const dialog = await openForm(
      open(ng(), 'tester', {
        'GET /projects/3/attachments': (c: ApiCall) =>
          c.query.get('entityType') === 'test_case' ? [] : [video, whole, first],
      }),
    );
    const card = (name: RegExp) =>
      within(within(dialog).getByRole('checkbox', { name }).closest('label')!);
    expect(card(/rec\.mp4/).getByText('Video · Step 2')).toBeInTheDocument();
    expect(card(/one\.mp4/).getByText('Video · Step 1')).toBeInTheDocument();
    expect(card(/all\.mp4/).getByText('Video')).toBeInTheDocument();
    expect(card(/all\.mp4/).queryByText(/Step/)).not.toBeInTheDocument();
  });
});

describe('Log defect from an NG step: files added in the dialog', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  async function addFile(view: ReturnType<typeof open>, dialog: HTMLElement) {
    const input = within(dialog).getByLabelText('Add file', { selector: 'input' });
    fireEvent.change(input, {
      target: { files: [new File(['png'], 'new.png', { type: 'image/png' })] },
    });
    await waitFor(() =>
      expect(view.api.find('POST', '/upload/projects/3/attachments')).toHaveLength(1),
    );
    // The upload has finished once the file shows as evidence of the step (the view is told).
    await act(async () => {});
  }

  const handlers = {
    'DELETE /projects/3/attachments/new1': null,
    'POST /upload/projects/3/attachments': makeAttachment({
      id: 'new1',
      entityId: 105,
      stepIndex: 1,
      fileName: 'new.png',
    }),
  };

  it('says the file is also saved as evidence of the step', async () => {
    const dialog = await openForm(open(ng()));
    expect(within(dialog).getByText('Also saved as evidence of Step 2')).toBeInTheDocument();
  });

  it('asks nothing when nothing was added', async () => {
    const view = open(ng(), 'tester', handlers);
    const dialog = await openForm(view);
    await view.user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('keeps the files when the tester chooses Keep (Cancel button)', async () => {
    const view = open(ng(), 'tester', handlers);
    const dialog = await openForm(view);
    await addFile(view, dialog);
    await view.user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    const ask = await screen.findByRole('alertdialog');
    expect(ask).toHaveTextContent('Keep 1 file as evidence of Step 2?');
    expect(within(ask).getByRole('button', { name: 'Keep' })).toHaveFocus();
    await view.user.click(within(ask).getByRole('button', { name: 'Keep' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(view.api.find('DELETE', '/projects/3/attachments/new1')).toHaveLength(0);
  });

  it('deletes the files when the tester chooses Remove (Esc on the form)', async () => {
    const view = open(ng(), 'tester', handlers);
    const dialog = await openForm(view);
    await addFile(view, dialog);
    await view.user.keyboard('{Escape}');
    const ask = await screen.findByRole('alertdialog');
    await view.user.click(within(ask).getByRole('button', { name: 'Remove' }));
    await waitFor(() =>
      expect(view.api.find('DELETE', '/projects/3/attachments/new1')).toHaveLength(1),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('goes back to the form when the question itself is dismissed', async () => {
    const view = open(ng(), 'tester', handlers);
    const dialog = await openForm(view);
    await addFile(view, dialog);
    await view.user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await screen.findByRole('alertdialog');
    await view.user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(screen.getByRole('dialog', { name: 'New defect' })).toBeInTheDocument();
  });

  it('asks when closing while a file is still uploading, and Remove deletes it once saved', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => {
      release = r;
    });
    const view = open(ng(), 'tester', {
      ...handlers,
      'POST /upload/projects/3/attachments': async () => {
        await gate;
        return handlers['POST /upload/projects/3/attachments'];
      },
    });
    const dialog = await openForm(view);
    const input = within(dialog).getByLabelText('Add file', { selector: 'input' });
    fireEvent.change(input, {
      target: { files: [new File(['png'], 'new.png', { type: 'image/png' })] },
    });
    await view.user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    const ask = await screen.findByRole('alertdialog');
    expect(ask).toHaveTextContent('Keep 1 file as evidence of Step 2?');
    await view.user.click(within(ask).getByRole('button', { name: 'Remove' }));
    expect(within(ask).getByRole('button', { name: 'Remove' })).toBeDisabled();
    expect(within(ask).getByRole('button', { name: 'Keep' })).toBeDisabled();
    expect(view.api.find('DELETE', '/projects/3/attachments/new1')).toHaveLength(0);
    await act(async () => release());
    await waitFor(() =>
      expect(view.api.find('DELETE', '/projects/3/attachments/new1')).toHaveLength(1),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('deletes each uploaded file once even when Remove is pressed twice', async () => {
    const view = open(ng(), 'tester', handlers);
    const dialog = await openForm(view);
    await addFile(view, dialog);
    await view.user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    const ask = await screen.findByRole('alertdialog');
    const remove = within(ask).getByRole('button', { name: 'Remove' });
    fireEvent.click(remove);
    fireEvent.click(remove);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(view.api.find('DELETE', '/projects/3/attachments/new1')).toHaveLength(1);
  });

  it('never asks after the defect was created', async () => {
    const view = open(ng(), 'tester', handlers);
    const dialog = await openForm(view);
    await addFile(view, dialog);
    await view.user.click(within(dialog).getByRole('button', { name: 'Create defect' }));
    await waitFor(() => expect(view.api.find('POST', '/projects/3/defects')).toHaveLength(1));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(view.api.find('DELETE', '/projects/3/attachments/new1')).toHaveLength(0);
  });
});

describe('Log defect from an NG step: a ticked file is gone', () => {
  beforeEach(() => wideScreen());
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('on BAD_ATTACHMENT reloads, names the file, unticks it and keeps everything typed', async () => {
    let gone = false;
    let posts = 0;
    const warn = jest.spyOn(toast, 'warning');
    const view = open(ng(), 'tester', {
      'GET /projects/3/attachments': (c: ApiCall) =>
        c.query.get('entityType') === 'test_case'
          ? [reference]
          : gone
            ? [video, elsewhere]
            : [evidence, video, elsewhere],
      'POST /projects/3/defects': () => {
        posts += 1;
        if (posts === 1) {
          gone = true;
          return apiError(
            422,
            'BAD_ATTACHMENT',
            'Only files of the run case or its test case can be copied into the defect',
          );
        }
        return makeDefect({ id: 40, key: 'BUG-40' });
      },
    });
    const dialog = await openForm(view);
    const title = within(dialog).getByRole('textbox', { name: 'Title' });
    await view.user.clear(title);
    await view.user.type(title, 'My own title');
    await view.user.click(within(dialog).getByRole('checkbox', { name: /o\.png/ }));
    await view.user.click(within(dialog).getByRole('button', { name: 'Create defect' }));
    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('ev.png'), expect.anything()),
    );
    expect(within(dialog).getByRole('textbox', { name: 'Title' })).toHaveValue('My own title');
    expect(within(dialog).queryByRole('checkbox', { name: /ev\.png/ })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('checkbox', { name: /o\.png/ })).toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: /rec\.mp4/ })).toBeChecked();
    await view.user.click(within(dialog).getByRole('button', { name: 'Create defect' }));
    await waitFor(() => expect(view.api.find('POST', '/projects/3/defects')).toHaveLength(2));
    expect(view.api.find('POST', '/projects/3/defects')[1]!.body).toMatchObject({
      copyAttachmentIds: ['ref1', 'vid1', 'oth1'],
    });
  });

  it('on FILE_MISSING names the file from the message and unticks it', async () => {
    const warn = jest.spyOn(toast, 'warning');
    const view = open(ng(), 'tester', {
      'POST /projects/3/defects': () =>
        apiError(404, 'FILE_MISSING', 'The stored file rec.mp4 is missing and cannot be copied'),
    });
    const dialog = await openForm(view);
    await view.user.click(within(dialog).getByRole('button', { name: 'Create defect' }));
    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('rec.mp4'), expect.anything()),
    );
    const card = within(dialog)
      .getByRole('checkbox', { name: /rec\.mp4/ })
      .closest('label')!;
    expect(within(card).getByRole('checkbox')).not.toBeChecked();
    expect(within(card).getByText('File is missing')).toBeInTheDocument();
    expect(within(dialog).getByRole('checkbox', { name: /ev\.png/ })).toBeChecked();
    expect(within(dialog).getByRole('textbox', { name: 'Title' })).toHaveValue(
      '[UI-021] Home shows the room temperature',
    );
  });
});
