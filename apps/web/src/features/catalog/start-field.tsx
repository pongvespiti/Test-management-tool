'use client';

import { useFormContext, useWatch } from 'react-hook-form';
import { DateInput } from '@/components/common/date-input';
import { Checkbox } from '@/components/ui/checkbox';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import { useT } from '@/lib/i18n';
import { FieldLabel } from '@/components/common/field-label';
import { IDS_ERROR_FIELD, type SetFormValues, type StartRange } from './set-form-model';

/** The day from which the class uses the set; `allowUnknown` adds "Start not known". */
export function StartField({
  label,
  range,
  allowUnknown,
  help,
}: {
  /** English text. */
  label: string;
  range: StartRange;
  allowUnknown: boolean;
  /** Already translated. */
  help?: string;
}) {
  const t = useT();
  const { control, setValue, clearErrors, getFieldState, trigger } =
    useFormContext<SetFormValues>();
  const unknown = useWatch({ control, name: 'startUnknown' }) && allowUnknown;
  return (
    <FormField
      control={control}
      name="start"
      rules={{ deps: IDS_ERROR_FIELD }}
      render={({ field }) => (
        <FormItem>
          <FieldLabel label={label} required />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <FormControl>
              <DateInput
                className="w-56"
                value={unknown ? null : field.value}
                onChange={(day) => {
                  setValue('startUnknown', false);
                  field.onChange(day);
                }}
                clearable={false}
                disabled={unknown}
                placeholder={unknown ? 'Start not known' : undefined}
                min={range.min}
                max={range.max}
              />
            </FormControl>
            {allowUnknown && (
              <label className="flex min-h-6 cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={unknown}
                  onCheckedChange={(checked) => {
                    setValue('startUnknown', checked === true, { shouldDirty: true });
                    clearErrors('start');
                    // `setValue` does not run the `deps` of the field.
                    if (getFieldState(IDS_ERROR_FIELD).invalid) void trigger(IDS_ERROR_FIELD);
                  }}
                />
                {t('Start not known')}
              </label>
            )}
          </div>
          {help && <FormDescription>{help}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
