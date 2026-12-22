import { describe, expect, it } from '@jest/globals';
import { screen, within } from '@testing-library/react';
import type { CatalogImportDetailDTO } from '@tmt/shared';
import { mockApi, openUrl } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { editorAuth, LEAD } from '../test-fixtures';
import { CatalogImportsPage } from './imports-page';

const detail: CatalogImportDetailDTO = {
  id: 3,
  fileName: 'spec.xlsx',
  sheet: 'Models',
  importedBy: LEAD,
  importedAt: '2026-12-21T04:00:00.000Z',
  stats: { models: 45, added: 1, changed: 6, warningOnly: 1, same: 37, missing: 1 },
  summary: [
    { kind: 'models_added', count: 1, where: [{ text: 'ACN**G', modelId: 9 }] },
    { kind: 'sizes_added', count: 1, where: [{ text: '42', modelId: null }] },
    {
      kind: 'spec_changed',
      count: 3,
      where: [
        { text: 'ACU**X', modelId: 7 },
        { text: 'ACR**R', modelId: 8 },
      ],
    },
  ],
  changes: [{ kind: 'size', size: 42 }],
  warnings: [{ kind: 'model_missing', code: 'ACK**D', modelId: 12, since: false }],
  choiceCount: 1,
};

const open = (url: string, editor = false, imports: unknown[] = [detail]) => {
  openUrl(url);
  mockApi({ 'GET /catalog/imports': imports, 'GET /catalog/imports/3': detail });
  return renderWithProviders(<CatalogImportsPage />, editor ? { auth: editorAuth() } : {});
};

describe('past imports', () => {
  it('lists them for everyone, with a button to import for editors', async () => {
    const { unmount } = open('/catalog/imports');
    const link = await screen.findByRole('link', { name: 'spec.xlsx' });
    expect(link).toHaveAttribute('href', '/catalog/imports?import=3');
    const cells = within(link.closest('tr')!).getAllByRole('cell');
    expect(cells.slice(2).map((c) => c.textContent)).toEqual(['45', '1', '6', '1']);
    expect(screen.queryByRole('link', { name: 'Import from Excel' })).not.toBeInTheDocument();
    unmount();
    open('/catalog/imports', true, []);
    expect(await screen.findByText('No imports yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Import from Excel' })).toBeInTheDocument();
  });

  it('shows what one import changed, with a way to each model and nothing to choose', async () => {
    open('/catalog/imports?import=3');
    expect(await screen.findByRole('heading', { level: 1, name: /spec.xlsx/ })).toBeInTheDocument();
    expect(
      screen.getByText(/Demo Lead, Dec 21, 2026.* 7 models changed or added, 38 stayed the same/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open model: ACN**G' })).toHaveAttribute(
      'href',
      '/catalog/9',
    );
    expect(screen.getByRole('link', { name: 'ACU**X' })).toHaveAttribute(
      'href',
      '/catalog/7?tab=history',
    );
    expect(screen.getByText('Added to the list of classes')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Warnings' })).toHaveTextContent(
      'ACK**D: not in this file.',
    );
    expect(screen.queryByRole('button', { name: 'Open lists' })).not.toBeInTheDocument();
  });

  it('gives editors the lists that got new values', async () => {
    const { user } = open('/catalog/imports?import=3', true);
    // The line is about classes, so their list opens.
    await user.click(await screen.findByRole('button', { name: 'Open lists' }));
    expect(await screen.findByRole('tab', { name: /Classes/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });
});
