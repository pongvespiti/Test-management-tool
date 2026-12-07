'use client';

import type { DefectTeamDTO } from '@tmt/shared';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import { confirmDelete } from '@/components/common/confirm-host';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { IconButton } from '@/components/common/icon-button';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useModalTarget } from '@/hooks/use-modal-target';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { useDefectTeams, useDeleteDefectTeam } from '@/services/defect-teams';
import { useOptions } from '@/services/options';
import { DefectTeamForm } from './defect-team-form';

/** Settings → Fixing teams: the teams defects are sent to, each with a lead who gets them. */
export function DefectTeamsPage() {
  const t = useT();
  const { project, projectId, can } = useProject();
  const options = useOptions();
  const teams = useDefectTeams(projectId);
  const remove = useDeleteDefectTeam(projectId);
  const editor = useModalTarget<{ team: DefectTeamDTO | null }>();
  const canManage = can('manageDefectTeams');
  const limit = options.data?.limits.maxDefectTeams;
  const full = limit !== undefined && (teams.data?.length ?? 0) >= limit;

  const askDelete = (team: DefectTeamDTO) =>
    confirmDelete(
      `team ${team.name}`,
      async () => {
        try {
          await remove.mutateAsync(team.id);
          notifySuccess(translateNow('Team “{name}” removed.', { name: team.name }));
        } catch (err) {
          notifyError(err, 'Could not remove the team');
        }
      },
      <> {t('Its defects stay as they are, without a team.')}</>,
    );

  return (
    <>
      <PageHeader
        help="defect-teams"
        title="Fixing teams"
        subtitle={`${project.name} · ${t('teams that fix defects, each with a lead and its members')}${
          canManage ? '' : ` (${t('read only — leads can change the teams')})`
        }`}
        actions={
          canManage && (
            <Button onClick={() => editor.open({ team: null })} disabled={full}>
              <Plus />
              {t('Add team')}
            </Button>
          )
        }
      />
      <Card className="gap-0 py-0">
        <QueryState query={teams}>
          {(teams.data ?? []).length === 0 ? (
            <EmptyState
              icon={<Users className="size-6" strokeWidth={1.6} />}
              title={t('No fixing teams yet')}
              description={t(
                'Add a team such as App or Firmware and choose its people. A tester then assigns a defect to the team or to one of its people.',
              )}
            />
          ) : (
            <Table className="min-w-[680px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>{t('Team')}</TableHead>
                  <TableHead className="w-[200px]">{t('Team lead')}</TableHead>
                  <TableHead>{t('Members')}</TableHead>
                  <TableHead className="w-[130px] text-right">{t('Open defects')}</TableHead>
                  {canManage && <TableHead className="w-[96px]" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(teams.data ?? []).map((team) => (
                  <TableRow key={team.id} aria-label={team.name}>
                    <TableCell className="font-medium">{team.name}</TableCell>
                    <TableCell>
                      {team.lead?.displayName ?? (
                        <span className="text-muted-foreground">{t('No lead yet')}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {team.members.length
                        ? team.members.map((m) => m.displayName).join(', ')
                        : t('No members yet')}
                    </TableCell>
                    <TableCell className="text-right">{team.openDefects}</TableCell>
                    {canManage && (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <IconButton label={t('Edit')} onClick={() => editor.open({ team })}>
                            <Pencil />
                          </IconButton>
                          <IconButton
                            label={t('Delete')}
                            tone="danger"
                            onClick={() => askDelete(team)}
                          >
                            <Trash2 />
                          </IconButton>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </QueryState>
      </Card>
      <Dialog open={editor.opened} onOpenChange={(o) => !o && editor.close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editor.target?.team ? t('Edit team') : t('Add team')}</DialogTitle>
          </DialogHeader>
          {editor.target && (
            <DefectTeamForm
              key={editor.key}
              projectId={projectId}
              team={editor.target.team}
              onDone={editor.close}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
