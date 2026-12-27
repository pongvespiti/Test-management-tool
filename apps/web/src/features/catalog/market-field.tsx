'use client';

import { catalogMarketChoices, catalogMarketCodeSchema } from '@tmt/shared';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { Checkbox } from '@/components/ui/checkbox';
import { FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { schemaErrors } from '@/lib/form-errors';
import { useT } from '@/lib/i18n';
import { useCatalogModels } from '@/services/catalog';
import { AddValue } from './add-value';
import { FieldLabel } from '@/components/common/field-label';
import type { ModelFormValues } from './model-form-model';

/** Markets as tick boxes: those the models already use, and new ones typed here. */
export function MarketField() {
  const t = useT();
  const { control } = useFormContext<ModelFormValues>();
  const used = catalogMarketChoices(useCatalogModels().data ?? []);
  const [added, setAdded] = useState<string[]>([]);
  return (
    <FormField
      control={control}
      name="markets"
      render={({ field }) => {
        const choices = [...new Set([...used, ...field.value, ...added])];
        const toggle = (market: string, on: boolean) =>
          field.onChange(on ? [...field.value, market] : field.value.filter((m) => m !== market));
        const add = (text: string) => {
          const invalid = schemaErrors(catalogMarketCodeSchema, text).root;
          if (invalid) return invalid;
          const market = catalogMarketCodeSchema.parse(text);
          // A market that is in the list already is simply ticked.
          setAdded((list) => [...list, market]);
          if (!field.value.includes(market)) toggle(market, true);
          return null;
        };
        return (
          <FormItem className="content-start">
            <FieldLabel label="Markets" required />
            <FormControl>
              <div
                role="group"
                aria-label={t('Markets')}
                className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1"
              >
                {choices.map((market, i) => (
                  <label key={market} className="flex min-h-6 items-center gap-2 text-sm">
                    <Checkbox
                      // The first box takes the focus when the form finds no market chosen.
                      ref={i === 0 ? field.ref : undefined}
                      checked={field.value.includes(market)}
                      onCheckedChange={(on) => toggle(market, on === true)}
                    />
                    {market}
                  </label>
                ))}
                <AddValue
                  label="Add market"
                  fieldLabel="New market"
                  onAdd={add}
                  buttonClassName="px-1 has-[>svg]:px-1"
                />
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
