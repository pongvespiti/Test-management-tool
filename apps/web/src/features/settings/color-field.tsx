'use client';

import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n';
import { useId } from 'react';

/** A colour with the preset palette next to a free picker. `value` is `#RRGGBB`. */
export function ColorField({
  label,
  value,
  presets,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  presets: readonly string[];
  disabled?: boolean;
  onChange: (color: string) => void;
}) {
  const t = useT();
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex flex-wrap items-center gap-1">
        <input
          id={id}
          type="color"
          value={value}
          disabled={disabled}
          className="size-7 cursor-pointer rounded border bg-transparent p-0.5 disabled:cursor-not-allowed"
          onChange={(e) => onChange(e.currentTarget.value.toUpperCase())}
        />
        {presets.map((p) => (
          <button
            key={p}
            type="button"
            disabled={disabled}
            aria-label={t('{label}: use {p}', { label, p })}
            aria-pressed={p.toLowerCase() === value.toLowerCase()}
            className={cn(
              'size-4 rounded-full border border-black/10 disabled:cursor-not-allowed',
              p.toLowerCase() === value.toLowerCase() && 'ring-2 ring-primary ring-offset-1',
            )}
            style={{ backgroundColor: p }}
            onClick={() => onChange(p)}
          />
        ))}
      </div>
    </div>
  );
}
