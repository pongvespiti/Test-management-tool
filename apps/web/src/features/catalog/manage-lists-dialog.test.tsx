import { describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { apiError, mockApi } from '@/features/cases/test-utils';
import { renderWithProviders } from '@/test/render';
import { ManageListsDialog } from './manage-lists-dialog';
import { editorAuth, makeEntry, makeSize } from './test-fixtures';

const sizes = [
  makeSize(1, 25, { modelCount: 3 }),
  makeSize(2, 90),
  makeSize(3, 71, { retiredAt: '2026-12-10T03:00:00.000Z', modelCount: 1 }),
];
const history = [
  makeEntry({
    entityType: 'size',
    entityId: 3,
    modelId: null,
    modelCode: null,
    size: 71,
    action: 'retired',
  }),
];

async function open(extra: Record<string, unknown> = {}) {
  const { calls } = mockApi({
    'GET /catalog/sizes': sizes,
    'GET /catalog/history': history,
    ...extra,
  });
  const view = renderWithProviders(<ManageListsDialog onClose={jest.fn()} />, {
    auth: editorAuth(),
  });
  await screen.findByRole('cell', { name: '25' });
  return { calls, ...view };
}
const sent = (calls: { method: string; path: string }[]) =>
  calls.filter((c) => c.method !== 'GET').map((c) => `${c.method} ${c.path}`);

describe('Manage lists', () => {
  it('lists the sizes with their use, and the history of the list', async () => {
    const { calls } = await open();
    expect(screen.getByRole('cell', { name: '3 models' })).toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: '71' })).not.toBeInTheDocument();
    expect(await screen.findByText('Class 71 retired')).toBeInTheDocument();
    expect(calls.find((c) => c.path === '/catalog/history')!.query.get('entityType')).toBe('size');
  });

  it('offers Delete only for a size nothing uses', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Delete Class 90' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Class 25' })).not.toBeInTheDocument();
  });

  it('asks in the row before it retires a size', async () => {
    const { user, calls } = await open({ 'POST /catalog/sizes/1/retire': makeSize(1, 25) });
    await user.click(screen.getByRole('button', { name: 'Retire Class 25' }));
    expect(screen.getByText(/Used by 3 models/)).toBeInTheDocument();
    expect(sent(calls)).toEqual([]);
    await user.click(screen.getAllByRole('button', { name: 'Retire Class 25' })[1]!);
    await waitFor(() => expect(sent(calls)).toEqual(['POST /catalog/sizes/1/retire']));
    await waitFor(() => expect(screen.queryByText(/Used by 3 models/)).not.toBeInTheDocument());
    expect(screen.getByRole('group', { name: 'Classes (sizes)' })).toHaveFocus();
  });

  it('gives the focus back to the button when the question is cancelled', async () => {
    const { user } = await open();
    const retire = screen.getByRole('button', { name: 'Retire Class 25' });
    await user.click(retire);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(retire).toHaveFocus();
  });

  it('restores a size from the closed group', async () => {
    const { user, calls } = await open({ 'POST /catalog/sizes/3/restore': makeSize(3, 71) });
    await user.click(screen.getByRole('button', { name: /Retired/ }));
    await user.click(screen.getByRole('button', { name: 'Restore Class 71' }));
    await waitFor(() => expect(sent(calls)).toEqual(['POST /catalog/sizes/3/restore']));
  });

  it('says how many models use a size that was taken into use meanwhile', async () => {
    const warning = jest.spyOn(toast, 'warning');
    const { user } = await open({
      'DELETE /catalog/sizes/2': () => apiError(409, 'CATALOG_IN_USE', 'in use', { count: 2 }),
    });
    await user.click(screen.getByRole('button', { name: 'Delete Class 90' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );
    await waitFor(() =>
      expect(warning).toHaveBeenCalledWith(
        'Used by 2 models. Retire it instead.',
        expect.anything(),
      ),
    );
  });

  it('adds a size, and refuses text that is no number', async () => {
    const { user, calls } = await open({ 'POST /catalog/sizes': makeSize(4, 18) });
    const field = screen.getByRole('textbox', { name: /Class \(size\)/ });
    await user.type(field, 'abc{Enter}');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(sent(calls)).toEqual([]);
    await user.clear(field);
    await user.type(field, '18{Enter}');
    await waitFor(() => expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ size: 18 }));
  });
});
