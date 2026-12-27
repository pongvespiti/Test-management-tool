'use client';

import {
  createCatalogFunctionSchema,
  groupCatalogFunctions,
  type CatalogFunctionDTO,
} from '@tmt/shared';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ErrorAlert } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { flatResolver, schemaErrors } from '@/lib/form-errors';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useCreateCatalogFunction } from '@/services/catalog-functions';
import { useOptions } from '@/services/options';
import { functionNameTakenText } from './catalog-errors';
import { FieldLabel } from '@/components/common/field-label';

const NEW_GROUP = 'new';
const EXISTING = 'group:';

interface Values {
  name: string;
  nameTh: string;
  /** `group:<name>`, `new` or '' while nothing is chosen. */
  group: string;
  newGroup: string;
}
const EMPTY: Values = { name: '', nameTh: '', group: '', newGroup: '' };

const toBody = ({ name, nameTh, group, newGroup }: Values) => ({
  name,
  nameTh,
  groupName: group === NEW_GROUP ? newGroup : group.slice(EXISTING.length),
});

/** Adds a function to a group there is, or to a new one (picture 14b). */
export function AddFunctionForm({ functions }: { functions: readonly CatalogFunctionDTO[] }) {
  const t = useT();
  const limits = useOptions().data?.limits.catalog;
  const create = useCreateCatalogFunction();
  const [failure, setFailure] = useState<unknown>(null);
  const form = useForm<Values>({
    defaultValues: EMPTY,
    resolver: flatResolver((values) =>
      schemaErrors(createCatalogFunctionSchema, toBody(values), (path) =>
        path === 'groupName' ? (values.group === NEW_GROUP ? 'newGroup' : 'group') : path,
      ),
    ),
  });
  const group = useWatch({ control: form.control, name: 'group' });
  const groups = groupCatalogFunctions(functions).map((g) => g.groupName);

  const save = form.handleSubmit(async (values) => {
    setFailure(null);
    try {
      const created = await create.mutateAsync(createCatalogFunctionSchema.parse(toBody(values)));
      notifySuccess(translateNow('{code} added.', { code: created.name }));
      // The next one usually goes to the same group.
      form.reset({ ...EMPTY, group: `${EXISTING}${created.groupName}` });
      form.setFocus('name');
    } catch (error) {
      const taken = functionNameTakenText(error, t);
      if (taken) form.setError('name', { message: taken }, { shouldFocus: true });
      else setFailure(error);
    }
  });

  const text = (name: 'name' | 'nameTh' | 'newGroup', label: string, max?: number) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className="content-start">
          <FieldLabel label={label} required={name !== 'nameTh'} optional={name === 'nameTh'} />
          <FormControl>
            <Input {...field} autoComplete="off" maxLength={max} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <Form {...form}>
      <form
        noValidate
        aria-label={t('Add a function')}
        className="flex flex-col gap-3 border-t pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <div className="grid items-start gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
          {text('name', 'English name', limits?.maxFunctionName)}
          {text('nameTh', 'Thai name', limits?.maxFunctionName)}
          <FormField
            control={form.control}
            name="group"
            render={({ field }) => (
              <FormItem className="content-start">
                <FieldLabel label="Group" required />
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger ref={field.ref} className="w-full">
                      <SelectValue placeholder={t('Choose')} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {groups.map((g) => (
                      <SelectItem key={g} value={`${EXISTING}${g}`}>
                        {g}
                      </SelectItem>
                    ))}
                    <SelectItem value={NEW_GROUP}>{t('New group…')}</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" loading={create.isPending} className="sm:mt-[22px]">
            <Plus /> {t('Add')}
          </Button>
        </div>
        {group === NEW_GROUP && text('newGroup', 'New group name', limits?.maxFunctionGroup)}
        <ErrorAlert title="Could not add the function" error={failure} />
      </form>
    </Form>
  );
}
