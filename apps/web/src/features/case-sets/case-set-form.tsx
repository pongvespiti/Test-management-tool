'use client';

import { createCaseSetSchema, updateCaseSetSchema, type CaseSetDTO } from '@tmt/shared';
import { useForm } from 'react-hook-form';
import { ComboboxSelect } from '@/components/common/combobox-select';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { FormButtons, TextareaField, TextField } from '@/features/plans/form-fields';
import { flatResolver, schemaErrors } from '@/lib/form-errors';
import { toId } from '@/lib/forms';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { ApiError } from '@/services/client';
import { useCreateCaseSet, useUpdateCaseSet } from '@/services/case-sets';
import { useSuites } from '@/services/library';

export interface CaseSetFormValues {
  suiteId: string | null;
  name: string;
  description: string;
}

/** Body sent for a new set (no cases yet: they are added from the Test cases page). */
export function caseSetBody(v: CaseSetFormValues) {
  return { suiteId: toId(v.suiteId) ?? 0, name: v.name, description: v.description };
}

export function validateCaseSet(v: CaseSetFormValues, editing: boolean) {
  return editing
    ? schemaErrors(updateCaseSetSchema, { name: v.name, description: v.description })
    : schemaErrors(createCaseSetSchema, caseSetBody(v), (p) => (p === 'suiteId' ? 'suiteId' : p));
}

/** New case set (suite, name, description) or rename / describe an existing one. */
export function CaseSetForm({
  projectId,
  caseSet,
  defaultSuiteId,
  onDone,
}: {
  projectId: number;
  caseSet: CaseSetDTO | null;
  defaultSuiteId: number | null;
  onDone: (saved?: CaseSetDTO) => void;
}) {
  const t = useT();
  const editing = caseSet !== null;
  const suites = useSuites(projectId);
  const create = useCreateCaseSet(projectId);
  const update = useUpdateCaseSet(projectId);
  const form = useForm<CaseSetFormValues>({
    defaultValues: {
      suiteId: caseSet ? String(caseSet.suiteId) : defaultSuiteId ? String(defaultSuiteId) : null,
      name: caseSet?.name ?? '',
      description: caseSet?.description ?? '',
    },
    resolver: flatResolver<CaseSetFormValues>((v) => validateCaseSet(v, editing)),
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const saved = editing
        ? await update.mutateAsync({
            id: caseSet.id,
            name: values.name,
            description: values.description,
          })
        : await create.mutateAsync(caseSetBody(values));
      notifySuccess(translateNow('Case set “{name}” saved.', { name: saved.name }));
      onDone(saved);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CASE_SET_NAME_TAKEN')
        form.setError('name', {
          type: 'server',
          message: translateNow('This suite already has a set with this name'),
        });
      else notifyError(err, 'Could not save the case set');
    }
  });

  return (
    <Form {...form}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormField
          control={form.control}
          name="suiteId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Suite')}</FormLabel>
              <FormControl>
                <ComboboxSelect
                  options={(suites.data ?? []).map((s) => ({ value: String(s.id), label: s.name }))}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('Choose a suite')}
                  emptyText={t('No suites')}
                  disabled={editing}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <TextField
          control={form.control}
          name="name"
          label={t('Name')}
          placeholder={t('e.g. Smoke, Regression Wi-Fi')}
          required
          autoFocus
        />
        <TextareaField control={form.control} name="description" label={t('Description')} />
        <FormButtons
          onCancel={() => onDone()}
          submitLabel={editing ? t('Save') : t('Create')}
          loading={create.isPending || update.isPending}
        />
      </form>
    </Form>
  );
}
