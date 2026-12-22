'use client';

import {
  groupCatalogHistory,
  type CatalogHistoryEntryDTO,
  type CatalogHistoryGroup,
} from '@tmt/shared';
import { ChevronDown, ChevronRight, History } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { formatDateTime, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useCatalogHistory } from '@/services/catalog';
import {
  historyAction,
  historySubject,
  historyValues,
  operationAction,
  operationSubjects,
} from './catalog-history-model';

/** Saved together, up to this many changes stand open (a rename of a large model stays folded). */
const OPEN_UP_TO = 3;
const CELL = 'py-3 align-top whitespace-normal';

/** Every change of a model and its classes, newest first; what was saved together is one row. */
export function HistoryTab({ modelId }: { modelId: number }) {
  const t = useT();
  const query = useCatalogHistory({ modelId });
  const groups = useMemo(() => groupCatalogHistory(query.data ?? []), [query.data]);
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <QueryState query={query}>
        {groups.length === 0 ? (
          <EmptyState
            compact
            icon={<History className="size-6" strokeWidth={1.6} />}
            title={t('No changes yet')}
          />
        ) : (
          <>
            {/* Fixed layout: a long note must not take the room of the value beside it. */}
            <Table className="min-w-[760px] table-fixed">
              <TableHeader>
                <TableRow className={cn(HEAD_ROW, 'border-t-0')}>
                  <TableHead className={cn(TH, 'w-[190px] pl-5')}>{t('Date and person')}</TableHead>
                  <TableHead className={cn(TH, 'w-[26%]')}>{t('What')}</TableHead>
                  <TableHead className={TH}>{t('Before')}</TableHead>
                  <TableHead className={cn(TH, 'pr-5')}>{t('After')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((group) => (
                  <OperationRows key={group.operationId} group={group} />
                ))}
              </TableBody>
            </Table>
            <p className="border-t px-5 py-3 text-[13px] text-muted-foreground">
              {t('{changes}, newest first', {
                changes: pluralize(query.data?.length ?? 0, 'change'),
              })}
            </p>
          </>
        )}
      </QueryState>
    </Card>
  );
}

/** One saved operation: a single change in full, several folded behind "Show 5 changes". */
function OperationRows({ group }: { group: CatalogHistoryGroup }) {
  const t = useT();
  // Within one operation in the order it was saved: a new model comes before its classes.
  const entries = [...group.entries].sort((a, b) => a.id - b.id);
  const single = entries.length === 1 ? entries[0]! : null;
  // Everything in it is new: nothing stood there before.
  const added = entries.every((e) => e.action === 'created');
  // The old and new values of a small edit are what people come for: show them at once.
  const [open, setOpen] = useState(!added && entries.length <= OPEN_UP_TO);
  const changes = pluralize(entries.length, 'change');
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <>
      <TableRow>
        <TableCell className={cn(CELL, 'pl-5 text-[13px]')}>
          <span className="block">{formatDateTime(group.at)}</span>
          <span className="block text-muted-foreground">
            {group.user?.displayName ?? t('Unknown')}
          </span>
        </TableCell>
        <What
          subject={historySubject(entries[0]!, t)}
          action={single ? historyAction(single, t) : operationAction(entries, t)}
        />
        {single ? (
          <Values entry={single} />
        ) : (
          <>
            {added && <TableCell className={cn(CELL, 'text-sm')}>—</TableCell>}
            <TableCell
              colSpan={added ? 1 : 2}
              className={cn(CELL, 'pr-5 text-sm [overflow-wrap:anywhere]')}
            >
              <span className="block">{operationSubjects(entries, t)}</span>
              <Button
                size="sm"
                variant="ghost"
                className="-ml-2 h-7 px-2 text-primary"
                aria-expanded={open}
                onClick={() => setOpen((v) => !v)}
              >
                <Chevron aria-hidden />
                {t(open ? 'Hide {changes}' : 'Show {changes}', { changes })}
              </Button>
            </TableCell>
          </>
        )}
      </TableRow>
      {!single &&
        open &&
        entries.map((entry) => (
          <TableRow key={entry.id} className="bg-muted/40">
            <TableCell className="pl-5" />
            <What subject={historySubject(entry, t)} action={historyAction(entry, t)} />
            <Values entry={entry} />
          </TableRow>
        ))}
    </>
  );
}

function What({ subject, action }: { subject: string; action: string }) {
  return (
    <TableCell className={cn(CELL, '[overflow-wrap:anywhere]')}>
      <span className="block text-sm font-semibold">{subject}</span>
      <span className="block text-[13px] text-muted-foreground">{action}</span>
    </TableCell>
  );
}

function Values({ entry }: { entry: CatalogHistoryEntryDTO }) {
  const t = useT();
  return (
    <>
      <TableCell className={cn(CELL, 'text-sm [overflow-wrap:anywhere]')}>
        {historyValues(entry, 'before', t) ?? '—'}
      </TableCell>
      <TableCell className={cn(CELL, 'pr-5 text-sm [overflow-wrap:anywhere]')}>
        {historyValues(entry, 'after', t) ?? '—'}
      </TableCell>
    </>
  );
}
