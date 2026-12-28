'use client';

import {
  serverClassLines,
  serverSummary,
  type CatalogModelDetailDTO,
  type CatalogServerFeatureRefDTO,
  type CatalogServerValueDTO,
  type ServerContext,
} from '@tmt/shared';
import { Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
import { cn } from '@/lib/utils';
import { FunctionName } from '../function-name';
import { ClassValueLines } from './class-value-lines';
import { ServerSummaryPill } from './server-pill';

const CELL = 'py-3 align-top text-sm whitespace-normal';

/** The features in use with the whole model and the value of each class (picture 6). */
export function ServerFeatureTable({
  model,
  features,
  values,
  context,
  market,
  onEdit,
}: {
  model: CatalogModelDetailDTO;
  features: readonly CatalogServerFeatureRefDTO[];
  /** Of this model only. */
  values: readonly CatalogServerValueDTO[];
  context: ServerContext;
  /** Shows what is true in this market; null = all markets, with their exceptions. */
  market: string | null;
  /** Left out for readers. */
  onEdit?: (feature: CatalogServerFeatureRefDTO) => void;
}) {
  const t = useT();
  return (
    <Table className="min-w-[760px]">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <TableHead className={cn(TH, 'w-[22%] pl-5')}>{t('Feature|server')}</TableHead>
          <TableHead className={cn(TH, 'w-[34%]')}>{t('Whole model')}</TableHead>
          <TableHead className={TH}>{t('Value of each class')}</TableHead>
          {onEdit && (
            <TableHead className={cn(TH, 'w-px')}>
              <span className="sr-only">{t('Actions')}</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {features.map((feature) => (
          <TableRow key={feature.id}>
            <TableCell className={cn(CELL, 'pl-5 font-semibold [overflow-wrap:anywhere]')}>
              <FunctionName fn={feature} />
            </TableCell>
            <TableCell className={CELL}>
              <ServerSummaryPill
                summary={serverSummary(
                  model,
                  feature.id,
                  values,
                  context,
                  market === null ? [] : [market],
                )}
              />
            </TableCell>
            <TableCell className={CELL}>
              <ClassValueLines
                lines={serverClassLines(model, feature.id, values, context, market)}
                context={context}
              />
            </TableCell>
            {onEdit && (
              <TableCell className={cn(CELL, 'pr-5 text-right')}>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={t('Edit {name}', { name: feature.name })}
                  onClick={() => onEdit(feature)}
                >
                  <Pencil /> {t('Edit')}
                </Button>
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
