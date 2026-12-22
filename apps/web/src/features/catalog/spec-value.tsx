'use client';

import type { CatalogSpecValue } from '@tmt/shared';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { SPEC_VALUE_TEXTS } from './spec-texts';

const SAYS_NOTHING: readonly CatalogSpecValue[] = ['not_supported', 'unknown'];

/** A spec value as icon and words; never colour alone. */
export function SpecValueText({ value }: { value: CatalogSpecValue }) {
  const t = useT();
  const { label, icon: Icon } = SPEC_VALUE_TEXTS[value];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 font-medium',
        SAYS_NOTHING.includes(value) && 'text-muted-foreground',
      )}
    >
      <Icon aria-hidden className="size-4 flex-none" />
      {t(label)}
    </span>
  );
}

/** The dashed chip of the matrix and its key: icon and short word. */
export function SpecChip({ value, className }: { value: CatalogSpecValue; className?: string }) {
  const t = useT();
  const { short, icon: Icon } = SPEC_VALUE_TEXTS[value];
  return (
    <span
      className={cn(
        'inline-flex h-7 items-center gap-1 rounded-md border border-dashed border-[#adb5bd] px-1.5 text-xs font-semibold whitespace-nowrap text-muted-foreground',
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 flex-none" />
      {t(short)}
    </span>
  );
}
