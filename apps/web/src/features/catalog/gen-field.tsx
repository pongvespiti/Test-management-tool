'use client';

import { catalogGenChoices } from '@tmt/shared';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { useT } from '@/lib/i18n';
import { useCatalogModels } from '@/services/catalog';
import { useOptions } from '@/services/options';
import { AddValue } from './add-value';
import { FieldLabel } from '@/components/common/field-label';
import type { ModelFormValues } from './model-form-model';

/** Gen as a list of the values already used; a new one can be typed. */
export function GenField() {
  const t = useT();
  const { control } = useFormContext<ModelFormValues>();
  const maxGen = useOptions().data?.limits.catalog.maxGen;
  const used = catalogGenChoices(useCatalogModels().data ?? []);
  const [added, setAdded] = useState<string[]>([]);
  return (
    <FormField
      control={control}
      name="gen"
      render={({ field }) => {
        const choices = [...new Set([...used, ...added, ...(field.value ? [field.value] : [])])];
        const add = (text: string) => {
          const gen = text.trim();
          if (!gen) return 'Required';
          if (maxGen !== undefined && gen.length > maxGen)
            return `Use at most ${maxGen} characters`;
          // "gen 4" is the "Gen 4" of the list, not a second one.
          const known = choices.find((c) => c.toLowerCase() === gen.toLowerCase());
          if (!known) setAdded((list) => [...list, gen]);
          field.onChange(known ?? gen);
          return null;
        };
        return (
          <FormItem className="content-start">
            <FieldLabel label="Gen" required />
            <FormControl>
              <ComboboxSelect
                aria-label={t('Gen')}
                options={choices.map((g) => ({ value: g, label: g }))}
                value={field.value || null}
                onChange={(gen) => field.onChange(gen ?? '')}
                searchable={false}
                disabled={choices.length === 0}
                placeholder={choices.length === 0 ? t('No gens yet') : t('Choose a gen')}
              />
            </FormControl>
            <FormMessage />
            <div>
              <AddValue
                label="Add gen"
                fieldLabel="New gen"
                onAdd={add}
                buttonClassName="-ml-2 px-2"
              />
            </div>
          </FormItem>
        );
      }}
    />
  );
}
