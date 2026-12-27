'use client';

import { catalogClassCode, isCatalogModelCode, normalizeCatalogCode } from '@tmt/shared';
import { useFormContext, useWatch } from 'react-hook-form';
import { ErrorAlert } from '@/components/common/error-alert';
import { Checkbox } from '@/components/ui/checkbox';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useCatalogSizes } from '@/services/catalog';
import { AddValue } from './add-value';
import { FieldLabel } from '@/components/common/field-label';
import type { ModelFormValues } from './model-form-model';
import { useAddSize } from './use-add-size';

/** The classes to create with a new model: one tick box per size, and "Add size" for a new one. */
export function ClassSizesField() {
  const t = useT();
  const { control, getValues } = useFormContext<ModelFormValues>();
  const code = normalizeCatalogCode(useWatch({ control, name: 'code' }));
  const query = useCatalogSizes();
  const { add } = useAddSize();
  return (
    <FormField
      control={control}
      name="sizeIds"
      render={({ field }) => {
        // A chosen size that was retired meanwhile stays, so that it can be taken out.
        const sizes = (query.data ?? []).filter((s) => !s.retiredAt || field.value.includes(s.id));
        const chosen = sizes.filter((s) => field.value.includes(s.id));
        const toggle = (id: number, on: boolean) =>
          field.onChange(on ? [...field.value, id] : field.value.filter((v) => v !== id));
        const addSize = async (text: string) => {
          const result = await add(text);
          if ('error' in result) return result.error;
          // Read again: other boxes may have been ticked while the size was saved.
          field.onChange([...getValues('sizeIds'), result.size.id]);
          return null;
        };
        return (
          <FormItem>
            <FieldLabel label="Classes" />
            <FormControl>
              <div
                role="group"
                aria-label={t('Classes')}
                className="flex flex-wrap items-start gap-2"
              >
                {sizes.map((s) => {
                  const on = field.value.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className={cn(
                        'flex h-8 items-center gap-2 rounded-lg border px-2.5 text-sm tabular-nums',
                        on && 'border-primary bg-accent font-semibold text-accent-foreground',
                      )}
                    >
                      <Checkbox checked={on} onCheckedChange={(v) => toggle(s.id, v === true)} />
                      {s.size}
                    </label>
                  );
                })}
                <AddValue
                  label="Add size"
                  fieldLabel="New size"
                  hint="A new size is saved at once, for all models."
                  inputMode="numeric"
                  onAdd={addSize}
                />
              </div>
            </FormControl>
            {query.isError && (
              <ErrorAlert
                title="Could not load the classes"
                error={query.error}
                onRetry={() => void query.refetch()}
              />
            )}
            {chosen.length > 0 && isCatalogModelCode(code) && (
              <FormDescription>
                {t('Creates {codes}.', {
                  codes: chosen.map((s) => catalogClassCode(code, s.size)).join(', '),
                })}
              </FormDescription>
            )}
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
