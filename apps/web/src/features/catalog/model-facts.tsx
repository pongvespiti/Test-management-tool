'use client';

import type { CatalogModelDTO } from '@tmt/shared';
import { ExternalLink } from 'lucide-react';
import { MonoId } from '@/components/common/mono-id';
import { useT } from '@/lib/i18n';
import { CATALOG_FITMENT_LABELS } from '@/lib/labels';

/** Built in or option, the remote control and the manual of a model, as far as they are known. */
export function ModelFacts({
  model: { fitment, remoteCode, manualUrl },
}: {
  model: Pick<CatalogModelDTO, 'fitment' | 'remoteCode' | 'manualUrl'>;
}) {
  const t = useT();
  return (
    <>
      {fitment !== 'unknown' && <span>{CATALOG_FITMENT_LABELS[fitment]}</span>}
      {remoteCode && (
        <span>
          {t('Remote control')} <MonoId className="text-foreground">{remoteCode}</MonoId>
        </span>
      )}
      {manualUrl && (
        <a
          href={manualUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t('Manual|document')}
          <ExternalLink aria-hidden className="size-3.5" />
          <span className="sr-only">{t('(opens in a new tab)')}</span>
        </a>
      )}
    </>
  );
}
