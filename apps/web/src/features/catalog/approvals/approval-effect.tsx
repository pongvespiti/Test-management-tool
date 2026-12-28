'use client';

import type { CatalogProposalDetailDTO, CatalogProposalKind, ProposalEffect } from '@tmt/shared';
import { CalendarClock, Cpu, Layers, Tag, TriangleAlert, type LucideIcon } from 'lucide-react';
import { formatDate } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { CATALOG_SET_LABELS } from '@/lib/labels';
import { typedIds } from '../set-form-model';
import { idsThatDiffer } from './decision-model';

/** The two answers to "What happened". */
export const WHAT_HAPPENED: Record<CatalogProposalKind, { label: string }> = {
  new_configuration: { label: 'This unit has a new set' },
  id_correction: { label: 'The recorded ID is wrong' },
};

interface Line {
  icon: LucideIcon;
  text: string;
  warning?: boolean;
}

const codesOf = (classes: readonly { code: string }[]) => classes.map((c) => c.code).join(', ');

function recordLines(
  effect: Extract<ProposalEffect, { step: 'record' }>,
  { seen, tooEarly }: { seen: CatalogProposalDetailDTO; tooEarly: string | null },
  t: TFunction,
): Line[] {
  const { validFrom, previous, replaced, readBefore } = effect;
  const lines: Line[] = [];
  if (readBefore)
    lines.push({
      icon: TriangleAlert,
      warning: true,
      text: `${t('This unit was read before the recorded set started ({date}).', {
        date: formatDate(readBefore),
      })} ${t('If you approve it with a later start, its set becomes the current one.')}`,
    });
  if (tooEarly) {
    lines.push({
      icon: TriangleAlert,
      warning: true,
      text: t(
        'The start {start} is before the start of the recorded set ({date}), so it cannot be approved like this. Choose a later start under Edit before approving, or reject the request.',
        { start: formatDate(validFrom), date: formatDate(tooEarly) },
      ),
    });
    return lines;
  }
  lines.push({
    icon: Cpu,
    text:
      validFrom === null
        ? t('{code} gets this set. Its start is not known.', { code: seen.class.code })
        : t('{code} uses the new set from {date}.', {
            code: seen.class.code,
            date: formatDate(validFrom),
          }),
  });
  if (previous)
    lines.push({
      icon: Layers,
      text: t('The set recorded now ends on that day and becomes the previous set.'),
    });
  else if (replaced) {
    const ids = typedIds(replaced);
    lines.push({
      icon: Layers,
      text: t('{id} was recorded for the same day and is replaced.', {
        id: Object.values(ids).find((id) => id !== '') ?? '',
      }),
    });
  } else
    lines.push({
      icon: Layers,
      text: t('It is the first set of {code}.', { code: seen.class.code }),
    });
  return lines;
}

function correctLines(
  { corrected, kept }: Extract<ProposalEffect, { step: 'correct' }>,
  code: string,
  t: TFunction,
): Line[] {
  const all = codesOf([{ code }, ...corrected]);
  const stays = t('The old ID stays in History.');
  const lines: Line[] = [
    {
      icon: Cpu,
      text:
        corrected.length + kept.length === 0
          ? `${t('The record is corrected. Only {code} uses it.', { code })} ${stays}`
          : `${t('The record of {codes} is corrected.', { codes: all })} ${stays}`,
    },
  ];
  if (kept.length > 0)
    lines.push({
      icon: Layers,
      text: t(
        kept.length === 1
          ? '{codes} has the same record and keeps it, unless you tick it.'
          : '{codes} have the same record and keep it, unless you tick them.',
        { codes: codesOf(kept) },
      ),
    });
  return lines;
}

/** Everything the approval would do, in the words of the page. */
export function effectLines(
  effect: ProposalEffect,
  context: { seen: CatalogProposalDetailDTO; tooEarly: string | null; isRetired: boolean },
  t: TFunction,
): Line[] {
  const { seen, isRetired } = context;
  if (effect.step === 'refused')
    return [
      {
        icon: TriangleAlert,
        warning: true,
        text:
          effect.problem === 'no_set'
            ? t('The class has no set to correct.')
            : t('The class does not use the wrong set any more.'),
      },
    ];
  if (isRetired)
    return [
      {
        icon: TriangleAlert,
        warning: true,
        text: t(
          '{code} or its model is retired, so it gets no new set. Restore it first, or reject the request.',
          { code: seen.class.code },
        ),
      },
    ];
  if (effect.step === 'nothing')
    return [
      { icon: Cpu, text: `${t('The class has this set already.')} ${t('Nothing changes.')}` },
    ];
  const lines =
    effect.step === 'record'
      ? recordLines(effect, context, t)
      : correctLines(effect, seen.class.code, t);
  const label = CATALOG_SET_LABELS[effect.label];
  if (effect.labelStays) lines.push({ icon: Tag, text: t('The set stays {label}.', { label }) });
  else if (effect.step === 'record' && !context.tooEarly)
    lines.push({ icon: Tag, text: t('Its label is {label}.', { label }) });
  return lines;
}

/** "If you approve": only what is true with the values of the form. */
export function ApprovalEffect({
  effect,
  seen,
  tooEarly,
  isRetired,
}: {
  effect: ProposalEffect;
  seen: CatalogProposalDetailDTO;
  tooEarly: string | null;
  isRetired: boolean;
}) {
  const t = useT();
  return (
    <ul className="flex flex-col gap-2.5 text-sm" aria-live="polite">
      {effectLines(effect, { seen, tooEarly, isRetired }, t).map(
        ({ icon: Icon, text, warning }) => (
          <li key={text} className="flex items-start gap-2.5">
            <Icon
              aria-hidden
              className={`mt-0.5 size-4 flex-none ${warning ? 'text-warning' : 'text-muted-foreground'}`}
            />
            <span className="min-w-0 [overflow-wrap:anywhere]">{text}</span>
          </li>
        ),
      )}
    </ul>
  );
}

/** Who chose the answer to "What happened", and what the other one would do (picture 9). */
export function chosenAnswerText(
  seen: CatalogProposalDetailDTO,
  kind: CatalogProposalKind,
  start: string | null,
  t: TFunction,
): string {
  const { code } = seen.class;
  if (kind !== seen.kind)
    return t('The tester chose “{answer}”.', { answer: t(WHAT_HAPPENED[seen.kind].label) });
  if (kind === 'new_configuration')
    return t(
      'The tester chose this. Change it if the record of {code} is wrong: it is then corrected and no new set starts.',
      { code },
    );
  const { before, after } = seen.wrongSet
    ? idsThatDiffer(seen.wrongSet, seen.ids)
    : { before: '', after: '' };
  const date = formatDate(start);
  return before && after
    ? t(
        'The tester chose this. Change it if the set of {code} really changed: {after} then starts on {date} and {before} stays as the previous set.',
        { code, after, before, date },
      )
    : t(
        'The tester chose this. Change it if the set of {code} really changed: the new set then starts on {date}.',
        { code, date },
      );
}
