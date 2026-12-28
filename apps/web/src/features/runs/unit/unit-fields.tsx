'use client';

import type { EnvEntryDTO, RunUnitEnvEntry } from '@tmt/shared';
import { Info } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { ErrorAlert } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { Form } from '@/components/ui/form';
import { Label } from '@/components/ui/label';
import { IdFields } from '@/features/catalog/id-grid';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { SetChoice } from './set-choice';
import { UnitIdGrid } from './unit-id-grid';
import { changedRows, isTyping, NO_ANSWERS, readIds, recordedSet } from './unit-model';
import { NoIdsPill } from './unit-pill';
import {
  FittingSetQuestion,
  KindQuestion,
  UnitError,
  UnitLabelQuestion,
  UnitNote,
} from './unit-questions';
import type { UnitForm } from './use-unit-form';

function Field({
  name,
  label,
  required,
  children,
}: {
  name: string;
  label: string;
  required: boolean;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div data-unit-field={name} className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id} className="gap-1">
        {label}
        {required && (
          <span aria-hidden className="text-destructive">
            *
          </span>
        )}
      </Label>
      {children(id)}
    </div>
  );
}

/** Model, class and set of a unit, and the questions of its IDs. */
export function UnitFields({
  unit: { form, values, models, model, cls, record, resolution, errors, isLoading },
  layout,
  runId = null,
  environment,
  envEntries = [],
  hasTestDate,
}: {
  unit: UnitForm;
  /** `page`: picture 10 on the page of the run; `dialog`: the IDs in the grid of picture 3c. */
  layout: 'page' | 'dialog';
  runId?: number | null;
  /** The rows of the run, to say which of them a save changes. */
  environment: readonly EnvEntryDTO[];
  envEntries?: readonly RunUnitEnvEntry[];
  hasTestDate: boolean;
}) {
  const t = useT();
  const set = (patch: Partial<typeof values>) =>
    Object.entries(patch).forEach(([name, value]) =>
      form.setValue(name as keyof typeof values, value as string),
    );
  const chosenModel = models.data?.find((m) => String(m.id) === values.modelId);
  const modelOptions = (models.data ?? [])
    .filter((m) => m.retiredAt === null || String(m.id) === values.modelId)
    .map((m) => ({ value: String(m.id), label: m.code, content: <MonoId>{m.code}</MonoId> }));
  const classOptions = (chosenModel?.classes ?? [])
    .filter((c) => c.retiredAt === null || String(c.id) === values.classId)
    .map((c) => ({ value: String(c.id), label: String(c.size), hint: <MonoId>{c.code}</MonoId> }));

  const typing = record !== null && isTyping(values, record);
  const hasSets = (record?.sets.length ?? 0) > 0;
  const asked = resolution?.asked;
  const recorded = record && resolution ? recordedSet(record, resolution) : null;
  const different = asked?.kind?.places ?? [];
  const isSettled = resolution && !['ask', 'retired', 'set_differs'].includes(resolution.plan.step);
  const rows =
    cls && record && resolution && isSettled
      ? changedRows(
          environment,
          { envEntries },
          { classCode: cls.code, ...readIds(resolution, record) },
        )
      : [];

  return (
    <Form {...form}>
      <div className="flex min-w-0 flex-col gap-4">
        <div
          className={cn(
            'grid items-start gap-4',
            layout === 'page'
              ? 'md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.6fr)_minmax(0,2fr)]'
              : 'sm:grid-cols-2',
          )}
        >
          <Field name="modelId" label={t('Model')} required={layout === 'page'}>
            {(id) => (
              <ComboboxSelect
                id={id}
                options={modelOptions}
                value={values.modelId}
                clearLabel={layout === 'dialog' ? t('No unit') : undefined}
                placeholder={layout === 'dialog' ? t('No unit') : t('Choose a model')}
                searchPlaceholder={t('Search model…')}
                emptyText={t('No model found')}
                disabled={!models.data}
                onChange={(modelId) => set({ ...NO_ANSWERS, modelId, classId: null, choice: null })}
              />
            )}
          </Field>
          <Field name="classId" label={t('Class')} required>
            {(id) => (
              <>
                <ComboboxSelect
                  id={id}
                  searchable={false}
                  options={classOptions}
                  value={values.classId}
                  aria-required
                  aria-invalid={errors.classId !== undefined}
                  placeholder={values.modelId ? t('Choose|class') : t('Choose the model first')}
                  disabled={!chosenModel}
                  onChange={(classId) => set({ ...NO_ANSWERS, classId, choice: null })}
                />
                <UnitError message={errors.classId} />
              </>
            )}
          </Field>
          {(!cls || hasSets) && (
            <div className={cn('min-w-0', layout === 'dialog' && 'sm:col-span-2')}>
              <Field name="choice" label={t('SW/EEPROM set')} required>
                {(id) => (
                  <>
                    <p
                      id={`${id}-hint`}
                      className="order-last flex items-center gap-1.5 text-[13px] text-muted-foreground"
                    >
                      <Info aria-hidden className="size-3.5 flex-none" />
                      {t('Read the IDs from the unit first, then choose the set that matches.')}
                    </p>
                    <SetChoice
                      id={id}
                      describedBy={`${id}-hint`}
                      cls={cls}
                      value={values.choice}
                      invalid={errors.choice !== undefined}
                      onChange={(choice) => set({ ...NO_ANSWERS, choice })}
                    />
                    <UnitError message={errors.choice} />
                  </>
                )}
              </Field>
            </div>
          )}
        </div>
        <ErrorAlert
          title={t('Could not load the AC models')}
          error={models.error ?? model.error}
          onRetry={() => {
            void models.refetch();
            if (values.modelId) void model.refetch();
          }}
        />
        {isLoading && (
          <p role="status" className="text-sm text-muted-foreground">
            {t('Loading…')}
          </p>
        )}
        {cls && !hasSets && (
          <div className="flex flex-col items-start gap-1.5 text-sm">
            <NoIdsPill />
            <p>
              {t('Type the four IDs read from the unit: SW and EEPROM, indoor and outdoor.')}{' '}
              {t('They become the first set after approval.')}
            </p>
          </div>
        )}
        {cls && typing && (
          <>
            {layout === 'page' ? (
              <UnitIdGrid recorded={recorded} different={different} />
            ) : (
              <IdFields
                label={t('Read from this unit')}
                changed={different}
                recorded={recorded ?? undefined}
              />
            )}
            <p className="-mt-1 text-[13px] text-muted-foreground">
              {t('Leave an ID empty when it was not read.')}
            </p>
          </>
        )}
        {cls && asked?.set && (
          <FittingSetQuestion
            cls={cls}
            details={asked.set}
            value={values.fittingSetId}
            error={errors.set}
            onChange={(fittingSetId) => set({ fittingSetId })}
          />
        )}
        {cls && asked?.kind && resolution && (
          <KindQuestion
            cls={cls}
            runId={runId}
            hasTestDate={hasTestDate}
            details={asked.kind}
            read={resolution.input}
            value={values.kind}
            error={errors.kind}
            onChange={(kind) => {
              if (kind !== 'typed_wrong') return set({ kind });
              set({ kind: '' });
              form.setFocus(different[0]!, { shouldSelect: true });
            }}
          />
        )}
        {asked?.label && (
          <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
            <UnitLabelQuestion
              value={asked.label === 'new' ? values.newLabel : values.testedLabel}
              error={errors.label}
              onChange={(label) =>
                set(asked.label === 'new' ? { newLabel: label } : { testedLabel: label })
              }
            />
            {asked.label === 'new' && resolution?.plan.step !== 'join' && (
              <UnitNote
                className="flex-[1_1_18rem]"
                value={values.note}
                onChange={(note) => set({ note })}
              />
            )}
          </div>
        )}
        {asked?.label === 'tested' && (
          <p className="-mt-2 text-[13px] text-muted-foreground">
            {t('The set is Final now. Say what this unit was when it was tested.')}
          </p>
        )}
        {resolution?.plan.step === 'join' && (
          <p role="status" className="text-sm">
            {t('A request with these IDs waits')}. {t('This run joins it.')}
          </p>
        )}
        <UnitError message={errors.retired} />
        <ChangedRows rows={rows} />
      </div>
    </Form>
  );
}

/** "Environment rows that change: SW ID: SW-4120", so that nobody is surprised by the report. */
export function ChangedRows({ rows }: { rows: readonly EnvEntryDTO[] }) {
  const t = useT();
  if (rows.length === 0) return null;
  return (
    <p className="text-[13px] text-muted-foreground">
      {t('Environment rows that change when you save')}:{' '}
      {rows.map(({ label, value }) => `${label}: ${value || t('empty|value')}`).join(', ')}
    </p>
  );
}
