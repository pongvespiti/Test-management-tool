'use client';

import type {
  CatalogChangedDetails,
  CatalogClassDTO,
  CatalogMarketStatus,
  CatalogModelDetailDTO,
} from '@tmt/shared';
import { useId, useState } from 'react';
import { ErrorAlert } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { translateNow, useT } from '@/lib/i18n';
import { CATALOG_MARKET_STATUS_LABELS } from '@/lib/labels';
import { notifySuccess } from '@/lib/notify';
import { useUpdateCatalogClass } from '@/services/catalog';
import { changedDetails } from './catalog-errors';
import { ChangedNotice } from './changed-notice';
import { classStatusOf, SAME_AS_MODEL, type ClassStatusChoice } from './class-status-model';
import { ClassStatusSelect } from './class-status-select';

/** Changes the market status of one class. `opened` is the class as it was when this opened. */
export function ClassStatusDialog({
  opened,
  model,
  onClose,
}: {
  opened: CatalogClassDTO;
  /** The live record, which holds the newest state of the class after a refused save. */
  model: CatalogModelDetailDTO;
  onClose: () => void;
}) {
  const t = useT();
  const fieldId = useId();
  const update = useUpdateCatalogClass(opened.id);
  const [choice, setChoice] = useState<ClassStatusChoice>(opened.marketStatus ?? SAME_AS_MODEL);
  const [base, setBase] = useState(opened);
  const [conflict, setConflict] = useState<Partial<CatalogChangedDetails> | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const newest = model.classes.find((c) => c.id === opened.id);
  const fresh = conflict && newest && newest.updatedAt !== base.updatedAt ? newest : null;

  const save = async (from: CatalogClassDTO) => {
    setFailure(null);
    const marketStatus = classStatusOf(choice);
    if (marketStatus === from.marketStatus) return onClose();
    try {
      await update.mutateAsync({ marketStatus, updatedAt: from.updatedAt });
      notifySuccess(translateNow('{code} saved.', { code: opened.code }));
      onClose();
    } catch (error) {
      const changed = changedDetails(error);
      if (changed) setConflict(changed);
      else setFailure(error);
    }
  };
  const applyMine = () => {
    if (!fresh) return;
    setBase(fresh);
    setConflict(null);
    void save(fresh);
  };
  const statusText = (status: CatalogMarketStatus | null) =>
    status === null ? t('Same as the model') : CATALOG_MARKET_STATUS_LABELS[status];

  return (
    <Dialog open onOpenChange={(open) => !open && !update.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('Market status of {code}', { code: opened.code })}</DialogTitle>
          <DialogDescription>{t('All projects see the change.')}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!conflict) void save(base);
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor={fieldId}>{t('Market status')}</Label>
            <ClassStatusSelect
              id={fieldId}
              value={choice}
              modelStatus={model.marketStatus}
              onChange={setChoice}
            />
          </div>
          {conflict && (
            <ChangedNotice
              details={conflict}
              newValues={
                fresh &&
                (fresh.marketStatus === base.marketStatus
                  ? []
                  : [{ label: t('Market status'), value: statusText(fresh.marketStatus) }])
              }
              busy={update.isPending}
              onApply={applyMine}
            />
          )}
          <ErrorAlert title="Could not save the class" error={failure} />
          <DialogFooter>
            <Button type="button" variant="outline" disabled={update.isPending} onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button
              type="submit"
              loading={update.isPending && !conflict}
              disabled={conflict !== null}
            >
              {t('Save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
