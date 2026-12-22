'use client';

import { MonoId } from '@/components/common/mono-id';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';

/**
 * The code of a model. It opens in a new tab, so that the choices of the import stay on the screen;
 * a model the import adds has no page yet.
 */
export function ModelLink({ code, modelId }: { code: string; modelId: number | null }) {
  const t = useT();
  if (modelId === null) return <MonoId className="font-semibold">{code}</MonoId>;
  return (
    <a
      href={routes.catalogModel(modelId)}
      target="_blank"
      rel="noreferrer"
      className="rounded font-semibold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      <MonoId>{code}</MonoId>
      <span className="sr-only"> {t('(opens in a new tab)')}</span>
    </a>
  );
}
