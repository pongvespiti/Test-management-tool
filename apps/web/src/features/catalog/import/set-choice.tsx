'use client';

import type {
  CatalogImportClassDTO,
  CatalogImportIdAction,
  CatalogSetLabel,
  CatalogWorkbookIdPlace,
} from '@tmt/shared';
import { useId, useState, type ReactNode } from 'react';
import { DateInput } from '@/components/common/date-input';
import { MonoId } from '@/components/common/mono-id';
import { RichText } from '@/components/common/rich-text';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useOptions } from '@/services/options';
import { ReplacedIds } from '../id-grid';
import { todayHere } from '../set-form-model';
import { PLACE_NAMES } from '../set-text';
import type { IdsAnswer } from './import-answers';
import { SetLabelChoice } from './set-label-choice';

/** Who recorded the ID that is there, and what the file has. */
function DifferenceLine({
  cls,
  place,
}: {
  cls: CatalogImportClassDTO;
  place: CatalogWorkbookIdPlace;
}) {
  const t = useT();
  const { current } = cls;
  const old = current?.set[place] ?? '';
  const values = {
    code: <MonoId className="font-semibold">{cls.code}</MonoId>,
    place: t(PLACE_NAMES[place]),
    name: current?.recordedBy?.displayName ?? t('Unknown'),
    date: current && formatDate(current.recordedAt),
    old: <MonoId>{old}</MonoId>,
    id: <MonoId>{cls.newSet?.ids[place]}</MonoId>,
  };
  return (
    <p className="text-sm">
      <RichText
        text={
          old === ''
            ? '{code} {place}: not recorded. The file has {id}.'
            : current?.source === 'workbook'
              ? '{code} {place}: {old} came from an Excel file on {date}. The file has {id}.'
              : '{code} {place}: {name} typed {old} on {date}. The file has {id}.'
        }
        values={values}
      />
    </p>
  );
}

const mono = (ids: readonly string[]) => (
  <MonoId className="font-semibold">{ids.join(', ')}</MonoId>
);

/** What happens with the set of a class that has other IDs than the file (picture 11). */
export function SetChoice({
  cls,
  answer,
  label,
  problem,
  onChange,
}: {
  cls: CatalogImportClassDTO;
  answer: IdsAnswer;
  label: { label: CatalogSetLabel; fixed: boolean };
  /** Why the answer is not possible. */
  problem: string | null;
  onChange: (next: IdsAnswer) => void;
}) {
  const t = useT();
  const now = cls.current?.set ?? null;
  const oldIds = cls.changed.map((place) => now?.[place] ?? '').filter((id) => id !== '');
  const newIds = cls.changed.map((place) => cls.newSet?.ids[place] ?? '');
  return (
    <div className="flex flex-col gap-2.5">
      {cls.changed.map((place) => (
        <DifferenceLine key={place} cls={cls} place={place} />
      ))}
      <RadioGroup
        aria-label={t('What to do with the IDs of {code}', { code: cls.code })}
        className="gap-2.5"
        value={answer.action ?? ''}
        onValueChange={(action) => onChange({ ...answer, action: action as CatalogImportIdAction })}
      >
        {cls.actions.includes('keep') && (
          <Choice
            value="keep"
            chosen={answer.action}
            title={
              oldIds.length > 0 ? (
                <RichText text="Keep {ids}" values={{ ids: mono(oldIds) }} />
              ) : (
                t('Keep it as it is')
              )
            }
            text={t('Nothing changes. You are not asked again for the same file value.')}
          />
        )}
        {cls.actions.includes('new_set') && (
          <Choice
            value="new_set"
            chosen={answer.action}
            title={<RichText text="{ids} is a new set" values={{ ids: mono(newIds) }} />}
            // The fields say the same once it is chosen.
            text={
              answer.action === 'new_set'
                ? null
                : t('For units that now have other IDs. Asks for the start date.')
            }
            aside={
              <span className="flex items-center gap-2 text-sm">
                <span aria-hidden>{t('Label')}</span>
                <SetLabelChoice
                  name={t('Label: {code}', { code: cls.code })}
                  value={label.label}
                  fixed={label.fixed}
                  onChange={(next) => onChange({ ...answer, label: next })}
                />
              </span>
            }
          >
            <NewSetFields cls={cls} answer={answer} onChange={onChange} />
          </Choice>
        )}
        {cls.actions.includes('correct') && (
          <Choice
            value="correct"
            chosen={answer.action}
            title={<RichText text="{ids} corrects a wrong ID" values={{ ids: mono(newIds) }} />}
            text={correctionText(cls, t)}
          >
            <ReasonField answer={answer} onChange={onChange} />
          </Choice>
        )}
      </RadioGroup>
      {problem && (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
    </div>
  );
}

function correctionText(cls: CatalogImportClassDTO, t: ReturnType<typeof useT>): string {
  const others = cls.correction?.otherClassCodes ?? [];
  return others.length === 0
    ? t('Asks for a reason. The outdoor IDs stay. No other class uses this set.')
    : t('Asks for a reason. The outdoor IDs stay. {codes} keep the set as it is.', {
        codes: others.join(', '),
      });
}

/** One framed radio button; its fields open below it when it is chosen. */
function Choice({
  value,
  chosen,
  title,
  text,
  aside,
  children,
}: {
  value: CatalogImportIdAction;
  chosen: IdsAnswer['action'];
  title: ReactNode;
  text: string | null;
  /** Beside the title, once it is chosen. */
  aside?: ReactNode;
  children?: ReactNode;
}) {
  const id = useId();
  const on = chosen === value;
  return (
    <div
      className={cn(
        'rounded-lg border px-4 py-3',
        on && 'border-primary bg-accent/40 ring-1 ring-primary',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Label htmlFor={id} className="flex cursor-pointer items-start gap-3 font-normal">
          <RadioGroupItem
            id={id}
            value={value}
            className="mt-0.5"
            aria-describedby={text === null ? undefined : `${id}-text`}
          />
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-sm leading-5 font-semibold">{title}</span>
            {text !== null && (
              <span id={`${id}-text`} className="text-[13px] leading-5 text-muted-foreground">
                {text}
              </span>
            )}
          </span>
        </Label>
        {on && aside}
      </div>
      {on && children && <div className="mt-3 pl-7">{children}</div>}
    </div>
  );
}

function RequiredLabel({ htmlFor, children }: { htmlFor: string; children: string }) {
  return (
    <Label htmlFor={htmlFor}>
      {children}
      <span aria-hidden className="text-destructive">
        *
      </span>
    </Label>
  );
}

function NewSetFields({
  cls,
  answer,
  onChange,
}: {
  cls: CatalogImportClassDTO;
  answer: IdsAnswer;
  onChange: (next: IdsAnswer) => void;
}) {
  const t = useT();
  const id = useId();
  const minStart = useOptions().data?.limits.catalog.minStartDate;
  const [today] = useState(todayHere);
  const { earliestStart = null, latestStart = null } = cls.start ?? {};
  const now = cls.current?.set ?? null;
  const outdoor = now ? [now.swOutdoor, now.eepromOutdoor].filter((x) => x !== '') : [];
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start gap-x-8 gap-y-3">
        <div className="flex flex-col gap-1.5">
          <RequiredLabel htmlFor={id}>{t('Starts on')}</RequiredLabel>
          <DateInput
            id={id}
            className="w-44"
            value={answer.validFrom}
            clearable={false}
            // The server allows the latest day anywhere on earth; here it is the day it is here.
            min={earliestStart ?? minStart}
            max={latestStart && latestStart < today ? latestStart : today}
            onChange={(validFrom) => onChange({ ...answer, validFrom })}
          />
        </div>
        {cls.newSet && (
          <div className="min-w-0 grow basis-[340px]">
            <ReplacedIds label={t('New set')} before={now} after={cls.newSet.ids} />
          </div>
        )}
      </div>
      <p className="text-[13px] text-muted-foreground">
        {outdoor.length > 0
          ? t(
              'The file has only indoor IDs. Outdoor {ids} stay with the previous set and are not carried over.',
              { ids: outdoor.join(', ') },
            )
          : t('The file has only indoor IDs.')}
      </p>
    </div>
  );
}

function ReasonField({
  answer,
  onChange,
}: {
  answer: IdsAnswer;
  onChange: (next: IdsAnswer) => void;
}) {
  const t = useT();
  const id = useId();
  const maxLength = useOptions().data?.limits.catalog.maxReason;
  return (
    <div className="flex flex-col gap-1.5">
      <RequiredLabel htmlFor={id}>{t('Reason')}</RequiredLabel>
      <Input
        id={id}
        required
        maxLength={maxLength}
        value={answer.reason}
        onChange={(e) => onChange({ ...answer, reason: e.target.value })}
      />
    </div>
  );
}
