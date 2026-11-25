'use client';

import {
  isEmptyTable,
  mergeSpans,
  parentHint,
  type DeviceLibrary,
  type DeviceTable,
  type TestPlanItemDTO,
} from '@tmt/shared';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { CellValue, Dot, dotColor } from './device-table-format';

/**
 * The table a row shows: the stored one, else the one from the runs, unless the row has typed
 * text (shown as text). null = nothing to show as a table.
 */
export function shownDeviceTable(row: TestPlanItemDTO): DeviceTable | null {
  const table = row.deviceTable ?? (row.device.trim() ? null : row.generatedDeviceTable);
  return isEmptyTable(table) ? null : table;
}

/** Sets a cell and every cell its merged block covers. */
export function withCell(table: DeviceTable, row: number, col: number, value: string): DeviceTable {
  const span = mergeSpans(table)[row]?.[col] ?? 1;
  return {
    columns: table.columns,
    rows: table.rows.map((r, i) =>
      i >= row && i < row + Math.max(1, span) ? r.map((v, c) => (c === col ? value : v)) : r,
    ),
  };
}

const STYLES = {
  /** View A on screen: rounded frame, small-caps muted header, tinted merged cells. */
  screen: {
    frame: 'overflow-hidden rounded-lg border bg-card',
    table: 'border-collapse text-[11px] leading-snug',
    th: 'bg-muted/60 px-2 py-1.5 text-left text-[10px] font-medium uppercase tracking-wide text-muted-foreground',
    td: 'border-t border-border/70 px-2 py-1 align-middle',
    merged: 'border-r border-border/70 bg-muted/30',
  },
  /** The team's controlled form: black lines, grey header, no colour. */
  formal: {
    frame: '',
    merged: '',
    table: 'border-collapse text-[10px] leading-snug',
    th: 'border border-black bg-[#E9ECEF] px-1 py-0.5 text-left font-semibold text-black',
    td: 'border border-black px-1 py-0.5 align-middle text-black',
  },
} as const;

/**
 * Device under test table with Excel-like merged cells. With `onSaveCell`, double-clicking a value
 * edits it in place (Enter saves, Esc cancels); a single click on the table does nothing then.
 */
export function DeviceTableView({
  table,
  variant = 'screen',
  library,
  label,
  onSaveCell,
}: {
  table: DeviceTable;
  variant?: keyof typeof STYLES;
  /** With the library (screen): dots by type colour and the platform after a phone's name. */
  library?: DeviceLibrary;
  /** Accessible name of the table. */
  label: string;
  onSaveCell?: (row: number, col: number, value: string) => void;
}) {
  const [editing, setEditing] = useState<{ row: number; col: number; value: string } | null>(null);
  const spans = mergeSpans(table);
  const s = STYLES[variant];
  const editable = !!onSaveCell;
  const rich = variant === 'screen';
  return (
    <div className={s.frame || undefined}>
      <table
        aria-label={label}
        className={s.table}
        onClick={editable ? (e) => e.stopPropagation() : undefined}
      >
        <thead>
          <tr>
            {table.columns.map((c, i) => (
              <th key={i} scope="col" className={s.th}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r, ri) => (
            <tr key={ri}>
              {r.map((value, ci) => {
                const span = spans[ri]![ci]!;
                if (span === 0) return null;
                const isEditing = editing?.row === ri && editing.col === ci;
                return (
                  <td
                    key={ci}
                    rowSpan={span > 1 ? span : undefined}
                    className={cn(s.td, span > 1 && s.merged, editable && 'cursor-text')}
                    title={editable ? 'Double-click to edit' : undefined}
                    onDoubleClick={
                      editable ? () => setEditing({ row: ri, col: ci, value }) : undefined
                    }
                  >
                    {isEditing ? (
                      <input
                        autoFocus
                        aria-label={`Edit ${table.columns[ci]!.label} ${value}`.trim()}
                        className="w-full min-w-16 rounded border border-primary bg-background px-1 text-foreground outline-none"
                        value={editing.value}
                        maxLength={200}
                        onChange={(e) => setEditing({ ...editing, value: e.currentTarget.value })}
                        onBlur={() => setEditing(null)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            e.preventDefault();
                            e.stopPropagation();
                            setEditing(null);
                          } else if (e.key === 'Enter') {
                            e.preventDefault();
                            const next = editing.value.trim();
                            setEditing(null);
                            if (next !== value) onSaveCell?.(ri, ci, next);
                          }
                        }}
                      />
                    ) : rich && value ? (
                      <span className="inline-flex items-center gap-1.5">
                        {ci === 0 && library && <Dot color={dotColor(table, library, ci, value)} />}
                        <CellValue
                          value={value}
                          hint={library ? parentHint(table, library, ci, value) : undefined}
                        />
                      </span>
                    ) : (
                      value
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
