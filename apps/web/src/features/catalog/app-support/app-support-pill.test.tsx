import { afterEach, describe, expect, it } from '@jest/globals';
import { screen } from '@testing-library/react';
import { setCurrentLocale } from '@/lib/i18n/current';
import { renderWithProviders } from '@/test/render';
import { AppSupportPill } from './app-support-pill';

const version = (releasedOn: string | null) => ({ name: '1.1.8', releasedOn });
const FACES = [
  [{ status: 'supported', version: version('2026-12-01') }, 'Supported since 1.1.8'],
  [{ status: 'planned', version: version(null) }, 'Planned for 1.1.8'],
  [{ status: 'planned', version: version('2026-12-01') }, '1.1.8 is out, confirm support'],
  [{ status: 'not_planned', version: null }, 'Not planned'],
  [null, 'Not set'],
] as const;

describe('AppSupportPill', () => {
  afterEach(() => {
    window.localStorage.clear();
    setCurrentLocale('en');
  });

  it.each(FACES)('draws %j as words with an icon', (support, words) => {
    const { container } = renderWithProviders(<AppSupportPill support={support} />);
    expect(screen.getByText(words)).toBeInTheDocument();
    expect(container.querySelectorAll('svg').length).toBeGreaterThan(0);
    expect(container.querySelector('svg:not([aria-hidden])')).toBeNull();
  });

  it('words Not set and Not planned apart from other texts in Thai', () => {
    window.localStorage.setItem('tmt.locale', 'th');
    renderWithProviders(
      <>
        <AppSupportPill support={null} />
        <AppSupportPill support={{ status: 'not_planned', version: null }} />
        <AppSupportPill support={{ status: 'planned', version: version(null) }} />
      </>,
    );
    expect(screen.getByText('ยังไม่ระบุ')).toBeInTheDocument();
    expect(screen.getByText('ไม่อยู่ในแผน')).toBeInTheDocument();
    expect(screen.getByText('มีแผนรองรับใน 1.1.8')).toBeInTheDocument();
  });
});
