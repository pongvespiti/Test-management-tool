'use client';

import type { CatalogSetDetailDTO } from '@tmt/shared';
import { useState } from 'react';
import { useCatalogSet } from '@/services/catalog';

/**
 * A set as the person sees it in a dialog: what the server gave when the dialog opened, never what
 * is loaded behind it, because its `updatedAt` tells the server what the decision was based on.
 */
export function useSetAsSeen(setId: number) {
  const query = useCatalogSet(setId);
  const [seen, setSeen] = useState<CatalogSetDetailDTO | null>(null);
  // A record from the cache is only good when it was just checked.
  if (!seen && query.data && !query.isFetching && !query.isError) setSeen(query.data);
  return {
    query,
    seen,
    /** The newest state; undefined while it loads. */
    now: query.isFetching ? undefined : query.data,
    setSeen,
  };
}
