'use client';

import type {
  AppSupportWords,
  CatalogProposalRefDTO,
  CatalogHistoryEntryDTO,
  CatalogHistoryGroup,
} from '@tmt/shared';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TableCell, TableRow } from '@/components/ui/table';
import { formatDateTime, pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { RunCode } from './approvals/proposal-parts';
import { ProposalStatusPill } from './approvals/proposal-status-pill';
import {
  groupReason,
  historyAction,
  historyPerson,
  historySubject,
  importSource,
  operationAction,
  operationSubjects,
  proposalReason,
} from './catalog-history-model';
import { reviewReason, reviewSubject } from './change-points/review-history';
import { PointRows, ReviewCells } from './change-points/review-history-cells';
import { HISTORY_CELL as CELL, HistoryValues } from './history-value-cells';
import { historyLines, type HistoryLine } from './history-views';
import { serverHistoryValue, serverHistoryWhere } from './server/server-history-texts';

/** Saved together, up to this many changes stand open (a rename of a large model stays folded). */
const OPEN_UP_TO = 3;

/** A change to the label or the change points of a set, once for all classes that use it. */
export function ReviewRows({
  group,
  review,
}: {
  group: CatalogHistoryGroup;
  review: CatalogHistoryEntryDTO;
}) {
  const t = useT();
  const points = review.action === 'finalised' ? (review.after?.points ?? []) : [];
  return (
    <>
      <TableRow className={points.length > 0 ? 'border-b-0' : undefined}>
        <DateAndPerson group={group} />
        <What subject={reviewSubject(group.entries, t)} action={historyAction(review, t)} />
        <ReviewCells entry={review} pointsBelow={review.action === 'finalised'} />
        <Reason text={reviewReason(review, t)} />
      </TableRow>
      <PointRows points={points} />
    </>
  );
}

function DateAndPerson({ group }: { group: CatalogHistoryGroup }) {
  const t = useT();
  const [entry] = group.entries;
  return (
    <TableCell className={cn(CELL, 'pl-5 text-[13px]')}>
      <span className="block">{formatDateTime(group.at)}</span>
      <span className="block text-muted-foreground">
        {entry ? historyPerson(entry, t) : t('Unknown')}
      </span>
    </TableCell>
  );
}

/** One saved operation: a single change in full, several folded behind "Show 5 changes". */
export function OperationRows({
  group,
  words,
}: {
  group: CatalogHistoryGroup;
  words: ReadonlyMap<number, AppSupportWords>;
}) {
  const t = useT();
  // Within one operation in the order it was saved: a new model comes before its classes.
  const entries = [...group.entries].sort((a, b) => a.id - b.id);
  const lines = historyLines(entries);
  const single = lines.length === 1 ? lines[0]! : null;
  // Everything in it is new: nothing stood there before.
  const added = entries.every((e) => e.action === 'created' && e.entityType !== 'server_value');
  // The old and new values of a small edit are what people come for: show them at once.
  const [open, setOpen] = useState(!added && lines.length <= OPEN_UP_TO);
  const changes = pluralize(lines.length, 'change');
  const source = importSource(entries[0]!, t);
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <>
      <TableRow>
        <DateAndPerson group={group} />
        <What
          subject={source && !single ? t('Import from Excel') : historySubject(entries[0]!, t)}
          action={single ? lineAction(single, t, words) : source ? '' : operationAction(entries, t)}
          waiting={entries.some((e) => e.action === 'proposed' && e.proposal?.status === 'waiting')}
        />
        {single ? (
          <LineValues line={single} />
        ) : (
          <>
            {added && <TableCell className={cn(CELL, 'text-sm')}>—</TableCell>}
            <TableCell
              colSpan={added ? 1 : 2}
              className={cn(CELL, 'text-sm [overflow-wrap:anywhere]')}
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
        {entries[0]!.proposal ? (
          <ProposalReason entry={entries[0]!} proposal={entries[0]!.proposal} />
        ) : (
          <Reason text={groupReason(group, t)} source={source} />
        )}
      </TableRow>
      {!single &&
        open &&
        lines.map((line) => (
          <TableRow key={line.entry.id} className="bg-muted/40">
            <TableCell className="pl-5" />
            {line.server ? (
              <What subject={line.server.featureName} action={serverHistoryWhere(line.server, t)} />
            ) : (
              <What
                subject={historySubject(line.entry, t)}
                action={historyAction(line.entry, t, words)}
              />
            )}
            <LineValues line={line} />
            {/* One reason for all of them already stands in the row above. */}
            <Reason text={group.reason === null && !line.entry.proposal ? line.entry.reason : ''} />
          </TableRow>
        ))}
    </>
  );
}

/** What a change that stands alone did; the feature is not in its subject "Server features". */
const lineAction = (
  { entry, server }: HistoryLine,
  t: TFunction,
  words: ReadonlyMap<number, AppSupportWords>,
): string =>
  server
    ? `${server.featureName}: ${serverHistoryWhere(server, t)}`
    : historyAction(entry, t, words);

function LineValues({ line: { entry, server } }: { line: HistoryLine }) {
  const t = useT();
  if (!server) return <HistoryValues entry={entry} />;
  return (
    <>
      <TableCell className={cn(CELL, 'text-sm')}>{serverHistoryValue(server.before, t)}</TableCell>
      <TableCell className={cn(CELL, 'text-sm')}>{serverHistoryValue(server.after, t)}</TableCell>
    </>
  );
}

function What({
  subject,
  action,
  waiting = false,
}: {
  subject: string;
  action: string;
  /** A request that nobody has decided yet. */
  waiting?: boolean;
}) {
  return (
    <TableCell className={cn(CELL, '[overflow-wrap:anywhere]')}>
      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold">
        {subject}
        {waiting && <ProposalStatusPill status="waiting" />}
      </span>
      <span className="block text-[13px] text-muted-foreground">{action}</span>
    </TableCell>
  );
}

/** The words of a request or of its answer, and the run the IDs were read in. */
function ProposalReason({
  entry,
  proposal: { runLeft, evidence },
}: {
  entry: CatalogHistoryEntryDTO;
  proposal: CatalogProposalRefDTO;
}) {
  const t = useT();
  return (
    <TableCell className={cn(CELL, 'pr-5 text-[13px] [overflow-wrap:anywhere]')}>
      {proposalReason(entry, t)}{' '}
      {/* It was read again before the decision, so the IDs are not those of this run. */}
      {!runLeft && <RunCode evidence={evidence} />}
    </TableCell>
  );
}

/** `source`: the Excel file, for what an import wrote. */
function Reason({ text, source }: { text: string | null; source?: string | null }) {
  return (
    <TableCell className={cn(CELL, 'pr-5 text-[13px] [overflow-wrap:anywhere]')}>
      {source && <span className="block">{source}</span>}
      {text ?? (source ? null : '—')}
    </TableCell>
  );
}
