'use client';

import {
  EXECUTED_STATUSES,
  RESULT_SHORTCUTS,
  type ExecutedStatus,
  type RunCaseDTO,
} from '@tmt/shared';
import { RESULT_LABELS } from '@/lib/labels';
import { ChevronDown, Trash2, UserPlus, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { translateNow, useT } from '@/lib/i18n';
import { useAuth } from '@/providers/auth-provider';
import { useAssignRunCases, useRemoveRunCases } from '@/services/automation';
import { ApiError } from '@/services/client';
import { useMembers } from '@/services/projects';
import { useBulkResults } from '@/services/runs';
import { pluralize } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { RESULT_TONES } from '@/lib/status';
import { useProject } from '@/providers/project-provider';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { SelectionBar } from '@/components/common/list-controls';
import { assignableMembers } from './run-cases';
import { failureKind, newSaveKey } from './unsent/unsent-model';

/** Actions on the selected run cases: set a result, assign, remove from the run. */
export function RunBulkBar({
  runId,
  ids,
  casesById,
  canExecute,
  canWrite,
  onDone,
}: {
  runId: number;
  ids: number[];
  casesById: ReadonlyMap<number, RunCaseDTO>;
  canExecute: boolean;
  canWrite: boolean;
  onDone: () => void;
}) {
  const t = useT();
  const { projectId, role } = useProject();
  const { user } = useAuth();
  const bulk = useBulkResults(projectId);
  const assign = useAssignRunCases(projectId);
  const remove = useRemoveRunCases(projectId);
  const members = useMembers(projectId);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignee, setAssignee] = useState<string | null>(null);
  const count = pluralize(ids.length, 'case');
  const executed = ids.filter((id) => (casesById.get(id)?.status ?? 'untested') !== 'untested');

  // Only testers and leads can be assignees (viewers are refused with UNKNOWN_USER).
  const assigneeOptions = useMemo(
    () => [
      { value: 'none', label: 'Run tester (clear assignee)' },
      ...assignableMembers(members.data ?? []),
    ],
    [members.data],
  );

  /**
   * A save the server has not answered. Pressing again sends the same key and the same "seen", also
   * when the list was read again meanwhile: nothing is recorded twice, and a result recorded on top
   * since then stays.
   */
  const unanswered = useRef<{ for: string; key: string; seen: ReturnType<typeof lastSeen> }>(null);

  const setResult = async (status: ExecutedStatus, seen = lastSeen(ids)) => {
    const what = JSON.stringify([status, seen.map((s) => s.runCaseId).toSorted()]);
    if (unanswered.current?.for !== what)
      unanswered.current = { for: what, key: newSaveKey(), seen };
    const save = unanswered.current;
    try {
      const res = await bulk.mutateAsync({
        runId,
        runCaseIds: save.seen.map((s) => s.runCaseId),
        status,
        lastResults: save.seen,
        savedBy: user?.id,
        clientKey: save.key,
      });
      unanswered.current = null;
      if (res.affected > 0 || res.changed.length === 0) {
        notifySuccess(
          translateNow('{cases} set to {status}.', {
            cases: pluralize(res.affected, 'case'),
            status: translateNow(RESULT_LABELS[status]),
          }),
        );
      }
      // Somebody recorded some of them meanwhile: theirs stay unless replaced on purpose.
      if (res.changed.length > 0) {
        confirmAction({
          title: translateNow('{cases} were recorded by somebody else', {
            cases: pluralize(res.changed.length, 'case'),
          }),
          message: res.changed
            .map(
              (c) =>
                `${c.displayId}: ${translateNow(RESULT_LABELS[c.status])}${c.executedBy ? ` (${c.executedBy.displayName})` : ''}`,
            )
            .join(', '),
          confirmLabel: translateNow('Replace theirs'),
          cancelLabel: translateNow('Keep theirs'),
          danger: true,
          onConfirm: () =>
            setResult(
              status,
              res.changed.map((c) => ({ runCaseId: c.runCaseId, lastResultId: c.lastResultId })),
            ),
        });
      }
      onDone();
    } catch (err) {
      // A refused save wrote nothing, so the next press is a new one. A refused sign-in or right
      // (401, 403) says nothing about an earlier try that may have landed: its key is kept.
      const signIn = err instanceof ApiError && (err.status === 401 || err.status === 403);
      if (failureKind(err) !== 'retry' && !signIn) unanswered.current = null;
      notifyError(err, 'Could not set the results');
    }
  };
  const lastSeen = (caseIds: number[]) =>
    caseIds.map((id) => ({ runCaseId: id, lastResultId: casesById.get(id)?.lastResultId ?? null }));

  const doAssign = async () => {
    if (assignee === null) return;
    try {
      const assigneeId = assignee === 'none' ? null : Number(assignee);
      const res = await assign.mutateAsync({ runId, runCaseIds: ids, assigneeId });
      const who = assigneeOptions.find((o) => o.value === assignee)?.label ?? '';
      notifySuccess(
        assigneeId === null
          ? translateNow('{cases} now follow the run tester.', {
              cases: pluralize(res.affected, 'case'),
            })
          : translateNow('{cases} assigned to {who}.', {
              cases: pluralize(res.affected, 'case'),
              who,
            }),
      );
      setAssignOpen(false);
      setAssignee(null);
      onDone();
    } catch (err) {
      notifyError(err, 'Could not assign the cases');
    }
  };

  const doRemove = async () => {
    try {
      const res = await remove.mutateAsync({ runId, runCaseIds: ids });
      notifySuccess(
        translateNow('{cases} removed from the run.', { cases: pluralize(res.removed, 'case') }),
      );
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EXECUTED_RUN_CASES')
        notifyError(err, 'Only a lead can remove executed cases');
      else notifyError(err, 'Could not remove the cases');
    }
  };

  const removeMessage =
    executed.length > 0
      ? [
          translateNow(
            executed.length === 1
              ? '{cases} already has a result, which will be deleted with it'
              : '{cases} already have results, which will be deleted with them',
            { cases: pluralize(executed.length, 'case') },
          ),
          role === 'lead' ? '' : ` ${translateNow('— only a lead can remove executed cases')}`,
          `. ${translateNow('The library cases are not changed.')}`,
        ].join('')
      : 'The cases are removed from this run only; the library cases are not changed.';

  return (
    <SelectionBar label={translateNow('{count} selected', { count })}>
      {canExecute && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline" loading={bulk.isPending}>
              {t('Set result')}
              <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {EXECUTED_STATUSES.map((s) => (
              <DropdownMenuItem key={s} onSelect={() => void setResult(s)}>
                <span
                  aria-hidden
                  className="inline-block size-2.5 rounded-[3px]"
                  style={{ background: RESULT_TONES[s].bar }}
                />
                {RESULT_LABELS[s]}
                <DropdownMenuShortcut className="font-mono">
                  {RESULT_SHORTCUTS[s]}
                </DropdownMenuShortcut>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {canWrite && (
        <Popover open={assignOpen} onOpenChange={setAssignOpen}>
          <PopoverTrigger asChild>
            <Button size="sm" variant="outline">
              <UserPlus />

              {t('Assign')}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[300px]">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">{t('Assign to')}</p>
              <ComboboxSelect
                aria-label={t('Assign to')}
                placeholder={t('Choose a tester')}
                options={assigneeOptions}
                value={assignee}
                onChange={setAssignee}
              />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => setAssignOpen(false)}>
                  {t('Cancel')}
                </Button>
                <Button
                  size="sm"
                  disabled={assignee === null}
                  loading={assign.isPending}
                  onClick={() => void doAssign()}
                >
                  {t('Assign {count}', { count })}
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      )}
      {canWrite && (
        <Button
          size="sm"
          variant="outline"
          className="text-destructive hover:text-destructive"
          loading={remove.isPending}
          onClick={() =>
            confirmAction({
              title: translateNow('Remove {count} from this run?', { count }),
              message: removeMessage,
              confirmLabel: 'Remove',
              danger: true,
              onConfirm: doRemove,
            })
          }
        >
          {!remove.isPending && <Trash2 />}
          {t('Remove')}
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={onDone}>
        <X />

        {t('Clear')}
      </Button>
    </SelectionBar>
  );
}
