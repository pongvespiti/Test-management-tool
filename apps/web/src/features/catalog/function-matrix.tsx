'use client';

import type {
  CatalogControlPath,
  CatalogMatrixModelDTO,
  CatalogSpecValue,
  CatalogValueFilter,
  CatalogValueSort,
} from '@tmt/shared';
import { defaultRangeExtractor, useVirtualizer, type Range } from '@tanstack/react-virtual';
import {
  Fragment,
  useCallback,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
} from 'react';
import { ScrollEdges } from '@/components/common/scroll-edges';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { serverColumnId, type MatrixLayout } from './matrix-columns';
import { HEAD_HEIGHT, MatrixHead } from './matrix-head';
import type { PinState } from './matrix-heading-menu';
import { MatrixPanelContent } from './matrix-panel-content';
import { readMatrixPlace, saveMatrixPlace } from './matrix-place';
import { MatrixRow } from './matrix-row';
import type { FunctionCount } from './matrix-rows';
import { serverLineText, type MatrixServer } from './server/matrix-server';
import type { ModelSelection } from './use-model-selection';
import { matchLines } from './set-text';
import { CONTROL_PATH_TEXTS } from './spec-texts';
import { isScrolledAway, useGridFocus } from './use-grid-focus';

const COMPACT_ROW = 34;
const COMFORTABLE_ROW = 50;
/** A comfortable row grows with the places where the ID was found (px per line, and around them). */
const FOUND_LINE = 18;
const FOUND_SPACE = 14;
/** Rows drawn above and below the visible ones. */
const OVERSCAN = 8;
/** Rows of the grid before the first model, and for assistive technology (two heading rows). */
const HEAD_ROWS = 1;
const ARIA_HEAD_ROWS = 2;
/** Stands for the headings among the row ids; ids of models start at 1. */
const HEADING = 0;
/** Column id of the tick boxes. */
const TICK = 'tick';

type Opened = { modelId: number; columnId: string };

/** The server value that was pressed. */
export interface OpenedServerCell {
  modelId: number;
  featureId: number;
  /** Before a link of its panel leads away: Back returns to the cell. */
  leave: () => void;
}
export interface MatrixHandle {
  /** Scrolls to the server columns and puts the focus there. */
  goToServer: () => void;
}

/**
 * Models by functions, one control path at a time. A plain table with fixed column widths that
 * scrolls in its own box under fixed headings; only the rows near the visible part are drawn. It is
 * one Tab stop, headings included (`useGridFocus`). A press on a cell opens its panel, a press on a
 * heading its menu; both are one popover that moves along. A server value opens the side panel of the
 * page instead.
 */
export function FunctionMatrix({
  models,
  layout,
  counts,
  path,
  paths,
  specValues,
  ids,
  compact,
  filters,
  sort,
  pinned,
  onToggleValue,
  onSort,
  onTogglePin,
  onHide,
  selection,
  server,
  canEditServer,
  onOpenServer,
  ref,
}: {
  models: readonly CatalogMatrixModelDTO[];
  layout: MatrixLayout;
  counts: ReadonlyMap<number, FunctionCount>;
  path: CatalogControlPath;
  paths: readonly CatalogControlPath[];
  specValues: readonly CatalogSpecValue[];
  /** Text of the SW/EEPROM filter. */
  ids: string;
  compact: boolean;
  filters: readonly CatalogValueFilter[];
  sort: CatalogValueSort | null;
  /** Ids of the columns the person keeps in place. */
  pinned: readonly string[];
  onToggleValue: (functionId: number, path: CatalogControlPath, value: CatalogSpecValue) => void;
  onSort: (sort: CatalogValueSort | null) => void;
  onTogglePin: (columnId: string) => void;
  onHide: (columnId: string) => void;
  /** Tick boxes before the models. */
  selection: ModelSelection;
  server: MatrixServer;
  canEditServer: boolean;
  /** Must stay the same function: the rows are memoised. */
  onOpenServer: (cell: OpenedServerCell) => void;
  ref?: Ref<MatrixHandle>;
}) {
  const t = useT();
  const colIds = useMemo(
    () => [TICK, ...layout.columns.filter((c) => c.col !== null).map((c) => c.id)],
    [layout.columns],
  );
  // Where a link of this page led away from; only read when the page opens.
  const [place] = useState(readMatrixPlace);
  const inset = { top: HEAD_HEIGHT, left: layout.pinnedWidth };
  const grid = useGridFocus({
    rowIds: [HEADING, ...models.map((m) => m.id)],
    colIds,
    fixedCols: 2,
    start: place && { row: place.modelId, col: place.columnId },
    inset,
    page: () => {
      const shown = (box.current?.clientHeight ?? 0) - HEAD_HEIGHT;
      // Comfortable rows differ in height.
      const average = (virtualizer.getTotalSize() - HEAD_HEIGHT) / models.length;
      return Math.max(1, Math.floor(shown / average) - 1);
    },
  });
  const { box } = grid;

  const [open, setOpen] = useState<Opened | null>(null);
  const anchor = useRef<HTMLElement>(null!);
  const titleId = useId();
  const openRow = models.findIndex((m) => m.id === open?.modelId);
  const openModel = models[openRow];
  const openColumn = layout.columns.find((c) => c.id === open?.columnId);
  const openHeading = open?.modelId === HEADING ? open.columnId : null;
  const close = () => setOpen(null);
  // A panel whose cell is out of view would stand beside the wrong one.
  const closeWhenAway = () => {
    const cell = open && anchor.current;
    if (cell?.isConnected && isScrolledAway(cell, box.current!, inset)) close();
  };

  // The rows of the Tab stop and of the open panel stay drawn: the focus and the panel hang on them.
  const kept = [grid.row - HEAD_ROWS, openRow].filter((i) => i >= 0);
  const rowHeight = (model: CatalogMatrixModelDTO) => {
    if (compact) return COMPACT_ROW;
    const lines = ids ? matchLines(model, ids).length + 1 : 0;
    return Math.max(COMFORTABLE_ROW, lines * FOUND_LINE + FOUND_SPACE);
  };
  // As in the case list of a run: nothing of the virtualizer goes to a memoised child.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: models.length,
    getScrollElement: () => box.current,
    estimateSize: (i) => rowHeight(models[i]!),
    getItemKey: (i) => models[i]!.id,
    overscan: OVERSCAN,
    paddingStart: HEAD_HEIGHT,
    scrollPaddingStart: HEAD_HEIGHT,
    rangeExtractor: (range: Range) =>
      [...new Set([...defaultRangeExtractor(range), ...kept])].toSorted((a, b) => a - b),
  });
  const rows = virtualizer.getVirtualItems();
  const end = virtualizer.getTotalSize();

  // Back from another page: the same cell and scroll position. Once, as soon as there are rows.
  const goBackTo = useRef(place);
  const drawn = rows.length > 0;
  useLayoutEffect(() => {
    const to = goBackTo.current;
    if (!to || !drawn || !box.current) return;
    goBackTo.current = null;
    // The focus may rest on the main landmark after a page change; a control that has it keeps it.
    if (document.activeElement?.contains(box.current))
      box.current
        .querySelector<HTMLElement>('tbody [tabindex="0"]')
        ?.focus({ preventScroll: true });
    // After the focus, which may bring the cell into view.
    box.current.scrollTop = to.top;
    box.current.scrollLeft = to.left;
  }, [drawn, box]);

  const openCell = useCallback((modelId: number, columnId: string, cell: HTMLElement) => {
    anchor.current = cell;
    setOpen({ modelId, columnId });
  }, []);
  const openHead = useCallback(
    (columnId: string, heading: HTMLElement) => openCell(HEADING, columnId, heading),
    [openCell],
  );
  const leave = useCallback(
    (modelId: number, columnId: string) =>
      saveMatrixPlace({
        modelId,
        columnId,
        top: box.current?.scrollTop ?? 0,
        left: box.current?.scrollLeft ?? 0,
      }),
    [box],
  );
  const openServer = useCallback(
    (modelId: number, featureId: number) => {
      // A press on a cell does not close the popover by itself.
      setOpen(null);
      onOpenServer({
        modelId,
        featureId,
        leave: () => leave(modelId, serverColumnId(featureId)),
      });
    },
    [onOpenServer, leave],
  );
  useImperativeHandle(ref, () => ({
    goToServer: () => {
      const first =
        layout.columns.find((c) => c.kind === 'server' && c.left === null) ??
        layout.columns.find((c) => c.kind === 'server');
      if (!first) return;
      if (layout.serverScroll !== null) box.current!.scrollLeft = layout.serverScroll;
      grid.focusActive(first.id);
    },
  }));

  const pinState = (id: string): PinState => ({
    pinned: pinned.includes(id),
    room: layout.canPin(id),
    onToggle: () => {
      onTogglePin(id);
      close();
      grid.focusActive();
    },
  });
  const width = { minWidth: layout.width };
  const shows = (kind: 'function' | 'server') => layout.columns.some((c) => c.kind === kind);
  const gridName = [
    shows('function') && t(CONTROL_PATH_TEXTS[path].header),
    shows('server') && t('From server'),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <>
      <ScrollEdges className="flex min-h-0 flex-col">
        <div
          ref={box}
          data-scroll
          onScroll={closeWhenAway}
          // `isolate`: the fades at the edges lie over the fixed headings too.
          className="isolate min-h-0 overflow-auto border-t"
        >
          <table
            role="grid"
            aria-label={gridName}
            aria-rowcount={models.length + ARIA_HEAD_ROWS}
            aria-multiselectable
            className="w-full table-fixed border-separate border-spacing-0 text-sm"
            style={width}
            onKeyDown={grid.onKeyDown}
            onFocus={grid.onFocus}
          >
            <colgroup>
              {layout.columns.map((c) => (
                <col key={c.id} style={{ width: c.width }} />
              ))}
              {/* Takes the room that is left, so that the widths above are what they say. */}
              <col />
            </colgroup>
            <MatrixHead
              layout={layout}
              counts={counts}
              path={path}
              filters={filters}
              sort={sort}
              activeCol={grid.row < HEAD_ROWS ? grid.col : null}
              openHeading={openHeading}
              onOpen={openHead}
              selectState={selection.state}
              noRows={models.length === 0}
              onSelectShown={selection.toggleShown}
              serverLine={serverLineText(server, canEditServer, t)}
            />
            <tbody>
              {rows.map((item, i) => {
                const model = models[item.index]!;
                const gap = item.start - (rows[i - 1]?.end ?? HEAD_HEIGHT);
                const row = item.index + HEAD_ROWS;
                return (
                  <Fragment key={item.key}>
                    {gap > 0 && <Spacer height={gap} />}
                    <MatrixRow
                      model={model}
                      row={row}
                      ariaRow={item.index + ARIA_HEAD_ROWS + 1}
                      height={item.size}
                      layout={layout}
                      path={path}
                      ids={ids}
                      compact={compact}
                      activeCol={grid.row === row ? grid.col : null}
                      openColumnId={open?.modelId === model.id ? open.columnId : null}
                      onOpen={openCell}
                      server={server}
                      canEditServer={canEditServer}
                      onOpenServer={openServer}
                      onLeave={leave}
                      selected={selection.ids.has(model.id)}
                      onSelect={selection.toggle}
                    />
                  </Fragment>
                );
              })}
              {rows.length > 0 && end > rows.at(-1)!.end && (
                <Spacer height={end - rows.at(-1)!.end} />
              )}
            </tbody>
          </table>
        </div>
      </ScrollEdges>
      <Popover
        open={Boolean(openColumn && (openModel || openHeading))}
        onOpenChange={(next) => !next && close()}
      >
        <PopoverAnchor virtualRef={anchor} />
        <PopoverContent
          // A new panel for another cell, so that it takes the focus again.
          key={open && `${open.modelId}:${open.columnId}`}
          // A small window scrolls the menu instead of cutting its last lines off.
          className={cn(
            'max-h-(--radix-popover-content-available-height) overflow-y-auto',
            openHeading === null ? 'w-80' : 'w-72 p-0',
          )}
          align="start"
          collisionPadding={8}
          aria-labelledby={titleId}
          // A press on another cell moves the panel there; closing it first would swallow it.
          onInteractOutside={(e) => {
            if ((e.target as Element).closest?.('[aria-haspopup="dialog"][data-row]'))
              e.preventDefault();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            // Back to the cell, unless the person has gone somewhere else meanwhile.
            if (document.activeElement && document.activeElement !== document.body) return;
            if (anchor.current?.isConnected) anchor.current.focus({ preventScroll: true });
            else grid.focusActive();
          }}
        >
          {openColumn && (
            <MatrixPanelContent
              titleId={titleId}
              heading={openHeading !== null}
              model={openModel}
              column={openColumn}
              counts={counts}
              path={path}
              paths={paths}
              specValues={specValues}
              filters={filters}
              sort={sort}
              pinState={pinState}
              onToggleValue={onToggleValue}
              onSort={onSort}
              onHide={onHide}
              onLeave={leave}
              onClose={close}
            />
          )}
        </PopoverContent>
      </Popover>
    </>
  );
}

/** Stands for the rows that are not drawn. */
function Spacer({ height }: { height: number }) {
  return (
    <tr aria-hidden style={{ height }}>
      <td className="p-0" />
    </tr>
  );
}
