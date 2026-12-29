'use client';

import { type BulkScope, type ResultStatus, type RunCaseDTO } from '@tmt/shared';
import { RESULT_LABELS } from '@/lib/labels';
import { ListChecks, Trash2, UserPlus, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { translateNow, useT } from '@/lib/i18n';
import { useAuth } from '@/providers/auth-provider';
import { useAssignRunCases, useRemoveRunCases } from '@/services/automation';
import { ApiError } from '@/services/client';
import { useAssignees, useBulkResults } from '@/services/runs';
import { pluralize } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { SelectionBar } from '@/components/common/list-controls';
import { BulkResultDialog, type BulkChoice } from './bulk-result-dialog';
import { isUnsent, useOutbox, useOutboxSnapshot } from './unsent/outbox-provider';
import { useOfferBulkUndo } from './use-undo';
import { failureKind, newSaveKey } from './unsent/unsent-model';

/** Actions on the selected run cases: set a result, assign, remove from the run. */
export function RunBulkBar({
  runId,
  ids,
  casesById,
  canExecute,
  canAssign,
  canRemove,
  onDone,
}: {
  runId: number;
  ids: number[];
  casesById: ReadonlyMap<number, RunCaseDTO>;
  canExecute: boolean;
  canAssign: boolean;
  canRemove: boolean;
  onDone: () => void;
}) {
  const t = useT();
  const { projectId, role } = useProject();
  const { user } = useAuth();
  const bulk = useBulkResults(projectId);
  const assign = useAssignRunCases(projectId);
  const remove = useRemoveRunCases(projectId);
  const assignees = useAssignees(projectId);
  const outbox = useOutbox();
  const { entries } = useOutboxSnapshot();
  const offerUndo = useOfferBulkUndo(projectId, runId);
  /**
   * The cases as they were when the window opened: the counts and what was "seen" stay, so that a
   * retry is the same save and a result recorded meanwhile is not replaced unnoticed.
   */
  const [asking, setAsking] = useState<{
    cases: { status: ResultStatus }[];
    seen: ReturnType<typeof lastSeen>;
    queued: number;
  } | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignee, setAssignee] = useState<string | null>(null);
  const count = pluralize(ids.length, 'case');
  const executed = ids.filter((id) => (casesById.get(id)?.status ?? 'untested') !== 'untested');

  /** Cases that still have a result of this computer to send are not touched. */
  const waiting = new Set(
    entries.filter((e) => e.runId === runId && isUnsent(e)).map((e) => e.runCaseId),
  );
  const settable = ids.filter((id) => !waiting.has(id));

  // Who the server lets be given a case.
  const assigneeOptions = useMemo(
    () => [
      { value: 'none', label: 'Run tester (clear assignee)' },
      ...(assignees.data ?? []).map((u) => ({ value: String(u.id), label: u.displayName })),
    ],
    [assignees.data],
  );

  /**
   * A save the server has not answered. Pressing again sends the same key and the same "seen", also
   * when the list was read again meanwhile: nothing is recorded twice, and a result recorded on top
   * since then stays.
   */
  const unanswered = useRef<{ for: string; key: string; seen: ReturnType<typeof lastSeen> }>(null);

  /** The server refused the last save: it wrote nothing, so the next press looks again. */
  const refused = useRef(false);
  const ask = () => {
    refused.current = false;
    setAsking({
      cases: settable.map((id) => ({ status: casesById.get(id)?.status ?? 'untested' })),
      seen: lastSeen(settable),
      queued: ids.length - settable.length,
    });
  };

  const setResult = async (choice: BulkChoice, seen: ReturnType<typeof lastSeen>) => {
    const { status, scope, actualResult } = choice;
    const what = JSON.stringify([choice, seen.map((s) => s.runCaseId).toSorted()]);
    if (unanswered.current?.for !== what)
      unanswered.current = { for: what, key: newSaveKey(), seen };
    const save = unanswered.current;
    try {
      const res = await bulk.mutateAsync({
        runId,
        runCaseIds: save.seen.map((s) => s.runCaseId),
        status,
        scope,
        ...(actualResult && { actualResult }),
        lastResults: save.seen,
        savedBy: user?.id,
        clientKey: save.key,
      });
      unanswered.current = null;
      setAsking(null);
      if (res.affected > 0 || res.changed.length === 0) {
        const message = translateNow('{cases} set to {status}.', {
          cases: pluralize(res.affected, 'case'),
          status: translateNow(RESULT_LABELS[status]),
        });
        const skipped =
          res.skipped > 0
            ? translateNow('{cases} skipped: already recorded.', {
                cases: pluralize(res.skipped, 'case'),
              })
            : undefined;
        // Only the last thing done is offered to be taken back.
        outbox.clearOffer();
        if (!offerUndo(res.resultIds, message, skipped)) notifySuccess(message, skipped);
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
              { ...choice, scope: 'all' satisfies BulkScope },
              res.changed.map((c) => ({ runCaseId: c.runCaseId, lastResultId: c.lastResultId })),
            ),
        });
      }
      onDone();
    } catch (err) {
      // A refused save wrote nothing, so the next press is a new one. A refused sign-in or right
      // (401, 403) says nothing about an earlier try that may have landed: its key is kept.
      const signIn = err instanceof ApiError && (err.status === 401 || err.status === 403);
      if (failureKind(err) !== 'retry' && !signIn) {
        unanswered.current = null;
        refused.current = true;
      }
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
        <Button size="sm" variant="outline" loading={bulk.isPending} onClick={ask}>
          <ListChecks />

          {t('Set result')}
        </Button>
      )}
      {asking && (
        <BulkResultDialog
          cases={asking.cases}
          queued={asking.queued}
          pending={bulk.isPending}
          onSubmit={(choice) => {
            const seen = refused.current
              ? lastSeen(asking.seen.map((s) => s.runCaseId))
              : asking.seen;
            refused.current = false;
            void setResult(choice, seen);
          }}
          onClose={() => setAsking(null)}
        />
      )}
      {canAssign && (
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
      {canRemove && (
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
