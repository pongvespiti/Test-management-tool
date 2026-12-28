'use client';

import {
  runUnitRecord,
  type CatalogClassDTO,
  type RunUnitDTO,
  type RunUnitInput,
  type RunUnitTest,
} from '@tmt/shared';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { flatResolver, type FlatErrors } from '@/lib/form-errors';
import { useCatalogModel, useCatalogModels } from '@/services/catalog';
import {
  resolveUnit,
  unitErrors,
  type UnitContext,
  type UnitFormValues,
  type UnitResolution,
} from './unit-model';

/** The questions, in the order of the page: the focus goes to the first one without an answer. */
const QUESTIONS = ['classId', 'choice', 'set', 'kind', 'label'];

const focusQuestion = (errors: FlatErrors) => {
  const first = QUESTIONS.find((name) => errors[name]);
  if (!first) return;
  document
    .querySelector<HTMLElement>(`[data-unit-field="${first}"]`)
    ?.querySelector<HTMLElement>('button:not([disabled])')
    ?.focus();
};

/** The form of a unit: on the page of a run, and as a part of the form of a new run. */
export function useUnitForm({
  initial,
  unit,
  test,
}: {
  initial: UnitFormValues;
  /** The unit the run has; null = none, or a new run. */
  unit: RunUnitDTO | null;
  test: RunUnitTest;
}) {
  const resolve = (typed: UnitFormValues): UnitResolution | null =>
    context && resolveUnit(typed, context);
  const form = useForm<UnitFormValues>({
    defaultValues: initial,
    resolver: flatResolver((typed) => unitErrors(typed, resolve(typed), record)),
  });
  const values = useWatch({ control: form.control }) as UnitFormValues;
  const modelId = values.modelId === null ? null : Number(values.modelId);
  const models = useCatalogModels();
  const model = useCatalogModel(modelId);
  const cls: CatalogClassDTO | null =
    model.data?.classes.find((c) => String(c.id) === values.classId) ?? null;
  const record = useMemo(() => cls && runUnitRecord(cls), [cls]);
  const context: UnitContext | null = cls &&
    record && {
      classId: cls.id,
      isRetired: cls.retiredAt !== null || model.data!.retiredAt !== null,
      record,
      unit,
      test,
    };
  const resolution = resolve(values);
  /** Answers are checked while they change, so a question loses its error with its answer. */
  const errors = form.formState.isSubmitted ? unitErrors(values, resolution, record) : {};

  /** What to send: null = the run has no unit, false = something is missing and says so. */
  const check = async (): Promise<RunUnitInput | null | false> => {
    let result: RunUnitInput | null | false = false;
    await form.handleSubmit(
      (typed) => {
        if (typed.modelId === null) result = null;
        else result = resolve(typed)?.input ?? false;
      },
      () => {
        focusQuestion(unitErrors(form.getValues(), resolve(form.getValues()), record));
      },
    )();
    return result;
  };

  return {
    form,
    values,
    models,
    model,
    cls,
    record,
    resolution,
    errors,
    /** The chosen class is not read yet, so nothing can be compared. */
    isLoading: values.classId !== null && !cls && !model.isError,
    check,
  };
}

export type UnitForm = ReturnType<typeof useUnitForm>;
