'use client';

import {
  appSupportHistoryWords,
  groupCatalogHistory,
  type AppSupportWords,
  type CatalogHistoryEntryDTO,
  type CatalogHistoryGroup,
  type CatalogModelDetailDTO,
} from '@tmt/shared';
import { ChevronDown, ChevronRight, History } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { FilterBar } from '@/components/common/filter-bar';
import { ValueMenu } from '@/components/common/value-menu';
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
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useCatalogHistory } from '@/services/catalog';
import { historySupport } from './app-support/app-plan-changes';
import { AppSupportPill } from './app-support/app-support-pill';
import {
  groupReason,
  historyAction,
  historySubject,
  historyValues,
  importSource,
  isSetEntry,
  operationAction,
  operationSubjects,
  setHistoryValues,
  specHistoryLines,
} from './catalog-history-model';
import {
  isReviewEntry,
  reviewOf,
  reviewReason,
  reviewSubject,
} from './change-points/review-history';
import { PointRows, ReviewCells } from './change-points/review-history-cells';
import { SetHistoryCell } from './set-history-values';

/** Saved together, up to this many changes stand open (a rename of a large model stays folded). */
const OPEN_UP_TO = 3;
const CELL = 'py-3 align-top whitespace-normal';

/**
 * Every change of a model and its classes, newest first; what was saved together is one row.
 * `?class=` leaves only the changes of one class.
 */
export function HistoryTab({ model }: { model: CatalogModelDetailDTO }) {
  const t = useT();
  const query = useCatalogHistory({ modelId: model.id });
  const [params, setParams] = useUrlSearchParams();
  const cls = model.classes.find((c) => String(c.id) === params.get('class'));
  const classId = cls?.id;
  const entries = useMemo(
    () => (query.data ?? []).filter((e) => classId === undefined || e.classId === classId),
    [query.data, classId],
  );
  const groups = useMemo(() => groupCatalogHistory(entries), [entries]);
  // From all rows: the oldest one that plans a version is the first plan, whatever is filtered.
  const words = useMemo(() => appSupportHistoryWords(query.data ?? []), [query.data]);
  // A change to a set is drawn once, whatever number of classes it has a row for.
  const count = groups.reduce((sum, g) => sum + (reviewOf(g) ? 1 : g.entries.length), 0);
  const filterByClass = (id: string | null) =>
    setParams((prev) => {
      if (id) prev.set('class', id);
      else prev.delete('class');
      return prev;
    });
  return (
    <Card className="gap-0 overflow-hidden py-0">
      {model.classes.length > 0 && (
        <FilterBar
          search={null}
          onClearAll={() => filterByClass(null)}
          filters={[
            {
              id: 'class',
              label: 'Class',
              chip: cls ? String(cls.size) : null,
              onRemove: () => filterByClass(null),
              menu: (
                <ValueMenu
                  name="Class"
                  single
                  options={model.classes.map((c) => ({
                    value: String(c.id),
                    label: `${c.size} (${c.code})`,
                  }))}
                  selected={cls ? [String(cls.id)] : []}
                  onChange={([id]) => filterByClass(id ?? null)}
                />
              ),
            },
          ]}
        />
      )}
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
            <Table className="min-w-[940px] table-fixed">
              <TableHeader>
                <TableRow className={HEAD_ROW}>
                  <TableHead className={cn(TH, 'w-[176px] pl-5')}>{t('Date and person')}</TableHead>
                  <TableHead className={cn(TH, 'w-[17%]')}>{t('What')}</TableHead>
                  <TableHead className={TH}>{t('Before')}</TableHead>
                  <TableHead className={TH}>{t('After')}</TableHead>
                  <TableHead className={cn(TH, 'w-[190px] pr-5')}>
                    {t('Reason or source')}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((group) => {
                  const review = reviewOf(group);
                  return review ? (
                    <ReviewRows key={group.operationId} group={group} review={review} />
                  ) : (
                    <OperationRows key={group.operationId} group={group} words={words} />
                  );
                })}
              </TableBody>
            </Table>
            <p className="border-t px-5 py-3 text-[13px] text-muted-foreground">
              {t('{changes}, newest first', {
                changes: pluralize(count, 'change'),
              })}
            </p>
          </>
        )}
      </QueryState>
    </Card>
  );
}

/** A change to the label or the change points of a set, once for all classes that use it. */
function ReviewRows({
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
  return (
    <TableCell className={cn(CELL, 'pl-5 text-[13px]')}>
      <span className="block">{formatDateTime(group.at)}</span>
      <span className="block text-muted-foreground">{group.user?.displayName ?? t('Unknown')}</span>
    </TableCell>
  );
}

/** One saved operation: a single change in full, several folded behind "Show 5 changes". */
function OperationRows({
  group,
  words,
}: {
  group: CatalogHistoryGroup;
  words: ReadonlyMap<number, AppSupportWords>;
}) {
  const t = useT();
  // Within one operation in the order it was saved: a new model comes before its classes.
  const entries = [...group.entries].sort((a, b) => a.id - b.id);
  const single = entries.length === 1 ? entries[0]! : null;
  // Everything in it is new: nothing stood there before.
  const added = entries.every((e) => e.action === 'created');
  // The old and new values of a small edit are what people come for: show them at once.
  const [open, setOpen] = useState(!added && entries.length <= OPEN_UP_TO);
  const changes = pluralize(entries.length, 'change');
  const source = importSource(entries[0]!, t);
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <>
      <TableRow>
        <DateAndPerson group={group} />
        <What
          subject={source && !single ? t('Import from Excel') : historySubject(entries[0]!, t)}
          action={
            single ? historyAction(single, t, words) : source ? '' : operationAction(entries, t)
          }
        />
        {single ? (
          <Values entry={single} />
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
        <Reason text={groupReason(group, t)} source={source} />
      </TableRow>
      {!single &&
        open &&
        entries.map((entry) => (
          <TableRow key={entry.id} className="bg-muted/40">
            <TableCell className="pl-5" />
            <What subject={historySubject(entry, t)} action={historyAction(entry, t, words)} />
            <Values entry={entry} />
            {/* One reason for all of them already stands in the row above. */}
            <Reason text={group.reason === null ? entry.reason : ''} />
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

/** `source`: the Excel file, for what an import wrote. */
function Reason({ text, source }: { text: string | null; source?: string | null }) {
  return (
    <TableCell className={cn(CELL, 'pr-5 text-[13px] [overflow-wrap:anywhere]')}>
      {source && <span className="block">{source}</span>}
      {text ?? (source ? null : '—')}
    </TableCell>
  );
}

/** So many cells of a spec save stand open. */
const CELLS_OPEN_UP_TO = 5;

/** The cells of one spec save, each with the value before and after. */
function SpecValues({ entry }: { entry: CatalogHistoryEntryDTO }) {
  const t = useT();
  const lines = specHistoryLines(entry, t);
  const [all, setAll] = useState(false);
  const shown = all ? lines : lines.slice(0, CELLS_OPEN_UP_TO);
  return (
    <TableCell colSpan={2} className={cn(CELL, 'text-sm [overflow-wrap:anywhere]')}>
      <ul>
        {shown.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
      {lines.length > CELLS_OPEN_UP_TO && (
        <Button
          size="sm"
          variant="ghost"
          className="-ml-2 h-7 px-2 text-primary"
          aria-expanded={all}
          onClick={() => setAll((v) => !v)}
        >
          {all
            ? t('Show fewer')
            : t('Show {changes}', { changes: pluralize(lines.length, 'change') })}
        </Button>
      )}
    </TableCell>
  );
}

/** A pill on each side. No side of a first set; a cleared one went to Not set. */
function AppSupportValues({ entry }: { entry: CatalogHistoryEntryDTO }) {
  return (
    <>
      <TableCell className={cn(CELL, 'text-sm')}>
        {entry.before ? <AppSupportPill support={historySupport(entry.before)} /> : '—'}
      </TableCell>
      <TableCell className={cn(CELL, 'text-sm')}>
        <AppSupportPill support={historySupport(entry.after)} />
      </TableCell>
    </>
  );
}

function Values({ entry }: { entry: CatalogHistoryEntryDTO }) {
  const t = useT();
  if (entry.entityType === 'spec') return <SpecValues entry={entry} />;
  if (entry.entityType === 'app_support') return <AppSupportValues entry={entry} />;
  if (isReviewEntry(entry)) return <ReviewCells entry={entry} />;
  if (isSetEntry(entry))
    return (
      <>
        <TableCell className={cn(CELL, 'text-sm')}>
          <SetHistoryCell values={setHistoryValues(entry, 'before', t)} />
        </TableCell>
        <TableCell className={cn(CELL, 'text-sm')}>
          <SetHistoryCell values={setHistoryValues(entry, 'after', t)} />
        </TableCell>
      </>
    );
  return (
    <>
      <TableCell className={cn(CELL, 'text-sm [overflow-wrap:anywhere]')}>
        {historyValues(entry, 'before', t) ?? '—'}
      </TableCell>
      <TableCell className={cn(CELL, 'text-sm [overflow-wrap:anywhere]')}>
        {historyValues(entry, 'after', t) ?? '—'}
      </TableCell>
    </>
  );
}
