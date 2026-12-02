'use client';

import type { DefectListItem } from '@tmt/shared';
import { DEFECT_SEVERITY_LABELS, DEFECT_STATUS_LABELS } from '@/lib/labels';
import { formatDateTime, formatRelative } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { retestNote } from './defect-inspector';
import { SEVERITY_DOTS } from '@/lib/status';
import { cn } from '@/lib/utils';
import type { QueueGroup } from './defect-queue-model';

/** One defect of the queue: severity dot, title, "KEY · severity · link", time since the change. */
function QueueRow({
  defect,
  current,
  onPick,
}: {
  defect: DefectListItem;
  current: boolean;
  onPick: (defect: DefectListItem) => void;
}) {
  const sub = [
    defect.key,
    DEFECT_SEVERITY_LABELS[defect.severity],
    defect.linkSummary,
    defect.externalKey,
    retestNote(defect),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <button
      type="button"
      role="listitem"
      aria-current={current}
      onClick={() => onPick(defect)}
      className={cn(
        'flex min-h-14 w-full items-center gap-3 border-b px-4 py-2.5 text-left outline-none last:border-b-0 hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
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
      <span
        className="shrink-0 text-xs whitespace-nowrap text-muted-foreground"
        title={formatDateTime(defect.updatedAt)}
      >
        {formatRelative(defect.updatedAt)}
      </span>
    </button>
  );
}

/** The queue of one page: group headers (status + count) over the rows. */
export function DefectQueue({
  groups,
  selectedId,
  onPick,
}: {
  groups: readonly QueueGroup[];
  selectedId: number | null;
  onPick: (defect: DefectListItem) => void;
}) {
  const t = useT();
  return (
    <div>
      {groups.map((g) => (
        <section key={g.status ?? 'all'}>
          {g.status && (
            <h3 className="flex items-baseline gap-2 px-4 pt-3.5 pb-1.5 text-sm font-semibold text-foreground/80">
              {DEFECT_STATUS_LABELS[g.status]}
              <span className="text-[13px] font-medium text-muted-foreground">
                {g.items.length}
              </span>
            </h3>
          )}
          <div role="list" aria-label={g.status ? DEFECT_STATUS_LABELS[g.status] : t('Defects')}>
            {g.items.map((d) => (
              <QueueRow key={d.id} defect={d} current={d.id === selectedId} onPick={onPick} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
