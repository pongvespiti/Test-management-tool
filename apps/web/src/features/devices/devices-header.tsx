'use client';

import type { ReactNode } from 'react';
import type { HelpKey } from '@/components/common/page-help-content';
import { PageHeader } from '@/components/common/page-header';
import { UnderlineTabs, type UnderlineTab } from '@/components/common/underline-tabs';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';

export type DevicesTab = 'lab' | 'library' | 'stickers';

/** Title of the Devices page with its three tabs (board 4C); the tab is an address. */
export function DevicesHeader({
  tab,
  help,
  meta,
  actions,
}: {
  tab: DevicesTab;
  /** The ⓘ help of the tab (the key is written where the tab is drawn). */
  help: HelpKey;
  /** Muted text beside the title ("3 in use · 1 in repair"). */
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  const { project, projectId } = useProject();
  const tabs: UnderlineTab[] = [
    { id: 'lab', label: 'Lab devices', href: routes.devices(projectId) },
    { id: 'library', label: 'Library', href: `${routes.devices(projectId)}?tab=library` },
    { id: 'stickers', label: 'QR stickers', href: routes.deviceStickers(projectId) },
  ];
  return (
    <div className="no-print">
      <PageHeader
        help={help}
        title="Devices"
        subtitle={project.name}
        meta={meta}
        actions={actions}
      />
      <UnderlineTabs label="Devices sections" tabs={tabs} active={tab} />
    </div>
  );
}
