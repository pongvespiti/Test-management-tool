'use client';

import type { Control, FieldPath, FieldValues } from 'react-hook-form';
import { FieldLabel } from '@/components/common/field-label';
import { FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';

/** One name of a record of Manage lists; one that is not required says "(optional)". */
export function NameField<V extends FieldValues>({
  control,
  name,
  label,
  required = false,
  autoFocus,
  max,
}: {
  control: Control<V>;
  name: FieldPath<V>;
  /** English text. */
  label: string;
  required?: boolean;
  autoFocus?: boolean;
  max?: number;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="content-start">
          <FieldLabel label={label} required={required} optional={!required} />
          <FormControl>
            <Input
              {...field}
              autoFocus={autoFocus}
              autoComplete="off"
              maxLength={max}
              className="bg-card"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
