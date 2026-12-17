import { describe, expect, it } from '@jest/globals';
import { act, screen, waitFor } from '@testing-library/react';
import { makeProject, renderWithProviders } from '@/test/render';
import { installFakeXhr, makeAttachment } from '../runs/test-fixtures';
import { CasePictures } from './case-pictures';
import { mockApi } from './test-utils';

const photo = makeAttachment({
  id: 'p1',
  entityType: 'test_case',
  entityId: 9,
  fileName: 'front.png',
});
const pdf = makeAttachment({
  id: 'd1',
  entityType: 'test_case',
  entityId: 9,
  fileName: 'spec.pdf',
  mimeType: 'application/pdf',
});

function renderPictures(role: 'lead' | 'tester' | 'viewer' | 'developer', list = [photo, pdf]) {
  const api = mockApi({ 'GET /projects/3/attachments': list });
  const view = renderWithProviders(<CasePictures caseId={9} />, {
    project: makeProject({ myRole: role }),
  });
  return { ...view, api };
}

describe('CasePictures', () => {
  it('lists the pictures only, with the helper line, and uploads through the service', async () => {
    const requests = installFakeXhr();
    const { user, container, api } = renderPictures('tester');
    expect(await screen.findByText('Reference pictures (1)')).toBeInTheDocument();
    expect(
      screen.getByText('Pictures added here appear as reference pictures when the case is run.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open front.png' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open spec.pdf' })).not.toBeInTheDocument();
    expect(api.find('GET', '/projects/3/attachments')[0]!.query.get('entityType')).toBe(
      'test_case',
    );

    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input.accept).toContain('image/*');
    await user.upload(input, new File(['png'], 'side.png', { type: 'image/png' }));
    await waitFor(() => expect(requests).toHaveLength(1));
    expect(requests[0]!.url).toBe('/upload/projects/3/attachments');
    expect(requests[0]!.body.get('entityType')).toBe('test_case');
    expect(requests[0]!.body.get('entityId')).toBe('9');
    await act(async () =>
      requests[0]!.respond(
        201,
        makeAttachment({ id: 'p2', entityType: 'test_case', entityId: 9, fileName: 'side.png' }),
      ),
    );
  });

  it('lets a lead upload too', async () => {
    renderPictures('lead');
    expect(await screen.findByRole('button', { name: 'Upload pictures' })).toBeInTheDocument();
  });

  it('is read only for a viewer and shows nothing when there are no pictures', async () => {
    const { unmount, api } = renderPictures('viewer');
    expect(await screen.findByText('Reference pictures (1)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Upload pictures' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Pictures added here appear/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete front.png' })).not.toBeInTheDocument();
    unmount();
    api.calls.length = 0;
    const view = renderPictures('developer', [pdf]);
    await waitFor(() => expect(view.api.find('GET', '/projects/3/attachments')).toHaveLength(1));
    expect(screen.queryByText(/Reference pictures/)).not.toBeInTheDocument();
  });

  it('shows an empty drop zone to a tester when there are no pictures yet', async () => {
    renderPictures('tester', []);
    expect(await screen.findByRole('button', { name: 'Upload pictures' })).toBeInTheDocument();
    expect(screen.getByText('Reference pictures')).toBeInTheDocument();
  });
});
