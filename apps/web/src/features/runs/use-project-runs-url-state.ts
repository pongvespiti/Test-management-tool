'use client';

import { PLAN_STATUSES, type PlanStatus } from '@tmt/shared';
import { useCallback, useMemo } from 'react';
import { toId } from '@/lib/forms';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';

export interface ProjectRunsUrlState {
  q: string;
  planStatus: PlanStatus[];
  /** Only the runs of this plan, or null = every plan. */
  planId: number | null;
  /** The suite's topic, or null = every topic. */
  topic: string | null;
  /** One sub-topic (suite), or null = every sub-topic. */
  suiteId: number | null;
  /** A user id, `'me'` (resolved by the page) or null = anyone. */
  tester: number | 'me' | null;
  buildId: number | null;
  /** Inclusive `YYYY-MM-DD` range; either end may be open. */
  from: string | null;
  to: string | null;
  page: number;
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

/** Filters of `?q=&plan=4&topic=System%20test&suite=6&status=draft,in_progress&tester=me&build=8&from=2026-12-01&to=2026-12-18&page=`. */
export function parseProjectRunsUrl(params: URLSearchParams): ProjectRunsUrlState {
  const tester = params.get('tester');
  let from = dateOf(params.get('from'));
  let to = dateOf(params.get('to'));
  // A hand-edited range the wrong way round is read the right way round.
  if (from && to && from > to) [from, to] = [to, from];
  return {
    q: params.get('q') ?? '',
    planStatus: statusesOf(params.get('status')),
    planId: toId(params.get('plan')),
    topic: params.get('topic')?.trim() || null,
    suiteId: toId(params.get('suite')),
    tester: tester === 'me' ? 'me' : toId(tester),
    buildId: toId(params.get('build')),
    from,
    to,
    page: Math.max(1, toId(params.get('page')) ?? 1),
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
  if ('q' in patch) set('q', patch.q?.trim());
  if ('topic' in patch) set('topic', patch.topic);
  if ('suiteId' in patch) set('suite', patch.suiteId ? String(patch.suiteId) : null);
  if ('planId' in patch) set('plan', patch.planId ? String(patch.planId) : null);
  if ('planStatus' in patch) set('status', patch.planStatus?.join(','));
  if ('tester' in patch) set('tester', patch.tester === null ? null : String(patch.tester));
  if ('buildId' in patch) set('build', patch.buildId ? String(patch.buildId) : null);
  if ('from' in patch) set('from', patch.from);
  if ('to' in patch) set('to', patch.to);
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
  const clear = useCallback(() => setParams(() => new URLSearchParams()), [setParams]);
  return { ...state, update, clear };
}
