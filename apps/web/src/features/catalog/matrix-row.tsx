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
import { MODEL_COL, MODEL_COLUMN, type MatrixLayout } from './matrix-columns';
import { CELL_RING, edgeOf, pinProps } from './matrix-cell-styles';
import { MatrixServerCell } from './server/matrix-server-cell';
import type { MatrixServer } from './server/matrix-server';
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
  openColumnId,
  onOpen,
  server,
  canEditServer,
  onOpenServer,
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
  /** Column whose panel is open, when it is one of this row. */
  openColumnId: string | null;
  onOpen: (modelId: number, columnId: string, cell: HTMLElement) => void;
  server: MatrixServer;
  /** A pencil beside each server value. */
  canEditServer: boolean;
  onOpenServer: (modelId: number, featureId: number) => void;
  onLeave: (modelId: number, columnId: string) => void;
  selected: boolean;
  onSelect: (modelId: number, on: boolean) => void;
}) {
  const t = useT();
  const specs = catalogSpecMap(model.specs);
  const markets = model.markets.join(', ');
  const background = selected ? SELECTED : 'bg-card';
  return (
    <tr aria-rowindex={ariaRow} aria-selected={selected} style={{ height }} className="group/row">
      {layout.columns.map((column) => {
        const pin = pinProps(column.left);
        if (column.kind === 'model')
          return (
            <th
              key={column.id}
              scope="row"
              {...pin}
              className={cn(
                CELL,
                background,
                'pr-2 pl-3 text-left font-normal',
                selected && 'shadow-[inset_4px_0_0_var(--primary)]',
                pin.className,
              )}
            >
              <div className="flex items-center gap-2">
                <Checkbox
                  aria-label={t('Select {code}', { code: model.code })}
                  checked={selected}
                  onCheckedChange={(on) => onSelect(model.id, on === true)}
                  // A target of 24 px around the box.
                  className="relative after:absolute after:-inset-1"
                  data-row={row}
                  data-col={0}
                  tabIndex={activeCol === 0 ? 0 : -1}
                />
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
                    data-col={MODEL_COL}
                    tabIndex={activeCol === MODEL_COL ? 0 : -1}
                    onClick={() => onLeave(model.id, MODEL_COLUMN)}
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
        if (column.kind === 'found')
          return (
            <td key={column.id} {...pin} className={cn(CELL, background, pin.className)}>
              <FoundCell model={model} ids={ids} compact={compact} />
            </td>
          );
        const col = column.col!;
        const cellClass = cn(
          CELL,
          background,
          'px-0.5 text-center',
          column.first && edgeOf(column),
          pin.className,
        );
        if (column.kind === 'server') {
          const cell = server.cells.get(model.id)?.get(column.feature.id);
          return (
            <td key={column.id} {...pin} className={cellClass}>
              {cell && (
                <MatrixServerCell
                  code={model.code}
                  feature={column.feature}
                  cell={cell}
                  server={server}
                  canEdit={canEditServer}
                  row={row}
                  col={col}
                  active={activeCol === col}
                  onOpen={() => onOpenServer(model.id, column.feature.id)}
                />
              )}
            </td>
          );
        }
        const fn = column.fn;
        const value = catalogSpecValue(specs, fn.id, path);
        const name = t('{model}, {cell}: {value}', {
          model: model.code,
          cell: t(CONTROL_PATH_TEXTS[path].cell, { name: fn.name }),
          value: t(SPEC_VALUE_TEXTS[value].label),
        });
        const shown = openColumnId === column.id;
        return (
          <td key={column.id} {...pin} className={cellClass}>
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
              onClick={(e) => onOpen(model.id, column.id, e.currentTarget)}
            >
              <SpecChip value={value} />
            </button>
          </td>
        );
      })}
      <td aria-hidden className={cn(CELL, background)} />
    </tr>
  );
});
