'use client';

import { catalogClassCode, type CatalogModelDetailDTO, type CatalogSizeDTO } from '@tmt/shared';
import { Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { ComboboxSelect } from '@/components/common/combobox-select';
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
import { fromId, toId } from '@/lib/forms';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useAddCatalogClass, useCatalogSizes } from '@/services/catalog';
import { AddSizeForm } from './add-size-form';
import { codeTakenText, sizeRetiredText } from './catalog-errors';
import {
  classStatusOf,
  SAME_AS_MODEL,
  sizesText,
  type ClassStatusChoice,
} from './class-status-model';
import { ClassStatusSelect } from './class-status-select';

/**
 * Adds a class to a model (picture 3c). When the size is not in the list, the dialog changes to
 * "Add a class to the list" and comes back with the new size chosen.
 */
export function AddClassDialog({
  model,
  onClose,
}: {
  model: CatalogModelDetailDTO;
  onClose: () => void;
}) {
  const t = useT();
  const [listing, setListing] = useState(false);
  const [size, setSize] = useState<CatalogSizeDTO | null>(null);
  const [choice, setChoice] = useState<ClassStatusChoice>(SAME_AS_MODEL);
  const sizes = useCatalogSizes();
  const inUse = (sizes.data ?? []).filter((s) => !s.retiredAt);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {listing ? (
          <>
            <DialogHeader>
              <DialogTitle>{t('Add a class to the list')}</DialogTitle>
              <DialogDescription>
                {t('The list is shared by all models in all projects.')}
              </DialogDescription>
            </DialogHeader>
            <AddSizeForm
              autoFocus
              className="flex flex-col gap-5"
              hint={
                inUse.length > 0
                  ? t('In the list now: {sizes}.', { sizes: sizesText(inUse) })
                  : t('The list is empty.')
              }
              onAdded={(added) => {
                setSize(added);
                setListing(false);
              }}
            >
              {(busy) => (
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setListing(false)}>
                    {t('Cancel')}
                  </Button>
                  <Button type="submit" loading={busy}>
                    {t('Add and choose it')}
                  </Button>
                </DialogFooter>
              )}
            </AddSizeForm>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t('Add a class to {code}', { code: model.code })}</DialogTitle>
              <DialogDescription>{t('All projects see the change.')}</DialogDescription>
            </DialogHeader>
            {sizes.isError ? (
              <ErrorAlert
                title="Could not load the classes"
                error={sizes.error}
                onRetry={() => void sizes.refetch()}
              />
            ) : (
              <ClassForm
                model={model}
                sizes={inUse}
                loading={sizes.isPending}
                size={size}
                onSizeChange={setSize}
                choice={choice}
                onChoiceChange={setChoice}
                onMissing={() => setListing(true)}
                onClose={onClose}
              />
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ClassForm({
  model,
  sizes,
  loading,
  size,
  onSizeChange,
  choice,
  onChoiceChange,
  onMissing,
  onClose,
}: {
  model: CatalogModelDetailDTO;
  /** The list without the retired sizes. */
  sizes: readonly CatalogSizeDTO[];
  loading: boolean;
  size: CatalogSizeDTO | null;
  onSizeChange: (size: CatalogSizeDTO | null) => void;
  choice: ClassStatusChoice;
  onChoiceChange: (choice: ClassStatusChoice) => void;
  /** The size is not in the list. */
  onMissing: () => void;
  onClose: () => void;
}) {
  const t = useT();
  const id = useId();
  const add = useAddCatalogClass(model.id);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);

  // A size once retired on this model is there already, so it is not offered either.
  const has = new Set(model.classes.map((c) => c.sizeId));
  const free = sizes.filter((s) => !has.has(s.id));
  // The size just added may not be in the refreshed list yet.
  const offered =
    size && !free.some((s) => s.id === size.id) && !has.has(size.id) ? [...free, size] : free;
  const hints = [
    size && t('Gives the class code {code}.', { code: catalogClassCode(model.code, size.size) }),
    model.classes.length > 0 && t('Already added: {sizes}.', { sizes: sizesText(model.classes) }),
    !loading &&
      offered.length === 0 &&
      sizes.length > 0 &&
      t('Every class of the list is already added.'),
  ].filter(Boolean);

  const save = async () => {
    setFailure(null);
    if (!size) return setError(t('Choose a class'));
    try {
      const cls = await add.mutateAsync({ sizeId: size.id, marketStatus: classStatusOf(choice) });
      notifySuccess(translateNow('{code} added.', { code: cls.code }));
      onClose();
    } catch (err) {
      const problem = codeTakenText(err, t) ?? sizeRetiredText(err, t);
      if (problem) setError(problem);
      else setFailure(err);
    }
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-size`} className="gap-1">
          {t('Class')}
          <span aria-hidden className="text-destructive">
            *
          </span>
        </Label>
        <ComboboxSelect
          id={`${id}-size`}
          aria-describedby={`${id}-hint`}
          aria-invalid={error !== null}
          options={offered.map((s) => ({ value: fromId(s.id), label: String(s.size) }))}
          value={size ? fromId(size.id) : null}
          onChange={(value) => {
            onSizeChange(offered.find((s) => s.id === toId(value)) ?? null);
            setError(null);
          }}
          searchable={false}
          disabled={loading || offered.length === 0}
          placeholder={t('Choose a class')}
        />
        <div id={`${id}-hint`} className="text-xs text-muted-foreground">
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <p>{hints.join(' ')}</p>
        </div>
        <div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="-ml-2 px-2 text-primary"
            onClick={onMissing}
          >
            <Plus /> {t('The class is not in the list…')}
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-status`}>{t('Market status')}</Label>
        <ClassStatusSelect
          id={`${id}-status`}
          value={choice}
          modelStatus={model.marketStatus}
          onChange={onChoiceChange}
        />
      </div>
      <ErrorAlert title="Could not save the class" error={failure} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button type="submit" loading={add.isPending}>
          {t('Add class')}
        </Button>
      </DialogFooter>
    </form>
  );
}
