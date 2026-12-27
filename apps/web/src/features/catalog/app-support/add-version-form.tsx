'use client';

import { createAppVersionSchema } from '@tmt/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ErrorAlert } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { flatResolver, schemaErrors } from '@/lib/form-errors';
import { useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useCreateAppVersion } from '@/services/app-versions';
import { useOptions } from '@/services/options';
import { versionTakenText } from './app-version-errors';
import { VersionDateField, VersionTextField } from './app-version-fields';
import { useTypedWork, type TypedWork } from './use-typed-work';

interface Values {
  name: string;
  targetOn: string | null;
  note: string;
}
const EMPTY: Values = { name: '', targetOn: null, note: '' };

/** Adds a version to the list (below it in picture 4c). */
export function AddVersionForm({ onWork }: { onWork: (work: TypedWork) => void }) {
  const t = useT();
  const limits = useOptions().data?.limits.catalog;
  const create = useCreateAppVersion();
  const [failure, setFailure] = useState<unknown>(null);
  const form = useForm<Values>({
    defaultValues: EMPTY,
    resolver: flatResolver((values) => schemaErrors(createAppVersionSchema, values)),
  });
  const { name, targetOn, note } = useWatch({ control: form.control });
  useTypedWork(onWork, {
    changed: Boolean(name?.trim() || targetOn || note?.trim()),
    saving: create.isPending,
  });

  const save = form.handleSubmit(async (values) => {
    setFailure(null);
    try {
      const added = await create.mutateAsync(createAppVersionSchema.parse(values));
      notifySuccess(t('{code} added.', { code: added.name }));
      // Without the refs of the fields the focus would stay on the button.
      form.reset(EMPTY, { keepFieldsRef: true });
      form.setFocus('name');
    } catch (error) {
      const taken = versionTakenText(error, t);
      if (taken) form.setError('name', { message: taken }, { shouldFocus: true });
      else setFailure(error);
    }
  });

  return (
    <Form {...form}>
      <form
        noValidate
        aria-label={t('Add version')}
        className="flex flex-col gap-3"
        onSubmit={(e) => void save(e)}
      >
        <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-[150px_190px_minmax(0,1fr)_auto]">
          <VersionTextField name="name" label="Version" required placeholder="e.g. 1.2.1" />
          <VersionDateField
            name="targetOn"
            label="Planned release"
            required
            min={limits?.minStartDate}
          />
          <VersionTextField name="note" label="Note" maxLength={limits?.maxRemark} />
          <Button type="submit" loading={create.isPending} className="sm:mt-[22px]">
            <Plus /> {t('Add version')}
          </Button>
        </div>
        <ErrorAlert title="Could not add the version" error={failure} />
      </form>
    </Form>
  );
}
