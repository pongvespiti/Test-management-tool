'use client';

import {
  updateCatalogFunctionSchema,
  type CatalogChangedDetails,
  type CatalogFunctionDTO,
} from '@tmt/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ErrorAlert } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { flatResolver, schemaErrors } from '@/lib/form-errors';
import { translateNow, useT } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useUpdateCatalogFunction } from '@/services/catalog-functions';
import { useOptions } from '@/services/options';
import { changedDetails, functionNameTakenText } from './catalog-errors';
import { ChangedNotice } from './changed-notice';
import { FieldLabel } from '@/components/common/field-label';
import {
  applyMyNames,
  namesChangedByOthers,
  nameChanges,
  nameValues,
  type NameValues,
} from './function-form-model';

/** The English and Thai name of one function, in the row below it. */
export function FunctionEditForm({ fn, onClose }: { fn: CatalogFunctionDTO; onClose: () => void }) {
  const t = useT();
  const max = useOptions().data?.limits.catalog.maxFunctionName;
  /** The record the values started from. */
  const [base, setBase] = useState(fn);
  const [conflict, setConflict] = useState<Partial<CatalogChangedDetails> | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const update = useUpdateCatalogFunction();
  const form = useForm<NameValues>({
    defaultValues: nameValues(fn),
    resolver: flatResolver((v) =>
      schemaErrors(updateCatalogFunctionSchema, { ...v, updatedAt: fn.updatedAt }),
    ),
  });
  // Every refused save reads the list again, so `fn` becomes the record of the other person.
  const fresh = conflict && fn.updatedAt !== base.updatedAt ? fn : null;

  const send = async (from: CatalogFunctionDTO, values: NameValues) => {
    setFailure(null);
    const changes = nameChanges(from, values);
    if (Object.keys(changes).length === 0) return onClose();
    try {
      const saved = await update.mutateAsync({
        id: from.id,
        body: { ...changes, updatedAt: from.updatedAt },
      });
      notifySuccess(translateNow('{code} saved.', { code: saved.name }));
      onClose();
    } catch (error) {
      const changed = changedDetails(error);
      const taken = functionNameTakenText(error, t);
      if (changed) setConflict(changed);
      else if (taken) form.setError('name', { message: taken }, { shouldFocus: true });
      else setFailure(error);
    }
  };

  const save = form.handleSubmit((values) => {
    // A move (also of a neighbour) stamps the record anew. While the names are the ones the form
    // started from, that is nothing to ask the person about.
    const sameNames = namesChangedByOthers(base, fn, t).length === 0;
    return send(sameNames ? fn : base, values);
  });
  const saveMineAgain = form.handleSubmit(async (values) => {
    if (!fresh) return;
    const mine = applyMyNames(base, fresh, values);
    form.reset(mine);
    setBase(fresh);
    setConflict(null);
    await send(fresh, mine);
  });

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex flex-col gap-3"
        aria-label={t('Edit {name}', { name: fn.name })}
        onSubmit={(e) => {
          e.preventDefault();
          if (!conflict) void save();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ['name', 'English name'],
              ['nameTh', 'Thai name'],
            ] as const
          ).map(([name, label]) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <FormItem className="content-start">
                  <FieldLabel label={label} required={name === 'name'} optional={name !== 'name'} />
                  <FormControl>
                    <Input
                      {...field}
                      autoFocus={name === 'name'}
                      autoComplete="off"
                      maxLength={max}
                      className="bg-card"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
        </div>
        {conflict && (
          <ChangedNotice
            details={conflict}
            newValues={fresh && namesChangedByOthers(base, fresh, t)}
            busy={update.isPending}
            onApply={() => void saveMineAgain()}
          />
        )}
        <ErrorAlert title="Could not save the function" error={failure} />
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={update.isPending}
            onClick={onClose}
          >
            {t('Cancel')}
          </Button>
          <Button
            type="submit"
            size="sm"
            loading={update.isPending && !conflict}
            disabled={conflict !== null}
          >
            {t('Save')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
