import { describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { mockApi } from '@/features/cases/test-utils';
import { editorAuth, testerAuth } from '@/features/catalog/test-fixtures';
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

  it('scrolls the entry of the open page into sight', () => {
    const scroll = jest.fn();
    Element.prototype.scrollIntoView = scroll;
    try {
      setNavigation({ pathname: '/catalog' });
      renderWithProviders(<AppSidebar />, { project: makeProject() });
      expect(scroll.mock.contexts).toEqual([screen.getByRole('link', { name: 'AC models' })]);
    } finally {
      delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  });

  it('is first without a project, and hidden from technicians', () => {
    const { unmount } = renderWithProviders(<AppSidebar />);
    expect(titles()[0]).toBe('Productsall projects');
    unmount();
    renderWithProviders(<AppSidebar />, { auth: { user: makeUser({ isTechnician: true }) } });
    expect(screen.queryByRole('link', { name: 'AC models' })).not.toBeInTheDocument();
  });
});

describe('Model data approvals in the menu', () => {
  const COUNT = 'GET /catalog/proposals/count';

  it('says to people who decide how many requests wait', async () => {
    const api = mockApi({ [COUNT]: { waiting: 4 } });
    setNavigation({ pathname: '/catalog/approvals' });
    renderWithProviders(<AppSidebar />, { auth: editorAuth() });
    const link = await screen.findByRole('link', { name: 'Model data approvals 4 waiting' });
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('link', { current: 'page' })).toEqual([link]);
    expect(api.find('GET', '/catalog/proposals/count')).toHaveLength(1);
  });

  it('has no number when none waits, and never asks for it as a tester', async () => {
    const api = mockApi({ [COUNT]: { waiting: 0 } });
    setNavigation({ pathname: '/catalog' });
    const { unmount } = renderWithProviders(<AppSidebar />, { auth: editorAuth() });
    await waitFor(() => expect(api.find('GET', '/catalog/proposals/count')).toHaveLength(1));
    expect(screen.getByRole('link', { name: 'Model data approvals' })).toBeInTheDocument();
    unmount();
    renderWithProviders(<AppSidebar />, { auth: testerAuth() });
    expect(screen.getByRole('link', { name: 'Model data approvals' })).toBeInTheDocument();
    expect(api.find('GET', '/catalog/proposals/count')).toHaveLength(1);
  });
});
