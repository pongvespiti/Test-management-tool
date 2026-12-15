'use client';

import {
  DEFECT_PRIORITIES,
  DEFECT_SEVERITIES,
  DEFECT_SORTS,
  DEFECT_STATUSES,
  type DefectPriority,
  type DefectSeverity,
  type DefectSort,
  type DefectStatus,
} from '@tmt/shared';
import { useCallback, useMemo } from 'react';
import { toId } from '@/lib/forms';
import {
  assigneesOf,
  enumsOf,
  idsOf,
  listParam,
  teamsOf,
  type AssigneePick,
  type TeamPick,
} from '@/lib/url-lists';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';

export interface DefectsUrlState {
  q: string;
  status: DefectStatus[];
  severity: DefectSeverity[];
  priority: DefectPriority[];
  releaseIds: number[];
  buildIds: number[];
  /** User ids, `'me'` (resolved by the page) and/or `'none'` (unassigned); empty = anyone. */
  assignees: AssigneePick[];
  /** Fixing team ids and/or `'none'`; empty = any team. */
  teamIds: TeamPick[];
  /** Only defects open longer than the project's stuck days (the "Stuck" quick view). */
  stuck: boolean;
  page: number;
  /** Rows per page chosen in the footer, or null = the server's default. */
  size: number | null;
  /** Order of the list, or null = the server's default (most recently updated). */
  sort: DefectSort | null;
  /** The defect shown in the pane beside the queue (null = the first row). */
  selected: number | null;
}

export type DefectsUrlPatch = Partial<DefectsUrlState>;

/** Filters of `?status=new,open&severity=major&priority=high&release=3&build=8&assignee=me,none&team=none,3&stuck=1&q=&page=&size=&sort=&open=`. */
export function parseDefectsUrl(params: URLSearchParams): DefectsUrlState {
  return {
    q: params.get('q') ?? '',
    status: enumsOf(DEFECT_STATUSES, params.get('status')),
    severity: enumsOf(DEFECT_SEVERITIES, params.get('severity')),
    priority: enumsOf(DEFECT_PRIORITIES, params.get('priority')),
    releaseIds: idsOf(params.get('release')),
    buildIds: idsOf(params.get('build')),
    assignees: assigneesOf(params.get('assignee')),
    teamIds: teamsOf(params.get('team')),
    stuck: params.get('stuck') === '1',
    page: Math.max(1, toId(params.get('page')) ?? 1),
    size: toId(params.get('size')),
    sort: DEFECT_SORTS.find((s) => s === params.get('sort')) ?? null,
    selected: toId(params.get('open')),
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
  if ('teamIds' in patch) set('team', listParam(patch.teamIds));
  if ('stuck' in patch) set('stuck', patch.stuck ? '1' : null);
  if ('size' in patch) set('size', patch.size ? String(patch.size) : null);
  if ('sort' in patch) set('sort', patch.sort);
  if ('selected' in patch) set('open', patch.selected ? String(patch.selected) : null);
  if ('page' in patch) set('page', patch.page && patch.page > 1 ? String(patch.page) : null);
  // Picking a row only moves the pane: the page stays; every other change starts at page 1.
  else if (Object.keys(patch).some((key) => key !== 'selected')) next.delete('page');
  return next;
}

/**
 * Defect list filters live in the URL so that a filtered list can be bookmarked or shared and the
 * back button restores it. Updates replace the history entry. "Clear all" keeps the page size and the sort.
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
        for (const key of ['size', 'sort']) {
          const value = prev.get(key);
          if (value) next.set(key, value);
        }
        return next;
      }),
    [setParams],
  );
  return { ...state, update, clear };
}
