import { describe, expect, it, jest } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { mockApi } from '@/features/cases/test-utils';
import { useReopenPlan } from './plans';

describe('useReopenPlan', () => {
  it('refreshes Team and My work, where overdue follows the plan status', async () => {
    mockApi({ 'POST /projects/3/plans/4/reopen': { id: 4, status: 'in_progress' } });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const spy = jest.spyOn(qc, 'invalidateQueries');
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useReopenPlan(3), { wrapper });
    await act(() => result.current.mutateAsync(4));
    const keys = spy.mock.calls.map((c) => (c[0] as { queryKey?: unknown }).queryKey);
    expect(keys).toEqual(
      expect.arrayContaining([
        ['topics', 3],
        ['my-work', 3],
      ]),
    );
  });
});
