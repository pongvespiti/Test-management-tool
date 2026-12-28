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
import { AppSupportPill } from './app-support/app-support-pill';
import type { CatalogSort } from './catalog-list-model';
import { ClassChips } from './class-chips';
import { MarketStatusPill } from './market-status-pill';
import { MissingPill } from './missing-pill';
import { RetiredPill } from './retired-pill';

/** The AC models: code with its markets, market status, app support, classes, gen and reference number. */
export function CatalogTable({
  models,
  ids,
  sort,
  onSort,
}: {
  models: readonly CatalogModelDTO[];
  /** Text of the SW/EEPROM filter; each row says which classes have it. */
  ids: string;
  sort: CatalogSort | null;
  onSort: (next: CatalogSort) => void;
}) {
  const t = useT();
  const head = { sort, onSort };
  return (
    <Table className="min-w-[940px]">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <SortableHead id="code" {...head} name="Model code" className={cn(TH, 'pl-5')}>
            {t('Model, markets')}
          </SortableHead>
          <SortableHead id="status" {...head} name="Market status" className={cn(TH, 'w-[150px]')}>
            {t('Market status')}
          </SortableHead>
          <TableHead className={cn(TH, 'w-[210px]')}>{t('App support')}</TableHead>
          <TableHead className={cn(TH, 'w-[28%]')}>{t('Classes with IDs')}</TableHead>
          <SortableHead id="gen" {...head} name="Gen" className={cn(TH, 'w-[90px]')}>
            {t('Gen')}
          </SortableHead>
          <SortableHead id="ref" {...head} name="Reference" className={cn(TH, 'w-[100px] pr-5')}>
            {t('Ref.')}
          </SortableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {models.map((model) => (
          <ModelRow key={model.id} model={model} ids={ids} />
        ))}
      </TableBody>
    </Table>
  );
}

function ModelRow({ model, ids }: { model: CatalogModelDTO; ids: string }) {
  const t = useT();
  return (
    <TableRow>
      <TableCell className="py-2.5 pl-5">
        <Link
          href={routes.catalogModel(model.id)}
          className="inline-flex min-h-6 items-center rounded text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <MonoId>{model.code}</MonoId>
        </Link>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
          {model.markets.join(', ')}
          {model.retiredAt && <RetiredPill />}
          {model.missingSince && <MissingPill since={model.missingSince} />}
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
      <TableCell className="py-2.5">
        <AppSupportPill support={model.appSupport} />
      </TableCell>
      <TableCell className="py-2.5 whitespace-normal">
        <ClassChips model={model} ids={ids} />
      </TableCell>
      <TableCell className="py-2.5 text-sm">{model.gen}</TableCell>
      <TableCell className="py-2.5 pr-5">
        <MonoId className="text-muted-foreground">{model.refNo}</MonoId>
      </TableCell>
    </TableRow>
  );
}
