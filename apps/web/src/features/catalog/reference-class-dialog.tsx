'use client';

import type { CatalogChangedDetails, CatalogClassDTO, CatalogModelDetailDTO } from '@tmt/shared';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useSetReferenceClass } from '@/services/catalog';
import { changedDetails } from './catalog-errors';
import { ChangedNotice } from './changed-notice';
import { classesInUse } from './class-status-model';

const NONE = 'none';

/** The class the IDs of the workbook belong to. */
export const referenceClassOf = (model: Pick<CatalogModelDetailDTO, 'classes'>) =>
  model.classes.find((c) => c.isReference) ?? null;

/** Chooses, moves or takes away the reference class; `chosen` is the class to start with. */
export function ReferenceClassDialog({
  model,
  chosen,
  onClose,
}: {
  /** The live record, which holds the newest state after a refused save. */
  model: CatalogModelDetailDTO;
  chosen: CatalogClassDTO | null;
  onClose: () => void;
}) {
  const t = useT();
  const fieldId = useId();
  const save = useSetReferenceClass();
  const [seen, setSeen] = useState(model.classes);
  const [value, setValue] = useState(chosen ? String(chosen.id) : '');
  const [conflict, setConflict] = useState<Partial<CatalogChangedDetails> | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const now = referenceClassOf(model);
  const refreshed = conflict !== null && model.classes !== seen;

  /** `classes`: as the person saw them, so that a change of somebody else is noticed. */
  const submit = async (classes: readonly CatalogClassDTO[]) => {
    setFailure(null);
    const before = classes.find((c) => c.isReference) ?? null;
    const target = value === NONE ? before : classes.find((c) => String(c.id) === value);
    if (!target || (value !== NONE && target.isReference)) return onClose();
    try {
      await save.mutateAsync({
        classId: target.id,
        body: { isReference: value !== NONE, updatedAt: target.updatedAt },
      });
      notifySuccess(translateNow('{code} saved.', { code: model.code }));
      onClose();
    } catch (error) {
      const changed = changedDetails(error);
      if (changed) setConflict(changed);
      else setFailure(error);
    }
  };
  const applyMine = () => {
    setSeen(model.classes);
    setConflict(null);
    void submit(model.classes);
  };
  const nameOf = (cls: CatalogClassDTO | null) =>
    cls ? t('Class {size}', { size: cls.size }) : t('None|class');

  return (
    <Dialog open onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('Reference class of {code}', { code: model.code })}</DialogTitle>
          <DialogDescription>
            {t(
              'The workbook has the indoor IDs of one class only. An import compares its IDs with this class.',
            )}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (!conflict) void submit(seen);
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor={fieldId}>{t('Reference class')}</Label>
            <Select value={value} onValueChange={setValue}>
              <SelectTrigger id={fieldId} className="w-64">
                <SelectValue placeholder={t('Choose|class')} />
              </SelectTrigger>
              <SelectContent>
                {classesInUse(model.classes).map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {t('Class {size}', { size: c.size })} ({c.code})
                  </SelectItem>
                ))}
                {now && (
                  <>
                    <SelectSeparator />
                    <SelectItem value={NONE}>{t('No reference class')}</SelectItem>
                  </>
                )}
              </SelectContent>
            </Select>
            <p className="text-[13px] text-muted-foreground">
              {t(
                'Recorded IDs stay where they are. What the last file said is forgotten, so the next import can ask about the IDs again.',
              )}
            </p>
          </div>
          {conflict && (
            <ChangedNotice
              details={conflict}
              newValues={refreshed ? [{ label: t('Reference class'), value: nameOf(now) }] : null}
              busy={save.isPending}
              onApply={applyMine}
            />
          )}
          <ErrorAlert title="Could not save the class" error={failure} />
          <DialogFooter>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button
              type="submit"
              loading={save.isPending && !conflict}
              disabled={conflict !== null || value === ''}
            >
              {t('Save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
