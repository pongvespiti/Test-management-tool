'use client';

import type { RunDTO, TimeEntryDTO } from '@tmt/shared';
import { Trash2 } from 'lucide-react';
import { confirmAction } from '@/components/common/confirm-host';
import { ErrorAlert } from '@/components/common/error-alert';
import { IconButton } from '@/components/common/icon-button';
import { TimeTotals } from '@/features/time/time-totals';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { TIME_ENTRY_LABELS } from '@/lib/labels';
import { notifyError } from '@/lib/notify';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useDeleteTimeEntry, useRunTimeEntries } from '@/services/time-entries';
import { formatDuration } from './time';

/** Time of the run: hands-on, waiting and logged totals, and the entries logged by hand. */
export function RunTimeCard({ run }: { run: RunDTO }) {
  const t = useT();
  const { projectId, can } = useProject();
  const { user } = useAuth();
  const entries = useRunTimeEntries(projectId, run.id);
  const remove = useDeleteTimeEntry(projectId);
  const locked = run.planStatus === 'completed';
  const canRemove = (e: TimeEntryDTO) =>
    can('execute') && !locked && (can('writePlans') || e.user?.id === user?.id);

  const confirmRemove = (e: TimeEntryDTO) =>
    confirmAction({
      title: t('Remove this time entry?'),
      message: `${TIME_ENTRY_LABELS[e.kind]} · ${formatDuration(e.seconds)}`,
      confirmLabel: 'Remove',
      danger: true,
      onConfirm: () =>
        remove.mutateAsync({ runId: run.id, entryId: e.id }).catch((err) => {
          notifyError(err, 'Could not remove the time entry');
        }),
    });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <h2 className="font-semibold">{t('Time of this run')}</h2>
        <TimeTotals time={run.time} />
      </div>
      <div>
        {entries.isError ? (
          <ErrorAlert
            error={entries.error}
            title={t('Time entries could not be loaded')}
            onRetry={() => void entries.refetch()}
          />
        ) : entries.isPending ? (
          <p className="text-sm text-muted-foreground">{t('Loading time entries…')}</p>
        ) : entries.data.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('Nothing logged outside the cases yet. Use "Log time" for set-up or other work.')}
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {entries.data.map((e) => (
              <li
                key={e.id}
                className="grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-x-3 text-sm"
              >
                <span className="text-muted-foreground">{formatDate(e.date)}</span>
                <span className="font-medium">
                  {TIME_ENTRY_LABELS[e.kind]} · {formatDuration(e.seconds)}
                </span>
                <span className="min-w-0 truncate text-muted-foreground" title={e.note ?? ''}>
                  {[e.user?.displayName, e.note].filter(Boolean).join(' · ')}
                </span>
                {canRemove(e) ? (
                  <IconButton
                    label={t('Remove time entry')}
                    tone="danger"
                    onClick={() => confirmRemove(e)}
                  >
                    <Trash2 className="size-3.5" />
                  </IconButton>
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
