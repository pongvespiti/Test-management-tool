'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';

/** Tab bar of the project Settings page: General · Report templates · Integrations. */
export function SettingsTabs() {
  const { projectId } = useProject();
  const pathname = usePathname();
  const tabs = [
    { label: 'General', href: routes.settingsGeneral(projectId) },
    { label: 'Report templates', href: routes.settingsTemplates(projectId) },
    { label: 'Integrations', href: routes.settingsIntegrations(projectId) },
  ];
  if (!tabs.some((t) => pathname.startsWith(t.href))) return null;
  return (
    <nav aria-label="Settings" className="mb-4 flex gap-1 overflow-x-auto border-b">
      {tabs.map((t) => {
        const current = pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={current ? 'page' : undefined}
            className={cn(
              'h-10 flex-none border-b-2 border-transparent px-3 pt-2.5 text-sm text-muted-foreground hover:text-foreground',
              current && 'border-primary text-foreground',
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
