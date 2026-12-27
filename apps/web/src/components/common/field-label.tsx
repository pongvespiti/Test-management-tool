'use client';

import { FormLabel } from '@/components/ui/form';
import { useT } from '@/lib/i18n';

/** Visible label of a form field, with the red star of a required one or "(optional)". */
export function FieldLabel({
  label,
  required,
  optional,
}: {
  /** English text. */
  label: string;
  required?: boolean;
  optional?: boolean;
}) {
  const t = useT();
  return (
    <FormLabel className="gap-1">
      {t(label)}
      {required && (
        <span aria-hidden className="text-destructive">
          *
        </span>
      )}
      {optional && <span className="font-normal text-muted-foreground">{t('(optional)')}</span>}
    </FormLabel>
  );
}
