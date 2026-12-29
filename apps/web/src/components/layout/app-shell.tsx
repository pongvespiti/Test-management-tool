'use client';

import { Menu } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useState, type ReactNode } from 'react';
import { ManualUrlProvider } from '@/components/common/page-help';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { routes } from '@/lib/routes';
import { useAuth } from '@/providers/auth-provider';
import { AppSidebar } from './app-sidebar';
import { GlobalSearch } from './global-search';
import { Logo } from './logo';
import { NotificationBell } from './notification-bell';
import { ProjectSwitcher } from './project-switcher';
import { UserMenu } from './user-menu';

import { useT } from '@/lib/i18n';
/** Id of the main landmark: target of the skip link. */
export const MAIN_ID = 'main-content';

/** Header (61px) + left navigation (240px) + content, as in the approved mockup. */
export function AppShell({
  children,
  manualUrl = null,
}: {
  children: ReactNode;
  /** Link of the user manual (MANUAL_URL); null = no link in the account menu. */
  manualUrl?: string | null;
}) {
  const t = useT();
  const pathname = usePathname();
  // Technicians work only on the test stands: no project switcher or case search.
  const { isTechnician } = useAuth();
  // The mobile navigation is open for the page it was opened on, so any navigation closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const mobileOpen = openOn === pathname;
  const setMobileOpen = (open: boolean) => setOpenOn(open ? pathname : null);

  return (
    <ManualUrlProvider url={manualUrl}>
      <div className="min-h-screen bg-background">
        <a
          data-app-chrome
          href={`#${MAIN_ID}`}
          onClick={(e) => {
            e.preventDefault();
            document.getElementById(MAIN_ID)?.focus();
          }}
          className="no-print sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg focus:ring-[3px] focus:ring-ring/50 focus:outline-none"
        >
          {t('Skip to main content')}
        </a>
        <header
          data-app-chrome
          className="no-print fixed inset-x-0 top-0 z-40 h-[61px] bg-card shadow-bar"
        >
          <div className="flex h-full items-center gap-4 px-3 sm:px-6">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label={t('Open navigation')}
              onClick={() => setMobileOpen(true)}
            >
              <Menu />
            </Button>
            <Link
              href={routes.home}
              aria-label={t('Test Management home')}
              className="rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <Logo />
            </Link>
            <div className="hidden min-w-0 flex-1 items-center gap-3 sm:flex">
              {!isTechnician && (
                <>
                  <ProjectSwitcher />
                  <Suspense fallback={<div className="flex-[1_1_240px]" />}>
                    <GlobalSearch />
                  </Suspense>
                </>
              )}
            </div>
            <div className="ml-auto flex items-center gap-2">
              <NotificationBell />
              <UserMenu manualUrl={manualUrl} />
            </div>
          </div>
        </header>

        <aside
          data-app-chrome
          className="no-print fixed top-[61px] bottom-0 left-0 z-30 hidden w-60 border-r bg-gradient-to-b from-sidebar to-sidebar-end lg:block"
        >
          <AppSidebar />
        </aside>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-72 gap-0 p-0">
            <SheetTitle className="sr-only">{t('Navigation')}</SheetTitle>
            <SheetDescription className="sr-only">
              {t('Project switcher and pages')}
            </SheetDescription>
            {!isTechnician && (
              <div className="border-b p-3 pr-12">
                <ProjectSwitcher />
              </div>
            )}
            <AppSidebar onNavigate={() => setMobileOpen(false)} />
          </SheetContent>
        </Sheet>

        <main id={MAIN_ID} tabIndex={-1} className="pt-[61px] outline-none lg:pl-60 print:p-0">
          <div className="max-w-[1680px] p-[clamp(16px,2.5vw,28px)] pb-12">{children}</div>
        </main>
      </div>
    </ManualUrlProvider>
  );
}
