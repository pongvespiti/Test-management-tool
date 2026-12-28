'use client';

import { Info } from 'lucide-react';
import Link from 'next/link';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useCanEditCatalog, useCanEditServerFeatures } from '../use-catalog-rights';

/** Tells the server team what it may change here (picture 6); nobody else sees it. */
export function ServerTeamBanner() {
  const t = useT();
  const canEditCatalog = useCanEditCatalog();
  if (!useCanEditServerFeatures() || canEditCatalog) return null;
  return (
    <div
      role="note"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-accent px-3 py-2.5 text-sm text-accent-foreground"
    >
      <Info aria-hidden className="size-4 shrink-0" />
      <p className="min-w-0 flex-1 basis-80">
        {t(
          'You can edit server features, and your changes need no approval. Everything else in Products is read only for you.',
        )}
      </p>
      <Link href={routes.catalog} className="font-medium text-primary hover:underline">
        {t('See all models')}
      </Link>
    </div>
  );
}
