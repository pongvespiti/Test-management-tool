'use client';

import type {
  CatalogChangedDetails,
  CatalogModelDetailDTO,
  CatalogProposalKind,
} from '@tmt/shared';
import { Clock } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ErrorAlert } from '@/components/common/error-alert';
import { FieldLabel } from '@/components/common/field-label';
import { SegmentedControl } from '@/components/common/list-controls';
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
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { RadioGroup } from '@/components/ui/radio-group';
import { useCloseGuard } from '@/hooks/use-close-guard';
import { flatResolver } from '@/lib/form-errors';
import { translateNow, useT, type TFunction } from '@/lib/i18n';
import { CATALOG_SET_LABELS } from '@/lib/labels';
import { notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { useCreateCatalogProposal } from '@/services/catalog-proposals';
import { useOptions } from '@/services/options';
import { WHAT_HAPPENED } from '../approvals/approval-effect';
import {
  changedDetails,
  isNothingToCorrect,
  isSetKnown,
  proposalWaitingDetails,
} from '../catalog-errors';
import { ChangedNotice } from '../changed-notice';
import { NOTICE_FOCUS } from '../focus-notice';
import { FramedChoice } from '../framed-choice';
import { IdFields, RecordedIds } from '../id-grid';
import { periodDifferences } from '../set-differences';
import { IDS_ERROR_FIELD, idsKey, samePeriodIn } from '../set-form-model';
import { currentPeriodOf, periodText } from '../set-text';
import {
  isIncomplete,
  isProposeTyped,
  kindsFor,
  placesDifferent,
  proposalOnTop,
  proposeBody,
  proposeErrors,
  proposeFormValues,
  sameAsRecorded,
  type ProposeFormValues,
  type ProposeTarget,
} from './propose-model';
import { ReadInRun, RunPicker } from './run-picker';

const titleOf = (kind: CatalogProposalKind, hasSet: boolean, code: string, t: TFunction) => {
  if (kind === 'id_correction') return t('Propose a correction: {code}', { code });
  return hasSet ? t('Propose a new set: {code}', { code }) : t('Propose IDs: {code}', { code });
};

/** The request of a tester to change the IDs of a class (picture 3c); a lead or manager decides. */
export function ProposeDialog({
  target,
  model,
  onClose,
}: {
  /** The class as it was when this opened. */
  target: ProposeTarget;
  /** The live record, which holds the newest set of the class after a refused save. */
  model: CatalogModelDetailDTO;
  onClose: () => void;
}) {
  const t = useT();
  const { code, id: classId } = target.cls;
  const options = useOptions().data;
  const create = useCreateCatalogProposal();
  const [conflict, setConflict] = useState<Partial<CatalogChangedDetails> | null>(null);
  /** The request that asks for the same already; it counts while these IDs are typed. */
  const [waiting, setWaiting] = useState<{ id: number | undefined; key: string } | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const form = useForm<ProposeFormValues>({
    defaultValues: proposeFormValues(target),
    resolver: flatResolver((typed) => proposeErrors(typed, classId)),
  });
  const values = useWatch({ control: form.control }) as ProposeFormValues;
  const { base, kind } = values;
  const kinds = kindsFor({ ...target, period: base }, model.retiredAt !== null);
  const differs = placesDifferent(values);
  const busy = create.isPending;

  const newest = model.classes.find((c) => c.id === classId);
  /** What the class has now in the place of `base`; undefined = the period is gone. */
  const fresh =
    newest &&
    (base && (base.id === null || base.validTo !== null)
      ? samePeriodIn(newest, base)
      : currentPeriodOf(newest));

  const requestClose = useCloseGuard({
    changed: isProposeTyped(values, target) && !busy,
    saving: busy,
    onClose,
  });
  const fail = (error: unknown) => {
    const changed = changedDetails(error);
    const other = proposalWaitingDetails(error);
    if (changed) setConflict(changed);
    else if (other) setWaiting({ id: other.proposalId, key: idsKey(form.getValues()) });
    else if (isSetKnown(error))
      form.setError(IDS_ERROR_FIELD, { message: t('The class uses or used a set with these IDs') });
    else if (isNothingToCorrect(error))
      form.setError(IDS_ERROR_FIELD, { message: sameAsRecorded() });
    else setFailure(error);
  };
  const submit = form.handleSubmit(async (typed) => {
    setFailure(null);
    setWaiting(null);
    try {
      await create.mutateAsync(proposeBody(typed, classId));
      notifySuccess(translateNow('Request for {code} sent for approval.', { code }));
      onClose();
    } catch (error) {
      fail(error);
    }
  });
  const applyMine = () => {
    if (!newest) return;
    form.reset(proposalOnTop(form.getValues(), { ...target, cls: newest }, fresh ?? null), {
      keepDefaultValues: true,
    });
    setConflict(null);
    void submit();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && requestClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{titleOf(kind, base !== null, code, t)}</DialogTitle>
          <DialogDescription>
            {t(
              'A lead or manager decides. The record does not change until then. Leave an ID empty when it was not read.',
            )}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            noValidate
            className="flex min-w-0 flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!conflict && !busy) void submit();
            }}
          >
            {base && (
              <section className="flex flex-col gap-1.5">
                <h3 className="flex flex-wrap items-center gap-x-3 text-sm font-medium">
                  {base.id !== null && base.validTo !== null
                    ? t('Previous set')
                    : t('Recorded now')}
                  <span className="text-[13px] font-normal text-muted-foreground">
                    {base.id === null ? t('Only in earlier runs') : periodText(base, t)}
                  </span>
                </h3>
                <RecordedIds label={t('Recorded now')} ids={base.set} />
              </section>
            )}
            <section className="flex flex-col gap-1.5">
              <h3 className="text-sm font-medium">
                {t('As read from the unit')}{' '}
                <span aria-hidden className="text-destructive">
                  *
                </span>
              </h3>
              <IdFields label={t('As read from the unit')} changed={differs} />
            </section>
            {kinds.length > 1 && (
              <FormField
                control={form.control}
                name="kind"
                render={({ field }) => (
                  <FormItem>
                    <FieldLabel label="What happened" required />
                    <FormControl>
                      <RadioGroup
                        aria-label={t('What happened')}
                        className="gap-2.5"
                        value={field.value}
                        onValueChange={(next) => {
                          form.clearErrors();
                          field.onChange(next);
                        }}
                      >
                        <FramedChoice
                          value="new_configuration"
                          chosen={field.value}
                          title={t(WHAT_HAPPENED.new_configuration.label)}
                          text={t('The old set becomes the previous set.')}
                        />
                        <FramedChoice
                          value="id_correction"
                          chosen={field.value}
                          title={
                            isIncomplete(values)
                              ? t('The record is incomplete')
                              : t(WHAT_HAPPENED.id_correction.label)
                          }
                          text={
                            isIncomplete(values)
                              ? t('The missing ID is added to the record.')
                              : t('The record is corrected. The old ID stays in History.')
                          }
                        />
                      </RadioGroup>
                    </FormControl>
                  </FormItem>
                )}
              />
            )}
            {kind === 'new_configuration' && (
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
                        value={field.value}
                        onChange={field.onChange}
                        disabled={!options}
                        options={(options?.values.catalogSetLabels ?? []).map((value) => ({
                          value,
                          label: CATALOG_SET_LABELS[value],
                        }))}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {target.run ? <ReadInRun run={target.run} /> : <RunPicker disabled={busy} />}
            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FieldLabel label="Note" required />
                  <FormControl>
                    <Input
                      {...field}
                      autoComplete="off"
                      maxLength={options?.limits.catalog.maxReason}
                    />
                  </FormControl>
                  <FormDescription>
                    {t('Leads and managers of other projects can read this.')}
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            {waiting?.key === idsKey(values) && <WaitingNotice proposalId={waiting.id} />}
            {conflict && (
              <ChangedNotice
                details={conflict}
                newValues={fresh === undefined ? null : periodDifferences(base, fresh, t)}
                busy={busy}
                onApply={applyMine}
              />
            )}
            <ErrorAlert title={t('Could not send the request')} error={failure} />
            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={requestClose}>
                {t('Cancel')}
              </Button>
              <Button type="submit" loading={busy} disabled={!options || conflict !== null}>
                {t('Send for approval')}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

/** Somebody asked for the same already. */
function WaitingNotice({ proposalId }: { proposalId: number | undefined }) {
  const t = useT();
  return (
    <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
      <Clock />
      <AlertTitle>{t('A request with these IDs waits')}</AlertTitle>
      <AlertDescription>
        {t('Nothing was sent.')}
        {proposalId !== undefined && (
          <Link
            className="font-medium text-primary hover:underline"
            href={routes.catalogApprovals({ proposal: proposalId })}
          >
            {t('Open that request')}
          </Link>
        )}
      </AlertDescription>
    </Alert>
  );
}
