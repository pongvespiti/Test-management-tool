'use client';

import type { RunDTO, TimeEntryDTO } from '@tmt/shared';
import { ChevronDown, ChevronRight, Clock, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { ErrorAlert } from '@/components/common/error-alert';
import { IconButton } from '@/components/common/icon-button';
import { Card } from '@/components/ui/card';
import { TimeTotals } from '@/features/time/time-totals';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { TIME_ENTRY_LABELS } from '@/lib/labels';
import { notifyError } from '@/lib/notify';
import { storageGet, storageSet } from '@/lib/storage';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useDeleteTimeEntry, useRunTimeEntries } from '@/services/time-entries';
import { formatDuration } from './time';

const OPEN_KEY = 'tmt:run-time-open';

/** Time of the run: hands-on, waiting and logged totals, and the entries logged by hand. */
export function RunTimeCard({ run }: { run: RunDTO }) {
  const t = useT();
  const { projectId, can } = useProject();
  const { user } = useAuth();
  const [open, setOpen] = useState(() => storageGet(OPEN_KEY) === '1');
  const entries = useRunTimeEntries(projectId, run.id, open);
  const remove = useDeleteTimeEntry(projectId);
  const locked = run.planStatus === 'completed';
  const canRemove = (e: TimeEntryDTO) =>
    can('execute') && !locked && (can('writePlans') || e.user?.id === user?.id);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    storageSet(OPEN_KEY, next ? '1' : null);
  };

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
    <Card className="mb-4 gap-0 px-5 py-3">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls="run-time"
        className="flex w-full min-w-0 items-center gap-2 rounded-sm text-left text-sm focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {open ? (
          <ChevronDown className="size-4 shrink-0" aria-hidden />
        ) : (
          <ChevronRight className="size-4 shrink-0" aria-hidden />
        )}
        <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="shrink-0 font-semibold">{t('Time of this run')}</span>
        <TimeTotals time={run.time} />
      </button>
      {open && (
        <div id="run-time" className="pt-3">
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
      )}
    </Card>
  );
}
