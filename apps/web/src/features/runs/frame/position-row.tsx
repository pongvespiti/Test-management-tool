'use client';

import { ChevronLeft, ChevronRight, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Above the case: previous, "case n of m", next and the next untested one. */
export interface PositionProps {
  /** Place of the case in the filtered list, from 0; -1 = not in it. */
  index: number;
  count: number;
  onPrevious: () => void;
  onNext: () => void;
  onNextUntested: () => void;
}

export function PositionRow({
  index,
  count,
  onPrevious,
  onNext,
  onNextUntested,
  bare = false,
}: PositionProps & {
  /** Inside another line (the focus head): no padding or rule of its own. */
  bare?: boolean;
}) {
  const t = useT();
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2',
        !bare && 'border-b px-3 py-1.5 max-md:justify-between',
      )}
    >
      <Button type="button" variant="outline" size="sm" disabled={index === 0} onClick={onPrevious}>
        <ChevronLeft />
        <span className={bare ? 'sr-only 2xl:not-sr-only' : 'max-md:sr-only'}>
          {t('Previous case')}
        </span>
        <Kbd aria-hidden className="max-md:hidden">
          K
        </Kbd>
      </Button>
      {index >= 0 && (
        <span className="text-sm font-semibold">
          {t('Case {n} of {count}', { n: index + 1, count })}
        </span>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={index === count - 1}
        onClick={onNext}
      >
        <span className={bare ? 'sr-only 2xl:not-sr-only' : 'max-md:sr-only'}>
          {t('Next case')}
        </span>
        <ChevronRight />
        <Kbd aria-hidden className="max-md:hidden">
          J
        </Kbd>
      </Button>
      <Button type="button" variant="secondary" size="sm" onClick={onNextUntested}>
        {t('Next untested')}
        <SkipForward />
        <Kbd aria-hidden className="max-md:hidden">
          U
        </Kbd>
      </Button>
    </div>
  );
}
