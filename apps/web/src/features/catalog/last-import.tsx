'use client';

import Link from 'next/link';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useCatalogImports } from '@/services/catalog-imports';

/** "Last import Dec 18, 2026  See what changed"; nothing before the first import. */
export function LastImport() {
  const t = useT();
  const last = useCatalogImports().data?.[0];
  if (!last) return null;
  return (
    <>
      {' '}
      {t('Last import {date}', { date: formatDate(last.importedAt) })}{' '}
      <Link
        href={routes.catalogImports(last.id)}
        className="ml-1 rounded text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t('See what changed')}
      </Link>
      {' · '}
      <Link
        href={routes.catalogImports()}
        className="rounded text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t('Past imports')}
      </Link>
    </>
  );
}
