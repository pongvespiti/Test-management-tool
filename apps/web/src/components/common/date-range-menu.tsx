'use client';

import { subDays } from 'date-fns';
import { useId } from 'react';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { DateInput, toDateOnly } from './date-input';

export interface DateRange {
  from: string | null;
  to: string | null;
}

/** A named range offered at the top of the menu (e.g. the release in progress). */
export interface DatePreset {
  /** English key, translated here; `values` fill its `{placeholders}`. */
  label: string;
  values?: Record<string, string>;
  range: DateRange;
}

/** Today and the last 7 days as `YYYY-MM-DD`, in the browser's calendar. */
export function standardPresets(now: Date = new Date()): DatePreset[] {
  const today = toDateOnly(now)!;
  return [
    { label: 'Today', range: { from: today, to: today } },
    { label: 'Last 7 days', range: { from: toDateOnly(subDays(now, 6))!, to: today } },
  ];
}

/**
 * Date range menu (design board 1C): presets, then a custom range with a From and a To date.
 * Preset labels are English keys (translated here).
 */
export function DateRangeMenu({
  value,
  onChange,
  presets,
}: {
  value: DateRange;
  onChange: (range: DateRange) => void;
  presets: readonly DatePreset[];
}) {
  const t = useT();
  const id = useId();
  const isPreset = (p: DatePreset) => p.range.from === value.from && p.range.to === value.to;
  return (
    <div className="flex flex-col py-1">
      <ul role="group" aria-label={t('Date range')}>
        {presets.map((p) => (
          <li key={p.label}>
            <button
              type="button"
              aria-pressed={isPreset(p)}
              className={cn(
                'flex w-full items-center px-3.5 py-2 text-left text-[13px] hover:bg-muted',
                isPreset(p) && 'font-semibold text-primary',
              )}
              onClick={() => onChange(p.range)}
            >
              {t(p.label, p.values)}
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-1 flex flex-col gap-2 border-t px-3.5 py-3">
        <p className="text-xs font-semibold text-muted-foreground">{t('Custom range')}</p>
        <label htmlFor={`${id}-from`} className="sr-only">
          {t('From date')}
        </label>
        <DateInput
          id={`${id}-from`}
          clearable
          placeholder={t('From date')}
          value={value.from}
          onChange={(from) => onChange({ ...value, from })}
        />
        <label htmlFor={`${id}-to`} className="sr-only">
          {t('To date')}
        </label>
        <DateInput
          id={`${id}-to`}
          clearable
          placeholder={t('To date')}
          value={value.to}
          onChange={(to) => onChange({ ...value, to })}
        />
      </div>
    </div>
  );
}
