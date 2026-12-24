'use client';

import { appSupportFace, type AppSupportFace, type CatalogAppStatus } from '@tmt/shared';
import {
  CalendarCheck,
  CalendarClock,
  CircleCheck,
  CircleDashed,
  CircleMinus,
  Smartphone,
  type LucideIcon,
} from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { useT } from '@/lib/i18n';
import { APP_SUPPORT_TONES } from '@/lib/status';
import { appSupportText } from './app-support-texts';

const ICONS: Record<AppSupportFace, LucideIcon> = {
  supported: CircleCheck,
  planned: CalendarClock,
  out: CalendarCheck,
  not_planned: CircleMinus,
  not_set: CircleDashed,
};

/** What the pill needs; a history row passes no release date, so it never reads "is out". */
export interface PillSupport {
  status: CatalogAppStatus;
  version: { name: string; releasedOn: string | null } | null;
}

/** App support of a model, drawn the same everywhere: the app, then the status in icon and words. */
export function AppSupportPill({ support }: { support: PillSupport | null }) {
  const t = useT();
  const face = appSupportFace(support);
  const Icon = ICONS[face];
  return (
    <StatusPill
      tone={APP_SUPPORT_TONES[face]}
      leftSection={
        <>
          <span className="-ml-2 flex items-center self-stretch rounded-l-full bg-current/10 pr-1.5 pl-2">
            <Smartphone aria-hidden className="size-3" />
          </span>
          <Icon aria-hidden className="size-3" />
        </>
      }
    >
      {appSupportText(face, support?.version?.name ?? '', t)}
    </StatusPill>
  );
}
