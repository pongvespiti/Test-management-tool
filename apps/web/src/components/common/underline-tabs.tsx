'use client';

import Link from 'next/link';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { WaitingCount } from './waiting-count';

export interface UnderlineTab {
  id: string;
  /** English text (translated here). */
  label: string;
  href: string;
  /** Things in the section that wait for somebody; none at 0. */
  waiting?: number;
}

/**
 * Page sections as a row of links with a line under the open one (boards 4C: Lab devices ·
 * Library · QR stickers). Every tab is an address, so the open one lives in the URL.
 */
export function UnderlineTabs({
  label,
  tabs,
  active,
}: {
  /** Name of the group for screen readers. */
  label: string;
  tabs: readonly UnderlineTab[];
  active: string;
}) {
  const t = useT();
  return (
    <nav aria-label={t(label)} className="-mt-2 mb-4 flex gap-1 border-b">
      {tabs.map((tab) => {
        const on = tab.id === active;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={on ? 'page' : undefined}
            className={cn(
              '-mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
              on
                ? 'border-primary font-semibold text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {t(tab.label)}
            {tab.waiting ? <WaitingCount count={tab.waiting} icon /> : null}
          </Link>
        );
      })}
    </nav>
  );
}
