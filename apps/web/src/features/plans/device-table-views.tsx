'use client';

import {
  columnGroups,
  parentHint,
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
import { TOPIC_JUDGEMENT_LABELS } from '@/lib/labels';
import { Maximize2 } from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { TOPIC_JUDGEMENT_TONES } from '@/lib/status';
import { cn } from '@/lib/utils';
import { bodyFill, columnHeaderColor, headerStyle, useDeviceColors } from './device-colors';
import { pluralize } from '@/lib/format';
import { CellValue, Dot, dotColor, spacedSize } from './device-table-format';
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

const plural = (n: number, word: string) =>
  `${n} ${n === 1 || /s$/i.test(word) ? word : `${word}s`}`;

/** "2 units · 8 phones · 16 combinations": group names (else type labels) for collapsed cells. */
export function summaryText(table: DeviceTable, library: DeviceLibrary): string {
  const s = tableSummary(table, library);
  return [
    ...s.groups.map((g) => plural(g.count, g.label.toLowerCase())),
    pluralize(s.rows, 'combination'),
  ].join(' · ');
}

const sliceRows = (t: DeviceTable, n: number): DeviceTable => ({
  columns: t.columns,
  rows: t.rows.slice(0, n),
});

function ShowAll({ hidden, onShowAll }: { hidden: number; onShowAll: () => void }) {
  const t = useT();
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
      {t('Show all (+')}
      {hidden})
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
  const colors = useDeviceColors();
  const th = 'px-2 py-1 font-semibold';
  const groupStyle = { backgroundColor: colors.groupBg, color: colors.groupText };
  return (
    <div className="overflow-hidden rounded-lg border" style={{ borderColor: colors.groupBg }}>
      <table aria-label={label} className="border-collapse text-[11px] leading-snug">
        <thead>
          {groups.some((g) => g.label) && (
            <tr>
              {groups.map((g, i) => (
                <th
                  key={i}
                  colSpan={g.span}
                  scope="colgroup"
                  className={cn(th, 'text-center text-[10px] tracking-wide uppercase')}
                  style={groupStyle}
                >
                  {g.label}
                </th>
              ))}
            </tr>
          )}
          <tr>
            {table.columns.map((c, i) => (
              <th
                key={i}
                scope="col"
                className={cn(th, 'text-left')}
                style={headerStyle(colors, columnHeaderColor(table, library, i), true)}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r, ri) => (
            <tr key={ri} className="border-t border-border/70">
              {r.map((v, ci) =>
                spans[ri]![ci] === 0 ? null : (
                  <td
                    key={ci}
                    rowSpan={spans[ri]![ci]! > 1 ? spans[ri]![ci] : undefined}
                    className={cn(
                      'px-2 py-1 align-middle',
                      spans[ri]![ci]! > 1 && 'border-r border-border/70',
                    )}
                    style={bodyFill(colors, spans[ri]![ci]! > 1, ri)}
                  >
                    {v}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** B: one card per unit (type chip, model, SW IDs in the header) with a small card per phone row. */
function Cards({
  table,
  library,
  limit,
  label,
}: {
  table: DeviceTable;
  library: DeviceLibrary;
  limit: number;
  label: string;
}) {
  const t = useT();
  const cards = deviceCards(table, library);
  const colOf = (l: string) => table.columns.findIndex((c) => c.label === l);
  return (
    <ul aria-label={label} className="flex flex-col gap-2">
      {cards.map((c, i) => {
        const color = dotColor(table, library, 0, c.value);
        const [first, second, ...more] = c.head;
        return (
          <li key={i} className="overflow-hidden rounded-lg border bg-card">
            <div
              className="flex flex-wrap items-center gap-x-2 gap-y-1 px-2 py-1.5"
              style={{ backgroundColor: `${color}14` }}
            >
              <span
                className="rounded px-1.5 py-px text-[10px] font-semibold"
                style={{ color, backgroundColor: `${color}26` }}
              >
                {first?.value || '—'}
              </span>
              {second && <span className="text-xs font-semibold">{second.value || '—'}</span>}
              {more.map((e, j) => (
                <span
                  key={j}
                  className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"
                >
                  {e.label}
                  {e.value && <CellValue value={e.value} />}
                </span>
              ))}
            </div>
            {c.items.length > 0 && (
              <ul className="flex flex-wrap gap-1.5 p-2">
                {c.items.slice(0, limit).map((item, j) => {
                  const [head, ...rest] = item;
                  const hint = head
                    ? parentHint(table, library, colOf(head.label), head.value)
                    : '';
                  const sub = rest.map((e) => spacedSize(e.value));
                  if (hint && sub.length) sub[0] = `${hint} ${sub[0]}`;
                  return (
                    <li key={j} className="rounded-md border bg-background px-2 py-1">
                      <p className="text-[11px] font-semibold">{head?.value}</p>
                      {sub.length > 0 && (
                        <p className="text-[10px] text-muted-foreground">{sub.join(' · ')}</p>
                      )}
                    </li>
                  );
                })}
                {c.items.length > limit && (
                  <li className="self-center px-1 text-[10px] text-muted-foreground">
                    +{c.items.length - limit} {t('more')}
                  </li>
                )}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The tree cut after `limit` leaves. */
export function pruneTree(nodes: DeviceTreeNode[], limit: number): DeviceTreeNode[] {
  let left = limit;
  const walk = (list: DeviceTreeNode[]): DeviceTreeNode[] => {
    const out: DeviceTreeNode[] = [];
    for (const node of list) {
      if (left <= 0) break;
      if (node.children.length === 0) {
        left -= 1;
        out.push(node);
      } else {
        const children = walk(node.children);
        if (children.length) out.push({ ...node, children });
      }
    }
    return out;
  };
  return walk(nodes);
}

/** A node whose single-child chain ends in a leaf (a phone with its OS and resolution). */
function isLeafChain(node: DeviceTreeNode): boolean {
  let n = node;
  while (n.children.length === 1) n = n.children[0]!;
  return n.children.length === 0;
}

/** A node and the single children of its group that share its line (a phone with its OS). */
function chainOf(
  node: DeviceTreeNode,
  depth: number,
  groupOf: (column: string) => string | null | undefined,
): DeviceTreeNode[] {
  const chain = [node];
  let last = node;
  while (
    depth > 0 &&
    last.children.length === 1 &&
    groupOf(last.children[0]!.column) === groupOf(last.column)
  ) {
    last = last.children[0]!;
    chain.push(last);
  }
  return chain;
}

const TREE_LABEL = 'text-[9px] font-normal uppercase tracking-wide text-muted-foreground';

/** One tree line: a node and the single children of its group, then the branches under it. */
function TreeNode({
  node,
  depth,
  labelled,
  groupOf,
  table,
  library,
}: {
  node: DeviceTreeNode;
  depth: number;
  labelled: boolean;
  groupOf: (column: string) => string | null | undefined;
  table: DeviceTable;
  library: DeviceLibrary;
}) {
  const chain = chainOf(node, depth, groupOf);
  const last = chain.at(-1)!;
  const showLabels = labelled || last.children.length > 0;
  const color = depth === 0 ? dotColor(table, library, 0, node.value) : null;
  return (
    <li className="flex flex-col gap-1">
      <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[11px] leading-snug">
        {color && <Dot color={color} className="self-center" />}
        {chain.map((n, i) => (
          <span key={i} className="inline-flex items-baseline gap-1">
            {showLabels && <span className={TREE_LABEL}>{n.column}</span>}
            <span className={i === 0 && !showLabels ? 'font-semibold' : undefined}>
              <CellValue value={n.value || '—'} />
            </span>
          </span>
        ))}
      </p>
      {last.children.length > 0 && (
        <TreeList
          nodes={last.children}
          depth={depth + 1}
          groupOf={groupOf}
          table={table}
          library={library}
        />
      )}
    </li>
  );
}

/** D: nested list with guide lines; siblings that are plain leaves share one small-caps heading. */
function TreeList({
  nodes,
  depth,
  groupOf,
  table,
  library,
  label,
}: {
  nodes: DeviceTreeNode[];
  label?: string;
  depth: number;
  groupOf: (column: string) => string | null | undefined;
  table: DeviceTable;
  library: DeviceLibrary;
}) {
  // One small heading for plain sibling leaves; a node with branches under it names itself.
  const leaves =
    nodes.length > 1 &&
    depth > 0 &&
    nodes.every((n) => isLeafChain(n) && chainOf(n, depth, groupOf).at(-1)!.children.length === 0);
  return (
    <ul
      aria-label={label}
      className={cn(
        'flex flex-col',
        // Top-level branches sit apart; deeper levels get slightly less indent each.
        depth === 0 ? 'gap-2.5' : 'gap-1',
        depth > 0 && 'ml-1 border-l border-border',
        depth === 1 && 'pl-3',
        depth > 1 && 'pl-2',
      )}
    >
      {leaves && <li className={TREE_LABEL}>{nodes[0]!.column}</li>}
      {nodes.map((n, i) => (
        <TreeNode
          key={i}
          node={n}
          depth={depth}
          labelled={depth === 0 || nodes.length === 1}
          groupOf={groupOf}
          table={table}
          library={library}
        />
      ))}
    </ul>
  );
}

function Tree({
  table,
  library,
  limit,
  label,
}: {
  table: DeviceTable;
  library: DeviceLibrary;
  limit: number;
  label: string;
}) {
  const groups = columnGroups(table, library);
  const groupOf = (column: string) => groups[table.columns.findIndex((c) => c.label === column)];
  const nodes = pruneTree(deviceTree(table), limit);
  return (
    <TreeList
      nodes={nodes}
      depth={0}
      groupOf={groupOf}
      table={table}
      library={library}
      label={label}
    />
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
  const t = useT();
  const at = (header: string) =>
    header ? table.columns.findIndex((c) => envKey(c.label) === envKey(header)) : -1;
  const fallback = defaultAxes(table, library);
  const rowCol = at(axes.rows) >= 0 ? at(axes.rows) : fallback?.rowCol;
  const colCol = at(axes.cols) >= 0 ? at(axes.cols) : fallback?.colCol;
  if (rowCol === undefined || colCol === undefined || rowCol === colCol)
    return (
      <p className="text-[11px] text-muted-foreground">{t('Needs two columns for a matrix.')}</p>
    );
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
      return deviceCards(table, library).reduce((n, c) => n + Math.max(0, c.items.length - l.B), 0);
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
  onSaveCell?: (row: number, col: number, value: string) => void;
  onShowAll: () => void;
}) {
  const l = settings.limits;
  const hidden = hiddenCount(view, table, settings, library);
  const body = (() => {
    switch (view) {
      case 'A':
        return (
          <TableA
            table={sliceRows(table, l.A)}
            library={library}
            label={label}
            onSaveCell={onSaveCell}
          />
        );
      case 'C':
        return <GroupedTable table={sliceRows(table, l.C)} library={library} label={label} />;
      case 'B':
        return <Cards table={table} library={library} limit={l.B} label={label} />;
      case 'D':
        return <Tree table={table} library={library} limit={l.D} label={label} />;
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
