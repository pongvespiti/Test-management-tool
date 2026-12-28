'use client';

import { CATALOG_COMPARED_ID_PLACES, type CatalogSpecComparison } from '@tmt/shared';
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import {
  Fragment,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
} from 'react';
import { usePinnedCells } from '@/components/common/pinned-cells';
import { ScrollEdges } from '@/components/common/scroll-edges';
import { TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { PLACE_NAMES } from '../set-text';
import { readComparePlace, saveComparePlace } from './compare-page-place';
import { testsOfUnit, type CompareTests } from './compare-tests-model';
import { compareRows, type ShownGroup } from './compare-units-model';
import {
  COMPARE_COLUMN_IDS,
  CompareGroupRow,
  CompareUnitRow,
  GROUP_ROW_HEIGHT,
  UNIT_COLUMN,
  UNIT_ROW_HEIGHT,
} from './compare-units-rows';

const HEAD_HEIGHT = 40;
/** Rows drawn above and below the visible ones. */
const OVERSCAN = 8;
// Two lines where a column is narrow, so that no heading runs into the next one.
const HEAD = 'h-10 border-b bg-muted px-2 leading-4 whitespace-normal first:pl-5 last:pr-5';
const PINNED = [UNIT_COLUMN];
const NOTHING_TWICE: ReadonlySet<string> = new Set();
/** Drawing the rows above it can move the row that was left once more. */
const MOST_RETURNS = 10;

const offsetIn = (scroller: HTMLElement, row: HTMLElement): number =>
  row.getBoundingClientRect().top - scroller.getBoundingClientRect().top;

const rowKeyOf = (target: EventTarget) =>
  (target as Element).closest<HTMLElement>('[data-key]')?.dataset.key;

/**
 * The units by indoor SW number and what was tested on them, in a box that scrolls under a fixed heading. Only the rows near the
 * visible part are drawn, and the row that has the focus.
 */
export function CompareUnitsTable({
  groups,
  functions,
  tests,
}: {
  groups: readonly ShownGroup[];
  tests: CompareTests;
  /** How the functions of a group compare, by indoor SW number. */
  functions: ReadonlyMap<string, CatalogSpecComparison>;
}) {
  const t = useT();
  const box = useRef<HTMLDivElement>(null);
  const rows = useMemo(() => compareRows(groups), [groups]);
  // Where a link of this page led away from; only read when the page opens.
  const [place] = useState(readComparePlace);
  const [focused, setFocused] = useState(place?.row);
  // Here and not in the rows, which are gone while they are out of sight.
  const [opened, setOpened] = useState<ReadonlySet<number>>(() => new Set(place?.opened));
  const toggle = useCallback((classId: number) => {
    setOpened((now) => {
      const next = new Set(now);
      if (!next.delete(classId)) next.add(classId);
      return next;
    });
  }, []);
  const repeated = tests.status === 'ready' ? tests.repeated : NOTHING_TWICE;
  const [attach, pins] = usePinnedCells(COMPARE_COLUMN_IDS, PINNED);
  const kept = rows.findIndex((row) => row.key === focused);

  const heightOf = (i: number) => (rows[i]!.kind === 'group' ? GROUP_ROW_HEIGHT : UNIT_ROW_HEIGHT);
  // As in the matrix: nothing of the virtualizer goes to a memoised child but `measureElement`,
  // which stays the same function.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
    count: rows.length,
    getScrollElement: () => box.current,
    estimateSize: heightOf,
    // The least height where there is no layout to measure, as in the tests.
    measureElement: (row) =>
      row.getBoundingClientRect().height || heightOf(Number(row.dataset.index)),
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

  // Back from another page: the row the link was in stands where it stood, and the link has the
  // focus. Rows drawn on the way are higher than estimated, so it may take more than one try.
  const goBackTo = useRef(place && { ...place, tries: 0 });
  useLayoutEffect(() => {
    const to = goBackTo.current;
    const scroller = box.current;
    if (!to || !scroller || items.length === 0) return;
    const row = scroller.querySelector<HTMLElement>(`[data-key="${CSS.escape(to.row)}"]`);
    // The focus may rest on the main landmark after a page change; a control that has it keeps it.
    if (to.tries === 0 && document.activeElement?.contains(scroller)) {
      const links = [...(row?.querySelectorAll('a') ?? [])];
      (links.find((a) => a.getAttribute('href') === to.link) ?? links[0])?.focus({
        preventScroll: true,
      });
    }
    const before = scroller.scrollTop;
    if (row) scroller.scrollTop += offsetIn(scroller, row) - to.offset;
    to.tries += 1;
    if (!row || Math.abs(scroller.scrollTop - before) < 1 || to.tries >= MOST_RETURNS)
      goBackTo.current = null;
  });

  const keepFocused = (event: FocusEvent) => setFocused(rowKeyOf(event.target));
  const savePlace = (event: MouseEvent) => {
    const row = (event.target as Element).closest<HTMLElement>('[data-key]');
    const link = (event.target as Element).closest('a')?.getAttribute('href');
    if (row?.dataset.key && link && box.current)
      saveComparePlace({
        row: row.dataset.key,
        link,
        offset: offsetIn(box.current, row),
        opened: [...opened],
      });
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
          ref={attach}
          aria-label={t('Compare SW/EEPROM')}
          aria-rowcount={rows.length + 1}
          className="w-full min-w-[940px] table-fixed border-separate border-spacing-0 text-sm"
          onFocus={keepFocused}
          onClickCapture={savePlace}
        >
          <TableHeader className="sticky top-0 z-[2]">
            <TableRow aria-rowindex={1} className="bg-muted hover:bg-muted">
              <TableHead {...pins.cell(UNIT_COLUMN, `${HEAD} w-[14%]`)}>
                {t('Unit|compare')}
              </TableHead>
              {CATALOG_COMPARED_ID_PLACES.map((id) => (
                <TableHead key={id} className={HEAD}>
                  {t(PLACE_NAMES[id])}
                </TableHead>
              ))}
              <TableHead className={`${HEAD} w-[92px]`}>{t('Set|ids')}</TableHead>
              <TableHead className={`${HEAD} w-[15.5%]`}>{t('Tested before')}</TableHead>
              <TableHead className={`${HEAD} w-[11.5%]`}>{t('Tested on')}</TableHead>
              <TableHead className={`${HEAD} w-[14.5%]`}>{t('App and suite')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="[&_tr:last-child>*]:border-b-0">
            {items.map((item, i) => {
              const row = rows[item.index]!;
              const gap = item.start - (items[i - 1]?.end ?? HEAD_HEIGHT);
              const at = {
                rowKey: row.key,
                ariaRow: item.index + 2,
                index: item.index,
                measure: virtualizer.measureElement,
              };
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
                    <CompareUnitRow
                      {...at}
                      unit={row.unit}
                      first={row.first}
                      role={row.role}
                      tests={testsOfUnit(row.unit, tests)}
                      status={tests.status}
                      repeated={repeated}
                      isOpen={opened.has(row.unit.cls.id)}
                      onToggle={toggle}
                      pins={pins}
                    />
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
      <td colSpan={COMPARE_COLUMN_IDS.length} className="p-0" />
    </tr>
  );
}
