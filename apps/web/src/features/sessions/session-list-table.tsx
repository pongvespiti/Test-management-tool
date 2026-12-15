'use client';

import type { SessionListItemDTO } from '@tmt/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent } from 'react';
import { GroupHeaderRow } from '@/components/common/group-header-row';
import { MonoId } from '@/components/common/mono-id';
import { RowMenu } from '@/components/common/row-menu';
import { SortableHead } from '@/components/common/sortable-head';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { useFoldedGroups } from '@/hooks/use-folded-groups';
import { formatRelative } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { SESSION_STATUS_LABELS } from '@/lib/labels';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { UserAvatar } from '../collab/user-avatar';
import { SessionStatusBadge } from './session-badges';
import { formatMinutes, timeBox } from './session-format';
import type { SessionGroup, SessionGrouping, SessionSort } from './session-list-model';

const COLUMNS = 8;

/** What a person may do to a session from the list (decided by the page). */
export interface SessionRowActions {
  canExecute: boolean;
  /** The step menu text and what runs: Start / Complete / Resume session. */
  stepLabel: (session: SessionListItemDTO) => string;
  onStep: (session: SessionListItemDTO) => void;
  canDelete: (session: SessionListItemDTO) => boolean;
  onDelete: (session: SessionListItemDTO) => void;
}

/**
 * Exploratory sessions list (board 4D): Session (key and title), Tester, Release · build, Time
 * (sortable), Notes, Defects, Started and a "⋯" menu; a header row per group (fold with the
 * chevron). Under a status header the status column is not needed; otherwise a pill follows the title.
 */
export function SessionListTable({
  groups,
  grouping,
  sort,
  onSort,
  now,
  actions,
}: {
  groups: SessionGroup[];
  grouping: SessionGrouping;
  sort: SessionSort | null;
  onSort: (next: SessionSort) => void;
  now: number;
  actions: SessionRowActions;
}) {
  const t = useT();
  const folding = useFoldedGroups();
  const grouped = grouping !== 'none';
  return (
    <Table className="min-w-[960px]">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <TableHead className={cn(TH, 'min-w-[300px] pl-5')}>{t('Session')}</TableHead>
          <TableHead className={cn(TH, 'w-[160px]')}>{t('Tester')}</TableHead>
          <TableHead className={cn(TH, 'w-[150px]')}>{t('Release · build')}</TableHead>
          <SortableHead
            id="time"
            sort={sort}
            onSort={onSort}
            name={t('Time')}
            className={cn(TH, 'w-[170px]')}
          >
            {t('Time')}
          </SortableHead>
          <TableHead className={cn(TH, 'w-[64px] text-right')}>{t('Notes')}</TableHead>
          <TableHead className={cn(TH, 'w-[72px] text-right')}>{t('Defects')}</TableHead>
          <TableHead className={cn(TH, 'w-[110px]')}>{t('Started')}</TableHead>
          <TableHead className={cn(TH, 'w-12 pr-3')}>
            <span className="sr-only">{t('Actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((g) => {
          const open = !grouped || folding.isOpen(g.key);
          return [
            grouped && (
              <GroupHeaderRow
                key={`group-${g.key}`}
                name={groupName(g, t('No release'))}
                count={g.sessions.length}
                open={open}
                onToggle={() => folding.toggle(g.key)}
                columns={COLUMNS}
              />
            ),
            ...(open
              ? g.sessions.map((s) => (
                  <SessionRow
                    key={s.id}
                    session={s}
                    now={now}
                    showStatus={grouping !== 'status'}
                    actions={actions}
                  />
                ))
              : []),
          ];
        })}
      </TableBody>
    </Table>
  );
}

function groupName(group: SessionGroup, noRelease: string): string {
  if (group.key === 'no-release') return noRelease;
  if (group.release) return group.release;
  return SESSION_STATUS_LABELS[group.key as keyof typeof SESSION_STATUS_LABELS] ?? group.key;
}

function SessionRow({
  session: s,
  now,
  showStatus,
  actions,
}: {
  session: SessionListItemDTO;
  now: number;
  showStatus: boolean;
  actions: SessionRowActions;
}) {
  const t = useT();
  const router = useRouter();
  const { projectId } = useProject();
  const href = routes.session(projectId, s.id);
  const box = timeBox(s, now);
  const open = (e: MouseEvent<HTMLTableRowElement>) => {
    if ((e.target as HTMLElement).closest('a, button, input, [role="button"], [role="menuitem"]'))
      return;
    if (window.getSelection()?.toString()) return; // selecting text, not opening
    router.push(href);
  };
  return (
    <TableRow className="cursor-pointer" onClick={open}>
      <TableCell className="py-3 pl-5 whitespace-normal">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <MonoId>{s.key}</MonoId>
          <Link href={href} className="text-sm font-semibold hover:underline">
            {s.title}
          </Link>
          {showStatus && <SessionStatusBadge status={s.status} />}
        </span>
      </TableCell>
      <TableCell className="py-3">
        {s.owner ? (
          <span className="flex items-center gap-2 text-sm">
            <UserAvatar user={s.owner} size={22} />
            <span className="truncate">{s.owner.displayName}</span>
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className="py-3 text-sm">
        {s.release ? (
          <>
            {s.release.name}
            {s.build && (
              <span className="block font-mono text-xs text-muted-foreground">{s.build.name}</span>
            )}
          </>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className="py-3 text-sm">
        {s.startedAt ? (
          <span className={box.state === 'over' ? 'font-semibold text-destructive' : undefined}>
            {formatMinutes(box.used)}
            {s.timeBoxMinutes ? ` / ${formatMinutes(s.timeBoxMinutes)}` : ''}
          </span>
        ) : s.timeBoxMinutes ? (
          <span className="text-muted-foreground">
            {t('{time} box', { time: formatMinutes(s.timeBoxMinutes) })}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </TableCell>
      <TableCell className="py-3 text-right tabular-nums">{s.noteCount}</TableCell>
      <TableCell className="py-3 text-right tabular-nums">{s.defectCount}</TableCell>
      <TableCell className="py-3 text-xs whitespace-nowrap text-muted-foreground">
        {s.startedAt ? formatRelative(s.startedAt) : '—'}
      </TableCell>
      <TableCell className="py-2 pr-3">
        <RowMenu
          name={s.key}
          items={[
            { label: 'Open|menu', onSelect: () => router.push(href) },
            {
              label: actions.stepLabel(s),
              visible: actions.canExecute,
              onSelect: () => actions.onStep(s),
            },
            {
              label: 'Delete',
              visible: actions.canDelete(s),
              destructive: true,
              onSelect: () => actions.onDelete(s),
            },
          ]}
        />
      </TableCell>
    </TableRow>
  );
}
