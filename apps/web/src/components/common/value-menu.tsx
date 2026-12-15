'use client';

import { Search } from 'lucide-react';
import { useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { useT } from '@/lib/i18n';

export interface ValueOption {
  value: string;
  /** Text shown (already translated by the caller when needed). */
  label: string;
  /** Rows that match this value with the other filters; hidden when unknown. */
  count?: number;
}

/**
 * Value menu of one filter (design board 1B, menu 2): tick one or more values, each with the
 * number of rows it matches; a search box once the list is long; "N selected · Clear" at the foot.
 * `single` keeps one value at a time (ticking another replaces it).
 */
export function ValueMenu({
  name,
  options,
  selected,
  onChange,
  single = false,
  searchFrom = 7,
}: {
  /** Name of the filter (English key), used in the search box and the list label. */
  name: string;
  options: readonly ValueOption[];
  selected: readonly string[];
  onChange: (values: string[]) => void;
  single?: boolean;
  /** Show the search box from this many values on. */
  searchFrom?: number;
}) {
  const t = useT();
  const [term, setTerm] = useState('');
  const wanted = term.trim().toLowerCase();
  const listed = options.filter((o) => !wanted || o.label.toLowerCase().includes(wanted));
  const chosen = new Set(selected);

  const toggle = (value: string) => {
    if (single) onChange(chosen.has(value) ? [] : [value]);
    else onChange(chosen.has(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  };

  return (
    <div className="flex flex-col">
      {options.length >= searchFrom && (
        <label className="m-2.5 mb-1 flex h-[34px] items-center gap-2 rounded-lg border px-2.5 text-[13px]">
          <Search className="size-3.5 text-muted-foreground" />
          <input
            aria-label={t('Search {name}', { name: t(name).toLowerCase() })}
            placeholder={t('Search {name}…', { name: t(name).toLowerCase() })}
            className="min-w-0 flex-1 bg-transparent outline-none"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
        </label>
      )}
      <ul
        role="group"
        aria-label={t('Filter by {name}', { name: t(name).toLowerCase() })}
        className="max-h-72 overflow-y-auto py-1"
      >
        {listed.map((o) => (
          <li key={o.value}>
            <label className="flex cursor-pointer items-center gap-2.5 px-3.5 py-2 text-[13px] hover:bg-muted">
              <Checkbox checked={chosen.has(o.value)} onCheckedChange={() => toggle(o.value)} />
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              {o.count !== undefined && (
                <span className="text-xs text-muted-foreground tabular-nums">{o.count}</span>
              )}
            </label>
          </li>
        ))}
        {listed.length === 0 && (
          <li className="px-3.5 py-2 text-[13px] text-muted-foreground">{t('No match')}</li>
        )}
      </ul>
      <div className="flex items-center justify-between border-t px-3.5 py-2.5 text-[13px]">
        <span className="text-muted-foreground">{t('{n} selected', { n: selected.length })}</span>
        <button
          type="button"
          className="font-medium text-primary disabled:opacity-40"
          disabled={selected.length === 0}
          onClick={() => onChange([])}
        >
          {t('Clear')}
        </button>
      </div>
    </div>
  );
}

/** Short text of the values in use for a chip: the first one, then ", +N". */
export function chipText(labels: readonly string[]): string | null {
  if (labels.length === 0) return null;
  return labels.length === 1 ? labels[0]! : `${labels[0]}, +${labels.length - 1}`;
}
