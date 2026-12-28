'use client';

import {
  runUnitRecord,
  type CatalogClassDTO,
  type CatalogModelDetailDTO,
  type RunDTO,
  type RunUnitDTO,
} from '@tmt/shared';
import { useState } from 'react';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CorrectSetDialog } from '@/features/catalog/correct-set-dialog';
import { ProposeDialog } from '@/features/catalog/propose/propose-dialog';
import { usedSetOf } from '@/features/catalog/used-set';
import { useCanEditCatalog } from '@/features/catalog/use-catalog-rights';
import { useT } from '@/lib/i18n';
import { useCatalogModel } from '@/services/catalog';

/**
 * Says that the record of the set of a run is wrong: a lead or manager corrects it, a tester
 * proposes it with this run as the evidence. Also for a previous set, or one only runs still have.
 */
export function CorrectUnitDialog({
  run,
  unit,
  onClose,
}: {
  run: RunDTO;
  unit: RunUnitDTO;
  onClose: () => void;
}) {
  const t = useT();
  const canEdit = useCanEditCatalog();
  const model = useCatalogModel(unit.class!.modelId);
  const cls = model.data?.classes.find((c) => c.id === unit.class!.id);
  const set = cls && runUnitRecord(cls).sets.find((s) => s.id === unit.set!.id);
  if (cls && set)
    return (
      <Opened
        cls={cls}
        model={model.data!}
        run={run}
        unit={unit}
        canEdit={canEdit}
        onClose={onClose}
      />
    );
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{canEdit ? t('Correct an ID') : t('Propose a correction')}</DialogTitle>
        </DialogHeader>
        {model.isPending ? (
          <Spinner />
        ) : (
          <ErrorAlert
            error={model.error ?? new Error(t('The class does not use this set any more.'))}
            onRetry={() => void model.refetch()}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Keeps the class as it was when the dialog opened, as the dialogs of the Classes tab do. */
function Opened({
  cls,
  model,
  run,
  unit,
  canEdit,
  onClose,
}: {
  cls: CatalogClassDTO;
  model: CatalogModelDetailDTO;
  run: RunDTO;
  unit: RunUnitDTO;
  canEdit: boolean;
  onClose: () => void;
}) {
  const [opened] = useState(cls);
  const [used] = useState(() => usedSetOf(cls, unit.set!.id)!);
  if (canEdit)
    return <CorrectSetDialog opened={opened} period={used} model={model} onClose={onClose} />;
  const { id, code, testedDate, planDocNo } = run;
  return (
    <ProposeDialog
      target={{
        cls: opened,
        kind: 'id_correction',
        period: used,
        run: { id, code, testedDate, planDocNo },
      }}
      model={model}
      onClose={onClose}
    />
  );
}
