'use client';

import type { CatalogChangedDetails } from '@tmt/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { ZodType } from 'zod';
import { ErrorAlert } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { flatResolver, schemaErrors } from '@/lib/form-errors';
import { translateNow, useT, type TFunction } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useOptions } from '@/services/options';
import { changedDetails } from './catalog-errors';
import { ChangedNotice } from './changed-notice';
import {
  applyMyNames,
  namesChangedByOthers,
  nameChanges,
  nameValues,
  type NameValues,
} from './function-form-model';
import { NameField } from './name-field';

interface NamedRecord {
  id: number;
  name: string;
  nameTh: string | null;
  updatedAt: string;
}
export type NamesBody = Partial<Pick<NamedRecord, 'name' | 'nameTh'>> & { updatedAt: string };

/** The English and Thai name of a record of Manage lists, in the row below it. */
export function NamesEditForm({
  record,
  schema,
  save: update,
  takenText,
  failureTitle,
  onClose,
}: {
  /** As the list has it now. */
  record: NamedRecord;
  /** Checks the names and the `updatedAt`. */
  schema: ZodType;
  save: (id: number, body: NamesBody) => Promise<NamedRecord>;
  /** Why the English name cannot be used; null for any other error. */
  takenText: (error: unknown, t: TFunction) => string | null;
  /** In the language in use. */
  failureTitle: string;
  onClose: () => void;
}) {
  const t = useT();
  const max = useOptions().data?.limits.catalog.maxFunctionName;
  /** The record the values started from. */
  const [base, setBase] = useState(record);
  const [conflict, setConflict] = useState<Partial<CatalogChangedDetails> | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const form = useForm<NameValues>({
    defaultValues: nameValues(record),
    resolver: flatResolver((v) => schemaErrors(schema, { ...v, updatedAt: record.updatedAt })),
  });
  // Every refused save reads the list again, so `record` becomes the record of the other person.
  const fresh = conflict && record.updatedAt !== base.updatedAt ? record : null;

  const send = async (from: NamedRecord, values: NameValues) => {
    setFailure(null);
    const changes = nameChanges(from, values);
    if (Object.keys(changes).length === 0) return onClose();
    setBusy(true);
    try {
      const saved = await update(from.id, { ...changes, updatedAt: from.updatedAt });
      notifySuccess(translateNow('{code} saved.', { code: saved.name }));
      onClose();
    } catch (error) {
      const changed = changedDetails(error);
      const taken = takenText(error, t);
      if (changed) setConflict(changed);
      else if (taken) form.setError('name', { message: taken }, { shouldFocus: true });
      else setFailure(error);
    } finally {
      setBusy(false);
    }
  };

  const save = form.handleSubmit((values) => {
    // A move (also of a neighbour) stamps the record anew. While the names are the ones the form
    // started from, that is nothing to ask the person about.
    const sameNames = namesChangedByOthers(base, record, t).length === 0;
    return send(sameNames ? record : base, values);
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
        aria-label={t('Edit {name}', { name: record.name })}
        onSubmit={(e) => {
          e.preventDefault();
          if (!conflict) void save();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <NameField
            control={form.control}
            name="name"
            label="English name"
            max={max}
            required
            autoFocus
          />
          <NameField control={form.control} name="nameTh" label="Thai name" max={max} />
        </div>
        {conflict && (
          <ChangedNotice
            details={conflict}
            newValues={fresh && namesChangedByOthers(base, fresh, t)}
            busy={busy}
            onApply={() => void saveMineAgain()}
          />
        )}
        <ErrorAlert title={failureTitle} error={failure} />
        <div className="flex justify-end gap-2">
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" size="sm" loading={busy && !conflict} disabled={conflict !== null}>
            {t('Save')}
          </Button>
        </div>
      </form>
    </Form>
  );
}
