import { describe, expect, it, jest } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { mockApi } from '@/features/cases/test-utils';
import { qk } from './keys';
import { useUpdateProject } from './projects';

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const spy = jest.spyOn(qc, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return { spy, wrapper };
}

const invalidated = (spy: ReturnType<typeof setup>['spy']) =>
  spy.mock.calls.map((c) => JSON.stringify((c[0] as { queryKey?: unknown })?.queryKey));

describe('useUpdateProject', () => {
  it('refreshes the defect lists and counts when the stuck days change', async () => {
    mockApi({ 'PATCH /projects/3': { id: 3, defectStuckDays: 7 } });
    const { spy, wrapper } = setup();
    const { result } = renderHook(() => useUpdateProject(3), { wrapper });
    await act(() => result.current.mutateAsync({ defectStuckDays: 7 }));
    expect(invalidated(spy)).toContain(JSON.stringify(qk.defects(3)));
  });

  it('leaves the defects alone when other settings change', async () => {
    mockApi({ 'PATCH /projects/3': { id: 3, name: 'P' } });
    const { spy, wrapper } = setup();
    const { result } = renderHook(() => useUpdateProject(3), { wrapper });
    await act(() => result.current.mutateAsync({ name: 'P' }));
    expect(invalidated(spy)).not.toContain(JSON.stringify(qk.defects(3)));
  });
});
