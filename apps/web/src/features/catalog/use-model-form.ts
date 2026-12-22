'use client';

import type { CatalogChangedDetails, CatalogModelDTO } from '@tmt/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { flatResolver } from '@/lib/form-errors';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useCatalogModel, useCreateCatalogModel, useUpdateCatalogModel } from '@/services/catalog';
import { changedDetails, codeTakenText, sizeRetiredText } from './catalog-errors';
import {
  applyMine,
  EMPTY_MODEL,
  modelChanges,
  modelFormErrors,
  modelFormValues,
  toCreateBody,
  type ModelChanges,
  type ModelFormValues,
} from './model-form-model';

/** State of the Add / Edit model dialog, with the answer to "somebody else saved first". */
export function useModelForm(model: CatalogModelDTO | null, onClose: () => void) {
  const t = useT();
  const form = useForm<ModelFormValues>({
    defaultValues: model ? modelFormValues(model) : EMPTY_MODEL,
    resolver: flatResolver(modelFormErrors),
  });
  /** The record the values in the form started from. */
  const [base, setBase] = useState(model);
  const [conflict, setConflict] = useState<Partial<CatalogChangedDetails> | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const create = useCreateCatalogModel();
  const update = useUpdateCatalogModel(model?.id ?? 0);
  // Every refused save refreshes the catalog, so this becomes the record of the other person.
  const newest = useCatalogModel(model?.id ?? null).data;
  const fresh = conflict && newest && newest.updatedAt !== base?.updatedAt ? newest : null;

  const done = (code: string, text: '{code} added.' | '{code} saved.') => {
    notifySuccess(translateNow(text, { code }));
    onClose();
  };

  const fail = (error: unknown) => {
    const changed = changedDetails(error);
    const taken = codeTakenText(error, t);
    const retired = sizeRetiredText(error, t);
    if (changed) setConflict(changed);
    else if (taken) form.setError('code', { message: taken }, { shouldFocus: true });
    else if (retired) form.setError('sizeIds', { message: retired });
    else setFailure(error);
  };

  const change = async (from: CatalogModelDTO, changes: ModelChanges) => {
    // Nothing (left) to change: the record already has these values.
    if (Object.keys(changes).length === 0) return onClose();
    const saved = await update.mutateAsync({ ...changes, updatedAt: from.updatedAt });
    done(saved.code, '{code} saved.');
  };

  const run = async (save: () => Promise<void>) => {
    setFailure(null);
    try {
      await save();
    } catch (error) {
      fail(error);
    }
  };

  const save = form.handleSubmit((values) =>
    run(async () => {
      if (base) return change(base, modelChanges(base, values));
      const created = await create.mutateAsync(toCreateBody(values));
      done(created.code, '{code} added.');
    }),
  );

  /** "Apply mine again": only the person's own changes, on top of the newest record. */
  const saveMineAgain = form.handleSubmit((values) =>
    run(async () => {
      if (!base || !fresh) return;
      const mine = applyMine(base, fresh, values);
      form.reset(mine.values);
      setBase(fresh);
      setConflict(null);
      await change(fresh, mine.changes);
    }),
  );

  return {
    form,
    base,
    conflict,
    fresh,
    failure,
    busy: create.isPending || update.isPending,
    save,
    saveMineAgain,
  };
}
