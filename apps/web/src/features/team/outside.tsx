'use client';

import type { TeamTopicsDTO } from '@tmt/shared';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { TOUCH } from './team-grid';

/** "70 more runs are in 1.1.6 · Show all releases". */
export function Outside({ data, onShowAll }: { data: TeamTopicsDTO; onShowAll: () => void }) {
  const t = useT();
  if (data.outside.runs === 0) return null;
  const inReleases = data.outside.releases.map((r) => r.name);
  const withoutRelease = typeof data.release === 'number' && data.runsWithoutRelease > 0;
  const names = [...inReleases, ...(withoutRelease ? [t('No release')] : [])].join(', ');
  return (
    <p className="flex flex-wrap items-center gap-x-2 px-4 pb-2 text-[13px] text-muted-foreground">
      <span>
        {t('{count} more runs are in {names}', {
          count: formatNumber(data.outside.runs),
          names,
        })}
      </span>
      <Button variant="link" size="sm" className={`h-auto p-0 ${TOUCH}`} onClick={onShowAll}>
        {t('Show all releases')}
      </Button>
    </p>
  );
}
