'use client';

import {
  CASE_PRIORITIES,
  CASE_SORTS,
  SORT_DIRECTIONS,
  CASE_STATUSES,
  CASE_TYPES,
  type CasePriority,
  type CaseSort,
  type CaseStatus,
  type CaseType,
  type SortDirection,
} from '@tmt/shared';
import { useCallback, useMemo } from 'react';
import { toId } from '@/lib/forms';
import { enumsOf, listParam, peopleOf, type PersonPick } from '@/lib/url-lists';
import { routes } from '@/lib/routes';
import { useUrlSearchParams, type UrlUpdateOptions } from '@/hooks/use-url-search-params';

export interface CasesUrlState {
  suiteId: number | null;
  /** Selected section id; null = all cases of the suite (see also `unsectioned`). */
  sectionId: number | null;
  /** Only cases without a section (`section=none`). */
  unsectioned: boolean;
  caseId: number | null;
  q: string;
  /** Any of these types (`type=Boundary,Abnormal`); empty = all. */
  types: CaseType[];
  /** Any of these statuses (`status=draft,ready`); empty = all. */
  statuses: CaseStatus[];
  /** Any of these priorities (`priority=critical,high`); empty = all. */
  priority: CasePriority[];
  /** User ids and/or `'me'` (resolved by the page); empty = anyone. */
  owners: PersonPick[];
  /** One tag, case-insensitive; '' = all. */
  tag: string;
  /** Column the list is ordered by (`sort=owner&dir=desc`); null = library order. */
  sort: CaseSort | null;
  dir: SortDirection;
  page: number;
  /** Rows per page chosen in the footer, or null = the server's default. */
  size: number | null;
}

export type CasesUrlPatch = Partial<{
  [K in keyof CasesUrlState]: CasesUrlState[K] | null;
}>;

const PARAM: Record<Exclude<keyof CasesUrlState, 'unsectioned'>, string> = {
  suiteId: 'suite',
  sectionId: 'section',
  caseId: 'case',
  q: 'q',
  types: 'type',
  statuses: 'status',
  priority: 'priority',
  owners: 'owner',
  tag: 'tag',
  sort: 'sort',
  dir: 'dir',
  page: 'page',
  size: 'size',
};

const NO_SECTION = 'none';

/** Library state from the URL: `?suite=&section=<id|none>&case=&q=&type=&status=&priority=&owner=&tag=&sort=&dir=&page=&size=`. */
export function parseCasesUrl(params: URLSearchParams): CasesUrlState {
  const section = params.get('section');
  return {
    suiteId: toId(params.get('suite')),
    sectionId: section === NO_SECTION ? null : toId(section),
    unsectioned: section === NO_SECTION,
    caseId: toId(params.get('case')),
    q: params.get('q') ?? '',
    types: enumsOf(CASE_TYPES, params.get('type')),
    statuses: enumsOf(CASE_STATUSES, params.get('status')),
    priority: enumsOf(CASE_PRIORITIES, params.get('priority')),
    owners: peopleOf(params.get('owner')),
    tag: params.get('tag') ?? '',
    sort: CASE_SORTS.find((c) => c === params.get('sort')) ?? null,
    dir: SORT_DIRECTIONS.find((d) => d === params.get('dir')) ?? 'asc',
    page: Math.max(1, toId(params.get('page')) ?? 1),
    size: toId(params.get('size')),
  };
}

/**
 * URL params after a patch. Any change except opening/closing a case goes back to page 1 unless
 * the patch sets `page`.
 */
export function applyCasesPatch(prev: URLSearchParams, patch: CasesUrlPatch): URLSearchParams {
  const next = new URLSearchParams(prev);
  const keys = Object.keys(patch) as (keyof CasesUrlState)[];
  for (const key of keys) {
    const value = patch[key];
    if (key === 'unsectioned') {
      if (value === true) next.set('section', NO_SECTION);
      else if (next.get('section') === NO_SECTION) next.delete('section');
      continue;
    }
    const name = PARAM[key];
    if (Array.isArray(value)) {
      const list = listParam(value);
      if (list === null) next.delete(name);
      else next.set(name, list);
    } else if (
      value === null ||
      value === undefined ||
      value === '' ||
      value === false ||
      (key === 'page' && value === 1) ||
      (key === 'dir' && value === 'asc')
    ) {
      // Selecting "all" must not drop `section=none` set by the same patch.
      if (!(key === 'sectionId' && patch.unsectioned === true)) next.delete(name);
    } else next.set(name, String(value));
  }
  // Opening a case or changing the page size keeps the page; every other change starts at page 1.
  if (!keys.includes('page') && keys.some((k) => k !== 'caseId' && k !== 'size'))
    next.delete('page');
  return next;
}

/**
 * Library state lives in the URL so that links from global search, runs, defects and reviews open
 * the right place and the back button closes the case panel (opening a case adds a history entry).
 */
export function useCasesUrlState() {
  const [params, setParams] = useUrlSearchParams();
  const state = useMemo(() => parseCasesUrl(params), [params]);
  const update = useCallback(
    (patch: CasesUrlPatch, opts: UrlUpdateOptions = {}) =>
      setParams((prev) => applyCasesPatch(prev, patch), opts),
    [setParams],
  );
  return { ...state, update };
}

/** Link into the library that opens one case (review queue, shared steps, …). */
export function caseLink(projectId: number, c: { id: number; suiteId: number }): string {
  return routes.cases(projectId, { suite: c.suiteId, case: c.id });
}
