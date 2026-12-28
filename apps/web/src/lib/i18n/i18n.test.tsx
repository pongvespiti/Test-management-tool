import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { screen } from '@testing-library/react';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { UserMenu } from '@/components/layout/user-menu';
import { CreatorCredit } from '@/components/layout/creator-credit';
import { PageHeader } from '@/components/common/page-header';
import { projectNav } from '@/components/layout/nav-config';
import { openUrl } from '@/features/cases/test-utils';
import { makeProject, renderWithProviders } from '@/test/render';
import { translate } from '.';
import { TH } from './th';

beforeEach(() => {
  window.localStorage.clear();
  openUrl('/projects/3/defects');
});
afterEach(() => {
  window.localStorage.clear();
  document.documentElement.lang = '';
});

describe('translate', () => {
  it('translates known text into Thai and leaves other text and English alone', () => {
    expect(translate('th', 'Defects')).toBe('ข้อบกพร่อง');
    expect(translate('th', 'My own plan name')).toBe('My own plan name');
    expect(translate('en', 'Defects')).toBe('Defects');
  });

  it('has a Thai wording for every menu group and item', () => {
    const missing = projectNav(3, () => true, { propose: true })
      .flatMap((s) => [s.title, ...s.items.map((i) => i.label)])
      .filter((text) => !(text in TH));
    expect(missing).toEqual([]);
  });
});

const as = () => ({ project: makeProject({ myRole: 'tester' }) });

describe('translate with a context', () => {
  it('tells two texts with the same English word apart and never shows the context', () => {
    expect(translate('en', 'Open|menu')).toBe('Open');
    expect(translate('en', 'Open')).toBe('Open');
    expect(translate('th', 'Open|menu')).toBe('เปิด');
    expect(translate('th', 'Open')).toBe('เปิดอยู่');
    // A context without Thai falls back to the plain English word.
    expect(translate('th', 'Zzz|menu')).toBe('Zzz');
  });
});

describe('language switch', () => {
  it('is English until chosen, then Thai in the menu and page titles, and is remembered', async () => {
    const { user, unmount } = renderWithProviders(
      <>
        <UserMenu />
        <AppSidebar />
        <PageHeader title="Defects" />
      </>,
      as(),
    );
    expect(screen.getByRole('link', { name: 'Defects' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Defects' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Account menu/ }));
    await user.click(await screen.findByRole('menuitemradio', { name: /ภาษาไทย/ }));

    expect(screen.getByRole('link', { name: 'ข้อบกพร่อง' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'ข้อบกพร่อง' })).toBeInTheDocument();
    expect(screen.getByText('งานทดสอบ')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('th');
    expect(window.localStorage.getItem('tmt.locale')).toBe('th');
    unmount();

    // A new visit starts in the remembered language.
    renderWithProviders(<PageHeader title="Defects" />, as());
    expect(await screen.findByRole('heading', { name: 'ข้อบกพร่อง' })).toBeInTheDocument();
  });

  it('does not translate a title that is not on the list or is not plain text', async () => {
    window.localStorage.setItem('tmt.locale', 'th');
    renderWithProviders(
      <>
        <PageHeader title="Smoke 1.2 — unit" />
        <PageHeader title={<em>Defects</em>} />
      </>,
      as(),
    );
    expect(await screen.findByRole('heading', { name: 'Smoke 1.2 — unit' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Defects' })).toBeInTheDocument();
  });

  it('keeps working when the browser refuses storage', async () => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error('blocked');
    };
    try {
      renderWithProviders(<PageHeader title="Defects" />, as());
      expect(screen.getByRole('heading', { name: 'Defects' })).toBeInTheDocument();
    } finally {
      Storage.prototype.getItem = original;
    }
  });
});

describe('user manual link', () => {
  it('shows the manual of MANUAL_URL in a new tab, and nothing without one', async () => {
    const { user, unmount } = renderWithProviders(
      <UserMenu manualUrl="https://manual.example/tmt" />,
      as(),
    );
    await user.click(screen.getByRole('button', { name: /Account menu/ }));
    const link = await screen.findByRole('menuitem', { name: 'User manual' });
    expect(link).toHaveAttribute('href', 'https://manual.example/tmt');
    expect(link).toHaveAttribute('target', '_blank');
    await user.keyboard('{Escape}');
    unmount();

    const again = renderWithProviders(<UserMenu />, as());
    await again.user.click(screen.getByRole('button', { name: /Account menu/ }));
    await screen.findByRole('menuitem', { name: 'Change password' });
    expect(screen.queryByRole('menuitem', { name: 'User manual' })).not.toBeInTheDocument();
  });
});

describe('creator credit', () => {
  it('names the creator of the system in both languages', async () => {
    const { unmount } = renderWithProviders(<CreatorCredit />, as());
    expect(screen.getByText('Created by Panupong Songserm')).toBeInTheDocument();
    unmount();
    window.localStorage.setItem('tmt.locale', 'th');
    renderWithProviders(<CreatorCredit />, as());
    expect(await screen.findByText('ผู้คิดค้นระบบ Panupong Songserm')).toBeInTheDocument();
  });
});
