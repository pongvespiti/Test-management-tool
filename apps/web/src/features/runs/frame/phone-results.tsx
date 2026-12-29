'use client';

import type { ExecutedStatus } from '@tmt/shared';
import { ChevronUp } from 'lucide-react';
import { ResultButtons } from '@/components/common/result-buttons';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useT } from '@/lib/i18n';
import { RESULT_LABELS } from '@/lib/labels';
import { RESULT_TONES } from '@/lib/status';
import { cn } from '@/lib/utils';

/** The results used every day; the others are behind "Other results". */
const DAILY: readonly ExecutedStatus[] = ['ok', 'ng', 'blocked'];

/** The result buttons of a phone: the three daily ones, and the rest in one menu. */
export function PhoneResults({
  statuses,
  value,
  suggested,
  required,
  onChange,
}: {
  statuses: readonly ExecutedStatus[];
  value: ExecutedStatus | null;
  suggested: ExecutedStatus | null;
  required: boolean;
  onChange: (status: ExecutedStatus) => void;
}) {
  const t = useT();
  const others = statuses.filter((s) => !DAILY.includes(s));
  // A chosen or suggested result behind the menu is named on its button.
  const chosen = others.find((s) => s === value);
  const offered = chosen ? undefined : others.find((s) => s === suggested);
  const named = chosen ?? offered;
  return (
    <div className="grid grid-cols-4 items-stretch gap-1.5 [&_[role=group]]:col-span-3 [&_[role=group]]:grid [&_[role=group]]:grid-cols-3 [&_[role=group]]:gap-1.5 [&_kbd]:hidden">
      <ResultButtons
        variant="bar"
        value={value}
        onChange={onChange}
        suggested={suggested}
        required={required}
        statuses={DAILY}
      />
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            aria-pressed={!!chosen}
            className={cn(
              'h-auto min-w-0 px-1 text-[13px] whitespace-normal',
              offered && 'ring-2 ring-primary ring-offset-2',
              required && 'ring-2 ring-warning ring-offset-1',
            )}
            style={
              chosen ? { background: RESULT_TONES[chosen].solid, color: '#FFFFFF' } : undefined
            }
          >
            {named ? RESULT_LABELS[named] : t('Other results')}
            <ChevronUp />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" side="top">
          {others.map((s) => (
            <DropdownMenuItem key={s} onSelect={() => onChange(s)}>
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ background: RESULT_TONES[s].solid }}
              />
              {RESULT_LABELS[s]}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
