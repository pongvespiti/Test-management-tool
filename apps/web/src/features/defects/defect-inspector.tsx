'use client';

import type { DefectDTO, DefectListItem, DefectTeamDTO } from '@tmt/shared';
import { DEFECT_PRIORITY_LABELS, DEFECT_SEVERITY_LABELS } from '@/lib/labels';
import Link from 'next/link';
import { DefectStatusBadge } from '@/components/common/badges';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatDateTime } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { SEVERITY_DOTS } from '@/lib/status';
import { useDefectTeams } from '@/services/defect-teams';
import { useDefect, useUpdateDefect } from '@/services/defects';
import { useMembers } from '@/services/projects';
import { DefectWorkflow } from './defect-workflow';

/**
 * Defects Ready for Verification wait for a retest: says in which build the fix is. A Resolved
 * defect is fixed in the code but has no build to retest yet.
 */
export function retestNote(d: Pick<DefectListItem, 'status' | 'fixedInBuild'>): string | null {
  if (d.status === 'resolved') return translateNow('Fixed, waiting for a build to retest');
  if (d.status !== 'ready_for_verification') return null;
  return d.fixedInBuild
    ? translateNow('Fixed in {build}, waiting for retest', { build: d.fixedInBuild.name })
    : translateNow('Fixed, waiting for retest');
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const t = useT();
  return (
    <div className="min-w-0">
      <div className="mb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
        {t(label)}
      </div>
      <div className="text-[13px] break-words">{children}</div>
    </div>
  );
}

function Text({ label, value }: { label: string; value: string | null }) {
  const t = useT();
  return (
    <Field label={label}>
      {value ? (
        <p className="leading-normal whitespace-pre-wrap">{value}</p>
      ) : (
        <span className="text-muted-foreground">{t('Not written')}</span>
      )}
    </Field>
  );
}

/** "Reassign" menu of the inspector: every member of the project, or nobody. */
function ReassignMenu({ defect }: { defect: DefectDTO }) {
  const t = useT();
  const members = useMembers(defect.projectId);
  const update = useUpdateDefect(defect.projectId);
  const assign = async (assigneeId: number | null) => {
    try {
      await update.mutateAsync({ defectId: defect.id, assigneeId });
      notifySuccess(translateNow('{key} reassigned.', { key: defect.key }));
    } catch (err) {
      notifyError(err, 'Could not reassign the defect');
    }
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" loading={update.isPending}>
          {t('Reassign')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-64 overflow-y-auto">
        <DropdownMenuItem onSelect={() => void assign(null)}>{t('Unassigned')}</DropdownMenuItem>
        {(members.data ?? []).map((m) => (
          <DropdownMenuItem
            key={m.user.id}
            disabled={m.user.id === defect.assignee?.id}
            onSelect={() => void assign(m.user.id)}
          >
            {m.user.displayName}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** "Send to team" menu of the inspector: the team's lead gets the defect. Hidden without teams. */
function SendToTeamMenu({ defect }: { defect: DefectDTO }) {
  const t = useT();
  const teams = useDefectTeams(defect.projectId);
  const update = useUpdateDefect(defect.projectId);
  const send = async (team: DefectTeamDTO | null) => {
    try {
      await update.mutateAsync({ defectId: defect.id, fixingTeamId: team?.id ?? null });
      notifySuccess(
        team
          ? translateNow('{key} sent to {team}.', { key: defect.key, team: team.name })
          : translateNow('{key} is not sent to a team any more.', { key: defect.key }),
      );
    } catch (err) {
      notifyError(err, 'Could not send the defect to the team');
    }
  };
  if (!teams.data?.length) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" loading={update.isPending}>
          {t('Send to team')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-64 overflow-y-auto">
        {teams.data.map((team) => (
          <DropdownMenuItem
            key={team.id}
            disabled={team.id === defect.fixingTeam?.id}
            onSelect={() => void send(team)}
          >
            {team.name}
            {team.lead && (
              <span className="ml-2 text-xs text-muted-foreground">{team.lead.displayName}</span>
            )}
          </DropdownMenuItem>
        ))}
        {defect.fixingTeam && (
          <DropdownMenuItem onSelect={() => void send(null)}>{t('No team')}</DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Right-hand pane of the defects console: the selected defect with its workflow (and the next
 * step), the main fields, what was expected and what happened, the evidence, and the actions.
 */
export function DefectInspector({
  projectId,
  defectId,
  canEdit,
  width,
}: {
  projectId: number;
  defectId: number | null;
  canEdit: boolean;
  /** Pane width in px (the user can drag it, see `PaneResizer`). */
  width: number;
}) {
  const t = useT();
  const defect = useDefect(projectId, defectId);
  const d = defect.data;
  return (
    <aside
      aria-label={t('Defect details')}
      style={{ width }}
      className="sticky top-4 hidden max-h-[calc(100vh-2rem)] shrink-0 flex-col gap-4 self-start overflow-y-auto rounded-xl bg-card p-5 shadow-xs lg:flex"
    >
      {defectId === null ? (
        <p className="text-sm text-muted-foreground">{t('Pick a defect to see its details.')}</p>
      ) : defect.isError ? (
        <ErrorAlert error={defect.error} onRetry={() => void defect.refetch()} />
      ) : !d ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={routes.defect(projectId, d.id)}
              className="font-mono text-[13px] font-semibold text-primary hover:underline"
            >
              {d.key}
            </Link>
            <span className="inline-flex items-center gap-1.5 text-[13px]">
              <span
                aria-hidden
                className="size-[9px] rounded-full"
                style={{ background: SEVERITY_DOTS[d.severity] }}
              />
              {DEFECT_SEVERITY_LABELS[d.severity]}
            </span>
            <DefectStatusBadge status={d.status} />
          </div>
          <h2 className="text-[19px] leading-snug font-semibold">{d.title}</h2>
          <DefectWorkflow defect={d} canEdit={canEdit} hideStatus compact />
          {retestNote(d) && (
            <p className="rounded-md bg-muted px-3 py-2 text-[13px]">{retestNote(d)}</p>
          )}
          <div className="grid grid-cols-2 gap-3.5">
            <Field label="Assignee">
              {d.assignee?.displayName ?? (
                <span className="text-muted-foreground">{t('Unassigned')}</span>
              )}
            </Field>
            <Field label="Fixing team">
              {d.fixingTeam?.name ?? <span className="text-muted-foreground">{t('No team')}</span>}
            </Field>
            <Field label="Priority">{DEFECT_PRIORITY_LABELS[d.priority]}</Field>
            <Field label="Release">{d.release?.name ?? '—'}</Field>
            <Field label="Found in build">
              <span className="font-mono text-xs">{d.foundInBuild?.name ?? '—'}</span>
            </Field>
            <Field label="Jira">{d.externalKey ?? '—'}</Field>
            <Field label="Updated">{formatDateTime(d.updatedAt)}</Field>
            {d.linkSummary && (
              <div className="col-span-2">
                <Field label="From">{d.linkSummary}</Field>
              </div>
            )}
          </div>
          <Text label="Expected" value={d.expected} />
          <Text label="Actual" value={d.actual} />
          <Field label="Evidence">
            {d.attachments.length ? (
              <ul className="m-0 list-none space-y-1 p-0">
                {d.attachments.map((a) => (
                  <li key={a.id} className="truncate">
                    {a.fileName}
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-muted-foreground">{t('No files attached')}</span>
            )}
          </Field>
          <div className="mt-auto flex flex-wrap gap-2 border-t pt-4">
            {canEdit && <SendToTeamMenu defect={d} />}
            {canEdit && <ReassignMenu defect={d} />}
            <Button asChild variant="outline" size="sm">
              <Link href={routes.defect(projectId, d.id)}>{t('Open full page')}</Link>
            </Button>
          </div>
        </>
      )}
    </aside>
  );
}
