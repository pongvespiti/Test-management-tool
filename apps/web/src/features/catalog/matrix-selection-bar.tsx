'use client';

import type { CatalogMatrixModelDTO } from '@tmt/shared';
import { Columns2, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { MIN_COMPARED } from './compare/compare-functions-model';

/** Over the table while models are ticked. */
export function MatrixSelectionBar({
  selected,
  hidden,
  maxCompare,
  onEdit,
  onClear,
}: {
  selected: readonly CatalogMatrixModelDTO[];
  /** Ticked models that the filters do not show. */
  hidden: number;
  /** Most models one page compares, from `/options`. */
  maxCompare: number | undefined;
  /** Undefined = the person cannot edit the catalog. */
  onEdit?: () => void;
  onClear: () => void;
}) {
  const t = useT();
  return (
    <div
      role="region"
      aria-label={t('Selected rows')}
      className="flex min-h-12 flex-none flex-wrap items-center gap-3 border-t border-[#c5d2f6] bg-accent px-4 py-1.5 text-sm text-accent-foreground"
    >
      <b role="status" className="font-semibold">
        {t('{models} selected', { models: pluralize(selected.length, 'model') })}
        {hidden > 0 && `, ${t('{n} not shown', { n: hidden })}`}
      </b>
      <CompareButton selected={selected} max={maxCompare} />
      {onEdit && (
        <Button size="sm" onClick={onEdit}>
          <Pencil />
          {t('Edit spec')}
        </Button>
      )}
      <span className="flex-1" />
      <Button
        size="sm"
        variant="ghost"
        className="font-semibold hover:bg-card/60 hover:text-accent-foreground"
        onClick={onClear}
      >
        {t('Clear selection')}
      </Button>
    </div>
  );
}

/** Opens Compare functions; off, with the reason beside it, for one model or too many. */
function CompareButton({
  selected,
  max,
}: {
  selected: readonly CatalogMatrixModelDTO[];
  max: number | undefined;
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
        <Link href={routes.catalogCompareFunctions({ models: selected.map((m) => m.id) })}>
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
