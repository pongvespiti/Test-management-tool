'use client';

import { classesWithOtherStatus, type CatalogModelDTO } from '@tmt/shared';
import Link from 'next/link';
import { MonoId } from '@/components/common/mono-id';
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
import { useT } from '@/lib/i18n';
import { CATALOG_MARKET_STATUS_LABELS } from '@/lib/labels';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import type { CatalogSort } from './catalog-list-model';
import { classesInUse } from './class-status-model';
import { MarketStatusPill } from './market-status-pill';
import { RetiredPill } from './retired-pill';

/** The AC models: code with its markets, market status, classes, gen and reference number. */
export function CatalogTable({
  models,
  sort,
  onSort,
}: {
  models: readonly CatalogModelDTO[];
  sort: CatalogSort | null;
  onSort: (next: CatalogSort) => void;
}) {
  const t = useT();
  const head = { sort, onSort };
  return (
    <Table className="min-w-[760px]">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <SortableHead id="code" {...head} name="Model code" className={cn(TH, 'pl-5')}>
            {t('Model, markets')}
          </SortableHead>
          <SortableHead id="status" {...head} name="Market status" className={cn(TH, 'w-[190px]')}>
            {t('Market status')}
          </SortableHead>
          <TableHead className={cn(TH, 'w-[34%]')}>{t('Classes')}</TableHead>
          <SortableHead id="gen" {...head} name="Gen" className={cn(TH, 'w-[110px]')}>
            {t('Gen')}
          </SortableHead>
          <SortableHead id="ref" {...head} name="Reference" className={cn(TH, 'w-[110px] pr-5')}>
            {t('Ref.')}
          </SortableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {models.map((model) => (
          <ModelRow key={model.id} model={model} />
        ))}
      </TableBody>
    </Table>
  );
}

function ModelRow({ model }: { model: CatalogModelDTO }) {
  const t = useT();
  const classes = classesInUse(model.classes);
  return (
    <TableRow>
      <TableCell className="py-2.5 pl-5">
        <Link
          href={routes.catalogModel(model.id)}
          className="inline-flex min-h-6 items-center rounded text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <MonoId>{model.code}</MonoId>
        </Link>
        <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
          {model.markets.join(', ')}
          {model.retiredAt && <RetiredPill />}
        </span>
      </TableCell>
      <TableCell className="py-2.5">
        <MarketStatusPill status={model.marketStatus} />
        {classesWithOtherStatus(model).map((cls) => (
          <span key={cls.id} className="mt-1 block text-[13px] text-muted-foreground">
            {t('Class {size}: {status}', {
              size: cls.size,
              status: cls.marketStatus && CATALOG_MARKET_STATUS_LABELS[cls.marketStatus],
            })}
          </span>
        ))}
      </TableCell>
      <TableCell className="py-2.5 whitespace-normal">
        {classes.length === 0 ? (
          <span className="text-[13px] text-muted-foreground">{t('No classes yet')}</span>
        ) : (
          <ul aria-label={t('Classes')} className="flex flex-wrap gap-1">
            {classes.map((cls) => (
              <li
                key={cls.id}
                className="inline-flex h-6 min-w-8 items-center justify-center rounded-md bg-muted px-1.5 text-xs font-semibold tabular-nums"
              >
                {cls.size}
              </li>
            ))}
          </ul>
        )}
      </TableCell>
      <TableCell className="py-2.5 text-sm">{model.gen}</TableCell>
      <TableCell className="py-2.5 pr-5">
        <MonoId className="text-muted-foreground">{model.refNo}</MonoId>
      </TableCell>
    </TableRow>
  );
}
