'use client';

import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '../collab/user-avatar';
import type { HolderChip } from './defect-holders-model';

/**
 * "Who holds them": one chip per assignee of the defects in the list (Unassigned included);
 * a click filters the list by that person, a second click clears it.
 */
export function DefectHolders({
  chips,
  picked,
  onPick,
}: {
  chips: readonly HolderChip[];
  /** The one assignee the list is filtered by, if any. */
  picked: HolderChip['value'] | null;
  onPick: (value: HolderChip['value'] | null) => void;
}) {
  const t = useT();
  if (chips.length === 0) return null;
  return (
    <div
      role="group"
      aria-label={t('Who holds them')}
      className="-mx-4 flex flex-wrap items-center gap-2 border-y px-4 py-2.5"
    >
      <span className="text-[13px] text-muted-foreground">{t('Who holds them:')}</span>
      {chips.map((chip) => {
        const on = chip.value === picked;
        const name = chip.user ? chip.user.displayName : t('Unassigned|holder');
        return (
          <Button
            key={chip.value}
            variant="outline"
            size="sm"
            aria-pressed={on}
            onClick={() => onPick(on ? null : chip.value)}
            className={cn(
              'h-8 gap-1.5 rounded-full pr-3 pl-1 text-[13px] font-normal',
              on && 'border-transparent bg-accent text-accent-foreground hover:bg-accent',
            )}
          >
            {chip.user ? (
              <UserAvatar user={chip.user} size={22} />
            ) : (
              <span
                aria-hidden
                className="inline-flex size-[22px] items-center justify-center rounded-full bg-muted text-[11px] font-bold text-muted-foreground"
              >
                –
              </span>
            )}
            {name}
            <span className="font-semibold tabular-nums">{formatNumber(chip.count)}</span>
          </Button>
        );
      })}
      <span className="text-xs text-muted-foreground">{t('click a name to filter')}</span>
    </div>
  );
}
