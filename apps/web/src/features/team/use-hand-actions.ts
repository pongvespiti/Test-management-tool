'use client';

import type { TeamRunDTO } from '@tmt/shared';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { notifyInfo } from '@/lib/notify';
import { pickOf, rangeBetween, type TeamPick } from './picks';
import type { DueChoice } from './preview';
import { buildItems, type Target } from './send';
import type { Handouts } from './use-handouts';
import type { Ticks } from './use-ticks';
import { focusFreeRow } from './use-tree-keys';

const later = (what: () => void) => window.setTimeout(what);

const isField = (el: EventTarget | null): boolean =>
  el instanceof HTMLElement &&
  (el.isContentEditable || el.matches('input, textarea, select, [role="combobox"]'));

/** What a press does: tick, assign, undo, and where the focus goes afterwards. */
export function useHandActions(
  ticks: Ticks,
  handouts: Handouts,
  listRef: RefObject<HTMLElement | null>,
  /** The panel is beside the list (else it is a sheet). */
  wide: boolean,
) {
  const [sheet, setSheet] = useState(false);
  const findRef = useRef<HTMLInputElement>(null);
  const undoRef = useRef<HTMLButtonElement>(null);
  /** Where the focus goes when the sheet has closed. */
  const after = useRef<'list' | 'undo'>('list');

  /** The run ticked last: where a Shift+click starts. */
  const anchor = useRef<number | null>(null);
  const toList = () => focusFreeRow(listRef.current);
  const toUndo = () => (undoRef.current ? undoRef.current.focus() : toList());

  const goToFind = () => {
    after.current = 'list';
    if (wide) later(() => findRef.current?.focus());
    else setSheet(true);
  };

  const tickRow = (run: TeamRunDTO, on: boolean, range: boolean) => {
    const order = [...(listRef.current?.querySelectorAll('[data-tick-run]') ?? [])].map((el) =>
      Number(el.getAttribute('data-tick-run')),
    );
    const ids =
      range && anchor.current !== null ? rangeBetween(order, anchor.current, run.id) : [run.id];
    anchor.current = run.id;
    if (!on) {
      ticks.remove(ids);
      return;
    }
    ticks.add(
      ids.flatMap((id): TeamPick[] => {
        if (id === run.id) return [pickOf(run)];
        const found = ticks.pickById(id);
        return found ? [found] : [];
      }),
    );
  };

  const assignRow = (run: TeamRunDTO) => {
    ticks.add([pickOf(run)]);
    goToFind();
  };

  const assign = async (target: Target, due: DueChoice) => {
    const { picks } = ticks;
    const items = buildItems(picks, target, due);
    if (items.length === 0) {
      notifyInfo('Nothing to change');
      return;
    }
    // Ticked runs that already are as wanted are done with too.
    const sending = new Set(items.map((i) => i.runId));
    ticks.drop(picks.filter((p) => !sending.has(p.id)).map((p) => p.id));
    after.current = 'undo';
    await handouts.assign(items, picks);
    setSheet(false);
    later(toUndo);
  };

  const undo = async (ids: readonly number[]) => {
    await handouts.undo(ids);
    later(toList);
  };

  // Added again with every change, so that it always undoes the latest hand-out.
  useEffect(() => {
    if (handouts.latestUndo.length === 0 || handouts.progress !== null) return;
    const onKey = (event: KeyboardEvent) => {
      const undoKey = (event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey;
      // The physical key, so that it also works on a Thai keyboard layout.
      if (!undoKey || event.code !== 'KeyZ' || isField(event.target)) return;
      event.preventDefault();
      void undo(handouts.latestUndo);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return {
    findRef,
    undoRef,
    sheet,
    setSheet: (open: boolean) => {
      if (open) after.current = 'list';
      setSheet(open);
    },
    onSheetClosed: () => later(after.current === 'undo' ? toUndo : toList),
    goToFind,
    tickRow,
    assignRow,
    assign,
    undo,
    toList,
  };
}
