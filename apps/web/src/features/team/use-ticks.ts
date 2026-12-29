'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { teamSelectionQuery, useTeamSelection, type TeamQueryFilters } from '@/services/team';
import {
  boxState,
  inScope,
  pressUnticks,
  scopeKey,
  splitGroup,
  type BoxState,
  type TeamPick,
  type TickScope,
} from './picks';

type Picks = ReadonlyMap<number, TeamPick>;

const withPicks = (map: Picks, picks: readonly TeamPick[]): Picks => {
  const out = new Map(map);
  for (const pick of picks) out.set(pick.id, pick);
  return out;
};

const without = (map: Picks, ids: Iterable<number>): Picks => {
  const out = new Map(map);
  for (const id of ids) out.delete(id);
  return out;
};

const NOTHING = { ticked: new Map() as Picks, offer: new Map() as Picks };

/**
 * The ticked runs. They stay through a change of view, search, filter or release; the ones the list
 * does not show are counted.
 */
export function useTicks(projectId: number, filters: TeamQueryFilters, person: number | undefined) {
  const qc = useQueryClient();
  /** `offer`: runs somebody has, of the groups ticked: a second, explicit choice. */
  const [{ ticked, offer }, setChosen] = useState<{ ticked: Picks; offer: Picks }>(NOTHING);
  const setTicked = (next: (map: Picks) => Picks) =>
    setChosen((prev) => ({ ...prev, ticked: next(prev.ticked) }));
  const setOffer = (next: (map: Picks) => Picks) =>
    setChosen((prev) => ({ ...prev, offer: next(prev.offer) }));
  const [counting, setCounting] = useState<string | null>(null);
  const [failed, setFailed] = useState<TickScope | null>(null);
  // A later press or Clear makes an answer still on its way of no use.
  const turn = useRef(0);
  const view = useTeamSelection(projectId, filters, ticked.size > 0);
  const viewRuns = view.data?.runs;

  // Which ticked runs the list does not show is not known until this view's runs are read.
  const unsure = ticked.size > 0 && !viewRuns;

  const forget = () => {
    turn.current += 1;
    setCounting(null);
    setFailed(null);
  };
  const add = (picks: readonly TeamPick[]) => setTicked((map) => withPicks(map, picks));
  const remove = (ids: Iterable<number>) => setTicked((map) => without(map, ids));

  const pressScope = async (scope: TickScope) => {
    const key = scopeKey(scope);
    if (counting === key) {
      forget();
      return;
    }
    forget();
    const mine = turn.current;
    setCounting(key);
    try {
      const answer = await qc.fetchQuery(teamSelectionQuery(projectId, { ...filters, ...scope }));
      if (turn.current !== mine) return;
      // The server takes "Foo" for "foo" too; the list keeps them as two topics.
      const runs = answer.runs.filter((r) => inScope(r, scope));
      if (pressUnticks(runs, ticked, person)) {
        const ids = runs.map((r) => r.id);
        remove(ids);
        setOffer((map) => without(map, ids));
      } else {
        const { first, more } = splitGroup(runs, person);
        add(first);
        setOffer((map) => withPicks(map, more));
      }
      setCounting(null);
    } catch {
      if (turn.current !== mine) return;
      setCounting(null);
      setFailed(scope);
    }
  };

  const shownIds = new Set(viewRuns?.map((r) => r.id));
  const offered = [...offer.values()].filter((p) => !ticked.has(p.id));
  return {
    ticked,
    picks: [...ticked.values()],
    offered,
    unsure,
    counting: counting !== null || (unsure && !view.isError),
    failed: failed !== null || (unsure && view.isError),
    recount: () => void (failed ? pressScope(failed) : view.refetch()),
    hidden: viewRuns ? [...ticked.keys()].filter((id) => !shownIds.has(id)) : [],
    pickById: (id: number) => viewRuns?.find((r) => r.id === id),
    box: (scope: TickScope): BoxState =>
      counting === scopeKey(scope)
        ? true
        : boxState(viewRuns?.filter((r) => inScope(r, scope)) ?? [], ticked),
    add,
    remove: (ids: Iterable<number>) => {
      forget();
      remove(ids);
    },
    /** After a hand-out: these runs are done with. With the last tick the offer goes too. */
    drop: (ids: readonly number[]) =>
      setChosen((prev) => {
        const left = without(prev.ticked, ids);
        const over = ids.length > 0 && left.size === 0;
        return { ticked: left, offer: over ? new Map() : without(prev.offer, ids) };
      }),
    pressScope,
    includeOffered: () => {
      add(offered);
      setOffer(() => new Map());
    },
    clear: () => {
      forget();
      setChosen(NOTHING);
    },
  };
}

export type Ticks = ReturnType<typeof useTicks>;
