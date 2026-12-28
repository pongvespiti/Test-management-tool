'use client';

import { changedIds, type CatalogProposalKind } from '@tmt/shared';
import { Check } from 'lucide-react';
import { useId, useState } from 'react';
import { ErrorAlert } from '@/components/common/error-alert';
import { FieldLabel } from '@/components/common/field-label';
import { SegmentedControl } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';
import { CATALOG_SET_LABELS } from '@/lib/labels';
import { useOptions } from '@/services/options';
import { ChangedNotice } from '../changed-notice';
import { IdFields } from '../id-grid';
import { OtherClassesField } from '../other-classes-field';
import { periodDifferences } from '../set-differences';
import { todayHere, typedIds } from '../set-form-model';
import { StartField } from '../start-field';
import { chosenAnswerText, WHAT_HAPPENED } from './approval-effect';
import { earliestStartOf, needsReason } from './decision-model';
import { CompletedPlanNotice } from './run-lines';
import type { Decision } from './use-decision';

/** In the order of the pictures; the server says which of them there are. */
const ANSWERS = Object.keys(WHAT_HAPPENED) as CatalogProposalKind[];

/** "Your decision" of picture 9, with the fields of "Edit before approving". */
export function DecisionForm({ decision }: { decision: Decision }) {
  const t = useT();
  const id = useId();
  const options = useOptions().data;
  const { form, seen, kind, conflict, editing, busy } = decision;
  const currentOf = (record: typeof seen) => record.periods.find((p) => p.validTo === null) ?? null;
  const required = needsReason(seen, kind);

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex min-w-0 flex-col gap-4"
        onSubmit={(e) => {
          // Enter in a field decides nothing: two buttons could be meant.
          e.preventDefault();
        }}
      >
        <h3 className="text-sm font-semibold">{t('Your decision')}</h3>
        {conflict && (
          <ChangedNotice
            details={conflict.details}
            newValues={periodDifferences(currentOf(conflict.before), currentOf(seen), t)}
          />
        )}
        {seen.wrongSet && (
          <div className="flex flex-col gap-1.5">
            <span id={`${id}-what`} className="text-sm font-medium">
              {t('What happened')}
            </span>
            <SegmentedControl<CatalogProposalKind>
              aria-labelledby={`${id}-what`}
              className="h-auto w-fit max-w-full items-stretch *:h-auto *:min-h-8 *:flex-initial *:py-1 *:whitespace-normal"
              value={kind}
              disabled={!options || busy}
              onChange={decision.chooseKind}
              options={ANSWERS.filter((value) =>
                options?.values.catalogProposalKinds.includes(value),
              ).map((value) => ({ value, label: WHAT_HAPPENED[value].label }))}
            />
            <p className="text-[13px] text-muted-foreground [overflow-wrap:anywhere]">
              {chosenAnswerText(seen, kind, decision.values.start, t)}
            </p>
          </div>
        )}
        {editing && <EditFields decision={decision} />}
        {/* Always in sight: "If you approve" speaks of these ticks. */}
        {kind === 'id_correction' && seen.otherClasses.length > 0 && (
          <OtherClassesField
            code={seen.class.code}
            others={seen.otherClasses}
            help={t(
              'Tick a class only when its IDs were recorded wrong too. The others keep the record.',
            )}
          />
        )}
        <FormField
          control={form.control}
          name="reason"
          render={({ field }) => (
            <FormItem>
              {required ? (
                <FieldLabel label="Reason" required />
              ) : (
                <FormLabel className="gap-1">
                  {t('Reason')}
                  <span className="font-normal text-muted-foreground">
                    {t('(required when you reject)')}
                  </span>
                </FormLabel>
              )}
              <FormControl>
                <Input
                  {...field}
                  onChange={(e) => {
                    form.clearErrors('reason');
                    field.onChange(e);
                  }}
                  autoComplete="off"
                  required={required}
                  maxLength={options?.limits.catalog.maxReason}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <ErrorAlert
          title={t('Could not check the IDs')}
          error={decision.lookupError}
          onRetry={decision.retryLookup}
        />
        <ErrorAlert title={t('Could not save the decision')} error={decision.failure} />
        <CompletedPlanNotice runs={seen.runs} canApprove />
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            aria-expanded={editing}
            disabled={busy}
            onClick={() => decision.setEditing((on) => !on)}
          >
            {editing ? t('Hide the fields') : t('Edit before approving…')}
          </Button>
          <Button
            type="button"
            variant="outline"
            loading={decision.rejecting}
            disabled={busy || !options}
            onClick={() => void decision.onReject()}
          >
            {t('Reject')}
          </Button>
          <Button
            type="button"
            loading={decision.approving}
            disabled={!decision.canApprove || !options}
            onClick={() => void decision.onApprove()}
          >
            {!decision.approving && <Check />} {t('Approve')}
          </Button>
        </div>
      </form>
    </Form>
  );
}

/** IDs, start and label of a new set, or the other classes of a correction. */
function EditFields({ decision }: { decision: Decision }) {
  const t = useT();
  const [today] = useState(todayHere);
  const options = useOptions().data;
  const { form, seen, kind, values } = decision;
  const isCorrection = kind === 'id_correction';
  const current = seen.periods.find((p) => p.validTo === null) ?? null;
  const title = isCorrection ? t('The right IDs') : t('New set');
  return (
    <div className="flex flex-col gap-4 rounded-lg border bg-secondary/40 p-3.5">
      <section className="flex flex-col gap-1.5">
        <h4 className="text-sm font-medium">{title}</h4>
        <IdFields
          label={title}
          changed={seen.wrongSet ? changedIds(seen.wrongSet, typedIds(values)) : []}
        />
      </section>
      {!isCorrection && options && (
        <StartField
          label="Start date"
          range={{ min: earliestStartOf(seen) ?? options.limits.catalog.minStartDate, max: today }}
          allowUnknown={current === null}
        />
      )}
      {!isCorrection && !decision.hasLabel && (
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
    </div>
  );
}
