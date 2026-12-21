'use client';

import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { joinPhrase } from '@/lib/format';
import { useT } from '@/lib/i18n';

export interface GroupingChoice<T extends string> {
  value: T;
  /** English text (translated here). */
  label: string;
}

/** "View options · Group by …" button of a list card; the menu picks one grouping. */
export function GroupByMenu<T extends string>({
  choices,
  value,
  onChange,
}: {
  choices: readonly GroupingChoice<T>[];
  value: T;
  onChange?: (value: T) => void;
}) {
  const t = useT();
  const current = choices.find((g) => g.value === value) ?? choices[0];
  const grouping = joinPhrase(t('Group by'), current ? t(current.label) : '');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-8 text-[13px]"
          aria-label={`${t('View options')} · ${grouping}`}
        >
          <SlidersHorizontal />
          {/* On a narrower screen only "Group by …" stays so the button fits on the bar's row. */}
          <span className="max-[1359px]:hidden">{t('View options')} · </span>
          {grouping}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>{t('Group by')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={current?.value}
          onValueChange={(v) => {
            const picked = choices.find((g) => g.value === v);
            if (picked) onChange?.(picked.value);
          }}
        >
          {choices.map((g) => (
            <DropdownMenuRadioItem key={g.value} value={g.value}>
              {t(g.label)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
