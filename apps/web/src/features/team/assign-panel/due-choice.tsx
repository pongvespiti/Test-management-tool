'use client';

import { DateInput } from '@/components/common/date-input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useT } from '@/lib/i18n';
import type { DueChoice } from '../preview';
import { TOUCH } from '../team-grid';

/** Keep the due date, set one for every ticked run, or clear it; and change only the date. */
export function DueField({
  value,
  today,
  disabled,
  onChange,
  onOnlyDate,
}: {
  value: DueChoice;
  today: string;
  disabled: boolean;
  onChange: (due: DueChoice) => void;
  onOnlyDate: () => void;
}) {
  const t = useT();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="assign-due" className="text-muted-foreground">
          {t('Due date')}
        </label>
        <Select
          value={value.mode}
          onValueChange={(mode) =>
            onChange(mode === 'date' ? { mode, date: today } : { mode: mode as 'keep' | 'clear' })
          }
        >
          <SelectTrigger id="assign-due" size="sm" className={`w-[150px] bg-card ${TOUCH}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="keep">{t('Keep|due')}</SelectItem>
            <SelectItem value="date">{t('Set a date')}</SelectItem>
            <SelectItem value="clear">{t('No due date')}</SelectItem>
          </SelectContent>
        </Select>
        {value.mode === 'date' && (
          <DateInput
            aria-invalid={false}
            value={value.date}
            clearable={false}
            onChange={(date) => date && onChange({ mode: 'date', date })}
          />
        )}
      </div>
      {value.mode !== 'keep' && (
        <Button
          variant="outline"
          size="sm"
          className={`w-fit ${TOUCH}`}
          disabled={disabled}
          onClick={onOnlyDate}
        >
          {t('Set only the date')}
        </Button>
      )}
    </div>
  );
}
