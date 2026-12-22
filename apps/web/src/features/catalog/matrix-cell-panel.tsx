'use client';

import {
  catalogSpecMap,
  catalogSpecValue,
  type CatalogControlPath,
  type CatalogFunctionRefDTO,
  type CatalogMatrixModelDTO,
} from '@tmt/shared';
import { ExternalLink, X } from 'lucide-react';
import Link from 'next/link';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { FunctionName } from './function-name';
import { CONTROL_PATH_TEXTS } from './spec-texts';
import { SpecValueText } from './spec-value';

/** One function of one model: both control paths in words, and the way to it on the model page. */
export function MatrixCellPanel({
  titleId,
  model,
  fn,
  paths,
  onLeave,
  onClose,
}: {
  titleId: string;
  model: CatalogMatrixModelDTO;
  fn: CatalogFunctionRefDTO;
  paths: readonly CatalogControlPath[];
  /** The link was pressed. */
  onLeave: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const specs = catalogSpecMap(model.specs);
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-start gap-3">
        <h2 id={titleId} className="min-w-0 flex-1 font-semibold">
          <MonoId>{model.code}</MonoId> <FunctionName fn={fn} />
        </h2>
        {/* No tooltip: it would take the first Esc, which has to close the panel. */}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t('Close')}
          className="text-muted-foreground"
          onClick={onClose}
        >
          <X />
        </Button>
      </div>
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">
        {paths.map((path) => (
          <div key={path} className="contents">
            <dt className="text-muted-foreground">{t(CONTROL_PATH_TEXTS[path].line)}</dt>
            <dd>
              <SpecValueText value={catalogSpecValue(specs, fn.id, path)} />
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex border-t pt-2">
        <Link
          href={routes.catalogModelFunction(model.id, fn.id)}
          onClick={onLeave}
          className="inline-flex min-h-6 items-center gap-2 self-start rounded font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ExternalLink aria-hidden className="size-4" />
          {t('Open on the {code} page', { code: model.code })}
        </Link>
      </div>
    </div>
  );
}
