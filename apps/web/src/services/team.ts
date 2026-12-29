import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  TeamAssignRunsDTO,
  TeamAssignRunsInput,
  TeamLoadDTO,
  TeamReleaseChoice,
  TeamRunSort,
  TeamRunsDTO,
  TeamSelectionDTO,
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

/** Every run of the filters that can be handed out: what a tick of a group stands for. */
export const teamSelectionQuery = (projectId: number, filters: TeamQueryFilters) => ({
  queryKey: qk.teamSelection(projectId, filters),
  queryFn: () =>
    api.get<TeamSelectionDTO>(`/projects/${projectId}/team/selection`, filters as QueryParams),
  ...FRESH,
});

export function useTeamSelection(projectId: number, filters: TeamQueryFilters, enabled: boolean) {
  return useQuery({ ...teamSelectionQuery(projectId, filters), enabled });
}

/** One request of a hand-out. It fails at once without a network, so that it can be sent again. */
export function useAssignRuns(projectId: number) {
  return useMutation({
    mutationFn: (body: TeamAssignRunsInput) =>
      api.post<TeamAssignRunsDTO>(`/projects/${projectId}/team/assign-runs`, body),
    networkMode: 'always',
  });
}

/** Everything that shows who has a run is read again; called once after the last request. */
export function useRefreshAfterHandout(projectId: number) {
  const qc = useQueryClient();
  return async () => {
    const keys = [
      qk.team(projectId),
      ['topics', projectId],
      ['dashboard', projectId],
      ['my-work', projectId],
      qk.plans(projectId),
      qk.runs(projectId),
      qk.reports(projectId),
    ];
    await Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey })));
  };
}
