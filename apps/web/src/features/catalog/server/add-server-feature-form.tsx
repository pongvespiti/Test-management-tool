'use client';

import { createServerFeatureSchema } from '@tmt/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ErrorAlert } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { flatResolver, schemaErrors } from '@/lib/form-errors';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useCreateServerFeature } from '@/services/catalog-server';
import { useOptions } from '@/services/options';
import { serverFeatureTakenText } from '../catalog-errors';
import type { NameValues } from '../function-form-model';
import { NameField } from '../name-field';

const EMPTY: NameValues = { name: '', nameTh: '' };

/** Adds a feature at the end of the list. */
export function AddServerFeatureForm() {
  const t = useT();
  const max = useOptions().data?.limits.catalog.maxFunctionName;
  const create = useCreateServerFeature();
  const [failure, setFailure] = useState<unknown>(null);
  const form = useForm<NameValues>({
    defaultValues: EMPTY,
    resolver: flatResolver((values) => schemaErrors(createServerFeatureSchema, values)),
  });
  const save = form.handleSubmit(async (values) => {
    setFailure(null);
    try {
      const created = await create.mutateAsync(createServerFeatureSchema.parse(values));
      notifySuccess(translateNow('{code} added.', { code: created.name }));
      form.reset(EMPTY);
      form.setFocus('name');
    } catch (error) {
      const taken = serverFeatureTakenText(error, t);
      if (taken) form.setError('name', { message: taken }, { shouldFocus: true });
      else setFailure(error);
    }
  });
  return (
    <Form {...form}>
      <form
        noValidate
        aria-label={t('Add a server feature')}
        className="flex flex-col gap-3 border-t pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="grid items-start gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <NameField control={form.control} name="name" label="English name" max={max} required />
          <NameField control={form.control} name="nameTh" label="Thai name" max={max} />
          <Button type="submit" loading={create.isPending} className="sm:mt-[22px]">
            <Plus /> {t('Add feature')}
          </Button>
        </div>
        <ErrorAlert title={t('Could not add the server feature')} error={failure} />
      </form>
    </Form>
  );
}
