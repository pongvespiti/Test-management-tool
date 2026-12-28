import { describe, expect, it, jest } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { mockApi } from '@/features/cases/test-utils';
import { useBulkResults } from './runs';

describe('useBulkResults', () => {
  it('answers only after the case rows are new again, so the next save has seen the bulk', async () => {
    mockApi({ 'POST /projects/3/runs/7/results/bulk': { affected: 1, changed: [] } });
    const qc = new QueryClient();
    let reread = () => undefined as void;
    jest.spyOn(qc, 'invalidateQueries').mockImplementation((filters) =>
      filters?.queryKey?.[0] === 'run-case'
        ? new Promise<void>((resolve) => {
            reread = resolve;
          })
        : Promise.resolve(),
    );
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useBulkResults(3), { wrapper });
    let answered = false;
    await act(async () => {
      void result.current
        .mutateAsync({ runId: 7, runCaseIds: [101], status: 'ok' })
        .then(() => (answered = true));
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(answered).toBe(false);
    await act(async () => {
      reread();
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(answered).toBe(true);
  });
});
