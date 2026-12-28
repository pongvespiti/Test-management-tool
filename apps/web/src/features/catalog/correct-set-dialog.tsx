'use client';

import type { CatalogClassDTO, CatalogModelDetailDTO } from '@tmt/shared';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { ErrorAlert } from '@/components/common/error-alert';
import { RichText } from '@/components/common/rich-text';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import { ChangedNotice } from './changed-notice';
import { FieldLabel } from '@/components/common/field-label';
import { NOTICE_FOCUS } from './focus-notice';
import { IdFields, RecordedIds } from './id-grid';
import { OtherClassesField } from './other-classes-field';
import { periodDifferences } from './set-differences';
import { correctStartRange, periodBefore, placesChanged, todayHere } from './set-form-model';
import { RunNames } from './run-names';
import { SetLabelPill } from './set-label-pill';
import { LabelNotice } from './set-notices';
import { periodText } from './set-text';
import { StartField } from './start-field';
import { useCorrectSet } from './use-correct-set';
import type { UsedSet } from './used-set';

/**
 * Puts a wrong ID or start date of one period right, with a reason. `opened` and `period` are the
 * records as they were when this opened: the current period, a previous one, or a set that only runs
 * still have.
 */
export function CorrectSetDialog({
  opened,
  period,
  model,
  onClose,
}: {
  opened: CatalogClassDTO;
  period: UsedSet;
  /** The live record, which holds the newest state of the class after a refused save. */
  model: CatalogModelDetailDTO;
  onClose: () => void;
}) {
  const t = useT();
  const [today] = useState(todayHere);
  const limits = useOptions().data?.limits.catalog;
  const newest = model.classes.find((c) => c.id === opened.id);
  const { form, values, base, set, others, save, fresh, lookAgain, busy, submit, applyMine } =
    useCorrectSet({ opened, period, newest, onClose });
  /** The class whose neighbours limit the start: the one that holds the period in the form. */
  const holder = newest?.periods.some((p) => p.id === base.id) ? newest : opened;
  const uses = holder.periods.filter((p) => p.set.id === base.set.id).length;
  const refused = save.refusedLabel(values);
  const changed = placesChanged({ ...values, base });

  /** The runs of the corrected classes go with the IDs, also those of completed plans. */
  const movedRuns =
    changed.length > 0
      ? (set.data?.runs ?? []).filter((run) =>
          [opened.id, ...values.otherClassIds].includes(run.classId),
        )
      : [];

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('Correct an ID: {code}', { code: opened.code })}</DialogTitle>
          <DialogDescription>
            {t('The record is corrected. The old ID stays in History.')}{' '}
            {t('When the unit has new IDs, use Add new set instead.')}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!save.conflict && set.data) submit();
            }}
          >
            <section className="flex flex-col gap-1.5">
              <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-medium">
                {t('Recorded now')}
                <span className="text-[13px] font-normal text-muted-foreground">
                  {base.id === null ? t('Only in earlier runs') : periodText(base, t)}
                </span>
                <SetLabelPill label={base.set.label} />
              </h3>
              <RecordedIds label={t('Recorded now')} ids={base.set} />
              <p className="text-[13px] text-muted-foreground">
                {base.set.label === 'develop'
                  ? t(
                      'A correction does not change the label. For that, use Change to Final in the menu of the class.',
                    )
                  : t(
                      'A correction does not change the label. For that, use Back to Develop in the menu of the class.',
                    )}
              </p>
            </section>
            <section className="flex flex-col gap-1.5">
              <h3 className="text-sm font-medium">{t('The right IDs')}</h3>
              <IdFields label={t('The right IDs')} changed={changed} />
              {base.set.finalisedOn !== null && changed.length > 0 && (
                <p className="text-[13px] text-muted-foreground">
                  {t(
                    'The reviewed change points go with the right IDs. If a set with the right IDs exists already, it keeps its own label and change points, and these are not added to it.',
                  )}
                </p>
              )}
              {uses > 1 && (
                <p className="text-[13px] text-muted-foreground">
                  {t('{code} used this set in {n} periods. The IDs are corrected in all of them.', {
                    code: opened.code,
                    n: uses,
                  })}
                </p>
              )}
            </section>
            {limits && base.id !== null && (
              <StartField
                label="Start date of this period"
                range={correctStartRange(holder, base, limits.minStartDate, today)}
                allowUnknown={periodBefore(holder, base) === null}
                help={
                  periodBefore(holder, base)
                    ? t('The set before it then ends on this day.')
                    : undefined
                }
              />
            )}
            {movedRuns.length > 0 && (
              <p className="text-sm">
                <RichText
                  text={
                    movedRuns.length === 1
                      ? '{runs} is linked to the right set and keeps the IDs as read.'
                      : '{runs} are linked to the right set and keep the IDs as read.'
                  }
                  values={{ runs: <RunNames runs={movedRuns} /> }}
                />
              </p>
            )}
            {others.length > 0 && <OtherClassesField code={opened.code} others={others} />}
            <ErrorAlert
              title="Could not load the classes that use this set"
              error={set.error}
              onRetry={() => void set.refetch()}
            />
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FieldLabel label="Reason" required />
                  <FormControl>
                    <Input {...field} autoComplete="off" maxLength={limits?.maxReason} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {refused && <LabelNotice details={refused} />}
            {lookAgain && set.data && !save.conflict && (
              <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
                <TriangleAlert />
                <AlertTitle>
                  {t(
                    others.length > 0
                      ? 'Check the other classes again'
                      : 'Only {code} is corrected now',
                    { code: opened.code },
                  )}
                </AlertTitle>
                <AlertDescription>
                  {t(
                    others.length > 0
                      ? 'The classes that share this record changed, so some of your ticks were removed. Nothing is saved yet.'
                      : 'The other classes you ticked do not have this record any more. Nothing is saved yet.',
                  )}
                </AlertDescription>
              </Alert>
            )}
            {save.conflict &&
              (fresh ? (
                <ChangedNotice
                  details={save.conflict}
                  newValues={periodDifferences(base, fresh, t)}
                  busy={busy}
                  onApply={applyMine}
                />
              ) : (
                <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
                  <TriangleAlert />
                  <AlertTitle>{t('Somebody else changed this record')}</AlertTitle>
                  <AlertDescription>
                    {t(
                      'The period you were correcting is no longer there. Nothing was saved. Close this and look at the class again.',
                    )}
                  </AlertDescription>
                </Alert>
              ))}
            <ErrorAlert title="Could not save the correction" error={save.failure} />
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
                {t('Cancel')}
              </Button>
              <Button
                type="submit"
                loading={busy && !save.conflict}
                disabled={!limits || !set.data || save.conflict !== null}
              >
                {t('Save correction')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
