import { describe, expect, it } from '@jest/globals';
import { waitFor } from '@testing-library/react';
import { apiError, mockApi } from '@/features/cases/test-utils';
import { mockRouter } from '@/test/mocks/next-navigation';
import { makeProject, makeUser, renderWithProviders } from '@/test/render';
import { RootRedirect } from './root-redirect';

async function targetFor(projects: unknown, user = makeUser()) {
  mockApi({ 'GET /projects': projects });
  renderWithProviders(<RootRedirect />, { auth: { user } });
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalled());
  return mockRouter.replace.mock.calls.map(([href]) => href);
}

describe('start page', () => {
  it('is the product catalog for a person without a project', async () => {
    expect(await targetFor([])).toEqual(['/catalog']);
  });

  it('is the project list for an administrator without a project', async () => {
    expect(await targetFor([], makeUser({ isAdmin: true }))).toEqual(['/projects']);
  });

  it('is the project list when the projects could not be loaded', async () => {
    expect(await targetFor(() => apiError(503, 'DB_UNAVAILABLE'))).toEqual(['/projects']);
  });

  it('is the project of a person who has one', async () => {
    expect(await targetFor([makeProject()])).toEqual(['/projects/3']);
  });
});
