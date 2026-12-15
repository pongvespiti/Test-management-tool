'use client';

import type { UpdateProjectInput } from '@tmt/shared';
import type { Control } from 'react-hook-form';
import { Card } from '@/components/ui/card';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import type { UpdateProjectBody } from '@/services/projects';

/**
 * "Defects" card of Settings › General: after how many days an open defect counts as stuck (the
 * "Stuck > N days" view of the Defects page). Saved with the rest of the form; the range comes
 * from the server (`options.limits`), the field waits for it.
 */
export function DefectSettingsCard({
  control,
  readOnly,
}: {
  control: Control<UpdateProjectBody, unknown, UpdateProjectInput>;
  readOnly: boolean;
}) {
  const t = useT();
  const limits = useOptions().data?.limits;
  return (
    <Card className="gap-1 px-5">
      <h2 className="font-semibold">{t('Defects')}</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        {t('When an open defect shows in the “Stuck” view of the Defects page.')}
      </p>
      <FormField
        control={control}
        name="defectStuckDays"
        render={({ field }) => (
          <FormItem className="max-w-[320px]">
            <FormLabel>{t('Stuck after (days)')}</FormLabel>
            <FormControl>
              <Input
                type="number"
                inputMode="numeric"
                step={1}
                min={limits?.minDefectStuckDays}
                max={limits?.maxDefectStuckDays}
                disabled={!limits}
                readOnly={readOnly}
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                value={Number.isNaN(field.value) ? '' : (field.value ?? '')}
                onChange={(e) => field.onChange(e.target.valueAsNumber)}
                className="w-28"
              />
            </FormControl>
            <FormDescription>
              {limits
                ? t(
                    'Counted from the day the defect was reported; Closed and Rejected never count. {min}–{max} days.',
                    { min: limits.minDefectStuckDays, max: limits.maxDefectStuckDays },
                  )
                : null}
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </Card>
  );
}
