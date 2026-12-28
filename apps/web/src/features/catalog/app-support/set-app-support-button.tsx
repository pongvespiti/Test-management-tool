'use client';

import { CalendarClock } from 'lucide-react';
import { useId, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';

/**
 * "Set app support" of a selection bar: opens `AppPlanModelsSheet`. Off, with the reason beside it,
 * for more models than one save takes.
 */
export function SetAppSupportButton({
  count,
  variant,
  onClick,
}: {
  count: number;
  /** `outline` where the bar has another main button. */
  variant?: ComponentProps<typeof Button>['variant'];
  onClick: () => void;
}) {
  const t = useT();
  const whyId = useId();
  const max = useOptions().data?.limits.catalog.maxAppSupportModels;
  const tooMany = max !== undefined && count > max;
  return (
    <>
      <Button
        size="sm"
        variant={variant}
        disabled={max === undefined || tooMany}
        aria-describedby={tooMany ? whyId : undefined}
        onClick={onClick}
      >
        <CalendarClock />
        {t('Set app support')}
      </Button>
      {tooMany && (
        <span id={whyId} className="text-muted-foreground">
          {t('At most {max} models can be saved at once.', { max })}
        </span>
      )}
    </>
  );
}
