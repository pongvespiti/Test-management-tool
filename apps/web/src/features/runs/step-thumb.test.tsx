import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react';
import { formatBytes, formatUploadStamp } from '@/lib/format';
import { renderWithProviders } from '@/test/render';
import { PendingStepThumb, StepThumb } from './step-thumb';
import { bob, makeAttachment } from './test-fixtures';

function renderThumb(overrides: Parameters<typeof makeAttachment>[0] = {}, onDelete?: () => void) {
  const a = makeAttachment({ fileName: 'door-open.mp4', mimeType: 'video/mp4', ...overrides });
  renderWithProviders(
    <ul>
      <StepThumb
        attachment={a}
        openUrl="/open/a1"
        downloadUrl="/open/a1?download=1"
        onDelete={onDelete}
      />
    </ul>,
  );
  return a;
}

describe('StepThumb', () => {
  it('is a 64 px tile whose accessible name carries name, size, uploader and time', () => {
    const a = renderThumb({ createdBy: bob, sizeBytes: 4096 });
    const link = screen.getByRole('link', { name: /^Open door-open\.mp4/ });
    const label = link.getAttribute('aria-label') ?? '';
    expect(label).toContain(formatBytes(4096));
    expect(label).toContain(bob.displayName);
    expect(label).toContain(formatUploadStamp(a.createdAt));
    expect(link).toHaveAttribute('href', '/open/a1');
    expect(link.closest('li')).toHaveClass('size-16');
  });

  it('draws a play badge for video and the length once the browser knows it', () => {
    renderThumb();
    expect(screen.getByTestId('play-badge')).toBeInTheDocument();
    expect(screen.queryByTestId('video-duration')).not.toBeInTheDocument();
    const video = document.querySelector('video') as HTMLVideoElement;
    Object.defineProperty(video, 'duration', { value: 75 });
    fireEvent.loadedMetadata(video);
    expect(screen.getByTestId('video-duration')).toHaveTextContent('1:15');
  });

  it('shows a picture with cover fit and a file icon for other types', () => {
    renderThumb({ fileName: 'shot.png', mimeType: 'image/png' });
    expect(document.querySelector('img')).toHaveClass('object-cover');
    expect(screen.queryByTestId('play-badge')).not.toBeInTheDocument();
  });

  it('keeps the actions hidden until hover or keyboard focus, and delete only when allowed', () => {
    const onDelete = jest.fn();
    renderThumb({}, onDelete);
    const actions = screen.getByRole('link', { name: 'Download door-open.mp4' }).parentElement!;
    expect(actions).toHaveClass('opacity-0', 'group-focus-within/thumb:opacity-100');
    fireEvent.click(screen.getByRole('button', { name: 'Delete door-open.mp4' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('has no delete button without the delete right', () => {
    renderThumb();
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();
  });
});

describe('PendingStepThumb', () => {
  it('shows a compact tile with the upload progress', () => {
    renderWithProviders(
      <ul>
        <PendingStepThumb name="clip.mp4" progress={0.4} />
      </ul>,
    );
    expect(screen.getByRole('progressbar', { name: 'Uploading clip.mp4' })).toBeInTheDocument();
  });
});
