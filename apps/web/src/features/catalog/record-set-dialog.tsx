'use client';

import type { CatalogClassDTO, CatalogModelDetailDTO } from '@tmt/shared';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ErrorAlert } from '@/components/common/error-alert';
import { SegmentedControl } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import { flatResolver } from '@/lib/form-errors';
import { translateNow, useT, type TFunction } from '@/lib/i18n';
import { CATALOG_SET_LABELS } from '@/lib/labels';
import { notifySuccess } from '@/lib/notify';
import { useRecordCatalogSet } from '@/services/catalog';
import { useOptions } from '@/services/options';
import { ChangedNotice } from './changed-notice';
import { FieldLabel } from '@/components/common/field-label';
import { IdFields, RecordedIds } from './id-grid';
import {
  recordBody,
  recordFormErrors,
  recordFormValues,
  recordStartRange,
  todayHere,
  type SetFormValues,
} from './set-form-model';
import { LabelNotice } from './set-notices';
import { currentPeriodOf } from './set-text';
import { periodDifferences } from './set-differences';
import { StartField } from './start-field';
import { useSetSave } from './use-set-save';
import type { UsedSet } from './used-set';

/** What saving does with the set the class uses now. */
function currentSetText(current: UsedSet, start: string | null, t: TFunction): string {
  if (start !== null && start === current.validFrom)
    return t('The current set started on the same day, so the new set replaces it.');
  return t('The current set ends on this day and becomes the previous set.');
}

/**
 * Records the first SW/EEPROM set of a class, or a new one (picture 3c). `opened` is the class as
 * it was when this opened.
 */
export function RecordSetDialog({
  opened,
  model,
  onClose,
}: {
  opened: CatalogClassDTO;
  /** The live record, which holds the newest set of the class after a refused save. */
  model: CatalogModelDetailDTO;
  onClose: () => void;
}) {
  const t = useT();
  const options = useOptions().data;
  const record = useRecordCatalogSet();
  const form = useForm<SetFormValues>({
    defaultValues: recordFormValues(currentPeriodOf(opened)),
    resolver: flatResolver(recordFormErrors),
  });
  const save = useSetSave(form, onClose);
  const values = useWatch({ control: form.control }) as SetFormValues;
  const { base } = values;
  const refused = save.refusedLabel(values);
  const label = refused?.label ?? values.label;
  const [today] = useState(todayHere);

  const newest = model.classes.find((c) => c.id === opened.id);
  const fresh = newest && currentPeriodOf(newest);

  const submit = form.handleSubmit((typed) =>
    save.run(async () => {
      const chosen = save.refusedLabel(typed)?.label ?? typed.label;
      await record.mutateAsync({
        classId: opened.id,
        body: recordBody({ ...typed, label: chosen }),
      });
      notifySuccess(translateNow('{code} saved.', { code: opened.code }));
    }),
  );
  const applyMine = () => {
    form.setValue('base', fresh ?? null);
    save.clearConflict();
    void submit();
  };
  const title = base
    ? t('Add new set: {code}', { code: opened.code })
    : t('Record IDs: {code}', { code: opened.code });

  return (
    <Dialog open onOpenChange={(open) => !open && !record.isPending && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {t('Type the IDs as read from the unit. Leave an ID empty when it is not known.')}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!save.conflict) void submit();
            }}
          >
            {base && (
              <section className="flex flex-col gap-1.5">
                <h3 className="text-sm font-medium">{t('Recorded now')}</h3>
                <RecordedIds label={t('Recorded now')} ids={base.set} />
              </section>
            )}
            <section className="flex flex-col gap-1.5">
              <h3 className="text-sm font-medium">{base ? t('New set') : t('IDs of the unit')}</h3>
              <IdFields label={base ? t('New set') : t('IDs of the unit')} />
            </section>
            <FormField
              control={form.control}
              name="label"
              render={({ field }) => (
                <FormItem>
                  <FieldLabel label="Label" required />
                  <FormControl>
                    <SegmentedControl
                      aria-label={t('Label')}
                      size="default"
                      className="w-fit"
                      value={label}
                      onChange={(next) => {
                        save.forgetLabel();
                        field.onChange(next);
                      }}
                      disabled={!options}
                      options={(options?.values.catalogSetLabels ?? []).map((value) => ({
                        value,
                        label: CATALOG_SET_LABELS[value],
                      }))}
                    />
                  </FormControl>
                  <FormDescription>
                    {t(
                      'To change the label later, use Change to Final or Back to Develop in the menu of the class.',
                    )}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            {options && (
              <StartField
                label="Start date"
                range={recordStartRange(base, options.limits.catalog.minStartDate, today)}
                allowUnknown={!base}
                help={
                  base
                    ? currentSetText(base, values.start, t)
                    : t('The first day the class used this set.')
                }
              />
            )}
            {refused && <LabelNotice details={refused} />}
            {save.conflict && (
              <ChangedNotice
                details={save.conflict}
                newValues={fresh === undefined ? null : periodDifferences(base, fresh, t)}
                busy={record.isPending}
                onApply={applyMine}
              />
            )}
            <ErrorAlert title="Could not save the set" error={save.failure} />
            <DialogFooter>
              <Button type="button" variant="outline" disabled={record.isPending} onClick={onClose}>
                {t('Cancel')}
              </Button>
              <Button
                type="submit"
                loading={record.isPending && !save.conflict}
                disabled={!options || save.conflict !== null}
              >
                {base ? t('Add new set') : t('Record IDs')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
