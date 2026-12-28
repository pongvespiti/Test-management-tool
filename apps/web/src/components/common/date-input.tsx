'use client';

import { addYears, format, isValid, max as latest, parseISO } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import { useState, type ComponentProps, type Ref } from 'react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { dateFnsLocale } from '@/lib/date-format';
import { formatDate } from '@/lib/format';
import { useLocale, useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useDateYearsAhead } from '@/services/options';
import { ClearButton } from './clear-button';

/** `YYYY-MM-DD` ↔ Date (local calendar day, no time zone shift). */
export function parseDateOnly(value: string | null | undefined): Date | undefined {
  if (!value) return undefined;
  const d = parseISO(value);
  return isValid(d) ? d : undefined;
}

export function toDateOnly(date: Date | undefined): string | null {
  return date ? format(date, 'yyyy-MM-dd') : null;
}

interface DateInputProps {
  /** `YYYY-MM-DD` or null. */
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  placeholder?: string;
  clearable?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  /** Shows the chosen day (default `Oct 21, 2026`). */
  formatValue?: (value: string) => string;
  /** First and last day that can be chosen, `YYYY-MM-DD`; also the range of the year list. */
  min?: string;
  max?: string;
  /** The button that opens the calendar, so that a form can focus the field (`field.ref`). */
  ref?: Ref<HTMLButtonElement>;
}

/**
 * Date picker field (popover calendar) that reads and writes `YYYY-MM-DD` strings. The calendar is
 * in the language of the app.
 */
export function DateInput({
  value,
  onChange,
  placeholder = 'Pick a date',
  clearable = true,
  disabled,
  id,
  className,
  formatValue = formatDate,
  min,
  max,
  ref,
  ...aria
}: DateInputProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const selected = parseDateOnly(value);
  const first = parseDateOnly(min);
  const last = parseDateOnly(max);

  return (
    <div className={cn('relative', className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            ref={ref}
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            className={cn(
              'w-full justify-start font-normal',
              !selected && 'text-muted-foreground',
              clearable && selected && 'pr-9',
            )}
            {...aria}
          >
            <CalendarDays className="text-muted-foreground" />
            {selected && value ? formatValue(value) : t(placeholder)}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <DateCalendar
            selected={selected}
            first={first}
            last={last}
            onSelect={(date) => {
              onChange(toDateOnly(date));
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
      {clearable && selected && !disabled && (
        <ClearButton
          label={t('Clear date')}
          onClick={() => onChange(null)}
          className="absolute top-1/2 right-1.5 -translate-y-1/2"
        />
      )}
    </div>
  );
}

/**
 * The calendar of an open field. Without a last day it ends as many years ahead as the server says;
 * until that is known (or when it cannot be read) there is no year list, and the arrows go on
 * without an end, so every day can still be reached.
 */
function DateCalendar({
  selected,
  first,
  last,
  onSelect,
}: {
  selected: Date | undefined;
  first: Date | undefined;
  last: Date | undefined;
  onSelect: (date: Date | undefined) => void;
}) {
  const { locale } = useLocale();
  const yearsAhead = useDateYearsAhead();
  const [today] = useState(() => new Date());
  const farthest =
    yearsAhead === undefined
      ? undefined
      : latest([addYears(today, yearsAhead), ...(selected ? [selected] : [])]);
  const end = last ?? farthest;
  const caption: ComponentProps<typeof Calendar>['captionLayout'] = end ? 'dropdown' : 'label';
  return (
    <Calendar
      mode="single"
      selected={selected}
      defaultMonth={selected ?? last}
      startMonth={first}
      endMonth={end}
      disabled={[...(first ? [{ before: first }] : []), ...(last ? [{ after: last }] : [])]}
      captionLayout={caption}
      locale={dateFnsLocale(locale)}
      onSelect={onSelect}
    />
  );
}
