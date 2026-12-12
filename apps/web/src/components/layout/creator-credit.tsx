'use client';

import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** The person who conceived and built TMT. Shown on the sign-in page and under the side menu. */
export const SYSTEM_CREATOR = 'Panupong Songserm';

export function CreatorCredit({ className }: { className?: string }) {
  const t = useT();
  return (
    <p className={cn('text-xs text-muted-foreground', className)}>
      {t('Created by')} {SYSTEM_CREATOR}
    </p>
  );
}
