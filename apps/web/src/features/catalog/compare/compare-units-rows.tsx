'use client';

import {
  CATALOG_COMPARED_ID_PLACES,
  catalogIdComparisonWord,
  type CatalogComparedIdPlace,
  type CatalogSpecComparison,
} from '@tmt/shared';
import { Columns2 } from 'lucide-react';
import Link from 'next/link';
import { memo } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { TableCell, TableHead, TableRow } from '@/components/ui/table';
import { pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { CELL_RING } from '../matrix-cell-styles';
import { SetLabelPill } from '../set-label-pill';
import type { CompareRole, CompareUnit, ShownGroup } from './compare-units-model';
import { CompareWord } from './compare-word';

/** Heights are fixed, so that the rows that are not drawn have a known one; no text may wrap out. */
export const GROUP_ROW_HEIGHT = 48;
export const UNIT_ROW_HEIGHT = 58;
export const COMPARE_COLUMNS = CATALOG_COMPARED_ID_PLACES.length + 2;

const CELL = 'border-b px-3 py-0 first:pl-5 last:pr-5';

interface RowPlace {
  rowKey: string;
  ariaRow: number;
}

/** "Same in 24 of 37, 3 differ, 10 cannot be compared"; a part without functions is left out. */
function countsText({ counts, total }: CatalogSpecComparison, t: TFunction): string {
  const parts = [t('Same in {n} of {total}', { n: counts.same, total })];
  if (counts.different > 0)
    parts.push(counts.different === 1 ? t('1 differs') : t('{n} differ', { n: counts.different }));
  if (counts.unknown > 0) parts.push(t('{n} cannot be compared', { n: counts.unknown }));
  return parts.reduce((a, b) => t('{a}, {b}|counts', { a, b }));
}

/** The indoor SW number, how many units have it and how their functions compare. */
export const CompareGroupRow = memo(function CompareGroupRow({
  shown: { group, units },
  functions,
  rowKey,
  ariaRow,
}: RowPlace & {
  shown: ShownGroup;
  /** Of the whole group; undefined when it has one unit. */
  functions: CatalogSpecComparison | undefined;
}) {
  const t = useT();
  const { swIndoor } = group;
  const count = pluralize(group.units.length, 'unit');
  return (
    <TableRow
      data-key={rowKey}
      aria-rowindex={ariaRow}
      style={{ height: GROUP_ROW_HEIGHT }}
      className="bg-muted hover:bg-muted"
    >
      <TableCell colSpan={COMPARE_COLUMNS} className={CELL}>
        <div className="flex items-center gap-x-5">
          <span className="flex min-w-0 flex-none items-baseline gap-2">
            <span className="text-muted-foreground">{t('SW indoor')}</span>
            <MonoId className="max-w-[260px] truncate text-sm font-semibold">{swIndoor}</MonoId>
          </span>
          <span className="flex-none whitespace-nowrap">
            {units.length === group.units.length
              ? count
              : t('{n} of {units} shown', { n: units.length, units: count })}
          </span>
          <span className="line-clamp-2 min-w-0 flex-1 leading-[18px]">
            {functions &&
              functions.total > 0 &&
              t('Functions, app and remote: {counts}', { counts: countsText(functions, t) })}
          </span>
          {functions && (
            <Button asChild size="sm" variant="outline" className="flex-none">
              <Link
                href={routes.catalogCompareFunctions({ sw: swIndoor })}
                aria-label={t('Compare functions of {id}', { id: swIndoor })}
              >
                <Columns2 aria-hidden /> {t('Compare functions')}
              </Link>
            </Button>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
});

/** One unit: its code, its other three IDs beside those of the first unit, and its label. */
export const CompareUnitRow = memo(function CompareUnitRow({
  unit: { model, cls },
  first,
  role,
  rowKey,
  ariaRow,
}: RowPlace & { unit: CompareUnit; first: CompareUnit; role: CompareRole }) {
  const t = useT();
  const about = [model.code, ...model.markets].join(', ');
  return (
    <TableRow
      data-key={rowKey}
      aria-rowindex={ariaRow}
      style={{ height: UNIT_ROW_HEIGHT }}
      className={cn(role === 'compared_with' && 'bg-muted/30')}
    >
      <TableHead scope="row" className={cn(CELL, 'text-left font-normal')}>
        <span className="flex items-baseline gap-2.5 leading-5">
          <Link
            href={routes.catalogModel(model.id, 'classes')}
            className={cn('truncate text-primary hover:underline', CELL_RING)}
          >
            <MonoId>{cls.code}</MonoId>
          </Link>
          {role === 'compared_with' && (
            <span className="text-[13px] font-medium whitespace-nowrap">
              {t('Compared with|unit')}
            </span>
          )}
        </span>
        <span title={about} className="block truncate text-[13px] leading-5 text-muted-foreground">
          {about}
        </span>
      </TableHead>
      {CATALOG_COMPARED_ID_PLACES.map((place) => (
        <TableCell key={place} className={CELL}>
          <IdCell unit={cls} first={role === 'other' ? first.cls : null} place={place} />
        </TableCell>
      ))}
      <TableCell className={CELL}>
        <div className="min-h-10">
          {cls.currentSet && <SetLabelPill label={cls.currentSet.label} />}
        </div>
      </TableCell>
    </TableRow>
  );
});

function IdCell({
  unit,
  first,
  place,
}: {
  unit: CompareUnit['cls'];
  /** Null = the unit is the first one: nothing to compare it with. */
  first: CompareUnit['cls'] | null;
  place: CatalogComparedIdPlace;
}) {
  const id = unit.currentSet?.[place];
  const word =
    first || !id
      ? catalogIdComparisonWord(first?.currentSet ?? null, unit.currentSet, place)
      : null;
  return (
    // The IDs of a row stand on one line, also beside a first unit without a word.
    <div className="flex min-h-10 flex-col">
      {id && (
        <span title={id} className="truncate leading-5">
          <MonoId>{id}</MonoId>
        </span>
      )}
      {word && <CompareWord word={word} />}
    </div>
  );
}
