'use client';

import type { TopicRunDTO } from '@tmt/shared';
import { useState } from 'react';
import { DateInput } from '@/components/common/date-input';
import { UserSelect } from '@/components/common/user-select';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useAssignees } from '@/services/runs';
import { useAssignRun } from '@/services/topics';

/**
 * Gives one run to a person, with an optional new due date. "Take back" is offered only for a run
 * that somebody has; without another person only a new due date can be saved.
 */
export function AssignRunDialog({
  projectId,
  run,
  onClose,
}: {
  projectId: number;
  run: TopicRunDTO;
  onClose: () => void;
}) {
  const t = useT();
  const assign = useAssignRun(projectId);
  const assignees = useAssignees(projectId);
  const [testerId, setTesterId] = useState<number | null>(run.tester?.id ?? null);
  const [dueDate, setDueDate] = useState(run.dueDate ?? '');

  const dateChanged = dueDate !== (run.dueDate ?? '');
  const personChanged = testerId !== (run.tester?.id ?? null);
  const step = personChanged
    ? testerId === null
      ? 'takeBack'
      : 'give'
    : dateChanged
      ? 'date'
      : 'nothing';

  const submit = async () => {
    try {
      await assign.mutateAsync({
        runId: run.id,
        testerId,
        // Untouched = keep the due date of the run.
        ...(dateChanged && { dueDate }),
      });
      notifySuccess(
        step === 'give'
          ? 'Run handed out'
          : step === 'takeBack'
            ? 'Run taken back'
            : 'Due date saved',
      );
      onClose();
    } catch (error) {
      notifyError(error, 'Could not hand out the run');
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('Assign {code}', { code: run.code })}</DialogTitle>
          <DialogDescription>
            {t('Only this run changes. Results already recorded stay with it.')}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="assign-person" className="text-sm font-medium">
              {t('Person')}
            </label>
            <UserSelect
              id="assign-person"
              projectId={projectId}
              value={testerId}
              onChange={setTesterId}
              people={assignees.data ?? []}
              current={run.tester}
              placeholder={run.tester ? t('No one (take the run back)') : t('No one yet')}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="assign-due" className="text-sm font-medium">
              {t('Due date')}
            </label>
            <DateInput id="assign-due" value={dueDate} onChange={(v) => setDueDate(v ?? '')} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button onClick={submit} disabled={assign.isPending || step === 'nothing'}>
            {step === 'takeBack'
              ? t('Take back')
              : step === 'date'
                ? t('Save due date')
                : t('Assign')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
