import { describe, expect, it, jest } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { mockApi } from '@/features/cases/test-utils';
import { useRenameEnv, useSaveDeviceLibrary } from './device-library';
import { qk } from './keys';

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const spy = jest.spyOn(qc, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return { spy, wrapper };
}

const LIB = { types: [], items: [], revision: 1 };
const invalidated = (spy: ReturnType<typeof setup>['spy']) =>
  spy.mock.calls.map((c) => JSON.stringify((c[0] as { queryKey?: unknown })?.queryKey));

describe('device library hooks', () => {
  it('refreshes the lab devices after a library save', async () => {
    mockApi({ 'PUT /projects/3/device-library': LIB });
    const { spy, wrapper } = setup();
    const { result } = renderHook(() => useSaveDeviceLibrary(3), { wrapper });
    await act(() => result.current.mutateAsync(LIB));
    expect(invalidated(spy)).toContain(JSON.stringify(qk.devices(3)));
  });

  it('refreshes the lab devices after a rename', async () => {
    mockApi({
      'POST /projects/3/device-library/rename': {
        library: LIB,
        updatedRuns: 0,
        updatedSuites: 0,
        updatedViews: 0,
      },
    });
    const { spy, wrapper } = setup();
    const { result } = renderHook(() => useRenameEnv(3), { wrapper });
    await act(() => result.current.mutateAsync({ kind: 'list', from: 'A', to: 'B' }));
    expect(invalidated(spy)).toContain(JSON.stringify(qk.devices(3)));
  });
});
