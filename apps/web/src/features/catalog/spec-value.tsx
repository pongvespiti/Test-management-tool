'use client';

import type { CatalogSpecValue } from '@tmt/shared';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { SPEC_VALUE_TEXTS } from './spec-texts';

const SAYS_NOTHING: readonly CatalogSpecValue[] = ['not_supported', 'unknown'];

/** Weight of each value; all of them keep at least 4.5:1 on white and on the hover grey. */
const CHIP_TONES: Record<CatalogSpecValue, string> = {
  read_write: 'border-muted-foreground/70 font-semibold text-foreground',
  read_only: 'border-muted-foreground/50 font-semibold text-muted-foreground',
  not_supported: 'border-input font-normal text-muted-foreground',
  unknown: 'border-input font-normal text-muted-foreground',
};

/** A spec value as icon and words; never colour alone. */
export function SpecValueText({
  value,
  strong = false,
}: {
  value: CatalogSpecValue;
  /** A value being set: never muted, it takes the colour around it. */
  strong?: boolean;
}) {
  const t = useT();
  const { label, icon: Icon } = SPEC_VALUE_TEXTS[value];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 font-medium',
        !strong && SAYS_NOTHING.includes(value) && 'text-muted-foreground',
      )}
    >
      <Icon aria-hidden className="size-4 flex-none" />
      {t(label)}
    </span>
  );
}

/**
 * The chip of the matrix and its key: icon and short word. Read/Write stands out, so that a glance
 * along a row or column finds it; the values that say "no" or nothing are lighter.
 */
export function SpecChip({ value, className }: { value: CatalogSpecValue; className?: string }) {
  const t = useT();
  const { short, icon: Icon } = SPEC_VALUE_TEXTS[value];
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-md border border-dashed px-1.5 text-xs whitespace-nowrap',
        CHIP_TONES[value],
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 flex-none" />
      {t(short)}
    </span>
  );
}
