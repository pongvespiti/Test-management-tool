import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import type { z } from 'zod';
import type {
  BulkResultDTO,
  bulkResultSchema,
  createRunSchema,
  duplicateRunSchema,
  Paged,
  PlanStatus,
  RunCaseDetailDTO,
  RunCaseDTO,
  RunDTO,
  RunFacetsDTO,
  RunGroupsDTO,
  SavedRunCaseDTO,
  setResultSchema,
  UndoResultsDTO,
  undoResultsSchema,
  updateRunSchema,
  UserRef,
} from '@tmt/shared';
import { api } from './client';
import { qk } from './keys';

export type CreateRunBody = z.input<typeof createRunSchema>;
export type UpdateRunBody = z.input<typeof updateRunSchema>;
export type DuplicateRunBody = z.input<typeof duplicateRunSchema>;
export type SetResultBody = z.input<typeof setResultSchema>;
export type BulkResultBody = z.input<typeof bulkResultSchema>;
export type UndoResultsBody = z.input<typeof undoResultsSchema>;

/** Results change counts everywhere: runs, plans (counts/matrix), dashboard, reports. */
function useInvalidateExecution(projectId: number) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: qk.runs(projectId) });
    void qc.invalidateQueries({ queryKey: qk.plans(projectId) });
    void qc.invalidateQueries({ queryKey: ['dashboard', projectId] });
    void qc.invalidateQueries({ queryKey: qk.reports(projectId) });
  };
}

/** Runs that come or go also change the requests and the used sets of the catalog. */
function useInvalidateRunsAndCatalog(projectId: number) {
  const qc = useQueryClient();
  const invalidate = useInvalidateExecution(projectId);
  return () => {
    invalidate();
    void qc.invalidateQueries({ queryKey: qk.catalog });
  };
}

/** Filters of the project-wide run list (`GET …/runs`); omitted = no restriction. */
export interface RunListParams {
  q?: string;
  planStatus?: PlanStatus[];
  planId?: number[];
  topic?: string;
  suiteId?: number[];
  testerId?: number[];
  buildId?: number[];
  /** Inclusive `YYYY-MM-DD` range matched against a run's tested date or due date. */
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
  /** `topic`: the list in the order of the groups of `GET …/runs/groups`. */
  group?: 'topic';
  /** `newest`: the run created last first. Omitted: most recently changed first. */
  order?: 'newest';
}

/** Rows per request when the whole filtered run list is read (the API's largest page). */
const EXPORT_PAGE_SIZE = 500;

/** Every run matching `params` (all pages, in group order), for the CSV export of the list. */
export async function fetchAllProjectRuns(
  projectId: number,
  params: RunListParams,
): Promise<RunDTO[]> {
  const all: RunDTO[] = [];
  for (let page = 1; ; page += 1) {
    const chunk = await api.get<Paged<RunDTO>>(`/projects/${projectId}/runs`, {
      q: params.q,
      planStatus: params.planStatus,
      planId: params.planId,
      topic: params.topic,
      suiteId: params.suiteId,
      testerId: params.testerId,
      buildId: params.buildId,
      from: params.from,
      to: params.to,
      group: 'topic',
      page,
      pageSize: EXPORT_PAGE_SIZE,
    });
    all.push(...chunk.items);
    if (chunk.items.length === 0 || all.length >= chunk.total) return all;
  }
}

export function useProjectRuns(
  projectId: number,
  params: RunListParams = {},
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: qk.runList(projectId, params),
    queryFn: () =>
      api.get<Paged<RunDTO>>(`/projects/${projectId}/runs`, {
        q: params.q,
        planStatus: params.planStatus,
        planId: params.planId,
        topic: params.topic,
        suiteId: params.suiteId,
        testerId: params.testerId,
        buildId: params.buildId,
        from: params.from,
        to: params.to,
        page: params.page,
        pageSize: params.pageSize,
        group: params.group,
        order: params.order,
      }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** The list filters without paging: what `GET …/runs/groups` counts. */
export type RunGroupParams = Omit<RunListParams, 'page' | 'pageSize'>;

/** The runs counted into Topic → Sub topic groups (same filters as the list, no paging). */
export function useRunGroups(
  projectId: number,
  params: RunGroupParams = {},
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: qk.runGroups(projectId, params),
    queryFn: () => api.get<RunGroupsDTO>(`/projects/${projectId}/runs/groups`, { ...params }),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/** How many runs each value of each filter menu matches (same filters, the menu's own left out). */
export function useRunFacets(projectId: number, params: RunGroupParams = {}) {
  return useQuery({
    queryKey: qk.runFacets(projectId, params),
    queryFn: () => api.get<RunFacetsDTO>(`/projects/${projectId}/runs/facets`, { ...params }),
    placeholderData: keepPreviousData,
  });
}

export function useRuns(projectId: number, planId: number | null) {
  return useQuery({
    queryKey: qk.planRuns(projectId, planId ?? 0),
    queryFn: () => api.get<RunDTO[]>(`/projects/${projectId}/plans/${planId}/runs`),
    enabled: planId !== null && planId > 0,
  });
}

export function useRun(projectId: number, runId: number | null) {
  return useQuery({
    queryKey: qk.run(projectId, runId ?? 0),
    queryFn: () => api.get<RunDTO>(`/projects/${projectId}/runs/${runId}`),
    enabled: runId !== null && runId > 0,
  });
}

export function useCreateRun(projectId: number) {
  const qc = useQueryClient();
  const invalidate = useInvalidateRunsAndCatalog(projectId);
  return useMutation({
    // The unit is compared with the record as it is now, so a refusal reads it again.
    onError: () => void qc.invalidateQueries({ queryKey: qk.catalog }),
    mutationFn: ({ planId, ...body }: CreateRunBody & { planId: number }) =>
      api.post<RunDTO>(`/projects/${projectId}/plans/${planId}/runs`, body),
    onSuccess: invalidate,
  });
}

export function useUpdateRun(projectId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ runId, ...body }: UpdateRunBody & { runId: number }) =>
      api.patch<RunDTO>(`/projects/${projectId}/runs/${runId}`, body),
    onSuccess: (run) => {
      qc.setQueryData(qk.run(projectId, run.id), run);
      // Run fields (code, env, tester, judgement) appear in plan pages, reports and the run report.
      void qc.invalidateQueries({ queryKey: qk.runReport(projectId, run.id) });
      void qc.invalidateQueries({ queryKey: qk.plans(projectId) });
      void qc.invalidateQueries({ queryKey: ['dashboard', projectId] });
      void qc.invalidateQueries({ queryKey: qk.reports(projectId) });
      // The code, the test date and the environment also belong to the unit and its request.
      void qc.invalidateQueries({ queryKey: qk.runUnit(projectId, run.id) });
      void qc.invalidateQueries({ queryKey: qk.catalog });
    },
  });
}

export function useDeleteRun(projectId: number) {
  const invalidate = useInvalidateRunsAndCatalog(projectId);
  return useMutation({
    mutationFn: (runId: number) => api.delete(`/projects/${projectId}/runs/${runId}`),
    onSuccess: invalidate,
  });
}

/** Same cases with fresh results — for another configuration (Test ID). */
export function useDuplicateRun(projectId: number) {
  const invalidate = useInvalidateRunsAndCatalog(projectId);
  return useMutation({
    mutationFn: ({ runId, ...body }: DuplicateRunBody & { runId: number }) =>
      api.post<RunDTO>(`/projects/${projectId}/runs/${runId}/duplicate`, body),
    onSuccess: invalidate,
  });
}

export function useRunCases(projectId: number, runId: number | null) {
  return useQuery({
    queryKey: qk.runCases(projectId, runId ?? 0),
    queryFn: () => api.get<RunCaseDTO[]>(`/projects/${projectId}/runs/${runId}/cases`),
    enabled: runId !== null && runId > 0,
  });
}

/**
 * One run case with its history, read again every time it is opened. A result recorded since the
 * case list was loaded also reaches the list's row, which the result form reads.
 */
export function useRunCase(projectId: number, runCaseId: number | null) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: qk.runCase(projectId, runCaseId ?? 0),
    queryFn: async () => {
      const detail = await api.get<RunCaseDetailDTO>(
        `/projects/${projectId}/run-cases/${runCaseId}`,
      );
      refreshRow(qc, projectId, detail);
      return detail;
    },
    enabled: runCaseId !== null && runCaseId > 0,
    refetchOnMount: 'always',
  });
}

function refreshRow(qc: QueryClient, projectId: number, detail: RunCaseDetailDTO): void {
  const {
    history: _history,
    attachments: _attachments,
    defects: _defects,
    otherRuns: _otherRuns,
    caseCreatedBy: _createdBy,
    caseOwner: _owner,
    ...row
  } = detail;
  const key = qk.runCases(projectId, row.runId);
  const old = qc.getQueryData<RunCaseDTO[]>(key)?.find((x) => x.id === row.id);
  // By the time of the row, not the newest result: an undo lowers that.
  if (!old || row.updatedAt <= old.updatedAt) return;
  qc.setQueryData<RunCaseDTO[]>(key, (list) => list?.map((x) => (x.id === row.id ? row : x)));
  void qc.invalidateQueries({ queryKey: qk.run(projectId, row.runId), exact: true });
}

/** Sends one result (see the outbox of the run page, which calls it until it is answered). */
export function sendResult(
  projectId: number,
  runCaseId: number,
  body: SetResultBody,
): Promise<SavedRunCaseDTO> {
  return api.put<SavedRunCaseDTO>(`/projects/${projectId}/run-cases/${runCaseId}/result`, body);
}

/**
 * Puts a saved run case into the run's case list (which is not fetched again, so that the page stays
 * fast with hundreds of cases) and marks what counts it as stale.
 */
export function applySavedResult(qc: QueryClient, projectId: number, saved: SavedRunCaseDTO): void {
  const { savedResultId: _saved, ...row } = saved;
  qc.setQueryData<RunCaseDTO[]>(qk.runCases(projectId, row.runId), (list) =>
    list?.map((x) => (x.id === row.id ? row : x)),
  );
  void qc.invalidateQueries({ queryKey: qk.runCase(projectId, row.id) });
  void qc.invalidateQueries({ queryKey: qk.run(projectId, row.runId), exact: true });
  void qc.invalidateQueries({ queryKey: qk.runReport(projectId, row.runId) });
  void qc.invalidateQueries({ queryKey: qk.plans(projectId) });
  void qc.invalidateQueries({ queryKey: ['dashboard', projectId] });
  void qc.invalidateQueries({ queryKey: qk.reports(projectId) });
}

export function useBulkResults(projectId: number) {
  const invalidate = useInvalidateExecution(projectId);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ runId, ...body }: BulkResultBody & { runId: number }) =>
      api.post<BulkResultDTO>(`/projects/${projectId}/runs/${runId}/results/bulk`, body),
    onSuccess: () => {
      invalidate();
      // Waited for: a save made before the rows are new again would meet this person's own bulk.
      return qc.invalidateQueries({ queryKey: qk.runCasesAll(projectId) });
    },
  });
}

/** Takes own results back (see `POST …/results/undo`). */
export function undoResults(
  projectId: number,
  runId: number,
  body: UndoResultsBody,
): Promise<UndoResultsDTO> {
  return api.post<UndoResultsDTO>(`/projects/${projectId}/runs/${runId}/results/undo`, body);
}

/**
 * After an undo, or before the rows it restores are read again: what counts results is stale, and
 * reads still on their way must not put the undone result back.
 */
export async function refreshAfterUndo(qc: QueryClient, projectId: number): Promise<void> {
  await qc.cancelQueries({ queryKey: qk.runCasesAll(projectId) });
  void qc.invalidateQueries({ queryKey: qk.plans(projectId) });
  void qc.invalidateQueries({ queryKey: ['dashboard', projectId] });
  void qc.invalidateQueries({ queryKey: qk.reports(projectId) });
  // The lists of the runs hold the rows: done only when those are read again too.
  await Promise.all([
    qc.invalidateQueries({ queryKey: qk.runs(projectId) }),
    qc.invalidateQueries({ queryKey: qk.runCasesAll(projectId) }),
  ]);
}

/** Shows a run case as it was before an undone save, ahead of the server's answer. */
export function restoreRunCaseRow(qc: QueryClient, projectId: number, row: RunCaseDTO): void {
  void qc.cancelQueries({ queryKey: qk.runCases(projectId, row.runId) });
  void qc.cancelQueries({ queryKey: qk.runCase(projectId, row.id) });
  qc.setQueryData<RunCaseDTO[]>(qk.runCases(projectId, row.runId), (list) =>
    list?.map((x) => (x.id === row.id ? row : x)),
  );
}

/** Who may be given a run or a case (the server's own rule). */
export function useAssignees(projectId: number) {
  return useQuery({
    queryKey: qk.assignees(projectId),
    queryFn: () => api.get<UserRef[]>(`/projects/${projectId}/runs/assignees`),
  });
}

export function useHandBackRun(projectId: number) {
  const invalidate = useInvalidateExecution(projectId);
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (runId: number) =>
      api.post<RunDTO>(`/projects/${projectId}/runs/${runId}/hand-back`, {}),
    onSuccess: (run) => {
      qc.setQueryData(qk.run(projectId, run.id), run);
      invalidate();
      return qc.invalidateQueries({ queryKey: qk.runCases(projectId, run.id) });
    },
  });
}
