'use client';

import { Check, Pencil, X } from 'lucide-react';
import { useState } from 'react';
import type { Control } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
import type { DefectFormValues } from './defect-model';
import { hasFailingStep } from './failing-step';
import { FailingStepText } from './failing-step-text';

/**
 * "Steps to reproduce" of a defect logged from an NG step: the formatted view (precondition,
 * numbered steps, the failing one highlighted) with an Edit control that switches to the plain
 * text. What is in the text box is what is saved, marker included.
 */
export function DefectStepsField({
  control,
  failedStep,
}: {
  control: Control<DefectFormValues>;
  /** 0-based index of the failing step. */
  failedStep: number;
}) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  return (
    <FormField
      control={control}
      name="steps"
      render={({ field }) => (
        <FormItem>
          <div className="flex items-center justify-between gap-2">
            <FormLabel>{t('Steps to reproduce')}</FormLabel>
            <span className="flex items-center gap-2">
              {hasFailingStep(field.value ?? '') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
                  <X aria-hidden className="size-3" />
                  {t('Failed at step {n}', { n: failedStep + 1 })}
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditing((on) => !on)}
              >
                {editing ? <Check aria-hidden /> : <Pencil aria-hidden />}
                {editing ? t('Done') : t('Edit')}
              </Button>
            </span>
          </div>
          {editing ? (
            <FormControl>
              <Textarea rows={8} autoFocus {...field} value={field.value ?? ''} />
            </FormControl>
          ) : (
            <div
              role="group"
              aria-label={t('Steps to reproduce')}
              className="rounded-md border bg-background p-2"
            >
              <FailingStepText text={field.value ?? ''} />
            </div>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
