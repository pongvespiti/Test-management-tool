'use client';

import type { CatalogClassDTO, CatalogSetDetailDTO } from '@tmt/shared';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { flatResolver } from '@/lib/form-errors';
import { translateNow } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useCatalogSet, useCorrectCatalogSet } from '@/services/catalog';
import type { OtherClass } from './other-classes-field';
import {
  correctBody,
  correctFormErrors,
  correctFormValues,
  correctionOnTop,
  samePeriodIn,
  type SetFormValues,
} from './set-form-model';
import { useSetSave } from './use-set-save';
import type { UsedSet } from './used-set';

const othersOf = (set: CatalogSetDetailDTO | undefined, classId: number): OtherClass[] =>
  set
    ? [
        ...set.currentClasses.map((c) => ({ ...c, current: true })),
        ...set.pastClasses.map((c) => ({ ...c, current: false })),
      ].filter((c) => c.id !== classId)
    : [];

/** State of the dialog "Correct an ID", with the answer to "somebody else saved first". */
export function useCorrectSet({
  opened,
  period,
  newest,
  onClose,
}: {
  opened: CatalogClassDTO;
  period: UsedSet;
  /** The class as it is now; undefined = it was deleted. */
  newest: CatalogClassDTO | undefined;
  onClose: () => void;
}) {
  const form = useForm<SetFormValues>({
    defaultValues: correctFormValues(period),
    resolver: flatResolver((values) => correctFormErrors(values, opened.id)),
  });
  const save = useSetSave(form, onClose);
  const correct = useCorrectCatalogSet();
  const values = useWatch({ control: form.control }) as SetFormValues;
  const base = values.base ?? period;
  const set = useCatalogSet(base.set.id);
  const others = othersOf(set.data, opened.id);
  /** A ticked class no longer shares the record: the person has to look again before it is sent. */
  const [lookAgain, setLookAgain] = useState(false);
  const fresh = newest ? samePeriodIn(newest, base) : null;

  const submit = form.handleSubmit((typed) =>
    save.run(async () => {
      const label = save.refusedLabel(typed)?.label;
      await correct.mutateAsync({
        setId: typed.base!.set.id,
        body: correctBody(typed, opened.id, label),
      });
      notifySuccess(translateNow('{code} saved.', { code: opened.code }));
    }),
  );

  const applyMine = () => {
    if (!fresh) return;
    const typed = form.getValues();
    const sameSet = fresh.set.id === base.set.id;
    const mine = correctionOnTop(typed, fresh);
    const ticks = sameSet
      ? typed.otherClassIds.filter((id) => others.some((c) => c.id === id))
      : [];
    form.reset({ ...mine, otherClassIds: ticks });
    save.clearConflict();
    if (ticks.length < typed.otherClassIds.length) setLookAgain(true);
    else void submit();
  };

  return {
    form,
    values,
    base,
    set,
    others,
    save,
    fresh,
    lookAgain,
    busy: correct.isPending,
    submit: () => {
      setLookAgain(false);
      void submit();
    },
    applyMine,
  };
}
