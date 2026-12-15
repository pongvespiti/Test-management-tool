import { describe, expect, it } from '@jest/globals';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { UnderlineTabs } from './underline-tabs';

const tabs = [
  { id: 'lab', label: 'Lab devices', href: '/d' },
  { id: 'library', label: 'Library', href: '/d?tab=library' },
];

describe('UnderlineTabs', () => {
  it('links every tab and marks the open one as the current page', () => {
    renderWithProviders(<UnderlineTabs label="Sections" tabs={tabs} active="library" />);
    expect(screen.getByRole('navigation', { name: 'Sections' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Library' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Lab devices' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Lab devices' })).toHaveAttribute('href', '/d');
  });
});
