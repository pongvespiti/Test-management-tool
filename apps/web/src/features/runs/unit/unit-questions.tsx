'use client';

import type {
  CatalogClassDTO,
  CatalogIdPlace,
  CatalogIds,
  CatalogSetLabel,
  RunUnitAnswerDetails,
} from '@tmt/shared';
import { RUN_UNIT_NAMED_RUNS } from '@tmt/shared';
import { useId, type ReactNode } from 'react';
import { SegmentedControl } from '@/components/common/list-controls';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup } from '@/components/ui/radio-group';
import { FramedChoice } from '@/features/catalog/framed-choice';
import { WHAT_HAPPENED } from '@/features/catalog/approvals/approval-effect';
import { RunNames, runNamesText } from '@/features/catalog/run-names';
import { placesText } from '@/features/catalog/set-text';
import { SetLabelPill } from '@/features/catalog/set-label-pill';
import { useT, type TFunction } from '@/lib/i18n';
import { CATALOG_SET_LABELS } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { useCatalogSet } from '@/services/catalog';
import { useOptions } from '@/services/options';
import { fittingSets, IdsLine } from './set-choice';
import type { UnitFormValues } from './unit-model';

/** The message of a question without an answer; `field` is where the focus goes. */
export function UnitError({ message }: { message: string | undefined }) {
  const t = useT();
  return message ? (
    <p role="alert" className="text-xs text-destructive">
      {t(message)}
    </p>
  ) : null;
}

function Question({
  field,
  title,
  error,
  children,
}: {
  field: 'set' | 'kind' | 'label';
  title: string;
  error: string | undefined;
  children: (titleId: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div data-unit-field={field} className="flex min-w-0 flex-col gap-2">
      <p id={id} className="text-sm font-medium">
        {title}
      </p>
      {children(id)}
      <UnitError message={error} />
    </div>
  );
}

/** Some IDs were not read: which set do the others stand for? */
export function FittingSetQuestion({
  cls,
  details,
  value,
  error,
  onChange,
}: {
  cls: CatalogClassDTO;
  details: RunUnitAnswerDetails;
  value: string | null;
  error: string | undefined;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const { places, sets } = details;
  const known = fittingSets(cls, new Set(sets.map((set) => set.id)), t);
  const names = placesText(places, t);
  const notRead =
    places.length === 1
      ? t('{places} was not read.', { places: names })
      : t('{places} were not read.', { places: names });
  return (
    <Question
      field="set"
      error={error}
      title={`${notRead} ${t('Choose the set that fits, or type what is missing.')}`}
    >
      {(titleId) => (
        <RadioGroup
          aria-labelledby={titleId}
          className="grid gap-2.5 lg:grid-cols-2"
          value={value ?? ''}
          onValueChange={onChange}
        >
          {known.map(({ set, title, when }) => (
            <FramedChoice
              key={set.id}
              value={String(set.id)}
              chosen={value}
              text={when || null}
              title={
                <span className="flex flex-col gap-1.5">
                  <span className="flex flex-wrap items-center gap-2">
                    {title} <SetLabelPill label={set.label} />
                  </span>
                  <span className="font-normal">
                    <IdsLine set={set} />
                  </span>
                </span>
              }
            />
          ))}
        </RadioGroup>
      )}
    </Question>
  );
}

/** "EE-2214 to EE-2241", for every place that differs. */
const changesText = (
  places: readonly CatalogIdPlace[],
  recorded: CatalogIds,
  read: CatalogIds,
  t: TFunction,
) =>
  places
    .map((place) =>
      recorded[place]
        ? t('{before} to {after}|ID', { before: recorded[place], after: read[place] })
        : read[place],
    )
    .join(', ');

/** The IDs are not those of a set (picture 10): what happened? */
export function KindQuestion({
  cls,
  runId,
  hasTestDate,
  details,
  read,
  value,
  error,
  onChange,
}: {
  cls: CatalogClassDTO;
  /** Null = a new run. */
  runId: number | null;
  hasTestDate: boolean;
  details: RunUnitAnswerDetails;
  read: CatalogIds;
  value: UnitFormValues['kind'];
  error: string | undefined;
  onChange: (value: UnitFormValues['kind'] | 'typed_wrong') => void;
}) {
  const t = useT();
  const { places, incomplete } = details;
  const recorded = details.recorded!;
  const set = useCatalogSet(recorded.id);
  const others = (set.data?.runs ?? []).filter(
    (run) => run.classId === cls.id && run.evidenceNo !== `E-${runId}`,
  );
  const names = placesText(places, t);
  const isOne = places.length === 1;
  const title = incomplete
    ? t('The record has no {places}. What happened?', { places: names })
    : isOne
      ? t('{places} is different. What happened?', { places: names })
      : t('{places} are different. What happened?', { places: names });
  const changes = changesText(places, recorded, read, t);
  const correction = incomplete
    ? t('Asks to add {ids}.', { ids: changes })
    : t('Asks to correct {changes}.', { changes });
  const touches =
    others.length > 0 ? ` ${t('Also touches {runs}.', { runs: runNamesText(others, t) })}` : '';
  const start = hasTestDate
    ? t('After approval {code} has this set from the test date.', { code: cls.code })
    : t('After approval {code} has this set from the day you save it.', { code: cls.code });
  return (
    <Question field="kind" title={title} error={error}>
      {(titleId) => (
        <RadioGroup
          aria-labelledby={titleId}
          className="grid items-start gap-3 lg:grid-cols-3"
          value={value}
          onValueChange={(next) => onChange(next as Parameters<typeof onChange>[0])}
        >
          <FramedChoice
            value="new_configuration"
            chosen={value || null}
            title={t(WHAT_HAPPENED.new_configuration.label)}
            text={`${start} ${t('The recorded set becomes the previous one.')}`}
          />
          <FramedChoice
            value="id_correction"
            chosen={value || null}
            title={
              incomplete ? t('The record is incomplete') : t(WHAT_HAPPENED.id_correction.label)
            }
            text={`${correction}${touches}`}
          >
            {others.length > RUN_UNIT_NAMED_RUNS && (
              <p className="text-[13px] text-muted-foreground">
                {t('Runs')}: <RunNames runs={others} />
              </p>
            )}
          </FramedChoice>
          <FramedChoice
            value="typed_wrong"
            chosen={value || null}
            title={t('I typed it wrong')}
            text={t('Back to the field. Nothing is sent.')}
          />
        </RadioGroup>
      )}
    </Question>
  );
}

/** "This unit is Develop or Final"; nothing is chosen for the tester. */
export function UnitLabelQuestion({
  value,
  error,
  onChange,
  disabled = false,
}: {
  value: CatalogSetLabel | '';
  error?: string;
  onChange: (value: CatalogSetLabel) => void;
  disabled?: boolean;
}) {
  const t = useT();
  const labels = useOptions().data?.values.catalogSetLabels;
  return (
    <Question field="label" title={t('This unit is')} error={error}>
      {(titleId) => (
        <SegmentedControl
          aria-labelledby={titleId}
          size="default"
          className="w-fit"
          value={value}
          onChange={(next) => next !== '' && onChange(next)}
          disabled={!labels || disabled}
          options={(labels ?? []).map((label) => ({
            value: label,
            label: CATALOG_SET_LABELS[label],
          }))}
        />
      )}
    </Question>
  );
}

/** For the lead or manager who checks the reading. */
export function UnitNote({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  const t = useT();
  const id = useId();
  const maxReason = useOptions().data?.limits.catalog.maxReason;
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <Label htmlFor={id} className="gap-1">
        {t('Note')}
        <span className="font-normal text-muted-foreground">{t('(optional)')}</span>
      </Label>
      <Input
        id={id}
        autoComplete="off"
        aria-describedby={`${id}-hint`}
        maxLength={maxReason}
        value={value}
        onChange={(e) => onChange(e.currentTarget.value)}
      />
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {t('Leads and managers of other projects can read this.')}
      </p>
    </div>
  );
}
