'use client';

import {
  CATALOG_COMPARED_ID_PLACES,
  catalogIdComparisonWord,
  type CatalogCompareUnitDTO,
  type CatalogComparedIdPlace,
  type CatalogIdPlace,
  type CatalogSpecComparison,
} from '@tmt/shared';
import { Clock, Columns2 } from 'lucide-react';
import Link from 'next/link';
import { memo } from 'react';
import { MonoId } from '@/components/common/mono-id';
import type { PinnedCells } from '@/components/common/pinned-cells';
import { Button } from '@/components/ui/button';
import { TableCell, TableHead, TableRow } from '@/components/ui/table';
import { pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { CELL_RING } from '../matrix-cell-styles';
import { SetLabelPill } from '../set-label-pill';
import { CompareTestsCells } from './compare-tests-cells';
import { waitingIds, type CompareTests, type WaitingId } from './compare-tests-model';
import type { CompareRole, CompareUnit, ShownGroup } from './compare-units-model';
import { CompareWord } from './compare-word';

/** The lowest a row can be; a unit with waiting IDs or several runs is higher, and is measured. */
export const GROUP_ROW_HEIGHT = 48;
export const UNIT_ROW_HEIGHT = 58;
/** The unit stays in place while the table scrolls sideways. */
export const UNIT_COLUMN = 'unit';
/** Ids of the columns in order, one per heading. */
export const COMPARE_COLUMN_IDS = [
  UNIT_COLUMN,
  ...CATALOG_COMPARED_ID_PLACES,
  'set',
  'tested',
  'tested_on',
  'app',
];
const COMPARE_COLUMNS = COMPARE_COLUMN_IDS.length;

const CELL = 'border-b px-2 first:pl-5 last:pr-5';
const UNIT_CELL = `${CELL} py-2 align-top`;

const COMPARED_WITH = 'bg-[color-mix(in_srgb,var(--muted)_30%,var(--card))]';

interface RowPlace {
  rowKey: string;
  ariaRow: number;
  /** Place in the list of rows, for the measuring. */
  index: number;
  measure: (row: HTMLTableRowElement | null) => void;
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
  index,
  measure,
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
      ref={measure}
      data-index={index}
      data-key={rowKey}
      aria-rowindex={ariaRow}
      style={{ height: GROUP_ROW_HEIGHT }}
      className="bg-muted hover:bg-muted"
    >
      <TableCell colSpan={COMPARE_COLUMNS} className={cn(CELL, 'py-0')}>
        <div className="flex items-center gap-x-5">
          <span className="sticky left-5 z-[1] flex min-w-0 flex-none items-baseline gap-2 bg-muted">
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

/**
 * One unit: its code, its other three IDs beside those of the first unit, its label, and what was
 * already tested on it.
 */
export const CompareUnitRow = memo(function CompareUnitRow({
  unit,
  first,
  role,
  tests: of,
  status,
  repeated,
  isOpen,
  onToggle,
  pins,
  rowKey,
  ariaRow,
  index,
  measure,
}: RowPlace & {
  unit: CompareUnit;
  first: CompareUnit;
  role: CompareRole;
  /** Undefined = not known (yet). */
  tests: CatalogCompareUnitDTO | undefined;
  status: CompareTests['status'];
  repeated: ReadonlySet<string>;
  /** All its runs are shown. */
  isOpen: boolean;
  onToggle: (classId: number) => void;
  pins: PinnedCells;
}) {
  const t = useT();
  const { model, cls } = unit;
  const waiting = waitingIds(unit, of);
  const about = [model.code, ...model.markets].join(', ');
  return (
    <TableRow
      ref={measure}
      data-index={index}
      data-key={rowKey}
      aria-rowindex={ariaRow}
      style={{ height: UNIT_ROW_HEIGHT }}
      // Opaque: the pinned cell takes over the colour of its row.
      className={role === 'compared_with' ? COMPARED_WITH : 'bg-card'}
    >
      <TableHead
        scope="row"
        {...pins.cell(UNIT_COLUMN, cn(UNIT_CELL, 'h-auto text-left font-normal whitespace-normal'))}
      >
        <span className="flex flex-wrap items-baseline gap-x-2.5 leading-5">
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
        {/* The indoor SW number has no column of its own: the group is named after it. */}
        <WaitingLines waiting={waiting} place="swIndoor" />
      </TableHead>
      {CATALOG_COMPARED_ID_PLACES.map((place) => (
        <TableCell key={place} {...pins.cell(place, cn(UNIT_CELL, 'whitespace-normal'))}>
          <IdCell unit={cls} first={role === 'other' ? first.cls : null} place={place} />
          <WaitingLines waiting={waiting} place={place} />
        </TableCell>
      ))}
      <TableCell {...pins.cell('set', UNIT_CELL)}>
        {cls.currentSet && <SetLabelPill label={cls.currentSet.label} />}
      </TableCell>
      <CompareTestsCells
        code={cls.code}
        of={of}
        status={status}
        repeated={repeated}
        isOpen={isOpen}
        onToggle={() => onToggle(cls.id)}
        className={pins.cell('tested', UNIT_CELL).className ?? ''}
      />
    </TableRow>
  );
});

/** An ID that a tester says is right, below the one in use: it counts for nothing until approved. */
function WaitingLines({ waiting, place }: { waiting: WaitingId[]; place: CatalogIdPlace }) {
  const t = useT();
  return waiting
    .filter((w) => w.place === place)
    .map(({ id, value }) => (
      <span
        key={id}
        className="mt-1 flex items-start gap-1.5 text-[13px] leading-5 text-muted-foreground"
      >
        <Clock aria-hidden className="mt-[3px] size-3.5 flex-none" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {place === 'swIndoor' ? t('SW indoor waiting for approval') : t('Waiting for approval')}:{' '}
          {/* A block of its own, so that a narrow column does not break the ID at its hyphen. */}
          <MonoId className="inline-block max-w-full font-normal whitespace-normal">{value}</MonoId>
        </span>
      </span>
    ));
}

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
    <div className="flex flex-col">
      {id && (
        <span title={id} className="truncate leading-5">
          <MonoId>{id}</MonoId>
        </span>
      )}
      {word && <CompareWord word={word} />}
    </div>
  );
}
