import { describe, expect, it } from '@jest/globals';
import { screen, within } from '@testing-library/react';
import { setNavigation } from '@/test/mocks/next-navigation';
import { makeProject, makeUser, renderWithProviders } from '@/test/render';
import { AppSidebar } from './app-sidebar';

const titles = () =>
  within(screen.getByRole('navigation'))
    .getAllByRole('list')
    .map((list) => list.previousElementSibling!.textContent);

describe('Products in the menu', () => {
  it('stands after Library in a project and is marked as shared', () => {
    setNavigation({ pathname: '/catalog/7' });
    renderWithProviders(<AppSidebar />, { project: makeProject() });
    const shown = titles();
    expect(shown.indexOf('Productsall projects')).toBe(shown.indexOf('Library') + 1);
    expect(screen.getByRole('link', { name: 'AC models' })).toHaveAttribute('aria-current', 'page');
  });

  it('is first without a project, and hidden from technicians', () => {
    const { unmount } = renderWithProviders(<AppSidebar />);
    expect(titles()[0]).toBe('Productsall projects');
    unmount();
    renderWithProviders(<AppSidebar />, { auth: { user: makeUser({ isTechnician: true }) } });
    expect(screen.queryByRole('link', { name: 'AC models' })).not.toBeInTheDocument();
  });
});
