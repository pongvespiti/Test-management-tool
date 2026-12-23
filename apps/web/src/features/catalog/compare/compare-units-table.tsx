'use client';

import { CATALOG_COMPARED_ID_PLACES, type CatalogSpecComparison } from '@tmt/shared';
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import {
  Fragment,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
} from 'react';
import { ScrollEdges } from '@/components/common/scroll-edges';
import { TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { PLACE_NAMES } from '../set-text';
import { readComparePlace, saveComparePlace } from './compare-page-place';
import { compareRows, type ShownGroup } from './compare-units-model';
import {
  COMPARE_COLUMNS,
  CompareGroupRow,
  CompareUnitRow,
  GROUP_ROW_HEIGHT,
  UNIT_ROW_HEIGHT,
} from './compare-units-rows';

const HEAD_HEIGHT = 40;
/** Rows drawn above and below the visible ones. */
const OVERSCAN = 8;
const HEAD = 'h-10 border-b bg-muted px-3 first:pl-5 last:pr-5';

const rowKeyOf = (target: EventTarget) =>
  (target as Element).closest<HTMLElement>('[data-key]')?.dataset.key;

/**
 * The units by indoor SW number, in a box that scrolls under a fixed heading. Only the rows near the
 * visible part are drawn, and the row that has the focus.
 */
export function CompareUnitsTable({
  groups,
  functions,
}: {
  groups: readonly ShownGroup[];
  /** How the functions of a group compare, by indoor SW number. */
  functions: ReadonlyMap<string, CatalogSpecComparison>;
}) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => compareRows(groups), [groups]);
  // Where a link of this page led away from; only read when the page opens.
  const [place] = useState(readComparePlace);
  const [focused, setFocused] = useState(place?.row);
  const kept = rows.findIndex((row) => row.key === focused);

  // As in the matrix: nothing of the virtualizer goes to a memoised child.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => box.current,
    estimateSize: (i) => (rows[i]!.kind === 'group' ? GROUP_ROW_HEIGHT : UNIT_ROW_HEIGHT),
    getItemKey: (i) => rows[i]!.key,
    overscan: OVERSCAN,
    paddingStart: HEAD_HEIGHT,
    rangeExtractor: (range) => {
      const drawn = defaultRangeExtractor(range);
      return kept < 0 || drawn.includes(kept) ? drawn : [...drawn, kept].toSorted((a, b) => a - b);
    },
  });
  const items = virtualizer.getVirtualItems();
  const end = virtualizer.getTotalSize();
  const last = items.at(-1);

  // Back from another page: the same scroll position and link. Once, as soon as there are rows.
  const goBackTo = useRef(place);
  const drawn = items.length > 0;
  useLayoutEffect(() => {
    const to = goBackTo.current;
    if (!to || !drawn || !box.current) return;
    goBackTo.current = null;
    // The focus may rest on the main landmark after a page change; a control that has it keeps it.
    if (document.activeElement?.contains(box.current))
      box.current
        .querySelector<HTMLElement>(`[data-key="${CSS.escape(to.row)}"] a`)
        ?.focus({ preventScroll: true });
    box.current.scrollTop = to.top;
  }, [drawn]);

  const keepFocused = (event: FocusEvent) => setFocused(rowKeyOf(event.target));
  const savePlace = (event: MouseEvent) => {
    const row = rowKeyOf(event.target);
    if (row && (event.target as Element).closest('a'))
      saveComparePlace({ row, top: box.current?.scrollTop ?? 0 });
  };

  return (
    <ScrollEdges className="flex min-h-0 flex-col">
      <div
        ref={box}
        data-scroll
        // The padding keeps a link that gets the focus clear of the fixed heading.
        className="isolate min-h-0 scroll-pt-10 overflow-auto border-t"
      >
        <table
          aria-label={t('Compare SW/EEPROM')}
          aria-rowcount={rows.length + 1}
          className="w-full min-w-[860px] table-fixed border-separate border-spacing-0 text-sm"
          onFocus={keepFocused}
          onClickCapture={savePlace}
        >
          <TableHeader className="sticky top-0 z-[2]">
            <TableRow aria-rowindex={1}>
              <TableHead className={`${HEAD} w-[28%]`}>{t('Unit|compare')}</TableHead>
              {CATALOG_COMPARED_ID_PLACES.map((id) => (
                <TableHead key={id} className={HEAD}>
                  {t(PLACE_NAMES[id])}
                </TableHead>
              ))}
              <TableHead className={`${HEAD} w-[130px]`}>{t('Set|ids')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="[&_tr:last-child>*]:border-b-0">
            {items.map((item, i) => {
              const row = rows[item.index]!;
              const gap = item.start - (items[i - 1]?.end ?? HEAD_HEIGHT);
              const at = { rowKey: row.key, ariaRow: item.index + 2 };
              return (
                <Fragment key={row.key}>
                  {gap > 0 && <Spacer height={gap} />}
                  {row.kind === 'group' ? (
                    <CompareGroupRow
                      {...at}
                      shown={row.shown}
                      functions={functions.get(row.shown.group.swIndoor)}
                    />
                  ) : (
                    <CompareUnitRow {...at} unit={row.unit} first={row.first} role={row.role} />
                  )}
                </Fragment>
              );
            })}
            {last && end > last.end && <Spacer height={end - last.end} />}
          </TableBody>
        </table>
      </div>
    </ScrollEdges>
  );
}

/** Stands for the rows that are not drawn. */
function Spacer({ height }: { height: number }) {
  return (
    <tr aria-hidden style={{ height }}>
      <td colSpan={COMPARE_COLUMNS} className="p-0" />
    </tr>
  );
}
