import {
  executedOf,
  formatPercent,
  progressOf,
  totalOf,
  type ResultStatus,
  type StatusCounts,
} from '@tmt/shared';
import { SegmentBar } from '@/components/common/segment-bar';
import { RESULT_LABELS } from '@/lib/labels';
import { translateNow, useT } from '@/lib/i18n';
import { RESULT_BAR_ORDER, RESULT_TONES } from '@/lib/status';

/** Text like "27 OK · 2 NG · 1 N/T · 4 untested" (zero counts omitted). */
export function countsSummary(counts: StatusCounts): string {
  const parts: string[] = [];
  for (const s of RESULT_BAR_ORDER) {
    if (counts[s] === 0) continue;
    parts.push(`${counts[s]} ${s === 'untested' ? translateNow('untested') : RESULT_LABELS[s]}`);
  }
  return parts.length ? parts.join(' · ') : translateNow('No cases');
}

/** `countsSummary` without the untested cases, for a row that shows those in a place of their own. */
export function testedSummary(counts: StatusCounts): string {
  if (totalOf(counts) > 0 && executedOf(counts) === 0) return translateNow('No results yet');
  return countsSummary({ ...counts, untested: 0 });
}

/** Stacked result bar: executed statuses in colour, untested as the remaining grey track. */
export function StackedProgress({
  counts,
  height = 8,
  showPercent = false,
  showSummary = false,
  showTested = false,
}: {
  counts: StatusCounts;
  height?: number;
  showPercent?: boolean;
  showSummary?: boolean;
  /**
   * Say what the percentage measures: a line "N of M cases tested" under the bar instead of the
   * per-status summary (which stays in the tooltip). The percentage is executed ÷ total, not a
   * pass rate.
   */
  showTested?: boolean;
}) {
  const t = useT();
  const total = totalOf(counts);
  const segments = RESULT_BAR_ORDER.filter(
    (s): s is Exclude<ResultStatus, 'untested'> => s !== 'untested',
  ).map((s) => ({ key: s, value: counts[s], color: RESULT_TONES[s].bar }));
  const summary = countsSummary(counts);
  const tested = t('{executed} of {total} cases tested', { executed: executedOf(counts), total });
  return (
    <div>
      <div className="flex items-center gap-2.5">
        <SegmentBar
          segments={segments}
          rest={counts.untested}
          height={height}
          title={summary}
          label={t('{executed} of {total} executed: {summary}', {
            executed: executedOf(counts),
            total,
            summary,
          })}
        />
        {showPercent && (
          <span
            className="min-w-10 text-right text-sm font-semibold"
            title={showTested ? tested : undefined}
          >
            {total === 0 ? '—' : formatPercent(progressOf(counts))}
          </span>
        )}
      </div>
      {showTested ? (
        <p className="mt-1 text-xs whitespace-nowrap text-muted-foreground" title={summary}>
          {tested}
        </p>
      ) : (
        showSummary && <p className="mt-1 text-xs text-muted-foreground">{summary}</p>
      )}
    </div>
  );
}

/** Colour legend for result statuses. */
export function ResultLegend({ statuses = RESULT_BAR_ORDER }: { statuses?: ResultStatus[] }) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-3.5">
      {statuses.map((s) => (
        <span key={s} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <span
            aria-hidden
            className="size-2.5 rounded-[3px]"
            style={{
              background: RESULT_TONES[s].bar,
              border: s === 'untested' ? '1px solid #CED4DA' : undefined,
            }}
          />
          {s === 'untested' ? t('Untested') : RESULT_LABELS[s]}
        </span>
      ))}
    </div>
  );
}
