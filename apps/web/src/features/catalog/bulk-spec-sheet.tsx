'use client';

import type { CatalogControlPath, CatalogSpecValue } from '@tmt/shared';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { BulkSpecCheck } from './bulk-spec-check';
import { BulkSpecConflict } from './bulk-spec-conflict';
import type { BulkSnapshot } from './bulk-spec-model';
import { BulkSpecValues } from './bulk-spec-values';
import { useBulkSpec } from './use-bulk-spec';

/** The side panel "Edit spec" of the chosen models. Mounted only while it is open. */
export function BulkSpecSheet({
  initial,
  inUse,
  paths,
  specValues,
  limit,
  onClose,
}: {
  /** What the matrix shows now; read once. */
  initial: () => BulkSnapshot;
  /** The models in use now. */
  inUse: readonly { id: number }[];
  paths: readonly CatalogControlPath[];
  specValues: readonly CatalogSpecValue[];
  limit: number;
  onClose: () => void;
}) {
  const t = useT();
  const bulk = useBulkSpec({ initial, inUse, paths, limit, onClose });
  const { conflict, step } = bulk;
  const current = conflict || step === 'check' ? 1 : 0;
  const editTitle = t('Edit spec of {models}', {
    models: pluralize(bulk.snapshot.models.length, 'model'),
  });
  const nothingLeft = step === 'check' && bulk.plan.writes.length === 0;
  const [title, description] = conflict
    ? [t('Not saved|yet'), editTitle]
    : nothingLeft
      ? [t('Nothing to save'), editTitle]
      : step === 'check'
        ? [t('Check before you save'), t('Only the ticked values are saved.')]
        : [editTitle, t('The spec is for all classes of each model.')];
  return (
    <Sheet open onOpenChange={(open) => !open && bulk.requestClose()}>
      <SheetContent className="w-full gap-0 bg-card sm:max-w-[720px]">
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2 px-6 pt-4 pr-12">
          <div className="mr-auto">
            <SheetTitle className="text-lg">{title}</SheetTitle>
            <SheetDescription>{description}</SheetDescription>
          </div>
          <ol className="flex gap-4 text-sm">
            {[t('Choose values'), t('Check and save')].map((label, i) => (
              <li
                key={label}
                aria-current={i === current ? 'step' : undefined}
                className={cn(
                  'flex items-center gap-2 text-muted-foreground',
                  i === current && 'font-semibold text-primary',
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'inline-flex size-5 items-center justify-center rounded-full border text-xs',
                    i === current && 'border-primary bg-primary text-primary-foreground',
                  )}
                >
                  {i + 1}
                </span>
                {label}
              </li>
            ))}
          </ol>
        </div>
        {conflict ? (
          <BulkSpecConflict bulk={bulk} conflict={conflict} />
        ) : step === 'check' ? (
          <BulkSpecCheck bulk={bulk} />
        ) : (
          <BulkSpecValues bulk={bulk} paths={paths} specValues={specValues} />
        )}
      </SheetContent>
    </Sheet>
  );
}
