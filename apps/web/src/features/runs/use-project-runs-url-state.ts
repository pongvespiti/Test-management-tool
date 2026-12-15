'use client';

import { PLAN_STATUSES, type PlanStatus } from '@tmt/shared';
import { useCallback, useMemo } from 'react';
import { toId } from '@/lib/forms';
import { idsOf, peopleOf, type PersonPick } from '@/lib/url-lists';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';

export type TesterPick = PersonPick;

export interface ProjectRunsUrlState {
  q: string;
  planStatus: PlanStatus[];
  /** Only the runs of these plans; empty = every plan. */
  planIds: number[];
  /** The suite's topic, or null = every topic. */
  topic: string | null;
  /** Sub topics (suites); empty = every sub topic. */
  suiteIds: number[];
  testers: TesterPick[];
  buildIds: number[];
  /** Inclusive `YYYY-MM-DD` range; either end may be open. */
  from: string | null;
  to: string | null;
  page: number;
  /** Rows per page chosen in the footer, or null = the server's default. */
  size: number | null;
}

export type ProjectRunsUrlPatch = Partial<ProjectRunsUrlState>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function dateOf(value: string | null): string | null {
  return value && ISO_DATE.test(value) ? value : null;
}

function statusesOf(value: string | null): PlanStatus[] {
  if (!value) return [];
  const wanted = new Set(value.split(','));
  return PLAN_STATUSES.filter((s) => wanted.has(s));
}

/** Filters of `?q=&plan=4,5&topic=System%20test&suite=6&status=draft&tester=me,3&build=8&from=&to=&page=&size=`. */
export function parseProjectRunsUrl(params: URLSearchParams): ProjectRunsUrlState {
  let from = dateOf(params.get('from'));
  let to = dateOf(params.get('to'));
  // A hand-edited range the wrong way round is read the right way round.
  if (from && to && from > to) [from, to] = [to, from];
  return {
    q: params.get('q') ?? '',
    planStatus: statusesOf(params.get('status')),
    planIds: idsOf(params.get('plan')),
    topic: params.get('topic')?.trim() || null,
    suiteIds: idsOf(params.get('suite')),
    testers: peopleOf(params.get('tester')),
    buildIds: idsOf(params.get('build')),
    from,
    to,
    page: Math.max(1, toId(params.get('page')) ?? 1),
    size: toId(params.get('size')),
  };
}

/** URL params after a patch; any filter change goes back to page 1 unless `page` is patched. */
export function applyProjectRunsPatch(
  prev: URLSearchParams,
  patch: ProjectRunsUrlPatch,
): URLSearchParams {
  const next = new URLSearchParams(prev);
  const set = (key: string, value: string | null | undefined) => {
    if (value === null || value === undefined || value === '') next.delete(key);
    else next.set(key, value);
  };
  const list = (values: readonly (number | string)[] | undefined) => values?.join(',') || null;
  if ('q' in patch) set('q', patch.q?.trim());
  if ('topic' in patch) set('topic', patch.topic);
  if ('suiteIds' in patch) set('suite', list(patch.suiteIds));
  if ('planIds' in patch) set('plan', list(patch.planIds));
  if ('planStatus' in patch) set('status', list(patch.planStatus));
  if ('testers' in patch) set('tester', list(patch.testers));
  if ('buildIds' in patch) set('build', list(patch.buildIds));
  if ('from' in patch) set('from', patch.from);
  if ('to' in patch) set('to', patch.to);
  if ('size' in patch) set('size', patch.size ? String(patch.size) : null);
  if ('page' in patch) set('page', patch.page && patch.page > 1 ? String(patch.page) : null);
  else next.delete('page');
  return next;
}

/**
 * Run list filters live in the URL so that a filtered list can be bookmarked or shared and the
 * back button restores it. Updates replace the history entry.
 */
export function useProjectRunsUrlState() {
  const [params, setParams] = useUrlSearchParams();
  const state = useMemo(() => parseProjectRunsUrl(params), [params]);
  const update = useCallback(
    (patch: ProjectRunsUrlPatch) => setParams((prev) => applyProjectRunsPatch(prev, patch)),
    [setParams],
  );
  // "Clear all" keeps the chosen page size.
  const clear = useCallback(
    () =>
      setParams((prev) => {
        const next = new URLSearchParams();
        const size = prev.get('size');
        if (size) next.set('size', size);
        return next;
      }),
    [setParams],
  );
  return { ...state, update, clear };
}
