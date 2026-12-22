import { expect } from '@jest/globals';
import { screen, waitFor } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import {
  CATALOG_ERRORS,
  summarizeCatalogImport,
  type CatalogImportDecisionsInput,
  type CatalogImportDetailDTO,
  type CatalogImportPreviewDTO,
  type CatalogImportState,
  type CatalogWorkbook,
} from '@tmt/shared';
import { apiError, mockApi, openUrl, type ApiCall } from '@/features/cases/test-utils';
// The made-up catalog and workbooks of the comparison's own tests.
import {
  compare,
  FIELDS,
  fileModel,
  makeFile,
  makeState,
  NO,
  RO,
  RW,
  storedClass,
  storedModel,
  useSet as putSet,
  ids,
} from '../../../../../../packages/shared/test/catalog-import-helpers';
import { renderWithProviders } from '@/test/render';
import { editorAuth, makeFunction, makeSize } from '../test-fixtures';
import { CatalogImportPage } from './import-page';

export { compare, FIELDS, fileModel, ids, makeFile, makeState, NO, putSet, RO, RW };
export { storedClass, storedModel };

const LEAD = { id: 5, username: 'lead', displayName: 'Demo Lead' };
export const IMPORTED_AT = '2026-12-21T04:00:00.000Z';

const decisionsOf = (call: ApiCall): CatalogImportDecisionsInput =>
  JSON.parse(String(call.form!.get('decisions')));

/**
 * An API that compares with the real comparison. `files`: the workbooks by file name. Change
 * `state` and `version` to play somebody else who changes the catalog.
 */
export function importServer(state: CatalogImportState, files: Record<string, CatalogWorkbook>) {
  const server = {
    state,
    version: 1,
    saved: null as CatalogImportDetailDTO | null,
    preview(call: ApiCall): CatalogImportPreviewDTO {
      const { name } = call.form!.get('file') as File;
      const workbook = files[name]!;
      const { writes: _writes, ...rest } = compare(workbook, server.state, decisionsOf(call));
      const fingerprint = `${name}:${server.version}`;
      return { ...rest, fileName: name, sheet: workbook.sheet, fingerprint };
    },
    confirm(call: ApiCall): CatalogImportDetailDTO | Response {
      const shown = server.preview(call);
      if (shown.fingerprint !== call.form!.get('fingerprint'))
        return apiError(409, CATALOG_ERRORS.importChanged, 'The catalog changed', {
          changedBy: LEAD,
          changedAt: IMPORTED_AT,
        });
      if (shown.problems.length > 0)
        return apiError(422, CATALOG_ERRORS.importDecisions, 'Some answers do not fit', {
          problems: shown.problems,
        });
      const comparison = compare(files[shown.fileName]!, server.state, decisionsOf(call));
      return {
        id: 3,
        fileName: shown.fileName,
        sheet: shown.sheet,
        importedBy: LEAD,
        importedAt: IMPORTED_AT,
        stats: shown.stats,
        summary: summarizeCatalogImport(comparison),
        changes: shown.changes,
        warnings: shown.warnings,
        choiceCount: Object.values(decisionsOf(call)).flat().length,
      };
    },
  };
  const routes = {
    'POST /catalog/imports/preview': (call: ApiCall) => server.preview(call),
    'POST /catalog/imports': (call: ApiCall) => server.confirm(call),
    'GET /catalog/imports': [],
    'GET /catalog/sizes': [18, 25, 35, 50].map((size) => makeSize(size, size)),
    'GET /catalog/functions': [
      makeFunction(1, 'Cool'),
      makeFunction(2, 'Dry'),
      makeFunction(3, 'Eco', { groupName: 'Special mode' }),
    ],
  };
  return { server, routes };
}

export const PREVIEW = '/catalog/imports/preview';
export const CONFIRM = '/catalog/imports';

/** Opens the page for an editor. */
export function openImport(
  state: CatalogImportState,
  files: Record<string, CatalogWorkbook>,
  extra: Record<string, unknown> = {},
) {
  openUrl('/catalog/import');
  const { server, routes } = importServer(state, files);
  const api = mockApi({ ...routes, ...extra });
  const view = renderWithProviders(<CatalogImportPage />, { auth: editorAuth() });
  return { server, api, ...view };
}

export async function upload(user: UserEvent, name = 'spec.xlsx') {
  const input = await screen.findByLabelText(/^(Workbook to import|ไฟล์ที่จะนำเข้า)$/);
  await waitFor(() => expect(input).toBeEnabled());
  await user.upload(input, new File(['xlsx'], name));
}

export const confirmButton = () => screen.getByRole('button', { name: 'Confirm import' });
export const ready = () => waitFor(() => expect(confirmButton()).toBeEnabled());
/** The decisions of a request. */
export const sent = (call: ApiCall | undefined): CatalogImportDecisionsInput => decisionsOf(call!);
