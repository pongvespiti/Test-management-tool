import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type {
  TeamLoadDTO,
  TeamReleaseChoice,
  TeamRunSort,
  TeamRunsDTO,
  TeamTopicsDTO,
  TeamView,
  TopicState,
} from '@tmt/shared';
import { api, type QueryParams } from './client';
import { qk } from './keys';

/** What the Team reads can be narrowed by (the query of `GET …/team/topics` and `team/runs`). */
export interface TeamQueryFilters {
  /** Omitted = the server's default (every release being tested). */
  release?: TeamReleaseChoice;
  view?: TeamView;
  person?: number;
  topic?: string;
  suiteId?: number;
  state?: TopicState;
  buildId?: number;
  dueBefore?: string;
  noDue?: boolean;
  q?: string;
}

/** Always read again: results and testers change while the page is open. */
const FRESH = { staleTime: 0, refetchOnMount: 'always' } as const;

export function useTeamTopics(projectId: number, filters: TeamQueryFilters, enabled = true) {
  return useQuery({
    queryKey: qk.teamTopics(projectId, filters),
    queryFn: () =>
      api.get<TeamTopicsDTO>(`/projects/${projectId}/team/topics`, filters as QueryParams),
    enabled,
    placeholderData: keepPreviousData,
    ...FRESH,
  });
}

/** The runs that pass the filters, a page at a time ("Show more"). */
export function useTeamRuns(
  projectId: number,
  filters: TeamQueryFilters & { sort?: TeamRunSort },
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey: qk.teamRuns(projectId, filters),
    queryFn: ({ pageParam }) =>
      api.get<TeamRunsDTO>(`/projects/${projectId}/team/runs`, {
        ...(filters as QueryParams),
        page: pageParam,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
    enabled,
    placeholderData: keepPreviousData,
    ...FRESH,
  });
}

export function useTeamLoad(projectId: number, release: TeamReleaseChoice | undefined) {
  return useQuery({
    queryKey: qk.teamLoad(projectId, release ?? null),
    queryFn: () => api.get<TeamLoadDTO>(`/projects/${projectId}/team/load`, { release }),
    placeholderData: keepPreviousData,
    ...FRESH,
  });
}
