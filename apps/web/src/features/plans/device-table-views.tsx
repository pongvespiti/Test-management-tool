'use client';

import {
  TOPIC_JUDGEMENT_LABELS,
  deviceCards,
  deviceMatrix,
  deviceTree,
  defaultAxes,
  envKey,
  headerGroups,
  mergeSpans,
  tableSummary,
  treeLeaves,
  type DeviceLibrary,
  type DeviceRun,
  type DeviceTable,
  type DeviceTableSettings,
  type DeviceTableView,
  type DeviceTreeNode,
} from '@tmt/shared';
import { Maximize2 } from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { Button } from '@/components/ui/button';
import { TOPIC_JUDGEMENT_TONES } from '@/lib/status';
import { DeviceTableView as TableA } from './device-table-view';

/** Names of the views in the switch. */
export const VIEW_LABELS: Record<DeviceTableView, string> = {
  A: 'Table',
  B: 'Cards',
  C: 'Grouped',
  D: 'Tree',
  F: 'Matrix',
};

/** Matrix axes chosen by column header ('' = the default axes of each table). */
export interface MatrixAxes {
  rows: string;
  cols: string;
}

/** "Unit 2 · Platform 3 · 3 rows" for collapsed cells. */
export function summaryText(table: DeviceTable, library: DeviceLibrary): string {
  const s = tableSummary(table, library);
  return [...s.groups.map((g) => `${g.label} ${g.count}`), `${s.rows} rows`].join(' · ');
}

const sliceRows = (t: DeviceTable, n: number): DeviceTable => ({
  columns: t.columns,
  rows: t.rows.slice(0, n),
});

function ShowAll({ hidden, onShowAll }: { hidden: number; onShowAll: () => void }) {
  if (hidden <= 0) return null;
  return (
    <Button
      type="button"
      variant="link"
      size="sm"
      className="h-auto p-0 text-xs"
      onClick={(e) => {
        e.stopPropagation();
        onShowAll();
      }}
    >
      <Maximize2 />
      Show all (+{hidden})
    </Button>
  );
}

/** C: dark header with a row of library groups above the column headers. */
function GroupedTable({
  table,
  library,
  label,
}: {
  table: DeviceTable;
  library: DeviceLibrary;
  label: string;
}) {
  const spans = mergeSpans(table);
  const groups = headerGroups(table, library);
  const th = 'border border-[#34495E] px-1.5 py-0.5 text-left font-semibold';
  return (
    <table aria-label={label} className="border-collapse text-[11px] leading-snug">
      <thead className="bg-[#1F2D3D] text-white">
        {groups.some((g) => g.label) && (
          <tr>
            {groups.map((g, i) => (
              <th
                key={i}
                colSpan={g.span}
                scope="colgroup"
                className={th + ' text-[10px] uppercase tracking-wide text-[#CED4DA]'}
              >
                {g.label}
              </th>
            ))}
          </tr>
        )}
        <tr>
          {table.columns.map((c, i) => (
            <th key={i} scope="col" className={th}>
              {c.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.rows.map((r, ri) => (
          <tr key={ri} className="even:bg-muted/60">
            {r.map((v, ci) =>
              spans[ri]![ci] === 0 ? null : (
                <td
                  key={ci}
                  rowSpan={spans[ri]![ci]! > 1 ? spans[ri]![ci] : undefined}
                  className="border border-border px-1.5 py-0.5 align-middle"
                >
                  {v}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** B: one card per unit with a small card per phone row. */
function Cards({ table, limit, label }: { table: DeviceTable; limit: number; label: string }) {
  const cards = deviceCards(table);
  return (
    <ul aria-label={label} className="flex flex-col gap-1.5">
      {cards.map((c, i) => (
        <li key={i} className="rounded-md border bg-card p-1.5">
          <p className="text-[11px] font-semibold">
            <span className="font-normal text-muted-foreground">{c.label} </span>
            {c.value || '—'}
          </p>
          {c.items.length > 0 && (
            <ul className="mt-1 flex flex-wrap gap-1">
              {c.items.slice(0, limit).map((item, j) => (
                <li
                  key={j}
                  className="rounded border bg-muted px-1.5 py-0.5 text-[10px] leading-tight"
                >
                  {item.map((e) => e.value).join(' · ')}
                </li>
              ))}
              {c.items.length > limit && (
                <li className="px-1 text-[10px] text-muted-foreground">
                  +{c.items.length - limit} more
                </li>
              )}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Tree nodes in display order with their depth, stopping after `limit` leaves. */
function flattenTree(nodes: DeviceTreeNode[], limit: number) {
  const out: { node: DeviceTreeNode; depth: number }[] = [];
  let leaves = 0;
  const walk = (list: DeviceTreeNode[], depth: number) => {
    for (const node of list) {
      if (leaves >= limit) return;
      out.push({ node, depth });
      if (node.children.length === 0) leaves += 1;
      else walk(node.children, depth + 1);
    }
  };
  walk(nodes, 0);
  return out;
}

/** D: nested list, cut after `limit` leaves. */
function Tree({ nodes, limit, label }: { nodes: DeviceTreeNode[]; limit: number; label: string }) {
  return (
    <ul aria-label={label} className="flex flex-col">
      {flattenTree(nodes, limit).map(({ node, depth }, i) => (
        <li key={i} style={{ paddingLeft: depth * 12 }} className="text-[11px] leading-snug">
          <span className="text-muted-foreground">
            {depth > 0 ? '└ ' : ''}
            {node.column}:{' '}
          </span>
          <span className={depth === 0 ? 'font-semibold' : undefined}>{node.value || '—'}</span>
        </li>
      ))}
    </ul>
  );
}

/** F: rows × columns of two columns' values with the results of the matching runs. */
function Matrix({
  table,
  runs,
  library,
  axes,
  limits,
  label,
}: {
  table: DeviceTable;
  runs: DeviceRun[];
  library: DeviceLibrary;
  axes: MatrixAxes;
  limits: { rows: number; cols: number };
  label: string;
}) {
  const at = (header: string) =>
    header ? table.columns.findIndex((c) => envKey(c.label) === envKey(header)) : -1;
  const fallback = defaultAxes(table, library);
  const rowCol = at(axes.rows) >= 0 ? at(axes.rows) : fallback?.rowCol;
  const colCol = at(axes.cols) >= 0 ? at(axes.cols) : fallback?.colCol;
  if (rowCol === undefined || colCol === undefined || rowCol === colCol)
    return <p className="text-[11px] text-muted-foreground">Needs two columns for a matrix.</p>;
  const m = deviceMatrix(table, rowCol, colCol, runs);
  const cols = m.cols.slice(0, limits.cols);
  return (
    <table aria-label={label} className="border-collapse text-[11px] leading-snug">
      <thead>
        <tr>
          <th className="border border-border bg-muted px-1.5 py-0.5 text-left text-[10px] font-normal text-muted-foreground">
            {table.columns[rowCol]!.label} \ {table.columns[colCol]!.label}
          </th>
          {cols.map((c) => (
            <th
              key={c}
              scope="col"
              className="border border-border bg-muted px-1.5 py-0.5 text-left font-semibold"
            >
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {m.rows.slice(0, limits.rows).map((r, ri) => (
          <tr key={r}>
            <th scope="row" className="border border-border px-1.5 py-0.5 text-left font-semibold">
              {r}
            </th>
            {cols.map((c, ci) => {
              const result = m.cells[ri]![ci]!;
              return (
                <td key={c} className="border border-border px-1 py-0.5 text-center">
                  {result ? (
                    <StatusPill tone={TOPIC_JUDGEMENT_TONES[result]}>
                      {TOPIC_JUDGEMENT_LABELS[result]}
                    </StatusPill>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** How many rows / items / leaves a view leaves out under its limit. */
export function hiddenCount(
  view: DeviceTableView,
  table: DeviceTable,
  settings: DeviceTableSettings,
  library: DeviceLibrary,
): number {
  const l = settings.limits;
  switch (view) {
    case 'A':
      return table.rows.length - l.A;
    case 'C':
      return table.rows.length - l.C;
    case 'B':
      return deviceCards(table).reduce((n, c) => n + Math.max(0, c.items.length - l.B), 0);
    case 'D':
      return treeLeaves(deviceTree(table)) - l.D;
    case 'F': {
      const axes = defaultAxes(table, library);
      if (!axes) return 0;
      const m = deviceMatrix(table, axes.rowCol, axes.colCol, []);
      return Math.max(0, m.rows.length - l.fRows) + Math.max(0, m.cols.length - l.fCols);
    }
  }
}

/**
 * A row's Device under test table in the chosen view, cut at the project limits, with "Show all".
 * Quick edit (double-click) works in view A.
 */
export function DeviceTableViews({
  table,
  view,
  settings,
  library,
  runs,
  axes,
  label,
  collapsed,
  onSaveCell,
  onShowAll,
}: {
  table: DeviceTable;
  view: DeviceTableView;
  settings: DeviceTableSettings;
  library: DeviceLibrary;
  runs: DeviceRun[];
  axes: MatrixAxes;
  label: string;
  collapsed: boolean;
  onSaveCell?: (row: number, col: number, value: string) => void;
  onShowAll: () => void;
}) {
  if (collapsed)
    return (
      <button
        type="button"
        className="text-left text-[11px] text-muted-foreground underline-offset-2 hover:underline"
        onClick={(e) => {
          e.stopPropagation();
          onShowAll();
        }}
      >
        {summaryText(table, library)}
      </button>
    );
  const l = settings.limits;
  const hidden = hiddenCount(view, table, settings, library);
  const body = (() => {
    switch (view) {
      case 'A':
        return <TableA table={sliceRows(table, l.A)} label={label} onSaveCell={onSaveCell} />;
      case 'C':
        return <GroupedTable table={sliceRows(table, l.C)} library={library} label={label} />;
      case 'B':
        return <Cards table={table} limit={l.B} label={label} />;
      case 'D':
        return <Tree nodes={deviceTree(table)} limit={l.D} label={label} />;
      case 'F':
        return (
          <Matrix
            table={table}
            runs={runs}
            library={library}
            axes={axes}
            limits={{ rows: l.fRows, cols: l.fCols }}
            label={label}
          />
        );
    }
  })();
  return (
    <div className="flex flex-col items-start gap-1">
      {body}
      <ShowAll hidden={hidden} onShowAll={onShowAll} />
    </div>
  );
}
