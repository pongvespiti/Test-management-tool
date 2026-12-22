'use client';

import type {
  CatalogImportDetailDTO,
  CatalogImportSummaryKind,
  CatalogImportSummaryLineDTO,
} from '@tmt/shared';
import { Check, Info } from 'lucide-react';
import Link from 'next/link';
import { Fragment, useState } from 'react';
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
import { formatDate, pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import type { CatalogListTab } from '../manage-lists-dialog';

const summaryLabels = (t: TFunction): Record<CatalogImportSummaryKind, string> => ({
  models_added: t('Models added'),
  models_renamed: t('Models with a new code'),
  functions_added: t('Functions added to the list'),
  sizes_added: t('Classes added to the list'),
  sets_recorded: t('New SW/EEPROM sets'),
  sets_corrected: t('Corrected SW/EEPROM sets'),
  references_changed: t('New reference class'),
  spec_changed: t('Spec changes'),
  market_status_changed: t('Market status changed'),
  fields_changed: t('Model details changed'),
  models_missing: t('Models not in this file, kept'),
});

const LINK =
  'rounded text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring';
/** So many places of one line are shown at first. */
const PLACES_AT_FIRST = 12;

/** Lines about the model itself open its page; the others its history. */
const PAGE_KINDS: readonly CatalogImportSummaryKind[] = ['models_added', 'models_missing'];
const LIST_TABS: Partial<Record<CatalogImportSummaryKind, CatalogListTab>> = {
  functions_added: 'functions',
  sizes_added: 'sizes',
};

/** What a confirmed import did (picture 11c), for the last step and for past imports. */
export function ImportResult({
  result,
  onOpenLists,
}: {
  result: CatalogImportDetailDTO;
  /** Left out for people who may only read. */
  onOpenLists?: (tab: CatalogListTab) => void;
}) {
  const t = useT();
  const { stats, importedBy, importedAt, summary } = result;
  const same = stats.same + stats.warningOnly;
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex items-center gap-4 px-6 py-5">
        <span
          aria-hidden
          className="flex size-9 flex-none items-center justify-center rounded-full bg-[#ebfbee] text-success"
        >
          <Check className="size-4" />
        </span>
        <div>
          <h2 className="text-base font-semibold">{t('Import finished')}</h2>
          <p className="text-sm text-muted-foreground">
            {t('{name}, {date}. {changed} changed or added, {same} stayed the same.', {
              name: importedBy?.displayName ?? t('Unknown'),
              date: formatDate(importedAt),
              changed: pluralize(stats.added + stats.changed, 'model'),
              same,
            })}
          </p>
        </div>
      </div>
      {summary.length === 0 ? (
        <p className="border-t px-6 py-6 text-sm text-muted-foreground">
          {t('The file had nothing new. Nothing changed.')}
        </p>
      ) : (
        <Table className="min-w-[640px]">
          <TableHeader>
            <TableRow className={HEAD_ROW}>
              <TableHead className={cn(TH, 'w-[30%] pl-6')}>{t('What was imported')}</TableHead>
              <TableHead className={cn(TH, 'w-[90px]')}>{t('Count')}</TableHead>
              <TableHead className={TH}>{t('Where|import')}</TableHead>
              <TableHead className={cn(TH, 'w-[160px] pr-6')}>
                <span className="sr-only">{t('Open')}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {summary.map((line) => (
              <SummaryRow key={line.kind} line={line} onOpenLists={onOpenLists} />
            ))}
          </TableBody>
        </Table>
      )}
      <p className="flex items-start gap-2.5 border-t px-6 py-3 text-[13px] text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-4 flex-none" />
        {t(
          'Every change is in History with the file name. TMT does not undo a whole import. Correct a value on its model page.',
        )}
      </p>
    </Card>
  );
}

function SummaryRow({
  line: { kind, count, where },
  onOpenLists,
}: {
  line: CatalogImportSummaryLineDTO;
  onOpenLists?: (tab: CatalogListTab) => void;
}) {
  const t = useT();
  const [all, setAll] = useState(false);
  const shown = all ? where : where.slice(0, PLACES_AT_FIRST);
  const toPage = PAGE_KINDS.includes(kind);
  const hrefOf = (modelId: number) => routes.catalogModel(modelId, toPage ? undefined : 'history');
  // One place: a link at the end of the row, as in the picture. Several: each code is one.
  const linkText = toPage ? t('Open model') : t('Show in History');
  const listTab = LIST_TABS[kind];
  const single = where.length === 1 ? where[0]! : null;
  return (
    <TableRow>
      <TableCell className="py-3 pl-6 text-sm whitespace-normal">
        {summaryLabels(t)[kind]}
      </TableCell>
      <TableCell className="py-3 text-base font-semibold tabular-nums">{count}</TableCell>
      <TableCell className="py-3 text-sm whitespace-normal [overflow-wrap:anywhere]">
        {shown.map(({ text, modelId }, i) => (
          <Fragment key={text}>
            {i > 0 && ', '}
            {modelId !== null && !single ? (
              <Link href={hrefOf(modelId)} className={cn(LINK, 'font-mono text-[13px]')}>
                {text}
              </Link>
            ) : (
              <span className={modelId === null ? undefined : 'font-mono text-[13px]'}>{text}</span>
            )}
          </Fragment>
        ))}
        {where.length > PLACES_AT_FIRST && (
          <Button
            size="sm"
            variant="ghost"
            className="ml-1 h-6 px-1.5 text-primary"
            aria-expanded={all}
            onClick={() => setAll((v) => !v)}
          >
            {all ? t('Show fewer') : t('and {n} more', { n: where.length - PLACES_AT_FIRST })}
          </Button>
        )}
      </TableCell>
      <TableCell className="py-3 pr-6 text-right text-sm">
        {single && single.modelId !== null && (
          <Link
            href={hrefOf(single.modelId)}
            className={LINK}
            aria-label={`${linkText}: ${single.text}`}
          >
            {linkText}
          </Link>
        )}
        {listTab && onOpenLists && (
          <Button
            variant="link"
            className="h-auto p-0 font-normal no-underline hover:underline"
            onClick={() => onOpenLists(listTab)}
          >
            {t('Open lists')}
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}
