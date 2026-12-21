'use client';

import { canBeStuck, defectAgeDays, isDefectStuck, type DefectListItem } from '@tmt/shared';
import { Timer } from 'lucide-react';
import { DEFECT_SEVERITY_LABELS, DEFECT_STATUS_LABELS } from '@/lib/labels';
import { Badge } from '@/components/ui/badge';
import { formatDateTime, formatRelative } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { retestNote } from './defect-inspector';
import { SEVERITY_DOTS } from '@/lib/status';
import { cn } from '@/lib/utils';
import type { QueueGroup, QueueHeading } from './defect-queue-model';

/** How "open N d" is worked out: the project's stuck days and the current time. */
export interface QueueClock {
  stuckDays: number;
  now: number;
}

/** "open 6 d" since the report; orange when the defect is stuck. */
function AgeBadge({ defect, clock }: { defect: DefectListItem; clock: QueueClock }) {
  const t = useT();
  const now = new Date(clock.now);
  const stuck = isDefectStuck(defect, clock.stuckDays, now);
  return (
    <Badge
      variant="outline"
      title={formatDateTime(defect.createdAt)}
      data-stuck={stuck}
      className={cn(
        'shrink-0 rounded-full font-medium',
        stuck
          ? 'border-transparent bg-warning/10 text-warning'
          : 'border-transparent bg-muted text-muted-foreground',
      )}
    >
      <Timer aria-hidden />
      {t('open {n} d', { n: defectAgeDays(defect.createdAt, now) })}
    </Badge>
  );
}

/** One defect of the queue: severity dot, title, "KEY · severity · status · link", age, time since the change. */
function QueueRow({
  defect,
  current,
  clock,
  showStatus,
  onPick,
}: {
  defect: DefectListItem;
  current: boolean;
  clock: QueueClock;
  /** Name the status in the second line (when the groups do not already say it). */
  showStatus: boolean;
  onPick: (defect: DefectListItem) => void;
}) {
  const t = useT();
  const sub = [
    defect.key,
    DEFECT_SEVERITY_LABELS[defect.severity],
    showStatus && DEFECT_STATUS_LABELS[defect.status],
    defect.linkSummary,
    defect.externalKey,
    retestNote(defect),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div role="listitem" className="border-b last:border-b-0">
      <button
        type="button"
        aria-current={current}
        onClick={() => onPick(defect)}
        className={cn(
          'flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
          current && 'bg-accent hover:bg-accent',
        )}
      >
        <span
          aria-hidden
          className="size-[9px] shrink-0 rounded-full"
          style={{ background: SEVERITY_DOTS[defect.severity] }}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{defect.title}</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground" title={sub}>
            {sub}
          </span>
        </span>
        {/* A closed or rejected defect has no age that matters, so it shows no "open N d". */}
        {canBeStuck(defect.status) && <AgeBadge defect={defect} clock={clock} />}
        <span
          className="shrink-0 text-xs whitespace-nowrap text-muted-foreground"
          title={formatDateTime(defect.updatedAt)}
        >
          {t('changed {when}', { when: formatRelative(defect.updatedAt) })}
        </span>
      </button>
    </div>
  );
}

/** The queue of one page: group headers (status or person + count) over the rows. */
export function DefectQueue({
  groups,
  selectedId,
  clock,
  onPick,
}: {
  groups: readonly QueueGroup[];
  selectedId: number | null;
  clock: QueueClock;
  onPick: (defect: DefectListItem) => void;
}) {
  const t = useT();
  const title = (h: QueueHeading) =>
    h === null
      ? null
      : h.kind === 'status'
        ? DEFECT_STATUS_LABELS[h.status]
        : (h.user?.displayName ?? t('Unassigned'));
  return (
    <div>
      {groups.map((g) => {
        const heading = title(g.heading);
        return (
          <section key={g.key}>
            {heading && (
              <h2 className="flex items-baseline gap-2 px-4 pt-3.5 pb-1.5 text-sm font-semibold text-foreground/80">
                {heading}
                <span className="text-[13px] font-medium text-muted-foreground">
                  {g.items.length}
                </span>
              </h2>
            )}
            <div role="list" aria-label={heading ?? t('Defects')}>
              {g.items.map((d) => (
                <QueueRow
                  key={d.id}
                  defect={d}
                  current={d.id === selectedId}
                  clock={clock}
                  showStatus={g.heading?.kind !== 'status'}
                  onPick={onPick}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
