'use client';

import { Globe } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { WaitingCount } from '@/components/common/waiting-count';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useLocale, useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useCanEditCatalog, useCanProposeCatalog } from '@/features/catalog/use-catalog-rights';
import { useAuth } from '@/providers/auth-provider';
import { useOptionalProject } from '@/providers/project-provider';
import { useWaitingProposalCount } from '@/services/catalog-proposals';
import { CreatorCredit } from './creator-credit';
import { isNavItemActive, navSections, type NavSection } from './nav-config';

function SidebarSection({
  section,
  pathname,
  onNavigate,
}: {
  section: NavSection;
  pathname: string;
  onNavigate?: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  return (
    <div>
      {/* Thai has no capitals and stacked vowel marks need room: larger, no letter spacing. */}
      <div
        className={cn(
          'flex items-center gap-1.5 px-3 pt-4 pb-1.5 font-bold text-muted-foreground',
          locale === 'th' ? 'text-xs' : 'text-[11px] tracking-[0.06em] uppercase',
        )}
      >
        {t(section.title)}
        {section.allProjects && (
          <span className="inline-flex items-center gap-1 text-[11px] font-normal tracking-normal normal-case">
            <Globe aria-hidden className="size-3" />
            {t('all projects')}
          </span>
        )}
      </div>
      <ul className="flex flex-col gap-0.5">
        {section.items.map((item) => {
          const active = isNavItemActive(pathname, item);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                  active
                    ? 'relative bg-sidebar-accent font-semibold text-sidebar-accent-foreground shadow-card before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-sidebar-primary'
                    : 'font-medium text-sidebar-foreground hover:bg-sidebar-border/50',
                )}
              >
                <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.8} />
                <span className="min-w-0 flex-1 truncate">{t(item.label)}</span>
                <WaitingCount count={item.waiting} className="-mx-2.5" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Left navigation: project sections inside a project, the workspace otherwise. */
export function AppSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const t = useT();
  const pathname = usePathname();
  const project = useOptionalProject();
  const { isAdmin, isTechnician } = useAuth();
  // Only those who decide see how many wait.
  const waiting = useWaitingProposalCount(useCanEditCatalog()).data?.waiting;
  const propose = useCanProposeCatalog();
  const sections = navSections(
    project?.projectId ?? null,
    isAdmin,
    (permission) => project?.can(permission as never) ?? false,
    { propose, waiting },
    isTechnician,
  );
  const nav = useRef<HTMLElement>(null);
  const projectId = project?.projectId ?? null;

  // The menu can be longer than the window: keep the entry of the open page in sight.
  useEffect(() => {
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [pathname, projectId]);

  return (
    // Radix makes the content a table, which grows with a long entry in place of cutting it off.
    <ScrollArea className="h-full [&>[data-slot=scroll-area-viewport]>div]:block!">
      <nav ref={nav} aria-label={t('Main')} className="flex flex-col gap-1 p-3 pb-8">
        {sections.map((section) => (
          <SidebarSection
            key={section.title}
            section={section}
            pathname={pathname}
            onNavigate={onNavigate}
          />
        ))}
        <CreatorCredit className="mt-6 px-3" />
      </nav>
    </ScrollArea>
  );
}
