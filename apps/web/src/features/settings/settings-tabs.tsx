'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';

/** Tab bar of the project Settings page: General · Report templates · Fixing teams · Integrations. */
export function SettingsTabs() {
  const t = useT();
  const { projectId } = useProject();
  const pathname = usePathname();
  const tabs = [
    { label: 'General', href: routes.settingsGeneral(projectId) },
    { label: 'Report templates', href: routes.settingsTemplates(projectId) },
    { label: 'Fixing teams', href: routes.settingsTeams(projectId) },
    { label: 'Integrations', href: routes.settingsIntegrations(projectId) },
  ];
  if (!tabs.some((tab) => pathname.startsWith(tab.href))) return null;
  return (
    <nav aria-label={t('Settings')} className="mb-4 flex gap-1 overflow-x-auto border-b">
      {tabs.map((tab) => {
        const current = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={current ? 'page' : undefined}
            className={cn(
              'h-10 flex-none border-b-2 border-transparent px-3 pt-2.5 text-sm text-muted-foreground hover:text-foreground',
              current && 'border-primary text-foreground',
            )}
          >
            {t(tab.label)}
          </Link>
        );
      })}
    </nav>
  );
}
