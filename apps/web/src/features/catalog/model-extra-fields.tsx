'use client';

import { useFormContext } from 'react-hook-form';
import { SegmentedControl } from '@/components/common/list-controls';
import { FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';
import { CATALOG_FITMENT_LABELS } from '@/lib/labels';
import { useOptions } from '@/services/options';
import { FieldLabel } from '@/components/common/field-label';
import type { ModelFormValues } from './model-form-model';

/** What the workbook also says of a model: built in or option, remote control and manual. */
export function ModelExtraFields() {
  const t = useT();
  const { control } = useFormContext<ModelFormValues>();
  const options = useOptions().data;
  const limits = options?.limits.catalog;
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <FormField
        control={control}
        name="fitment"
        render={({ field }) => (
          <FormItem className="content-start">
            <FieldLabel label="Built in or option" optional />
            <FormControl>
              <SegmentedControl
                aria-label={t('Built in or option')}
                size="default"
                className="w-fit"
                value={field.value}
                onChange={field.onChange}
                disabled={!options}
                options={(options?.values.catalogFitments ?? []).map((value) => ({
                  value,
                  label: CATALOG_FITMENT_LABELS[value],
                }))}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="remoteCode"
        render={({ field }) => (
          <FormItem className="content-start">
            <FieldLabel label="Remote control code" optional />
            <FormControl>
              <Input
                {...field}
                autoComplete="off"
                className="font-mono"
                maxLength={limits?.maxRemoteCode}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="manualUrl"
        render={({ field }) => (
          <FormItem className="sm:col-span-2">
            <FieldLabel label="Manual link" optional />
            <FormControl>
              <Input
                {...field}
                type="url"
                autoComplete="off"
                placeholder="https://"
                maxLength={limits?.maxManualUrl}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
