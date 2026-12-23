'use client';

import {
  catalogSupportedCount,
  type CatalogControlPath,
  type CatalogFunctionRefDTO,
  type CatalogValueFilter,
  type CatalogValueSort,
} from '@tmt/shared';
import { ArrowDown, ArrowUp, ChevronDown, ListFilter } from 'lucide-react';
import { memo } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { FunctionName } from './function-name';
import { CELL_RING, pinProps } from './matrix-cell-styles';
import type { MatrixLayout } from './matrix-columns';
import { valuesFor, type FunctionCount } from './matrix-rows';

/** Fixed, so that the table knows how much of its box the headings cover (px). */
const GROUP_HEIGHT = 24;
const NAME_HEIGHT = 48;
export const HEAD_HEIGHT = GROUP_HEIGHT + NAME_HEIGHT;
/** Space before a group name, also while it stays in view. */
const GROUP_INDENT = 8;

const TH = 'border-b bg-muted p-0 text-xs font-semibold text-muted-foreground';
const HEAD_BUTTON = 'flex size-full flex-col px-1 hover:bg-secondary aria-expanded:bg-secondary';
const SMALL = 'text-[11px] leading-[13px] font-normal';

/** The heading whose menu is open: a function, 0 for the model column, or none. */
export type OpenHeading = number | null;

/** Group names over function names; each function heading opens its menu and shows its count. */
export const MatrixHead = memo(function MatrixHead({
  layout,
  counts,
  path,
  filters,
  sort,
  activeCol,
  openHeading,
  onOpen,
  selectState,
  noRows,
  onSelectShown,
}: {
  layout: MatrixLayout;
  counts: ReadonlyMap<number, FunctionCount>;
  path: CatalogControlPath;
  filters: readonly CatalogValueFilter[];
  sort: CatalogValueSort | null;
  /** Column of the Tab stop, when it is in the headings. */
  activeCol: number | null;
  openHeading: OpenHeading;
  onOpen: (functionId: number, heading: HTMLElement) => void;
  /** Tick box over the models shown; undefined = none. */
  selectState?: boolean | 'indeterminate';
  noRows?: boolean;
  onSelectShown?: (on: boolean) => void;
}) {
  const t = useT();
  const offset = selectState === undefined ? 0 : 1;
  const model = pinProps(layout.columns[0]!.left);
  const found = layout.columns.find((c) => c.fn === null && c !== layout.columns[0]);
  const foundPin = pinProps(found?.left ?? null);
  const functions = layout.columns.filter((c) => c.fn !== null);
  return (
    <thead data-fixed-row className="sticky top-0 z-20">
      <tr aria-rowindex={1} style={{ height: GROUP_HEIGHT }}>
        <th
          scope="col"
          rowSpan={2}
          aria-sort={sort ? undefined : 'ascending'}
          {...model}
          className={cn(TH, 'text-left', model.className)}
          style={{ ...model.style, height: HEAD_HEIGHT }}
        >
          <div className="flex size-full">
            {selectState !== undefined && (
              // Level with the word "Model", over the tick boxes of the rows.
              <span className="flex-none pt-3.5 pl-3">
                <Checkbox
                  aria-label={t('Select all models shown')}
                  checked={selectState}
                  disabled={noRows}
                  onCheckedChange={(on) => onSelectShown?.(on === true)}
                  className="relative after:absolute after:-inset-1"
                  data-row={0}
                  data-col={0}
                  tabIndex={activeCol === 0 ? 0 : -1}
                />
              </span>
            )}
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={openHeading === 0}
              className={cn(
                HEAD_BUTTON,
                CELL_RING,
                'min-w-0 flex-1 justify-end pr-2 pb-1 text-left',
                offset ? 'pl-2' : 'pl-4',
              )}
              data-row={0}
              data-col={offset}
              tabIndex={activeCol === offset ? 0 : -1}
              onClick={(e) => onOpen(0, e.currentTarget)}
            >
              <span className="mb-auto flex items-center gap-1 pt-3 text-sm text-foreground">
                {t('Model')}
                {!sort && <ArrowUp aria-hidden className="size-3" />}
              </span>
              {/* Says what the numbers of this line count. */}
              <span
                title={t(
                  'Models with Read/Write or Read only, of the models that fit the other filters.',
                )}
                className={SMALL}
              >
                {t('Models that have it')}
              </span>
            </button>
          </div>
        </th>
        {found && (
          <th
            scope="col"
            rowSpan={2}
            {...foundPin}
            className={cn(TH, 'border-l px-3 text-left', foundPin.className)}
          >
            {t('Where it was found')}
          </th>
        )}
        {layout.groups.map((g) => {
          const pin = pinProps(g.left);
          return (
            <th
              key={g.name ?? ''}
              scope="colgroup"
              colSpan={g.size}
              {...pin}
              className={cn(TH, 'border-l text-left', pin.className)}
            >
              {/* Stays in view as long as one of its columns is. */}
              <span
                className="sticky inline-block truncate align-middle text-foreground"
                style={{
                  left: (g.left ?? layout.pinnedWidth) + GROUP_INDENT,
                  marginLeft: GROUP_INDENT,
                  maxWidth: g.width - 2 * GROUP_INDENT,
                }}
                title={g.name ?? undefined}
              >
                {g.name ?? t('Pinned|columns')}{' '}
                <span className="font-normal text-muted-foreground">{g.size}</span>
              </span>
            </th>
          );
        })}
        <th aria-hidden rowSpan={2} className={TH} />
      </tr>
      <tr aria-rowindex={2} style={{ height: NAME_HEIGHT }}>
        {functions.map((column, i) => {
          const fn = column.fn!;
          const pin = pinProps(column.left);
          const sorted = sort?.functionId === fn.id && sort.controlPath === path ? sort.dir : null;
          return (
            <th
              key={column.id}
              scope="col"
              aria-sort={
                sorted === null ? undefined : sorted === 'asc' ? 'ascending' : 'descending'
              }
              {...pin}
              className={cn(TH, column.first && 'border-l', pin.className)}
              style={{ ...pin.style, height: NAME_HEIGHT }}
            >
              <FunctionHeading
                fn={fn}
                count={counts.get(fn.id)!}
                filtered={valuesFor(filters, fn.id, path).length > 0}
                sorted={sorted}
                open={openHeading === fn.id}
                col={i + 1 + offset}
                active={activeCol === i + 1 + offset}
                onOpen={onOpen}
              />
            </th>
          );
        })}
      </tr>
    </thead>
  );
});

function FunctionHeading({
  fn,
  count: { counts, total },
  filtered,
  sorted,
  open,
  col,
  active,
  onOpen,
}: {
  fn: CatalogFunctionRefDTO;
  count: FunctionCount;
  filtered: boolean;
  sorted: CatalogValueSort['dir'] | null;
  open: boolean;
  col: number;
  active: boolean;
  onOpen: (functionId: number, heading: HTMLElement) => void;
}) {
  const t = useT();
  const supported = catalogSupportedCount(counts);
  const name = [
    t('{name}: {n} of {models} have it', {
      name: fn.name,
      n: supported,
      models: pluralize(total, 'model'),
    }),
    filtered && t('filtered|column'),
  ]
    .filter(Boolean)
    .join(', ');
  const Icon = sorted
    ? sorted === 'desc'
      ? ArrowDown
      : ArrowUp
    : filtered
      ? ListFilter
      : ChevronDown;
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      aria-haspopup="dialog"
      aria-expanded={open}
      className={cn(
        HEAD_BUTTON,
        CELL_RING,
        'items-center justify-between px-0 py-0.5',
        (filtered || sorted) && 'bg-accent text-accent-foreground',
      )}
      data-row={0}
      data-col={col}
      tabIndex={active ? 0 : -1}
      onClick={(e) => onOpen(fn.id, e.currentTarget)}
    >
      <span className="line-clamp-2 max-w-full px-1 leading-[14px] [overflow-wrap:anywhere]">
        <FunctionName fn={fn} withThai={false} />
      </span>
      <span className={cn(SMALL, 'flex items-center gap-0.5 whitespace-nowrap tabular-nums')}>
        {t('{n} of {total}|models', { n: supported, total })}
        {/* One icon, for which the column has room; the chips above the table say all of it. */}
        <Icon aria-hidden className="size-3" />
      </span>
    </button>
  );
}
