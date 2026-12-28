import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CatalogClassDTO,
  CatalogHistoryEntryDTO,
  CatalogHistoryQuery,
  CatalogModelDetailDTO,
  CatalogModelDTO,
  CatalogSetDetailDTO,
  CatalogSizeDTO,
  CorrectCatalogSetInput,
  CreateCatalogClassInput,
  CreateCatalogModelInput,
  CreateCatalogSizeInput,
  FinaliseCatalogSetInput,
  RecordCatalogSetInput,
  ReopenCatalogSetInput,
  SetAppSupportInput,
  UpdateCatalogChangePointsInput,
  UpdateCatalogClassInput,
  UpdateCatalogModelInput,
} from '@tmt/shared';
import { useCallback } from 'react';
import { useAppPlanMutation } from './app-versions';
import { api } from './client';
import { exceptUnder, qk } from './keys';

/** The product catalog: AC models, their classes and the list of sizes, shared by all projects. */

const modelPath = (modelId: number) => `/catalog/models/${modelId}`;
const sizePath = (sizeId: number) => `/catalog/sizes/${sizeId}`;
const setPath = (setId: number) => `/catalog/configurations/${setId}`;
const classPath = (classId: number) => `/catalog/classes/${classId}`;

const listModels = () => api.get<CatalogModelDTO[]>('/catalog/models');

/**
 * Every model, retired ones included (the page filters). `fresh` = read again when the place opens,
 * also when a list of a moment ago is there.
 */
export function useCatalogModels({ fresh = false } = {}) {
  return useQuery({
    queryKey: qk.catalogModels,
    queryFn: listModels,
    refetchOnMount: fresh ? 'always' : true,
  });
}

/** The models as they are now, for a place that was refused and shows what somebody else saved. */
export function useLoadCatalogModels() {
  const queryClient = useQueryClient();
  return useCallback(
    () => queryClient.fetchQuery({ queryKey: qk.catalogModels, queryFn: listModels, staleTime: 0 }),
    [queryClient],
  );
}

/** The app support of one model or many: one target, all or nothing. */
export function useSetAppSupport() {
  return useAppPlanMutation((body: SetAppSupportInput) =>
    api.put<CatalogModelDTO[]>('/catalog/app-support', body),
  );
}

/** `fresh` as in `useCatalogModels`: what a run tested changes without a change of the catalog. */
export function useCatalogModel(modelId: number | null, { fresh = false } = {}) {
  return useQuery({
    refetchOnMount: fresh ? 'always' : true,
    queryKey: qk.catalogModel(modelId ?? 0),
    queryFn: () => api.get<CatalogModelDetailDTO>(modelPath(modelId!)),
    enabled: modelId !== null,
  });
}

/** One SW/EEPROM set with the classes that use it now and those that used it before. */
export function useCatalogSet(setId: number) {
  return useQuery({
    queryKey: qk.catalogSet(setId),
    queryFn: () => api.get<CatalogSetDetailDTO>(setPath(setId)),
  });
}

/** The class sizes models can have, retired ones included. */
export function useCatalogSizes(enabled = true) {
  return useQuery({
    queryKey: qk.catalogSizes,
    queryFn: () => api.get<CatalogSizeDTO[]>('/catalog/sizes'),
    enabled,
  });
}

/** Changes, newest first: of one model, one kind of entry or one entry. */
export function useCatalogHistory(params: CatalogHistoryQuery) {
  return useQuery({
    queryKey: qk.catalogHistory(params),
    queryFn: () =>
      api.get<CatalogHistoryEntryDTO[]>('/catalog/history', {
        modelId: params.modelId,
        entityType: params.entityType,
        entityId: params.entityId,
      }),
  });
}

/**
 * A change to the catalog; every catalog query refreshes afterwards. Also after a failure: a 409
 * means somebody else was faster, so what the page shows is old.
 */
export function useCatalogMutation<TInput, TOutput>(
  mutationFn: (input: TInput) => Promise<TOutput>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => {
      // A correction or a decision also changes what the runs say of their unit.
      void queryClient.invalidateQueries({ queryKey: qk.runUnits });
      return queryClient.invalidateQueries({ queryKey: qk.catalog });
    },
  });
}

/** Reads the catalog again, for a place that finds out that what the page shows is old. */
export function useRefreshCatalog() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: qk.catalog });
}

export function useCreateCatalogModel() {
  return useCatalogMutation((body: CreateCatalogModelInput) =>
    api.post<CatalogModelDetailDTO>('/catalog/models', body),
  );
}

export function useUpdateCatalogModel(modelId: number) {
  return useCatalogMutation((body: UpdateCatalogModelInput) =>
    api.patch<CatalogModelDetailDTO>(modelPath(modelId), body),
  );
}

export function useRetireCatalogModel() {
  return useCatalogMutation((modelId: number) =>
    api.post<CatalogModelDetailDTO>(`${modelPath(modelId)}/retire`),
  );
}

export function useRestoreCatalogModel() {
  return useCatalogMutation((modelId: number) =>
    api.post<CatalogModelDetailDTO>(`${modelPath(modelId)}/restore`),
  );
}

export function useDeleteCatalogModel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (modelId: number) => api.delete<void>(modelPath(modelId)),
    // Its own page is still open: asking for the deleted model again would answer 404.
    onSuccess: (_result, modelId) =>
      queryClient.invalidateQueries({
        queryKey: qk.catalog,
        predicate: exceptUnder(qk.catalogModel(modelId)),
      }),
  });
}

export function useCreateCatalogSize() {
  return useCatalogMutation((body: CreateCatalogSizeInput) =>
    api.post<CatalogSizeDTO>('/catalog/sizes', body),
  );
}

export function useRetireCatalogSize() {
  return useCatalogMutation((sizeId: number) =>
    api.post<CatalogSizeDTO>(`${sizePath(sizeId)}/retire`),
  );
}

export function useRestoreCatalogSize() {
  return useCatalogMutation((sizeId: number) =>
    api.post<CatalogSizeDTO>(`${sizePath(sizeId)}/restore`),
  );
}

export function useDeleteCatalogSize() {
  return useCatalogMutation((sizeId: number) => api.delete<void>(sizePath(sizeId)));
}

export function useAddCatalogClass(modelId: number) {
  return useCatalogMutation((body: CreateCatalogClassInput) =>
    api.post<CatalogClassDTO>(`${modelPath(modelId)}/classes`, body),
  );
}

export function useUpdateCatalogClass(classId: number) {
  return useCatalogMutation((body: UpdateCatalogClassInput) =>
    api.patch<CatalogClassDTO>(classPath(classId), body),
  );
}

/** Makes a class the reference class of its model, or takes that away. */
export function useSetReferenceClass() {
  return useCatalogMutation(
    ({ classId, body }: { classId: number; body: UpdateCatalogClassInput }) =>
      api.patch<CatalogClassDTO>(classPath(classId), body),
  );
}

export function useRetireCatalogClass() {
  return useCatalogMutation((classId: number) =>
    api.post<CatalogClassDTO>(`${classPath(classId)}/retire`),
  );
}

export function useRestoreCatalogClass() {
  return useCatalogMutation((classId: number) =>
    api.post<CatalogClassDTO>(`${classPath(classId)}/restore`),
  );
}

export function useDeleteCatalogClass() {
  return useCatalogMutation((classId: number) => api.delete<void>(classPath(classId)));
}

/** The first SW/EEPROM set of a class, or a new one from a date. */
export function useRecordCatalogSet() {
  return useCatalogMutation(({ classId, body }: { classId: number; body: RecordCatalogSetInput }) =>
    api.post<unknown>(`${classPath(classId)}/configurations`, body),
  );
}

/** Puts a wrong ID or start date right for the classes in `classIds`. */
export function useCorrectCatalogSet() {
  return useCatalogMutation(({ setId, body }: { setId: number; body: CorrectCatalogSetInput }) =>
    api.post<unknown>(`${setPath(setId)}/correct`, body),
  );
}

/** Change to Final: the label of one set, with a decision for everything that changed in the unit. */
export function useFinaliseCatalogSet() {
  return useCatalogMutation(({ setId, body }: { setId: number; body: FinaliseCatalogSetInput }) =>
    api.post<unknown>(`${setPath(setId)}/finalise`, body),
  );
}

/** The whole list of change points of a set that was changed to Final. */
export function useUpdateCatalogChangePoints() {
  return useCatalogMutation(
    ({ setId, body }: { setId: number; body: UpdateCatalogChangePointsInput }) =>
      api.put<unknown>(`${setPath(setId)}/change-points`, body),
  );
}

/** Back to Develop: the change points are withdrawn. */
export function useReopenCatalogSet() {
  return useCatalogMutation(({ setId, body }: { setId: number; body: ReopenCatalogSetInput }) =>
    api.post<unknown>(`${setPath(setId)}/back-to-develop`, body),
  );
}
