'use client';

import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';

/** The optional reason of a change of server values. */
export function ReasonField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const id = useId();
  const max = useOptions().data?.limits.catalog.maxReason;
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="gap-1">
        {t('Reason')}
        <span className="font-normal text-muted-foreground">{t('(optional)')}</span>
      </Label>
      <Input
        id={id}
        autoComplete="off"
        maxLength={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
