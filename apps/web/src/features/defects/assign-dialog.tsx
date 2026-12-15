'use client';

import type { DefectDTO, DefectTeamDTO } from '@tmt/shared';
import { useState } from 'react';
import { AssigneeSelect } from '@/components/common/assignee-select';
import { FixingTeamSelect } from '@/components/common/fixing-team-select';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useDefectTeams } from '@/services/defect-teams';
import { useUpdateDefect } from '@/services/defects';
import { assigneeAfterTeam } from './assignee-groups';

/** One step for "who works on this": the fixing team, then a person of that team or anyone else. */
export function AssignDialog({
  defect,
  open,
  onOpenChange,
}: {
  defect: DefectDTO;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t('Assign {key}', { key: defect.key })}</DialogTitle>
          <DialogDescription>
            {t('Pick the team first; its lead is chosen for you and can hand the defect on.')}
          </DialogDescription>
        </DialogHeader>
        {/* Remounted on every opening, so it always starts from the defect as it is now. */}
        {open && <AssignForm defect={defect} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function AssignForm({ defect, onDone }: { defect: DefectDTO; onDone: () => void }) {
  const t = useT();
  const teams = useDefectTeams(defect.projectId);
  const update = useUpdateDefect(defect.projectId);
  const [teamId, setTeamId] = useState<number | null>(defect.fixingTeam?.id ?? null);
  const [assigneeId, setAssigneeId] = useState<number | null>(defect.assignee?.id ?? null);
  const team = (teams.data ?? []).find((x) => x.id === teamId) ?? null;

  const pickTeam = (picked: DefectTeamDTO | null) => {
    setTeamId(picked?.id ?? null);
    setAssigneeId((current) => assigneeAfterTeam(picked, current));
  };
  const save = async () => {
    try {
      await update.mutateAsync({ defectId: defect.id, fixingTeamId: teamId, assigneeId });
      notifySuccess(translateNow('{key} assigned.', { key: defect.key }));
      onDone();
    } catch (err) {
      notifyError(err, 'Could not assign the defect');
    }
  };

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="assign-team">{t('Fixing team')}</Label>
          <FixingTeamSelect
            id="assign-team"
            projectId={defect.projectId}
            value={teamId}
            onChange={pickTeam}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="assign-assignee">{t('Assignee')}</Label>
          <AssigneeSelect
            id="assign-assignee"
            projectId={defect.projectId}
            team={team}
            value={assigneeId}
            keep={defect.assignee}
            onChange={setAssigneeId}
          />
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          {t('Cancel')}
        </Button>
        <Button onClick={() => void save()} loading={update.isPending}>
          {t('Assign')}
        </Button>
      </DialogFooter>
    </>
  );
}
