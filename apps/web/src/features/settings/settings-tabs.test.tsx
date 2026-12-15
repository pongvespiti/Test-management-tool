import { describe, expect, it } from '@jest/globals';
import { screen } from '@testing-library/react';
import { setNavigation } from '@/test/mocks/next-navigation';
import { makeProject, renderWithProviders } from '@/test/render';
import { SettingsTabs } from './settings-tabs';

describe('SettingsTabs', () => {
  it('links General, Report templates, Fixing teams and Integrations and marks the current one', () => {
    setNavigation({ pathname: '/projects/3/settings/templates' });
    renderWithProviders(<SettingsTabs />, { project: makeProject() });
    const nav = screen.getByRole('navigation', { name: 'Settings' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'General' })).toHaveAttribute(
      'href',
      '/projects/3/settings/general',
    );
    expect(screen.getByRole('link', { name: 'Report templates' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Integrations' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Fixing teams' })).toHaveAttribute(
      'href',
      '/projects/3/settings/teams',
    );
  });

  it('is not shown on the suites page', () => {
    setNavigation({ pathname: '/projects/3/settings/suites' });
    renderWithProviders(<SettingsTabs />, { project: makeProject() });
    expect(screen.queryByRole('navigation', { name: 'Settings' })).not.toBeInTheDocument();
  });
});
