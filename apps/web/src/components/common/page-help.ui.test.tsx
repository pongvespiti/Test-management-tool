import { describe, expect, it } from '@jest/globals';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { PageHeader } from './page-header';
import { ManualUrlProvider } from './page-help';

describe('PageHelp', () => {
  it('opens the help of the page from the ⓘ and links the manual', async () => {
    const { user } = renderWithProviders(
      <ManualUrlProvider url="https://docs.example.test/manual">
        <PageHeader title="Defects" help="defects" />
      </ManualUrlProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Help for this page' }));
    expect(await screen.findByText(/Every defect found in testing/)).toBeTruthy();
    expect(screen.getByText('How to use it')).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Open the user manual' });
    expect(link.getAttribute('href')).toBe('https://docs.example.test/manual');
  });

  it('has no ⓘ without help and no manual link without MANUAL_URL', async () => {
    const first = renderWithProviders(<PageHeader title="Defects" />);
    expect(screen.queryByRole('button', { name: 'Help for this page' })).toBeNull();
    first.unmount();
    const { user } = renderWithProviders(<PageHeader title="Defects" help="defects" />);
    await user.click(screen.getByRole('button', { name: 'Help for this page' }));
    await screen.findByText('How to use it');
    expect(screen.queryByRole('link', { name: 'Open the user manual' })).toBeNull();
  });
});
