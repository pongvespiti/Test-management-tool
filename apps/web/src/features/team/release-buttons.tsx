'use client';

import type { TeamReleaseChoice, TeamTopicsDTO } from '@tmt/shared';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { activeRuns } from './team-model';
import { TOUCH } from './team-grid';

interface Choice {
  value: TeamReleaseChoice;
  label: string;
  runs?: number;
}

const pressed = (on: boolean) =>
  cn('h-8 rounded-lg px-3 text-[13px]', TOUCH, on && 'bg-card font-semibold shadow-sm');

/** Which releases the page shows: one button per release being tested, the others in a menu. */
export function ReleaseButtons({
  data,
  current,
  onPick,
}: {
  data: TeamTopicsDTO;
  current: TeamReleaseChoice;
  onPick: (choice: TeamReleaseChoice) => void;
}) {
  const t = useT();
  const active = data.releases.filter((r) => r.status === 'active');
  const all = data.releases.reduce((sum, r) => sum + r.runs, data.runsWithoutRelease);
  const main: Choice[] = [
    ...(active.length > 0
      ? [{ value: 'active' as const, label: t('All being tested'), runs: activeRuns(data) }]
      : []),
    ...active.map((r) => ({ value: r.id, label: r.name, runs: r.runs })),
    { value: 'none', label: t('No release'), runs: data.runsWithoutRelease },
  ];
  const others: Choice[] = [
    ...data.releases
      .filter((r) => r.status !== 'active')
      .map((r) => ({ value: r.id, label: r.name, runs: r.runs })),
    { value: 'all', label: t('All releases'), runs: all },
  ];
  const other = others.find((c) => c.value === current);
  return (
    <div
      role="group"
      aria-label={t('Release')}
      className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-muted p-1 [&>*]:flex-none"
    >
      {main.map((c) => (
        <Button
          key={c.value}
          variant="ghost"
          size="sm"
          aria-pressed={c.value === current}
          className={pressed(c.value === current)}
          onClick={() => onPick(c.value)}
        >
          {c.label}
          <span className="text-muted-foreground tabular-nums">{formatNumber(c.runs!)}</span>
        </Button>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className={pressed(other !== undefined)}>
            {other ? other.label : t('Other releases')}
            <ChevronDown aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuRadioGroup
            value={String(current)}
            onValueChange={(v) => onPick(v === 'all' ? 'all' : Number(v))}
          >
            {others.map((c) => (
              <DropdownMenuRadioItem key={c.value} value={String(c.value)}>
                {c.label}
                <span className="ml-auto pl-3 text-muted-foreground tabular-nums">
                  {formatNumber(c.runs!)}
                </span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
