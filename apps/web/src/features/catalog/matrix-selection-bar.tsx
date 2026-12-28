'use client';

import type { CatalogMatrixModelDTO } from '@tmt/shared';
import { Columns2, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { SetAppSupportButton } from './app-support/set-app-support-button';
import { MIN_COMPARED } from './compare/compare-functions-model';
import { ModelSelectionBar } from './model-selection-bar';
import { SetServerFeatureButton } from './server/set-server-feature-button';

/** Over the table while models are ticked. */
export function MatrixSelectionBar({
  selected,
  hidden,
  maxCompare,
  versionId,
  onSetAppSupport,
  onSetServerFeature,
  onEdit,
  onClear,
}: {
  selected: readonly CatalogMatrixModelDTO[];
  /** Ticked models that the filters do not show. */
  hidden: number;
  /** Most models one page compares, from `/options`. */
  maxCompare: number | undefined;
  /** The app version the server columns look at; Compare functions starts with it. */
  versionId: number | null;
  /** This and `onEdit`: undefined = the person cannot edit the catalog. */
  onSetAppSupport?: () => void;
  onEdit?: () => void;
  /** Undefined = the person cannot edit the server features. */
  onSetServerFeature?: () => void;
  onClear: () => void;
}) {
  const t = useT();
  return (
    <ModelSelectionBar count={selected.length} hidden={hidden} onClear={onClear}>
      <CompareButton selected={selected} max={maxCompare} versionId={versionId} />
      {onSetAppSupport && (
        <SetAppSupportButton variant="outline" count={selected.length} onClick={onSetAppSupport} />
      )}
      {onSetServerFeature && (
        <SetServerFeatureButton
          variant={onEdit ? 'outline' : 'default'}
          models={selected}
          onClick={onSetServerFeature}
        />
      )}
      {onEdit && (
        <Button size="sm" onClick={onEdit}>
          <Pencil />
          {t('Edit spec')}
        </Button>
      )}
    </ModelSelectionBar>
  );
}

/** Opens Compare functions; off, with the reason beside it, for one model or too many. */
function CompareButton({
  selected,
  max,
  versionId,
}: {
  selected: readonly CatalogMatrixModelDTO[];
  max: number | undefined;
  versionId: number | null;
}) {
  const t = useT();
  const reasonId = useId();
  const content = (
    <>
      <Columns2 />
      {t('Compare functions')}
    </>
  );
  if (max !== undefined && selected.length >= MIN_COMPARED && selected.length <= max)
    return (
      <Button size="sm" variant="outline" asChild>
        <Link
          href={routes.catalogCompareFunctions({
            models: selected.map((m) => m.id),
            version: versionId,
          })}
        >
          {content}
        </Link>
      </Button>
    );
  return (
    <>
      <Button size="sm" variant="outline" disabled aria-describedby={reasonId}>
        {content}
      </Button>
      <span id={reasonId} className="text-muted-foreground">
        {selected.length < MIN_COMPARED
          ? t('Tick one more model to compare.')
          : max !== undefined && t('At most {max} models can be compared.', { max })}
      </span>
    </>
  );
}
