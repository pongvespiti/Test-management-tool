'use client';

import {
  DEFECT_PRIORITIES,
  DEFECT_SEVERITIES,
  DEFECT_STATUSES,
  type DefectPriority,
  type DefectSeverity,
  type DefectStatus,
} from '@tmt/shared';
import { useCallback, useMemo } from 'react';
import { toId } from '@/lib/forms';
import { enumsOf, idsOf, listParam, peopleOf, type PersonPick } from '@/lib/url-lists';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';

export interface DefectsUrlState {
  q: string;
  status: DefectStatus[];
  severity: DefectSeverity[];
  priority: DefectPriority[];
  releaseIds: number[];
  buildIds: number[];
  /** User ids and/or `'me'` (resolved by the page); empty = anyone. */
  assignees: PersonPick[];
  page: number;
  /** Rows per page chosen in the footer, or null = the server's default. */
  size: number | null;
}

export type DefectsUrlPatch = Partial<DefectsUrlState>;

/** Filters of `?status=new,open&severity=major&priority=high&release=3&build=8&assignee=me&q=&page=&size=`. */
export function parseDefectsUrl(params: URLSearchParams): DefectsUrlState {
  return {
    q: params.get('q') ?? '',
    status: enumsOf(DEFECT_STATUSES, params.get('status')),
    severity: enumsOf(DEFECT_SEVERITIES, params.get('severity')),
    priority: enumsOf(DEFECT_PRIORITIES, params.get('priority')),
    releaseIds: idsOf(params.get('release')),
    buildIds: idsOf(params.get('build')),
    assignees: peopleOf(params.get('assignee')),
    page: Math.max(1, toId(params.get('page')) ?? 1),
    size: toId(params.get('size')),
  };
}

/** URL params after a patch; any filter change goes back to page 1 unless `page` is patched. */
export function applyDefectsPatch(prev: URLSearchParams, patch: DefectsUrlPatch): URLSearchParams {
  const next = new URLSearchParams(prev);
  const set = (key: string, value: string | null | undefined) => {
    if (value === null || value === undefined || value === '') next.delete(key);
    else next.set(key, value);
  };
  if ('q' in patch) set('q', patch.q?.trim());
  if ('status' in patch) set('status', listParam(patch.status));
  if ('severity' in patch) set('severity', listParam(patch.severity));
  if ('priority' in patch) set('priority', listParam(patch.priority));
  if ('releaseIds' in patch) set('release', listParam(patch.releaseIds));
  if ('buildIds' in patch) set('build', listParam(patch.buildIds));
  if ('assignees' in patch) set('assignee', listParam(patch.assignees));
  if ('size' in patch) set('size', patch.size ? String(patch.size) : null);
  if ('page' in patch) set('page', patch.page && patch.page > 1 ? String(patch.page) : null);
  else next.delete('page');
  return next;
}

/**
 * Defect list filters live in the URL so that a filtered list can be bookmarked or shared and the
 * back button restores it. Updates replace the history entry. "Clear all" keeps the page size.
 */
export function useDefectsUrlState() {
  const [params, setParams] = useUrlSearchParams();
  const state = useMemo(() => parseDefectsUrl(params), [params]);
  const update = useCallback(
    (patch: DefectsUrlPatch) => setParams((prev) => applyDefectsPatch(prev, patch)),
    [setParams],
  );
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
