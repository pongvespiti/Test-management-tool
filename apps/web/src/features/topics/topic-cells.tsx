'use client';

import type { TopicRunDTO } from '@tmt/shared';
import type { ReactNode } from 'react';
import { CutText } from '@/components/common/cut-text';
import { StackedProgress, testedSummary } from '@/components/common/stacked-progress';
import { formatNumber, formatShortDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Counts of a run, a suite or a topic: the person's own cases and all of them. */
export type TopicCounts = Pick<TopicRunDTO, 'counts' | 'total' | 'runCounts' | 'runTotal'>;

/** Whose list it is: null = the whole team, `you` = one's own, `they` = somebody else's. */
export type TopicPerson = 'you' | 'they' | null;

/** Two lines, one per set of counts; the results and untested columns line up by it. */
const LINES = 'flex min-w-0 flex-col gap-0.5 text-[12px] leading-4 text-muted-foreground';

function Bar({ counts }: { counts: TopicRunDTO['counts'] }) {
  return (
    <span className="w-[50px] flex-none">
      <StackedProgress counts={counts} height={6} />
    </span>
  );
}

function Line({
  counts,
  label,
  bar,
}: {
  counts: TopicRunDTO['counts'];
  label?: string;
  bar: boolean;
}) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {label && <span className="flex-none">{label}</span>}
      {bar && <Bar counts={counts} />}
      <CutText text={testedSummary(counts)} />
    </span>
  );
}

/**
 * What is tested. In a person's list their own cases are named as such, with all cases of the run
 * under them: the state and the due date of the row are those of the whole run.
 */
export function TopicResults({
  part,
  person,
  bar = false,
  className,
}: {
  part: TopicCounts;
  person: TopicPerson;
  /** A run is one person's work: a small bar lets you see who is behind without reading numbers. */
  bar?: boolean;
  className?: string;
}) {
  const t = useT();
  if (person === null) {
    return (
      <span className={cn(LINES, className)}>
        <Line counts={part.counts} bar={bar} />
      </span>
    );
  }
  return (
    <span className={cn(LINES, className)}>
      <Line
        counts={part.counts}
        label={person === 'you' ? t('Your cases') : t('Their cases')}
        bar={bar}
      />
      <Line counts={part.runCounts} label={t('All cases')} bar={bar} />
    </span>
  );
}

function Untested({ count }: { count: number }) {
  const t = useT();
  return (
    <span className={cn('whitespace-nowrap', count > 0 && 'font-semibold text-foreground')}>
      {t('{count} untested', { count: formatNumber(count) })}
    </span>
  );
}

/** What is left to test, never cut. */
export function TopicUntested({
  part,
  person,
  className,
}: {
  part: TopicCounts;
  person: TopicPerson;
  className?: string;
}) {
  return (
    <span className={cn(LINES, className)}>
      <Untested count={part.counts.untested} />
      {person !== null && <Untested count={part.runCounts.untested} />}
    </span>
  );
}

export function TopicDue({ date, overdue }: { date: string | null; overdue: boolean }): ReactNode {
  const t = useT();
  if (!date) return <span className="text-muted-foreground">{t('No due date')}</span>;
  return (
    <span className={cn('whitespace-nowrap', overdue && 'text-destructive')}>
      {t('Due')} {formatShortDate(date)}
      {overdue && <strong className="block font-semibold">{t('Overdue')}</strong>}
    </span>
  );
}
