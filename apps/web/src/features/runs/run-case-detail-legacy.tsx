'use client';

import { formatMinutes, type UserRef } from '@tmt/shared';
import { X } from 'lucide-react';
import { CaseTypeBadge } from '@/components/common/badges';
import { CasePriorityLabel } from '@/components/common/case-priority-label';
import { CopyButton } from '@/components/common/copy-button';
import { IconButton } from '@/components/common/icon-button';
import { MonoId } from '@/components/common/mono-id';
import { TagList } from '@/components/common/tag-list';
import { Badge } from '@/components/ui/badge';
import { useT } from '@/lib/i18n';
import { useRunCase } from '@/services/runs';
import { formatDateTime, formatRelative } from '@/lib/format';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { UserAvatar } from '../collab/user-avatar';
import { PersonChip } from './person-chip';
import { RunCaseBody } from './run-case-body';
import type { RunCasePanelProps } from './run-case-panel-props';
import { effectiveAssignee, PATH_SEP } from './run-cases';
import { Property, TextBlock } from './run-ui';

/**
 * The older case panel, kept for GUI-test suites (`SuiteDTO.isGuiTest`); see `run-case-panel.tsx`.
 * The description part is its own; everything below it is the shared `RunCaseBody`.
 */
export function RunCaseDetailLegacy({
  rc,
  run,
  store,
  editable,
  canDefects,
  canComment,
  onNext,
  onClose,
  formRef,
  getDraft,
}: RunCasePanelProps) {
  const t = useT();
  const { projectId } = useProject();
  const detail = useRunCase(projectId, rc.id);
  const assignee = effectiveAssignee(rc, run);
  const link = `${window.location.origin}${routes.run(projectId, run.id, { case: rc.id })}`;
  const customDefs = run.suite.fieldDefs.filter((f) => (rc.custom[f.key] ?? '').trim() !== '');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <MonoId className="text-sm">{rc.displayId}</MonoId>
            {rc.code && (
              <Badge variant="outline" className="font-mono">
                {rc.code}
              </Badge>
            )}
            <CaseTypeBadge type={rc.caseType} />
            <span className="text-sm">
              <CasePriorityLabel priority={rc.priority} />
            </span>
          </div>
          <h2 className="text-xl leading-7 font-semibold [overflow-wrap:anywhere]">{rc.title}</h2>
          <p className="text-xs text-muted-foreground">
            {rc.sectionPath.length ? rc.sectionPath.join(PATH_SEP) : t('No section')}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <CopyButton value={link} label={t('Copy link to this case')} />
          {onClose && (
            <IconButton label={t('Close case')} onClick={onClose}>
              <X />
            </IconButton>
          )}
        </div>
      </div>

      <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
        <Property label={t('Assignee')}>
          {assignee.user ? (
            <span className="flex items-center gap-1.5">
              <UserAvatar user={assignee.user} size={22} inherited={assignee.inherited} />
              <span className="min-w-0">
                {assignee.user.displayName}
                {assignee.inherited && (
                  <span className="block text-xs font-normal text-muted-foreground">
                    {t('run tester')}
                  </span>
                )}
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground">{t('Unassigned')}</span>
          )}
        </Property>
        <Property label={t('Estimate')}>{formatMinutes(rc.estimateMinutes) || '—'}</Property>
        <Property label={t('Last executed')}>
          {rc.executedAt ? (
            <span title={formatDateTime(rc.executedAt)}>
              {formatRelative(rc.executedAt)}
              {rc.executedBy ? ` · ${rc.executedBy.displayName}` : ''}
            </span>
          ) : (
            '—'
          )}
        </Property>
        <CaseAuthor
          label={t('Written by')}
          user={detail.data?.caseCreatedBy}
          loading={detail.isPending}
        />
        {detail.data?.caseOwner && detail.data.caseOwner.id !== detail.data.caseCreatedBy?.id && (
          <CaseAuthor label={t('Owner')} user={detail.data.caseOwner} loading={false} />
        )}
        {rc.references && <Property label={t('References')}>{rc.references}</Property>}
        {rc.tags.length > 0 && (
          <Property label={t('Tags')}>
            <TagList tags={rc.tags} max={6} wrap />
          </Property>
        )}
        {customDefs.map((f) => (
          <Property key={f.key} label={f.label}>
            <span className="whitespace-multiline">{rc.custom[f.key]}</span>
          </Property>
        ))}
      </dl>

      {rc.precondition && <TextBlock label={t('Precondition')} value={rc.precondition} />}
      {rc.steps.length === 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
          <TextBlock label={t('Test procedure')} value={rc.procedure} />
          <TextBlock label={t('Expected result')} value={rc.expected} />
        </div>
      )}
      {rc.caseRemark && <TextBlock label={t('Case note')} value={rc.caseRemark} />}

      <RunCaseBody
        rc={rc}
        run={run}
        store={store}
        editable={editable}
        canDefects={canDefects}
        canComment={canComment}
        onNext={onNext}
        formRef={formRef}
        getDraft={getDraft}
      />
    </div>
  );
}

/** Who wrote or answers for the library case, so a tester knows whom to ask. */
function CaseAuthor({
  label,
  user,
  loading,
}: {
  label: string;
  user: UserRef | null | undefined;
  loading: boolean;
}) {
  return (
    <Property label={label}>
      <PersonChip user={user} loading={loading} />
    </Property>
  );
}
