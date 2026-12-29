'use client';

import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/features/collab/user-avatar';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { canPick, type Load, type PreviewRow } from '../preview';
import { TOUCH } from '../team-grid';

const STRIPES =
  'bg-[repeating-linear-gradient(135deg,var(--primary)_0_3px,transparent_3px_6px)] bg-primary/25';

/** "12 → 50" in cases left, the overdue before and after, and the bar (solid now, striped added). */
function BeforeAfter({ before, after, most }: { before: Load; after: Load; most: number }) {
  const t = useT();
  const kept = Math.min(before.left, after.left);
  const share = (n: number) => `${(n / Math.max(most, 1)) * 100}%`;
  return (
    <span className="flex min-w-0 flex-col gap-0.5 tabular-nums">
      <span>
        {formatNumber(before.left)} → <b>{formatNumber(after.left)}</b>
      </span>
      <span aria-hidden className="flex h-1.5 overflow-hidden rounded-full bg-muted">
        <span className="bg-primary" style={{ width: share(kept) }} />
        <span className={STRIPES} style={{ width: share(after.left - kept) }} />
      </span>
      {(before.overdue > 0 || after.overdue > 0) && (
        <span className="text-[12px] text-destructive">
          {t('Overdue {before} → {after}', {
            before: formatNumber(before.overdue),
            after: formatNumber(after.overdue),
          })}
        </span>
      )}
    </span>
  );
}

/** One person to give the ticked runs to. */
export function PersonChoice({
  row,
  most,
  active,
  disabled,
  onPoint,
  onAssign,
}: {
  row: PreviewRow;
  most: number;
  /** The one Enter takes: it follows the pointer and the arrows, it recommends nobody. */
  active: boolean;
  disabled: boolean;
  onPoint: () => void;
  onAssign: () => void;
}) {
  const t = useT();
  const pickable = canPick(row);
  // Somebody who has some of the ticked runs loses them, unless they are chosen: then they get the rest.
  const after = row.held > 0 && !(active && pickable) ? row.loses : row.gets;
  const name = row.user.displayName;
  return (
    <li
      aria-label={name}
      onPointerEnter={pickable ? onPoint : undefined}
      className={cn(
        'grid grid-cols-[minmax(0,1fr)_96px_auto] items-center gap-2 px-3 py-2',
        active && pickable && 'bg-accent',
      )}
    >
      <span className="flex min-w-0 items-center gap-1.5">
        <UserAvatar user={row.user} size={24} />
        <span className="min-w-0 break-words font-medium">{name}</span>
        {row.extra > 0 && (
          <span className="text-[11px] text-muted-foreground">+{formatNumber(row.extra)}</span>
        )}
      </span>
      <BeforeAfter before={row.before} after={after} most={most} />
      {pickable ? (
        <Button
          size="sm"
          variant={active ? 'default' : 'outline'}
          className={TOUCH}
          disabled={disabled}
          aria-label={t('Assign to {name}', { name })}
          onFocus={onPoint}
          onClick={onAssign}
        >
          {t('Assign')}
        </Button>
      ) : (
        <span className="text-[12px] text-muted-foreground">
          {row.hasAll ? t('Has them') : t('Cannot be given runs')}
        </span>
      )}
    </li>
  );
}
