'use client';

import {
  catalogSpecMap,
  catalogSpecValue,
  type CatalogControlPath,
  type CatalogMatrixModelDTO,
} from '@tmt/shared';
import Link from 'next/link';
import { memo } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { Checkbox } from '@/components/ui/checkbox';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { FoundCell } from './found-cell';
import type { MatrixLayout } from './matrix-columns';
import { CELL_RING, pinProps } from './matrix-cell-styles';
import { CONTROL_PATH_TEXTS, SPEC_VALUE_TEXTS } from './spec-texts';
import { SpecChip } from './spec-value';

const CELL = 'border-b p-0 group-hover/row:bg-muted';
/** Opaque, because pinned cells lie over the ones that scroll. */
const SELECTED = 'bg-[color-mix(in_srgb,var(--accent)_60%,var(--card))]';

/**
 * One model. Only plain values come in, so that a move or a press draws the rows it touches and not
 * the whole table.
 */
export const MatrixRow = memo(function MatrixRow({
  model,
  row,
  ariaRow,
  height,
  layout,
  path,
  ids,
  compact,
  activeCol,
  openFunctionId,
  onOpen,
  onLeave,
  selected,
  onSelect,
}: {
  model: CatalogMatrixModelDTO;
  /** Place in the grid (`useGridFocus`). */
  row: number;
  ariaRow: number;
  height: number;
  layout: MatrixLayout;
  path: CatalogControlPath;
  ids: string;
  compact: boolean;
  /** Column of the Tab stop, when it is in this row. */
  activeCol: number | null;
  /** Function whose panel is open, when it is one of this row. */
  openFunctionId: number | null;
  onOpen: (modelId: number, functionId: number, cell: HTMLElement) => void;
  onLeave: (modelId: number, functionId: number) => void;
  /** Undefined = no tick boxes. */
  selected?: boolean;
  onSelect?: (modelId: number, on: boolean) => void;
}) {
  const t = useT();
  const specs = catalogSpecMap(model.specs);
  const markets = model.markets.join(', ');
  // The model is column 0; "where it was found" has nothing to press and is no column of the grid.
  const functionStart = layout.columns.findIndex((c) => c.fn);
  // The tick box, when there is one, is a column of the grid before the model.
  const offset = selected === undefined ? 0 : 1;
  const background = selected ? SELECTED : 'bg-card';
  return (
    <tr aria-rowindex={ariaRow} aria-selected={selected} style={{ height }} className="group/row">
      {layout.columns.map((column, i) => {
        const pin = pinProps(column.left);
        if (i === 0)
          return (
            <th
              key={column.id}
              scope="row"
              {...pin}
              className={cn(
                CELL,
                background,
                'pr-2 text-left font-normal',
                offset ? 'pl-3' : 'pl-4',
                selected && 'shadow-[inset_4px_0_0_var(--primary)]',
                pin.className,
              )}
            >
              <div className="flex items-center gap-2">
                {selected !== undefined && (
                  <Checkbox
                    aria-label={t('Select {code}', { code: model.code })}
                    checked={selected}
                    onCheckedChange={(on) => onSelect?.(model.id, on === true)}
                    // A target of 24 px around the box.
                    className="relative after:absolute after:-inset-1"
                    data-row={row}
                    data-col={0}
                    tabIndex={activeCol === 0 ? 0 : -1}
                  />
                )}
                <div
                  className={cn(
                    'flex min-w-0 flex-1',
                    compact ? 'items-baseline gap-2' : 'flex-col',
                  )}
                >
                  <Link
                    href={routes.catalogModel(model.id)}
                    className={cn(
                      'inline-flex min-h-6 flex-none items-center text-primary',
                      CELL_RING,
                    )}
                    data-row={row}
                    data-col={offset}
                    tabIndex={activeCol === offset ? 0 : -1}
                    onClick={() => onLeave(model.id, 0)}
                  >
                    <MonoId>{model.code}</MonoId>
                  </Link>
                  <span
                    title={markets}
                    className="min-w-0 truncate text-[13px] leading-[18px] text-muted-foreground"
                  >
                    {markets}
                  </span>
                </div>
              </div>
            </th>
          );
        if (!column.fn)
          return (
            <td key={column.id} {...pin} className={cn(CELL, background, pin.className)}>
              <FoundCell model={model} ids={ids} compact={compact} />
            </td>
          );
        const fn = column.fn;
        const col = i - functionStart + 1 + offset;
        const value = catalogSpecValue(specs, fn.id, path);
        const name = t('{model}, {cell}: {value}', {
          model: model.code,
          cell: t(CONTROL_PATH_TEXTS[path].cell, { name: fn.name }),
          value: t(SPEC_VALUE_TEXTS[value].label),
        });
        const shown = openFunctionId === fn.id;
        return (
          <td
            key={column.id}
            {...pin}
            className={cn(
              CELL,
              background,
              'px-0.5 text-center',
              column.first && 'border-l',
              pin.className,
            )}
          >
            <button
              type="button"
              aria-label={name}
              title={name}
              aria-haspopup="dialog"
              aria-expanded={shown}
              className={cn(
                'inline-flex h-[30px] w-full items-center justify-center align-middle hover:bg-secondary',
                CELL_RING,
                shown && 'ring-2 ring-primary ring-inset',
              )}
              data-row={row}
              data-col={col}
              tabIndex={activeCol === col ? 0 : -1}
              onClick={(e) => onOpen(model.id, fn.id, e.currentTarget)}
            >
              <SpecChip value={value} />
            </button>
          </td>
        );
      })}
      <td aria-hidden className={CELL} />
    </tr>
  );
});
