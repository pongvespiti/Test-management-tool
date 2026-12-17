'use client';

import { formatMinutes, type RunCaseDTO, type RunDTO, type UserRef } from '@tmt/shared';
import type { ReactNode } from 'react';
import { TagList } from '@/components/common/tag-list';
import { useT } from '@/lib/i18n';
import { formatDateTime, formatRelative } from '@/lib/format';
import { UserAvatar } from '../collab/user-avatar';
import { PersonChip } from './person-chip';
import { effectiveAssignee } from './run-cases';

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-[13px]">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{children}</span>
    </div>
  );
}

/** The case facts on one line (it wraps only when the panel is narrow): who, estimate, last result, tags. */
export function CaseInfoBar({
  rc,
  run,
  author,
  authorLoading,
}: {
  rc: RunCaseDTO;
  run: RunDTO;
  /** The library case's creator (null for a deleted case, undefined while loading). */
  author: UserRef | null | undefined;
  authorLoading: boolean;
}) {
  const t = useT();
  const assignee = effectiveAssignee(rc, run);
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg bg-muted px-3 py-1.5 [&>*+*]:border-l [&>*+*]:pl-2.5">
      <Item label={t('Assignee')}>
        {assignee.user ? (
          <span
            className="flex items-center gap-1.5"
            title={assignee.inherited ? t('run tester') : undefined}
          >
            <UserAvatar user={assignee.user} size={22} inherited={assignee.inherited} />
            {assignee.user.displayName}
          </span>
        ) : (
          <span className="font-normal text-muted-foreground">{t('Unassigned')}</span>
        )}
      </Item>
      <Item label={t('Written by')}>
        <PersonChip user={author} loading={authorLoading} />
      </Item>
      <Item label={t('Estimate')}>{formatMinutes(rc.estimateMinutes) || '—'}</Item>
      <Item label={t('Last executed')}>
        {rc.executedAt ? (
          <span title={formatDateTime(rc.executedAt)}>
            {formatRelative(rc.executedAt)}
            {rc.executedBy ? ` · ${rc.executedBy.displayName}` : ''}
          </span>
        ) : (
          '—'
        )}
      </Item>
      {rc.tags.length > 0 && <TagList tags={rc.tags} max={4} wrap />}
    </div>
  );
}
