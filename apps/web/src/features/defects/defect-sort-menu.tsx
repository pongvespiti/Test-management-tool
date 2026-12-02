'use client';

import type { DefectSort } from '@tmt/shared';
import { ArrowDownUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useT } from '@/lib/i18n';
import { DEFECT_SORT_LABELS } from '@/lib/labels';

/**
 * "Sort by Updated ▾" of the defects list. `choices` come from the server (the first is the
 * default); the pick is kept in the URL by the page.
 */
export function DefectSortMenu({
  choices,
  value,
  onChange,
}: {
  choices: readonly DefectSort[];
  /** The sort in use; null = the default (the first choice). */
  value: DefectSort | null;
  onChange: (sort: DefectSort | null) => void;
}) {
  const t = useT();
  const current = value ?? choices[0];
  if (!current) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 text-xs">
          <ArrowDownUp />
          {t('Sort by {name}', { name: DEFECT_SORT_LABELS[current] })}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={current}
          onValueChange={(v) => {
            const next = choices.find((c) => c === v);
            if (next) onChange(next === choices[0] ? null : next);
          }}
        >
          {choices.map((c) => (
            <DropdownMenuRadioItem key={c} value={c}>
              {DEFECT_SORT_LABELS[c]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
