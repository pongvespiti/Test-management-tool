'use client';

import type { CatalogHistoryEntryDTO } from '@tmt/shared';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TableCell } from '@/components/ui/table';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { historySupport } from './app-support/app-plan-changes';
import { AppSupportPill } from './app-support/app-support-pill';
import {
  historyValues,
  isSetEntry,
  setHistoryValues,
  specHistoryLines,
} from './catalog-history-model';
import { isReviewEntry } from './change-points/review-history';
import { ReviewCells } from './change-points/review-history-cells';
import { SetHistoryCell } from './set-history-values';

export const HISTORY_CELL = 'py-3 align-top whitespace-normal';
const CELL = HISTORY_CELL;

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

/** Old and new value of one change, in the two columns. */
export function HistoryValues({ entry }: { entry: CatalogHistoryEntryDTO }) {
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
