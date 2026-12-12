import { useQuery } from '@tanstack/react-query';
import type { OptionsDTO } from '@tmt/shared';
import { api } from './client';
import { qk } from './keys';

/**
 * Choice lists and limits from the backend (GET /options). They change only with a new server
 * configuration, so they are read once per page load. Controls stay disabled until they arrive.
 */
export function useOptions() {
  return useQuery({
    queryKey: qk.options,
    queryFn: () => api.get<OptionsDTO>('/options'),
    staleTime: Infinity,
  });
}
