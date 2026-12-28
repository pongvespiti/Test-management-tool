'use client';

import { normalizeCatalogId, type CatalogControlPath } from '@tmt/shared';
import { useMemo } from 'react';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useUrlPatch } from '@/hooks/use-url-text-param';
import { idsOf } from '@/lib/url-lists';

const ALL = 'all';

/** What is compared and how it is shown, kept in the address of Compare functions. */
export function useCompareFunctionsUrl() {
  const [params] = useUrlSearchParams();
  const patch = useUrlPatch();
  const models = params.get('models');
  return {
    /** The indoor SW number of the units; empty = `modelIds` are compared. */
    sw: normalizeCatalogId(params.get('sw') ?? ''),
    modelIds: useMemo(() => idsOf(models), [models]),
    /** As written in the address; the page knows which paths there are. */
    path: params.get('path'),
    /** All functions, not only the differences. */
    all: params.get('show') === ALL,
    /** The app version of the server features; the page knows which there are. */
    versionId: idsOf(params.get('version'))[0] ?? null,
    setPath: (path: CatalogControlPath) => patch({ path }),
    setVersion: (versionId: number) => patch({ version: String(versionId) }),
    setAll: (all: boolean) => patch({ show: all ? ALL : null }),
  };
}
