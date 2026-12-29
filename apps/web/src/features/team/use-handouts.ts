'use client';

import {
  type TeamAssignItem,
  type TeamAssignOutcome,
  type TeamAssignResultDTO,
  type TeamRunDTO,
  type TeamRunsDTO,
  type UserRef,
} from '@tmt/shared';
import { type InfiniteData, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { notifyError } from '@/lib/notify';
import { isApiError } from '@/services/client';
import { qk } from '@/services/keys';
import { useAssignRuns, useRefreshAfterHandout } from '@/services/team';
import { asStored, holdRuns, mergeHeld, type HeldRun } from './held';
import type { TeamPick } from './picks';
import { sendInParts, succeeded, undoItem } from './send';

/** What happened to one run of a hand-out in this view. */
export interface Mark {
  outcome: TeamAssignOutcome;
  testerId: number | null;
  dueDate: string | null;
  /** Set while the run can still be put back. */
  undo?: TeamAssignItem;
  /** An Undo left it as it is. */
  kept?: boolean;
  /** The press it came from: "Undo all" and Ctrl+Z take the latest one. */
  batch: number;
  pick: TeamPick;
}

interface Request {
  items: TeamAssignItem[];
  undo: boolean;
  batch: number;
  picks: ReadonlyMap<number, TeamPick>;
}

interface State {
  view: string;
  marks: ReadonlyMap<number, Mark>;
  held: HeldRun[];
  /** Tester and due date as the server last answered, also after an Undo took the mark away. */
  stored: ReadonlyMap<number, Pick<TeamAssignResultDTO, 'testerId' | 'dueDate'>>;
  batch: number;
  /** The last request was an Undo, and how many runs it put back. */
  undone: { count: number; of: number } | null;
  /** The part of a request that did not arrive, to send again as it is. */
  failed: Request | null;
}

const fresh = (view: string): State => ({
  view,
  marks: new Map(),
  held: [],
  stored: new Map(),
  batch: 0,
  undone: null,
  failed: null,
});

interface Context {
  /** Changes with the view: Undo and the kept rows end there. */
  view: string;
  today: string;
  /** Runs a request takes; undefined until the server says. */
  max: number | undefined;
  people: ReadonlyMap<number, UserRef>;
  /** Runs that were given or refused: they are not ticked any more. */
  onDone: (ids: number[]) => void;
}

export function useHandouts(projectId: number, ctx: Context) {
  const qc = useQueryClient();
  const request = useAssignRuns(projectId);
  const refresh = useRefreshAfterHandout(projectId);
  const [state, setState] = useState(() => fresh(ctx.view));
  if (state.view !== ctx.view) setState(fresh(ctx.view));
  const [progress, setProgress] = useState<{ sent: number; total: number } | null>(null);
  const busy = useRef(false);

  /** The rows as they are on screen now, before the lists are read again. */
  const rowsNow = (ids: ReadonlySet<number>): HeldRun[] =>
    qc
      // Only the lists on screen: a list of an earlier view would bring its rows into this one.
      .getQueriesData<InfiniteData<TeamRunsDTO>>({
        queryKey: [...qk.team(projectId), 'runs'],
        type: 'active',
      })
      .flatMap(([, data]) => holdRuns(data?.pages.flatMap((p) => p.items) ?? [], ids));

  const apply = (
    { items, undo, batch, picks }: Request,
    results: readonly TeamAssignResultDTO[],
    rows: HeldRun[],
    retry: boolean,
    failed: Request | null,
    view: string,
  ) =>
    setState((prev) => {
      // Another view was opened while the request ran: say what happened, keep no row, no Undo.
      const left = prev.view !== view;
      const marks = new Map(prev.marks);
      const now = new Map(prev.stored);
      let back = 0;
      for (const result of results) {
        const sent = items.find((i) => i.runId === result.runId)!;
        const pick = picks.get(result.runId)!;
        const stored = {
          outcome: result.outcome,
          testerId: result.testerId,
          dueDate: result.dueDate,
          batch,
          pick,
        };
        if (result.outcome !== 'not_found') now.set(result.runId, result);
        if (undo && result.outcome === 'given') {
          back += 1;
          marks.delete(result.runId);
        } else if (undo || !succeeded(result)) {
          marks.set(result.runId, { ...stored, ...(undo && { kept: true }) });
        } else {
          // Unchanged on a first try: somebody else made the same change, there is nothing to undo.
          const mine = !left && (!result.unchanged || retry);
          marks.set(result.runId, { ...stored, ...(mine && { undo: undoItem(sent, result) }) });
        }
      }
      const known = new Set(prev.held.map((h) => h.run.id));
      return {
        ...prev,
        marks,
        stored: left ? prev.stored : now,
        held: left ? prev.held : [...prev.held, ...rows.filter((h) => !known.has(h.run.id))],
        // Without any answer the hand-out before stays the latest, with its "Undo all".
        batch: undo || results.length === 0 ? prev.batch : batch,
        undone: undo && results.length > 0 ? { count: back, of: items.length } : null,
        failed,
      };
    });

  const run = async (req: Request, retry = false) => {
    if (busy.current || req.items.length === 0 || ctx.max === undefined) return;
    busy.current = true;
    const total = req.items.length;
    const { view } = state;
    setProgress({ sent: 0, total });
    const rows = rowsNow(new Set(req.items.map((i) => i.runId)));
    const sent = await sendInParts(
      req.items,
      ctx.max,
      async (items) =>
        (await request.mutateAsync({ items, ...(req.undo && { undo: true }) })).results,
      (done) => setProgress({ sent: done, total }),
    );
    // A person who may not be given runs: sending it again cannot work.
    const gone = isApiError(sent.error) && sent.error.code === 'UNKNOWN_USER';
    if (gone) void qc.invalidateQueries({ queryKey: qk.assignees(projectId) });
    if (sent.error) notifyError(sent.error, 'Could not hand out the runs');
    await refresh().catch(() => undefined);
    ctx.onDone(sent.results.map((r) => r.runId));
    apply(
      req,
      sent.results,
      rows,
      retry,
      sent.error && !gone ? { ...req, items: sent.rest } : null,
      view,
    );
    setProgress(null);
    busy.current = false;
  };

  const marksOfBatch = [...state.marks].filter(([, m]) => m.batch === state.batch);
  const undoable = (ids: readonly number[]) => ids.filter((id) => state.marks.get(id)?.undo);

  return {
    marks: state.marks,
    batch: state.batch,
    undone: state.undone,
    failed: state.failed,
    progress,
    /** The runs of the latest hand-out, given and refused. */
    latest: marksOfBatch.map(([, m]) => m),
    latestUndo: undoable(marksOfBatch.map(([id]) => id)),
    assign: (items: TeamAssignItem[], picks: readonly TeamPick[]) =>
      run({
        items,
        undo: false,
        batch: state.batch + 1,
        picks: new Map(picks.map((p) => [p.id, p])),
      }),
    retry: () => state.failed && run(state.failed, true),
    undo: (ids: readonly number[]) => {
      const found = undoable(ids);
      return run({
        items: found.map((id) => state.marks.get(id)!.undo!),
        undo: true,
        batch: state.batch,
        picks: new Map(found.map((id) => [id, state.marks.get(id)!.pick])),
      });
    },
    /** A list as shown: with the rows kept for this view, each as the server last answered. */
    shown: (list: readonly TeamRunDTO[], keep: (run: TeamRunDTO) => boolean): TeamRunDTO[] =>
      mergeHeld(
        list,
        state.held.filter((h) => keep(h.run)),
      ).map((r) => {
        const now = state.stored.get(r.id);
        if (!now || list.includes(r)) return r;
        const tester = now.testerId === null ? null : (ctx.people.get(now.testerId) ?? r.tester);
        return asStored(r, { tester, dueDate: now.dueDate }, ctx.today);
      }),
    held: state.held,
  };
}

export type Handouts = ReturnType<typeof useHandouts>;
