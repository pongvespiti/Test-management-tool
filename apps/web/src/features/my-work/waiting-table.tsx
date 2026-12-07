'use client';

import type { MyWorkItemDTO } from '@tmt/shared';
import { ChevronRight, MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CasePriorityLabel } from '@/components/common/case-priority-label';
import { IconButton } from '@/components/common/icon-button';
import { MonoId } from '@/components/common/mono-id';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { UserAvatar } from '@/features/collab/user-avatar';
import { copyText } from '@/lib/clipboard';
import { formatShortDate } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { RESULT_LABELS } from '@/lib/labels';
import { notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { RESULT_TONES } from '@/lib/status';
import type { WaitingGroup, WaitingStatus } from './waiting-model';

/** Columns the View menu can hide (the case itself always stays). */
export const WAITING_COLUMNS = [
  { id: 'priority', label: 'Priority' },
  { id: 'run', label: 'Run' },
  { id: 'build', label: 'Build' },
  { id: 'due', label: 'Due' },
  { id: 'from', label: 'From' },
] as const;

/**
 * "Waiting for me" as a grouped table (board 2B): a folding header per result (NG, Blocked,
 * Untested) with its count, then the cases. A row opens the case in its run.
 */
export function WaitingTable({
  groups,
  projectId,
  show,
}: {
  groups: readonly WaitingGroup[];
  projectId: number;
  show: (column: (typeof WAITING_COLUMNS)[number]['id']) => boolean;
}) {
  const t = useT();
  const [closed, setClosed] = useState<ReadonlySet<WaitingStatus>>(new Set());
  const toggle = (status: WaitingStatus) =>
    setClosed((prev) => {
      const next = new Set(prev);
      if (!next.delete(status)) next.add(status);
      return next;
    });
  const columns = 3 + WAITING_COLUMNS.filter((c) => show(c.id)).length;
  return (
    <Table className="min-w-[900px]">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-[40px] pl-5">
            <span className="sr-only">{t('Result')}</span>
          </TableHead>
          {show('priority') && <TableHead className="w-[84px]">{t('Priority')}</TableHead>}
          <TableHead>{t('Case')}</TableHead>
          {show('run') && <TableHead className="w-[170px]">{t('Run')}</TableHead>}
          {show('build') && <TableHead className="w-[150px]">{t('Build')}</TableHead>}
          {show('due') && <TableHead className="w-[110px]">{t('Due')}</TableHead>}
          {show('from') && <TableHead className="w-[64px]">{t('From')}</TableHead>}
          <TableHead className="w-[52px]">
            <span className="sr-only">{t('Actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((group) => {
          const open = !closed.has(group.status);
          const label = RESULT_LABELS[group.status];
          return (
            <GroupRows
              key={group.status}
              group={group}
              open={open}
              label={label}
              columns={columns}
              projectId={projectId}
              show={show}
              onToggle={() => toggle(group.status)}
            />
          );
        })}
      </TableBody>
    </Table>
  );
}

function GroupRows({
  group,
  open,
  label,
  columns,
  projectId,
  show,
  onToggle,
}: {
  group: WaitingGroup;
  open: boolean;
  label: string;
  columns: number;
  projectId: number;
  show: (column: (typeof WAITING_COLUMNS)[number]['id']) => boolean;
  onToggle: () => void;
}) {
  const t = useT();
  return (
    <>
      <TableRow className="bg-muted/60 hover:bg-muted/60">
        <TableCell colSpan={columns} className="p-0">
          <button
            type="button"
            aria-expanded={open}
            aria-label={t('{name}, {count} cases', { name: label, count: group.items.length })}
            onClick={onToggle}
            className="flex h-10 w-full items-center gap-2 px-5 text-left text-sm font-semibold"
          >
            <ChevronRight
              aria-hidden
              className={`size-4 transition-transform ${open ? 'rotate-90' : ''}`}
            />
            {label}
            <Badge variant="secondary">{group.items.length}</Badge>
          </button>
        </TableCell>
      </TableRow>
      {open &&
        group.items.map((item) => (
          <WaitingRow key={item.runCaseId} item={item} projectId={projectId} show={show} />
        ))}
    </>
  );
}

function WaitingRow({
  item,
  projectId,
  show,
}: {
  item: MyWorkItemDTO;
  projectId: number;
  show: (column: (typeof WAITING_COLUMNS)[number]['id']) => boolean;
}) {
  const router = useRouter();
  const to = routes.run(projectId, item.runId, { case: item.runCaseId });
  return (
    <TableRow className="cursor-pointer" onClick={() => router.push(to)}>
      <TableCell className="pl-5">
        <span
          aria-hidden
          className="block size-[9px] rounded-full"
          style={{ background: RESULT_TONES[item.status].bar }}
        />
      </TableCell>
      {show('priority') && (
        <TableCell>
          <CasePriorityLabel priority={item.priority} />
        </TableCell>
      )}
      <TableCell className="max-w-[420px] whitespace-normal">
        <MonoId>{item.displayId}</MonoId>
        <Link
          href={to}
          onClick={(e) => e.stopPropagation()}
          className="ml-2 font-medium hover:underline"
        >
          {item.title}
        </Link>
      </TableCell>
      {show('run') && (
        <TableCell>
          <span className="font-mono text-[13px]">{item.runCode}</span>
          <span className="block text-xs text-muted-foreground">{item.planDocNo}</span>
        </TableCell>
      )}
      {show('build') && (
        <TableCell className="font-mono text-xs">
          {item.build?.name ?? <span className="text-muted-foreground">—</span>}
        </TableCell>
      )}
      {show('due') && (
        <TableCell className="text-sm whitespace-nowrap">{formatShortDate(item.dueDate)}</TableCell>
      )}
      {show('from') && (
        <TableCell>
          {item.from ? (
            <UserAvatar user={item.from} size={24} />
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </TableCell>
      )}
      <TableCell onClick={(e) => e.stopPropagation()}>
        <WaitingRowMenu item={item} projectId={projectId} />
      </TableCell>
    </TableRow>
  );
}

/** The "⋯" menu of a case: open it in its run, open the run page, copy the link. */
function WaitingRowMenu({ item, projectId }: { item: MyWorkItemDTO; projectId: number }) {
  const t = useT();
  const router = useRouter();
  const to = routes.run(projectId, item.runId, { case: item.runCaseId });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={translateNow('Actions for {name}', { name: item.displayId })}>
          <MoreHorizontal />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => router.push(to)}>{t('Open case')}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push(routes.run(projectId, item.runId))}>
          {t('Open run')}
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={async () => {
            if (await copyText(`${window.location.origin}${to}`)) notifySuccess('Link copied.');
          }}
        >
          {t('Copy link')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
