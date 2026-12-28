'use client';

import { serverClasses, type ServerModel } from '@tmt/shared';
import { Server } from 'lucide-react';
import { useId, type ComponentProps } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';

/**
 * "Set server feature" of the selection bar: opens `ServerModelsSheet`. Off, with the reason beside
 * it, when the ticked models have more classes than one save takes.
 */
export function SetServerFeatureButton({
  models,
  variant,
  onClick,
}: {
  models: readonly ServerModel[];
  /** `outline` where the bar has another main button. */
  variant?: ComponentProps<typeof Button>['variant'];
  onClick: () => void;
}) {
  const t = useT();
  const whyId = useId();
  const max = useOptions().data?.limits.catalog.maxServerChanges;
  const count = models.reduce((sum, m) => sum + serverClasses(m).length, 0);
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
        <Server />
        {t('Set server feature')}
      </Button>
      {tooMany && (
        <span id={whyId} className="text-muted-foreground">
          {t('At most {max} classes can be saved at once. The ticked models have {n}.', {
            max,
            n: count,
          })}
        </span>
      )}
    </>
  );
}
