import { describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { formatDateTime } from '@/lib/format';
import { makeProject, renderWithProviders } from '@/test/render';
import { mockApi } from '../cases/test-utils';
import { bob, installFakeXhr, makeAttachment } from '../runs/test-fixtures';
import { AttachmentsPanel } from './attachments-panel';

const image = makeAttachment();
const pdf = makeAttachment({
  id: 'a2',
  fileName: 'log.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 3 * 1024 * 1024,
  createdBy: bob,
});

function renderPanel(props: Partial<Parameters<typeof AttachmentsPanel>[0]> = {}, role = 'tester') {
  return renderWithProviders(
    <AttachmentsPanel
      entityType="run_case"
      entityId={101}
      attachments={[image, pdf]}
      canUpload
      pasteToUpload
      {...props}
    />,
    { project: makeProject({ myRole: role as 'tester' }) },
  );
}

function pasteImage(target: EventTarget, name: string, types = ['Files']) {
  const file = new File(['png'], name, { type: 'image/png' });
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { files: [file], types } });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

describe('AttachmentsPanel', () => {
  it('shows the upload date and time under each file only when asked to', () => {
    const { rerender } = renderPanel();
    expect(screen.queryByText(formatDateTime(image.createdAt))).not.toBeInTheDocument();
    rerender(
      <AttachmentsPanel
        entityType="run_case"
        entityId={101}
        attachments={[image, pdf]}
        canUpload
        showUploadTime
      />,
    );
    expect(screen.getAllByText(formatDateTime(image.createdAt))).toHaveLength(2);
  });

  it('shows thumbnails with open and download links; testers delete their own files', async () => {
    const api = mockApi({ 'DELETE /projects/3/attachments/a1': undefined });
    const { user } = renderPanel();
    expect(screen.getByRole('link', { name: 'Open screen.png' })).toHaveAttribute(
      'href',
      '/api/v1/projects/3/attachments/a1/download',
    );
    expect(screen.getByRole('link', { name: 'Download log.pdf' })).toHaveAttribute(
      'href',
      '/api/v1/projects/3/attachments/a2/download?download=1',
    );
    expect(screen.getByText('3.0 MB · Bob Lead')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete log.pdf' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete screen.png' }));
    const confirm = await screen.findByRole('alertdialog');
    expect(confirm).toHaveTextContent('Delete file “screen.png”?');
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(api.find('DELETE', '/projects/3/attachments/a1')).toHaveLength(1));
  });

  it('lets a lead delete any file', () => {
    renderPanel({}, 'lead');
    expect(screen.getByRole('button', { name: 'Delete log.pdf' })).toBeInTheDocument();
  });

  it('uploads chosen files with progress', async () => {
    const requests = installFakeXhr();
    const { user, container } = renderPanel({ attachments: [] });
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, new File(['hello'], 'notes.txt', { type: 'text/plain' }));
    await waitFor(() => expect(requests).toHaveLength(1));
    const req = requests[0]!;
    expect(req.method).toBe('POST');
    expect(req.url).toBe('/upload/projects/3/attachments');
    expect(req.body.get('entityType')).toBe('run_case');
    expect(req.body.get('entityId')).toBe('101');
    expect((req.body.get('file') as File).name).toBe('notes.txt');
    act(() => req.progress(0.5));
    expect(screen.getByRole('progressbar', { name: 'Uploading notes.txt' })).toBeInTheDocument();
    await act(async () => req.respond(201, makeAttachment({ id: 'a9', fileName: 'notes.txt' })));
    await waitFor(() =>
      expect(screen.queryByRole('progressbar', { name: 'Uploading notes.txt' })).toBeNull(),
    );
  });

  it('reports a failed upload', async () => {
    const error = jest.spyOn(toast, 'error');
    const requests = installFakeXhr();
    const { user, container } = renderPanel();
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, new File(['x'], 'big.mp4', { type: 'video/mp4' }));
    await waitFor(() => expect(requests).toHaveLength(1));
    await act(async () =>
      requests[0]!.respond(413, { error: { code: 'TOO_LARGE', message: 'File too large' } }),
    );
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith('Could not upload big.mp4', expect.anything()),
    );
  });

  it('uploads pasted screenshots, but not inside a text field holding text', async () => {
    const requests = installFakeXhr();
    renderPanel();
    const event = pasteImage(document.body, 'image.png');
    expect(event.defaultPrevented).toBe(true);
    await waitFor(() => expect(requests).toHaveLength(1));
    expect((requests[0]!.body.get('file') as File).name).toMatch(/^screenshot-\d{8}-\d{6}\.png$/);
    const field = document.createElement('textarea');
    document.body.appendChild(field);
    pasteImage(field, 'chart.png', ['Files', 'text/plain']);
    pasteImage(field, 'chart.png');
    await waitFor(() => expect(requests).toHaveLength(2));
    expect((requests[1]!.body.get('file') as File).name).toBe('chart.png');
    field.remove();
  });

  it('takes pictures only when imagesOnly is on', () => {
    const { container } = renderPanel({ imagesOnly: true, attachments: [] });
    expect((container.querySelector('input[type="file"]') as HTMLInputElement).accept).toBe(
      'image/*',
    );
    expect(screen.getByRole('button', { name: 'Upload pictures' })).toBeInTheDocument();
    expect(screen.getByText(/^Drop pictures here or click to choose/)).toBeInTheDocument();
  });

  it('shows read-only lists without upload', () => {
    renderPanel({ canUpload: false, attachments: [] }, 'viewer');
    expect(screen.getByText('No files attached.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Upload files' })).not.toBeInTheDocument();
    fireEvent.paste(document.body);
  });

  it('paste upload can be switched off (the Result tab is not on screen)', () => {
    const requests = installFakeXhr();
    renderPanel({ pasteToUpload: false });
    const event = pasteImage(document.body, 'image.png');
    expect(event.defaultPrevented).toBe(false);
    expect(requests).toHaveLength(0);
    expect(screen.queryByText(/Ctrl\+V/)).not.toBeInTheDocument();
  });

  describe('tiles layout (Result tab)', () => {
    const video = makeAttachment({
      id: 'a3',
      fileName: 'repro.mp4',
      mimeType: 'video/mp4',
      sizeBytes: 3.4 * 1024 * 1024,
      createdBy: bob,
      createdAt: '2026-12-16T10:42:00.000Z',
    });

    it('puts the drop zone first, then one tile per file with type icon, size, uploader and stamp', () => {
      renderPanel({ tiles: true, attachments: [image, video] });
      const zone = screen.getByRole('button', { name: 'Upload files' });
      const list = screen.getByRole('list');
      expect(zone.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(zone).toHaveTextContent('Paste or drop files and screenshots (Ctrl+V)');
      expect(within(zone).getByText('Browse')).toBeInTheDocument();
      expect(screen.getAllByTestId('type-badge')).toHaveLength(2);
      expect(screen.getAllByTestId('play-badge')).toHaveLength(1);
      const tile = screen.getByText('repro.mp4').closest('li')!;
      expect(tile).toHaveTextContent('3.4 MB · Bob Lead');
      expect(tile).toHaveTextContent('16 Dec 2026, 10:42');
      expect(within(tile).getByRole('link', { name: 'Open repro.mp4' })).toBeInTheDocument();
    });

    it('shows the video length once the browser has read it', () => {
      const { container } = renderPanel({ tiles: true, attachments: [video] });
      expect(screen.queryByTestId('video-duration')).not.toBeInTheDocument();
      const el = container.querySelector('video') as HTMLVideoElement;
      Object.defineProperty(el, 'duration', { value: 14.4 });
      fireEvent.loadedMetadata(el);
      expect(screen.getByTestId('video-duration')).toHaveTextContent('0:14');
    });

    it('deletes through the same confirmation and drops the zone without upload rights', async () => {
      const api = mockApi({ 'DELETE /projects/3/attachments/a1': undefined });
      const { user } = renderPanel({ tiles: true, attachments: [image] });
      await user.click(screen.getByRole('button', { name: 'Delete screen.png' }));
      const confirm = await screen.findByRole('alertdialog');
      await user.click(within(confirm).getByRole('button', { name: 'Delete' }));
      await waitFor(() => expect(api.find('DELETE', '/projects/3/attachments/a1')).toHaveLength(1));
    });

    it('has no drop zone for viewers', () => {
      renderPanel({ tiles: true, canUpload: false, attachments: [image] }, 'viewer');
      expect(screen.queryByRole('button', { name: 'Upload files' })).not.toBeInTheDocument();
      expect(screen.getByText('screen.png')).toBeInTheDocument();
    });

    it('shows a file that is still uploading as a tile with a progress bar', async () => {
      const requests = installFakeXhr();
      const { container } = renderPanel({ tiles: true, attachments: [] });
      const input = container.querySelector('input[type="file"]') as HTMLInputElement;
      const { default: userEvent } = await import('@testing-library/user-event');
      await userEvent.setup().upload(input, new File(['x'], 'notes.txt', { type: 'text/plain' }));
      await waitFor(() => expect(requests).toHaveLength(1));
      expect(screen.getByRole('progressbar', { name: 'Uploading notes.txt' })).toBeInTheDocument();
    });
  });
});
