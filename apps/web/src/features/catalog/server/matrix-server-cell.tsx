'use client';

import type { CatalogServerFeatureRefDTO } from '@tmt/shared';
import { Pencil } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { CELL_RING } from '../matrix-cell-styles';
import type { MatrixServer, MatrixServerValue } from './matrix-server';
import { ServerChip } from './server-chip';
import { serverFullText } from './server-texts';

/** A server value of the matrix: the short text, with the whole of it as its name. */
export function MatrixServerCell({
  code,
  feature,
  cell,
  server,
  canEdit,
  row,
  col,
  active,
  onOpen,
}: {
  /** Of the model. */
  code: string;
  feature: CatalogServerFeatureRefDTO;
  cell: MatrixServerValue;
  server: MatrixServer;
  canEdit: boolean;
  /** Place in the grid (`useGridFocus`). */
  row: number;
  col: number;
  /** It is the Tab stop. */
  active: boolean;
  onOpen: () => void;
}) {
  const t = useT();
  // Without a class there is nothing to change; the press says so.
  const editable = canEdit && cell.short.kind !== 'no_classes';
  const name = t('{model}, {cell}: {value}', {
    model: code,
    cell: t('{name} from server', { name: feature.name }),
    value: serverFullText(cell, server, t),
  });
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      aria-haspopup="dialog"
      className={cn(
        'inline-flex h-[30px] w-full items-center justify-center align-middle hover:bg-secondary',
        CELL_RING,
      )}
      data-row={row}
      data-col={col}
      tabIndex={active ? 0 : -1}
      onClick={onOpen}
    >
      <span
        className={cn(
          'inline-flex items-center gap-1',
          editable && 'rounded-lg border bg-card p-0.5 pr-1',
        )}
      >
        <ServerChip short={cell.short} tone={cell.summary.cellTone} />
        {editable && <Pencil aria-hidden className="size-3.5 flex-none text-muted-foreground" />}
      </span>
    </button>
  );
}
