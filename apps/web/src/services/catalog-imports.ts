import { useQuery } from '@tanstack/react-query';
import type {
  CatalogImportDecisionsInput,
  CatalogImportDetailDTO,
  CatalogImportDTO,
  CatalogImportPreviewDTO,
} from '@tmt/shared';
import { useCatalogMutation } from './catalog';
import { api } from './client';
import { qk } from './keys';

/** The Excel import of the product catalog. The server keeps no file: every call sends it. */

export interface CatalogImportPreviewCall {
  file: File;
  decisions: CatalogImportDecisionsInput;
}
export interface CatalogImportConfirmCall extends CatalogImportPreviewCall {
  /** Of the preview the person looked at. */
  fingerprint: string;
}

function formOf({ file, decisions }: CatalogImportPreviewCall): FormData {
  const form = new FormData();
  form.append('file', file, file.name);
  form.append('decisions', JSON.stringify(decisions));
  return form;
}

/** What the file would do with the decisions so far. Saves nothing. */
export const previewCatalogImport = (call: CatalogImportPreviewCall) =>
  api.upload<CatalogImportPreviewDTO>('/catalog/imports/preview', formOf(call));

export function useConfirmCatalogImport() {
  return useCatalogMutation((call: CatalogImportConfirmCall) => {
    const form = formOf(call);
    form.append('fingerprint', call.fingerprint);
    return api.upload<CatalogImportDetailDTO>('/catalog/imports', form);
  });
}

/** Confirmed imports, newest first. */
export function useCatalogImports() {
  return useQuery({
    queryKey: qk.catalogImports,
    queryFn: () => api.get<CatalogImportDTO[]>('/catalog/imports'),
  });
}

export function useCatalogImport(importId: number) {
  return useQuery({
    queryKey: qk.catalogImport(importId),
    queryFn: () => api.get<CatalogImportDetailDTO>(`/catalog/imports/${importId}`),
  });
}
