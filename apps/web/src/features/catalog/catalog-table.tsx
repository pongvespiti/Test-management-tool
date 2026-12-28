'use client';

import { classesWithOtherStatus, type CatalogModelDTO } from '@tmt/shared';
import Link from 'next/link';
import { memo } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { usePinnedCells, type PinnedCells } from '@/components/common/pinned-cells';
import { SortableHead } from '@/components/common/sortable-head';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TH } from '@/features/reports/report-ui';
import { useRowsInSteps } from '@/hooks/use-rows-in-steps';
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
import type { ModelsServer } from './server/models-server';
import { ServerCountsCell } from './server/server-counts-cell';
import { WaitingPill } from './waiting-pill';

/** The model stays in place while the table scrolls sideways. */
const MODEL = 'code';
const PINNED = [MODEL];

/** The AC models: code with its markets, market status, app support, classes, server features, gen and reference number. */
export function CatalogTable({
  models,
  server,
  ids,
  sort,
  onSort,
}: {
  models: readonly CatalogModelDTO[];
  server: ModelsServer;
  /** Text of the SW/EEPROM filter; each row says which classes have it. */
  ids: string;
  sort: CatalogSort | null;
  onSort: (next: CatalogSort) => void;
}) {
  const t = useT();
  const rows = useRowsInSteps(models);
  const head = { sort, onSort };
  // No column for a list of features that is empty.
  const withServer = server.features.length > 0;
  const [attach, pins] = usePinnedCells(
    [MODEL, 'status', 'app', 'classes', ...(withServer ? ['server'] : []), 'gen', 'ref'],
    PINNED,
  );
  return (
    <Table ref={attach} className={withServer ? 'min-w-[1120px]' : 'min-w-[940px]'}>
      <TableHeader>
        <TableRow className="border-t bg-muted hover:bg-muted">
          <SortableHead id="code" {...head} name="Model code" {...pins.cell(MODEL, cn(TH, 'pl-5'))}>
            {t('Model, markets')}
          </SortableHead>
          <SortableHead id="status" {...head} name="Market status" className={cn(TH, 'w-[150px]')}>
            {t('Market status')}
          </SortableHead>
          <TableHead className={cn(TH, 'w-[210px]')}>{t('App support')}</TableHead>
          <TableHead className={cn(TH, 'w-[28%]')}>{t('Classes with IDs')}</TableHead>
          {withServer && (
            <TableHead className={cn(TH, 'w-[190px]')}>{t('Server features')}</TableHead>
          )}
          <SortableHead id="gen" {...head} name="Gen" className={cn(TH, 'w-[90px]')}>
            {t('Gen')}
          </SortableHead>
          <SortableHead id="ref" {...head} name="Reference" className={cn(TH, 'w-[100px] pr-5')}>
            {t('Ref.')}
          </SortableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((model) => (
          <ModelRow
            key={model.id}
            model={model}
            server={withServer ? server : null}
            ids={ids}
            pins={pins}
          />
        ))}
      </TableBody>
    </Table>
  );
}

/** Kept while its model is the same: a filter draws only the rows it adds. */
const ModelRow = memo(function ModelRow({
  model,
  server,
  ids,
  pins,
}: {
  model: CatalogModelDTO;
  /** Null = without the column. */
  server: ModelsServer | null;
  ids: string;
  pins: PinnedCells;
}) {
  const t = useT();
  return (
    <TableRow className="bg-card">
      <TableCell {...pins.cell(MODEL, 'py-2.5 pl-5')}>
        <Link
          href={routes.catalogModel(model.id)}
          className="inline-flex min-h-6 items-center rounded text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <MonoId>{model.code}</MonoId>
        </Link>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
          {model.markets.join(', ')}
          {model.retiredAt && <RetiredPill />}
          {model.waiting > 0 && <WaitingPill count={model.waiting} />}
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
      {server && (
        <TableCell className="py-2.5">
          <ServerCountsCell counts={server.countsOf(model)} features={server.features} />
        </TableCell>
      )}
      <TableCell className="py-2.5 text-sm">{model.gen}</TableCell>
      <TableCell className="py-2.5 pr-5">
        <MonoId className="text-muted-foreground">{model.refNo}</MonoId>
      </TableCell>
    </TableRow>
  );
});
