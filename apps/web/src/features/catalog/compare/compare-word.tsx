'use client';

import type { CatalogComparison, CatalogIdComparisonWord } from '@tmt/shared';
import { CircleDashed, CircleHelp, Equal, EqualNot, type LucideIcon } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const CANNOT = { label: 'Cannot be compared', icon: CircleHelp };

const WORDS: Record<
  CatalogComparison | CatalogIdComparisonWord,
  { label: string; icon: LucideIcon }
> = {
  same: { label: 'Same', icon: Equal },
  different: { label: 'Different', icon: EqualNot },
  unknown: CANNOT,
  not_recorded: { label: 'Not recorded|catalog', icon: CircleDashed },
  not_comparable: CANNOT,
};

/** Every text of the words, for the test of the Thai wording. */
export const COMPARE_WORD_TEXTS = Object.values(WORDS).map(({ label }) => label);

/** What a comparison says of an ID or a function: an icon and always a word. */
export function CompareWord({
  word,
  strong = false,
}: {
  word: keyof typeof WORDS;
  /** In a column of its own: as large as the values, and a difference stands out. */
  strong?: boolean;
}) {
  const t = useT();
  const { label, icon: Icon } = WORDS[word];
  return (
    <span
      className={cn(
        'flex items-center',
        strong ? 'gap-2 font-medium' : 'gap-1.5 text-[13px] leading-5 whitespace-nowrap',
        !(strong && word === 'different') && 'text-muted-foreground',
      )}
    >
      <Icon aria-hidden className={cn('flex-none', strong ? 'size-4' : 'size-3.5')} />
      {t(label)}
    </span>
  );
}
