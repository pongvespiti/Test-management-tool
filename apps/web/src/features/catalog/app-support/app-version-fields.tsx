'use client';

import { useFormContext } from 'react-hook-form';
import { DateInput } from '@/components/common/date-input';
import { FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';
import { FieldLabel } from '@/components/common/field-label';

type FieldProps = {
  name: string;
  /** English text. */
  label: string;
  required?: boolean;
  /** English text. */
  placeholder?: string;
};

export function VersionTextField({
  name,
  label,
  required = false,
  optional = !required,
  placeholder,
  maxLength,
  autoFocus,
}: FieldProps & { optional?: boolean; maxLength?: number; autoFocus?: boolean }) {
  const t = useT();
  return (
    <FormField
      control={useFormContext().control}
      name={name}
      render={({ field }) => (
        <FormItem className="content-start">
          <FieldLabel label={label} required={required} optional={optional} />
          <FormControl>
            <Input
              {...field}
              required={required}
              autoFocus={autoFocus}
              autoComplete="off"
              maxLength={maxLength}
              placeholder={placeholder && t(placeholder)}
              className="bg-card"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function VersionDateField({
  name,
  label,
  required = false,
  placeholder,
  min,
  max,
}: FieldProps & { min?: string; max?: string }) {
  return (
    <FormField
      control={useFormContext().control}
      name={name}
      render={({ field }) => (
        <FormItem className="content-start">
          <FieldLabel label={label} required={required} optional={!required} />
          <FormControl>
            <DateInput
              ref={field.ref}
              value={field.value as string | null}
              onChange={field.onChange}
              clearable={!required}
              placeholder={placeholder}
              min={min}
              max={max}
              className="[&>button:first-child]:bg-card"
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
