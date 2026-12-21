'use client';

import type { ValueSuggestion } from '@tmt/shared';
import { useId, useRef, useState } from 'react';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n';

/** The options shown under the input: library values matching the text, then "Use … (typed)". */
function optionsFor(suggestions: ValueSuggestion[], text: string) {
  const q = text.trim().toLowerCase();
  const matches = suggestions.filter((s) => !q || s.value.toLowerCase().includes(q));
  const exact = suggestions.some((s) => s.value.toLowerCase() === q);
  return { matches, typed: q && !exact ? text.trim() : null };
}

/**
 * A grid cell input that suggests values from the library (with where each sits and what hangs
 * under it) and always offers to keep what was typed. Arrow keys move, Enter picks, Esc closes.
 */
export function SuggestInput({
  value,
  suggestions,
  onChange,
  'aria-label': ariaLabel,
  maxLength,
  className,
}: {
  value: string;
  suggestions: ValueSuggestion[];
  onChange: (value: string) => void;
  'aria-label': string;
  maxLength: number;
  className?: string;
}) {
  const t = useT();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { matches, typed } = optionsFor(suggestions, value);
  const count = matches.length + (typed ? 1 : 0);
  const shown = open && suggestions.length > 0 && count > 0;
  const parents = [...new Set(matches.map((m) => m.parent))];
  const caption =
    parents.length === 1 && parents[0] ? `From library · ${parents[0]}` : 'From library';
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };
  const entry = (i: number) => (i < matches.length ? matches[i]!.value : typed!);
  return (
    <Popover open={shown}>
      <PopoverAnchor asChild>
        <input
          ref={input}
          aria-label={ariaLabel}
          role="combobox"
          aria-expanded={shown}
          aria-controls={shown ? id : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          maxLength={maxLength}
          value={value}
          className={className}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(e) => {
            onChange(e.currentTarget.value);
            setOpen(true);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (!shown) {
              if (e.key === 'ArrowDown' && suggestions.length > 0) setOpen(true);
              return;
            }
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, count - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              pick(entry(Math.min(active, count - 1)));
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
            }
          }}
        />
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="w-72 p-1"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          if (e.target === input.current) e.preventDefault();
        }}
      >
        <ul
          id={id}
          role="listbox"
          aria-label={t('{ariaLabel} suggestions', { ariaLabel })}
          className="text-xs"
        >
          {matches.length > 0 && (
            <li role="presentation" className="px-2 py-1 text-[11px] text-muted-foreground">
              {caption}
            </li>
          )}
          {matches.map((m, i) => (
            <li
              key={m.value}
              role="option"
              aria-selected={active === i}
              className={cn('cursor-pointer rounded px-2 py-1.5', active === i && 'bg-accent')}
              // mousedown, not click: the input would lose focus (and close this) first.
              onMouseDown={(e) => {
                e.preventDefault();
                pick(m.value);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="font-semibold">{m.value}</span>
              {m.detail && <span className="text-muted-foreground"> · {m.detail}</span>}
            </li>
          ))}
          {typed && (
            <li
              role="option"
              aria-selected={active === matches.length}
              className={cn(
                'cursor-pointer rounded px-2 py-1.5 text-muted-foreground',
                active === matches.length && 'bg-accent',
              )}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(typed);
              }}
              onMouseEnter={() => setActive(matches.length)}
            >
              {t('Use “')}
              {typed}
              {t('” (typed)')}
            </li>
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
