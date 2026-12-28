import { QueryClient, QueryClientContext, useQuery } from '@tanstack/react-query';
import type { OptionsDTO } from '@tmt/shared';
import { useContext } from 'react';
import { api } from './client';
import { qk } from './keys';

const optionsQuery = {
  queryKey: qk.options,
  queryFn: () => api.get<OptionsDTO>('/options'),
  staleTime: Infinity,
} as const;

/**
 * Choice lists and limits from the backend (GET /options). They change only with a new server
 * configuration, so they are read once per page load. Controls stay disabled until they arrive.
 */
export function useOptions() {
  return useQuery(optionsQuery);
}

/** Stands in where a page has no query client; it is never asked for anything. */
const NO_CLIENT = new QueryClient();

/**
 * How many years ahead a date field goes; `undefined` until the options arrive, and where there is
 * no query client (a shared field must not need one).
 */
export function useDateYearsAhead(): number | undefined {
  const client = useContext(QueryClientContext);
  const options = useQuery({ ...optionsQuery, enabled: client !== undefined }, client ?? NO_CLIENT);
  return options.data?.limits.dateYearsAhead;
}
