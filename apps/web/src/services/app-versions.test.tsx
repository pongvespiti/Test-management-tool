import { describe, expect, it, jest } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { mockApi } from '@/features/cases/test-utils';
import {
  useAppVersions,
  useCreateAppVersion,
  useDeleteAppVersion,
  useRestoreAppVersion,
  useRetireAppVersion,
  useUpdateAppVersion,
} from './app-versions';
import { useLoadCatalogModels, useSetAppSupport } from './catalog';
import { qk } from './keys';

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const spy = jest.spyOn(qc, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return { qc, spy, wrapper };
}

const invalidated = (spy: ReturnType<typeof setup>['spy']) =>
  spy.mock.calls.map((c) => JSON.stringify((c[0] as { queryKey?: unknown })?.queryKey));
const version = { id: 4, name: '1.1' };
const input = { name: '1.1', targetOn: '2027-01-20', releasedOn: null };
const stamp = { targetOn: '2027-02-01', updatedAt: '2026-12-01T00:00:00.000Z' };
const save = {
  models: [{ modelId: 7, updatedAt: null }],
  status: 'not_planned' as const,
  versionId: null,
};

const WRITES = [
  ['create', useCreateAppVersion, input, 'POST /app-versions', input],
  ['update', useUpdateAppVersion, { id: 4, body: stamp }, 'PATCH /app-versions/4', stamp],
  ['retire', useRetireAppVersion, 4, 'POST /app-versions/4/retire', undefined],
  ['restore', useRestoreAppVersion, 4, 'POST /app-versions/4/restore', undefined],
  ['delete', useDeleteAppVersion, 4, 'DELETE /app-versions/4', undefined],
  ['app support', useSetAppSupport, save, 'PUT /catalog/app-support', save],
] as const;

describe('app version services', () => {
  it('reads the list of versions, under the catalog so that catalog saves refresh it', async () => {
    mockApi({ 'GET /app-versions': [version] });
    const { wrapper } = setup();
    const { result } = renderHook(() => useAppVersions(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([version]));
    expect(qk.appVersions[0]).toBe(qk.catalog[0]);
  });

  it.each(WRITES)('%s: sends it and refreshes models and releases', async (...row) => {
    const [, hook, variables, route, body] = row;
    const { calls } = mockApi({ [route]: version });
    const { spy, wrapper } = setup();
    const { result } = renderHook(() => (hook as () => ReturnType<typeof useRetireAppVersion>)(), {
      wrapper,
    });
    await act(() => result.current.mutateAsync(variables as never));
    expect(calls.map((c) => [`${c.method} ${c.path}`, c.body])).toEqual([[route, body]]);
    expect(invalidated(spy)).toEqual(
      expect.arrayContaining([JSON.stringify(qk.catalog), JSON.stringify(qk.allReleases)]),
    );
  });

  it('refreshes after a refused save too: what the page shows is old', async () => {
    mockApi({});
    const { spy, wrapper } = setup();
    const { result } = renderHook(() => useRetireAppVersion(), { wrapper });
    await act(() => expect(result.current.mutateAsync(4)).rejects.toThrow());
    expect(invalidated(spy)).toContain(JSON.stringify(qk.catalog));
  });

  it('reads the models again for a save that was refused', async () => {
    let n = 0;
    mockApi({ 'GET /catalog/models': () => [{ id: ++n }] });
    const { wrapper } = setup();
    const { result } = renderHook(() => useLoadCatalogModels(), { wrapper });
    await expect(result.current()).resolves.toEqual([{ id: 1 }]);
    await expect(result.current()).resolves.toEqual([{ id: 2 }]);
  });
});
