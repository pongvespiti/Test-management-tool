import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { apiError, mockApi } from '@/features/cases/test-utils';
import type { CatalogMatrixView } from '@/services/catalog-functions';
import { renderWithProviders } from '@/test/render';
import { MatrixExportButton } from './matrix-export-button';

const URL_PATH = '/catalog/function-matrix/export.xlsx';
const EVERYTHING: CatalogMatrixView = {
  q: '',
  markets: [],
  ids: '',
  groupName: null,
  functionQ: '',
  values: [],
  sort: null,
  path: 'app',
};

let saved: string[];
beforeEach(() => {
  saved = [];
  URL.createObjectURL = jest.fn(() => 'blob:x');
  URL.revokeObjectURL = jest.fn();
  jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
});

const workbook = () =>
  new Response('xlsx', {
    headers: { 'content-disposition': 'attachment; filename="Function support 2026-12-22.xlsx"' },
  });

async function press(view: CatalogMatrixView, answer: () => Response = workbook) {
  const api = mockApi({ [`GET ${URL_PATH}`]: answer });
  const { user } = renderWithProviders(<MatrixExportButton view={view} />);
  const button = screen.getByRole('button', { name: 'Excel' });
  await user.click(button);
  await waitFor(() => expect(api.calls.some((c) => c.path === URL_PATH)).toBe(true));
  const { query } = api.calls.find((c) => c.path === URL_PATH)!;
  return { button, query: Object.fromEntries(query) };
}

describe('MatrixExportButton', () => {
  it('saves the file with the filters and order of the screen', async () => {
    const { button, query } = await press({
      q: ' acu ',
      markets: ['TH', 'VN'],
      ids: 'SW-4120',
      groupName: 'Comfort',
      functionQ: 'eco',
      values: [{ functionId: 12, controlPath: 'app', values: ['read_only', 'unknown'] }],
      sort: { functionId: 3, controlPath: 'remote', dir: 'desc' },
      path: 'remote',
    });
    expect(query).toEqual({
      q: 'acu',
      markets: 'TH,VN',
      ids: 'SW-4120',
      group: 'Comfort',
      fq: 'eco',
      values: '12.app.read_only.unknown',
      sort: '3.remote.desc',
      path: 'remote',
    });
    await waitFor(() => expect(saved).toEqual(['Function support 2026-12-22.xlsx']));
    expect(button).toBeEnabled();
    expect(button).toHaveAccessibleDescription(/also hidden columns/);
  });

  it('sends no filter that is not set', async () => {
    expect((await press(EVERYTHING)).query).toEqual({ path: 'app' });
  });

  it('says that the download failed and can be pressed again', async () => {
    const error = jest.spyOn(toast, 'error');
    const { button } = await press(EVERYTHING, () => apiError(500, 'INTERNAL', 'Broken'));
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith('Could not download the workbook', expect.anything()),
    );
    expect(button).toBeEnabled();
    expect(saved).toEqual([]);
  });

  it('can be off', () => {
    renderWithProviders(<MatrixExportButton view={EVERYTHING} disabled />);
    expect(screen.getByRole('button', { name: 'Excel' })).toBeDisabled();
  });
});
