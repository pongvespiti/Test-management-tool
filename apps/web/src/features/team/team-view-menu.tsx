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
import { useT } from '@/lib/i18n';
import { TEAM_GROUPINGS, type TeamGrouping } from './team-model';

/** "View options · Group by Topic › Suite" of the Topics card (Team board). */
export function TeamViewMenu({ grouping }: { grouping: TeamGrouping }) {
  const t = useT();
  const current = TEAM_GROUPINGS.find((g) => g.value === grouping) ?? TEAM_GROUPINGS[0];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 text-[13px]">
          <SlidersHorizontal />
          {t('View options')} · {t('Group by')} {t(current.label)}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>{t('Group by')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={current.value}>
          {TEAM_GROUPINGS.map((g) => (
            <DropdownMenuRadioItem key={g.value} value={g.value}>
              {t(g.label)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
