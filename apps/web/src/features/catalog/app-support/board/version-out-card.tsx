'use client';

import type { AppVersionRefDTO, CatalogModelDTO } from '@tmt/shared';
import { CalendarCheck, CheckCheck } from 'lucide-react';
import { useId } from 'react';
import { StatusPill } from '@/components/common/status-pill';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { APP_SUPPORT_TONES } from '@/lib/status';
import { useOptions } from '@/services/options';

/**
 * On top of a column whose version is released: how far the confirming is, over all models, and
 * Confirm all for the cards that are shown (picture 4b).
 */
export function VersionOutCard({
  version,
  shown,
  confirmed,
  onConfirm,
}: {
  version: AppVersionRefDTO;
  shown: readonly CatalogModelDTO[];
  confirmed: { done: number; total: number };
  /** Undefined for people who may only read. */
  onConfirm?: (models: readonly CatalogModelDTO[]) => void;
}) {
  const t = useT();
  const whyId = useId();
  const max = useOptions().data?.limits.catalog.maxAppSupportModels;
  const n = shown.length;
  const tooMany = max !== undefined && n > max;
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-card p-3 text-[13px] shadow-xs">
      <div>
        <StatusPill
          tone={APP_SUPPORT_TONES.out}
          leftSection={<CalendarCheck aria-hidden className="size-3" />}
        >
          {t('Version is out')}
        </StatusPill>
      </div>
      <p>
        {onConfirm &&
          n > 0 &&
          `${
            n === 1
              ? t('Confirm that the app supports this model.')
              : t('Confirm that the app supports these {n} models.', { n })
          } `}
        {t('{done} of {total} are confirmed.', { ...confirmed })}
      </p>
      {onConfirm && n > 0 && (
        <Button
          size="sm"
          variant="outline"
          className="w-full"
          disabled={max === undefined || tooMany}
          aria-label={t('Confirm all {n} for {version}', { n, version: version.name })}
          aria-describedby={tooMany ? whyId : undefined}
          onClick={() => onConfirm(shown)}
        >
          <CheckCheck /> {t('Confirm all {n}', { n })}
        </Button>
      )}
      {onConfirm && tooMany && (
        <p id={whyId} className="text-muted-foreground">
          {t('At most {max} models can be saved at once.', { max })}{' '}
          {t('Use a filter to show fewer.')}
        </p>
      )}
    </div>
  );
}
