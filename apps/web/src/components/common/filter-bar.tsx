'use client';

import { ChevronLeft, Plus, Search } from 'lucide-react';
import { useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useT } from '@/lib/i18n';
import { ClearButton } from './clear-button';

/** One filter of a list: the text of its chip and the menu that sets it. */
export interface FilterField {
  id: string;
  /** Name of the filter (English; translated here), e.g. "Plan". */
  label: string;
  /** What the chip shows after "Name:"; `null` when the filter is not set. */
  chip: string | null;
  onRemove: () => void;
  /** The value menu (`ValueMenu`, `DateRangeMenu` …) opened from "+ Filter" or the chip. A
   * function gets `close`, for a menu that is done after one step. */
  menu: ReactNode | ((close: () => void) => ReactNode);
}

const menuOf = ({ menu }: FilterField, close: () => void) =>
  typeof menu === 'function' ? menu(close) : menu;

/**
 * One-line filter bar of a list (design boards 1B/2A): the search box, a chip `Name: value ×` per
 * filter in use (the rest fold into a dashed "+N more" that lists them, each removable), "+ Filter"
 * (pick what to filter by, then its values), "Clear all", and the View menu at the right.
 * `quick` (quick views, `QuickViews`) sits right after the search box.
 * `below` is the line under the bar (count, grouping controls).
 */
export function FilterBar({
  search,
  quick,
  filters,
  onClearAll,
  view,
  below,
  maxChips = 2,
  addable = true,
}: {
  search: ReactNode;
  quick?: ReactNode;
  filters: readonly FilterField[];
  onClearAll: () => void;
  view?: ReactNode;
  below?: ReactNode;
  /** Chips shown before the rest fold into "+N more". */
  maxChips?: number;
  /**
   * false = no "+ Filter" button: the filters can only be set from outside (a link), their chips
   * still show and can be removed.
   */
  addable?: boolean;
}) {
  const t = useT();
  const active = filters.filter((f) => f.chip !== null);
  const shown = active.slice(0, maxChips);
  const folded = active.slice(maxChips);
  const addButton = useRef<HTMLButtonElement>(null);

  return (
    <div className="flex flex-col gap-3 px-4 pt-3.5 pb-3">
      <div className="flex flex-wrap items-center gap-2">
        {search}
        {quick}
        {shown.map((f) => (
          <FilterChip key={f.id} field={f} onGone={() => addButton.current?.focus()} />
        ))}
        {folded.length > 0 && <MoreFilters fields={folded} />}
        {addable && <AddFilter fields={filters} buttonRef={addButton} />}
        {active.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            className="h-8 px-2 text-[13px] text-primary hover:bg-accent"
            onClick={onClearAll}
          >
            {t('Clear all')}
          </Button>
        )}
        <span className="flex-1" />
        {view}
      </div>
      {below}
    </div>
  );
}

/**
 * `Plan: 26TR-…  ×`; the text opens the filter's own menu. `onGone` runs when the chip leaves while
 * it or its menu has the focus, which would otherwise be lost.
 */
function FilterChip({ field, onGone }: { field: FilterField; onGone: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const chip = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const gone = useRef(onGone);
  useLayoutEffect(() => {
    gone.current = onGone;
  });
  useLayoutEffect(
    () => () => {
      const focused = document.activeElement;
      if (chip.current?.contains(focused) || menu.current?.contains(focused)) gone.current();
    },
    [],
  );
  return (
    <span
      ref={chip}
      className="inline-flex h-8 items-center rounded-full bg-accent pr-1 text-[13px] text-accent-foreground"
    >
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="max-w-[260px] truncate rounded-full py-1 pr-1 pl-2.5 font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t('Change filter {name}', { name: t(field.label) })}
          >
            {t(field.label)}: <b className="font-semibold">{field.chip}</b>
          </button>
        </PopoverTrigger>
        <PopoverContent ref={menu} align="start" className="w-72 p-0">
          {menuOf(field, () => setOpen(false))}
        </PopoverContent>
      </Popover>
      <ClearButton
        label={t('Remove filter {name}', { name: t(field.label) })}
        className="size-[22px] text-accent-foreground hover:bg-[#d9e1ff]"
        onClick={field.onRemove}
      />
    </span>
  );
}

/** Dashed "+N more": the filters in use that did not fit on the line, each removable. */
function MoreFilters({ fields }: { fields: readonly FilterField[] }) {
  const t = useT();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 border-dashed text-[13px]"
          aria-label={t('{n} more filters: {names}', {
            n: fields.length,
            names: fields.map((f) => t(f.label)).join(', '),
          })}
        >
          {t('+{n} more', { n: fields.length })}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        <p className="px-3.5 pt-3 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
          {t('Also filtering by')}
        </p>
        <ul className="pb-2">
          {fields.map((f) => (
            <li key={f.id} className="flex items-center gap-2 px-3.5 py-1.5 text-[13px]">
              <span className="min-w-0 flex-1 truncate">
                {t(f.label)}: <b className="font-semibold">{f.chip}</b>
              </span>
              <ClearButton
                label={t('Remove filter {name}', { name: t(f.label) })}
                onClick={f.onRemove}
              />
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

/** "+ Filter": a searchable list of what can be filtered by, then that filter's value menu. */
function AddFilter({
  fields,
  buttonRef,
}: {
  fields: readonly FilterField[];
  buttonRef: Ref<HTMLButtonElement>;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [term, setTerm] = useState('');
  const field = fields.find((f) => f.id === picked);
  const wanted = term.trim().toLowerCase();
  const listed = fields.filter((f) => !wanted || t(f.label).toLowerCase().includes(wanted));
  const change = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setPicked(null);
      setTerm('');
    }
  };

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger asChild>
        <Button ref={buttonRef} variant="outline" size="sm" className="h-8 text-[13px]">
          <Plus />
          {t('Filter')}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        {field ? (
          <>
            <button
              type="button"
              className="flex w-full items-center gap-1 border-b px-2.5 py-2 text-left text-[13px] font-semibold hover:bg-muted"
              onClick={() => setPicked(null)}
            >
              <ChevronLeft className="size-4" />
              {t(field.label)}
            </button>
            {menuOf(field, () => change(false))}
          </>
        ) : (
          <>
            <label className="m-2.5 flex h-[34px] items-center gap-2 rounded-lg border px-2.5 text-[13px]">
              <Search className="size-3.5 text-muted-foreground" />
              <input
                aria-label={t('Filter by…')}
                placeholder={t('Filter by…')}
                className="min-w-0 flex-1 bg-transparent outline-none"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
              />
            </label>
            <ul role="menu" aria-label={t('Filter by…')} className="pb-1.5">
              {listed.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    role="menuitem"
                    className="flex w-full items-center px-3.5 py-2 text-left text-[13px] hover:bg-muted"
                    onClick={() => setPicked(f.id)}
                  >
                    {t(f.label)}
                    {f.chip !== null && (
                      <span className="ml-auto text-xs text-muted-foreground">{t('in use')}</span>
                    )}
                  </button>
                </li>
              ))}
              {listed.length === 0 && (
                <li className="px-3.5 py-2 text-[13px] text-muted-foreground">{t('No match')}</li>
              )}
            </ul>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
