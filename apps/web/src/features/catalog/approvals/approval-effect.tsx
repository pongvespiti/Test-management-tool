'use client';

import {
  CATALOG_ID_PLACES,
  changedIds,
  proposalIds,
  type CatalogIds,
  type CatalogProposalDetailDTO,
  type CatalogProposalKind,
  type CatalogRunRefDTO,
  type ProposalEffect,
} from '@tmt/shared';
import {
  CirclePlay,
  Cpu,
  Layers,
  PencilLine,
  Tag,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import { RichText } from '@/components/common/rich-text';
import { formatDate } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { CATALOG_SET_LABELS } from '@/lib/labels';
import { RunNames, runNamesText } from '../run-names';
import { idsKey, typedIds } from '../set-form-model';
import { PLACE_NAMES } from '../set-text';
import { idsThatDiffer } from './decision-model';
import { newestFirst } from './run-lines';

/** The two answers to "What happened". */
export const WHAT_HAPPENED: Record<CatalogProposalKind, { label: string }> = {
  new_configuration: { label: 'This unit has a new set' },
  id_correction: { label: 'The recorded ID is wrong' },
};

interface Line {
  icon: LucideIcon;
  text: string;
  warning?: boolean;
  /** The same text with its long list of runs to open: English, with `{runs}`. */
  rich?: { text: string; runs: readonly CatalogRunRefDTO[]; ids?: string };
}

/** A sentence about runs; `one` and `many` are English and name them as `{runs}`. */
function runsLine(
  runs: readonly CatalogRunRefDTO[],
  { one, many, ids }: { one: string; many: string; ids?: string },
  t: TFunction,
): Line[] {
  if (runs.length === 0) return [];
  const text = runs.length === 1 ? one : many;
  return [
    {
      icon: CirclePlay,
      text: t(text, { runs: runNamesText(runs, t), ids: ids ?? '' }),
      rich: { text, runs, ids },
    },
  ];
}

/** The runs whose reading belongs to the request. */
const linkedRunsLine = ({ seen }: EffectContext, t: TFunction): Line[] =>
  runsLine(
    newestFirst(seen.runs),
    {
      one: '{runs} is linked to this set and keeps the IDs as read.',
      many: '{runs} are linked to this set and keep the IDs as read.',
    },
    t,
  );

/** The runs of the wrong set: those that go with the correction, and those that stay. */
function correctedRunsLines(
  { wrong, movedRuns, keptRuns }: Extract<ProposalEffect, { step: 'correct' }>,
  ids: CatalogIds,
  t: TFunction,
): Line[] {
  const { before } = idsThatDiffer(wrong, ids);
  return [
    ...runsLine(
      movedRuns,
      before
        ? {
            one: '{runs} keeps {ids} as recorded in the run and shows this correction beside it.',
            many: '{runs} keep {ids} as recorded in the run and show this correction beside it.',
            ids: before,
          }
        : {
            one: '{runs} is linked to the right set and keeps the IDs as read.',
            many: '{runs} are linked to the right set and keep the IDs as read.',
          },
      t,
    ),
    ...runsLine(
      keptRuns,
      {
        one: '{runs} stays linked to the recorded set.',
        many: '{runs} stay linked to the recorded set.',
      },
      t,
    ),
  ];
}

const codesOf = (classes: readonly { code: string }[]) => classes.map((c) => c.code).join(', ');

/** What the effect is worked out from. */
interface EffectContext {
  seen: CatalogProposalDetailDTO;
  /** The IDs that would be saved. */
  ids: CatalogIds;
  isRetired: boolean;
}

/** The IDs of a new set, when they are not those of the request beside it. */
function editedSetLine({ seen, ids }: EffectContext, t: TFunction): Line[] {
  if (idsKey(ids) === idsKey(proposalIds(seen, 'new_configuration', null))) return [];
  const list = CATALOG_ID_PLACES.filter((place) => ids[place] !== '').map(
    (place) => `${t(PLACE_NAMES[place])} ${ids[place]}`,
  );
  return [{ icon: PencilLine, text: t('IDs of the new set: {ids}.', { ids: list.join(', ') }) }];
}

/**
 * What a correction changes, when that is not what the request beside it shows: somebody corrected
 * the record after it was sent, or the approver typed other IDs.
 */
function correctedIdsLine(
  wrong: CatalogIds & { id: number },
  context: EffectContext,
  t: TFunction,
) {
  const { seen, ids } = context;
  const isOtherRecord = wrong.id !== seen.recorded?.id;
  if (!isOtherRecord && idsKey(ids) === idsKey(seen.ids)) return [];
  const nameOf = (id: string) => id || t('Not recorded|catalog');
  const changes = changedIds(wrong, ids)
    .map((place) =>
      t('{cell}: {before} to {after}', {
        cell: t(PLACE_NAMES[place]),
        before: nameOf(wrong[place]),
        after: nameOf(ids[place]),
      }),
    )
    .join(', ');
  const line: Line = isOtherRecord
    ? {
        icon: TriangleAlert,
        warning: true,
        text: t(
          'The record changed after this request was sent. This is corrected now: {changes}.',
          {
            changes,
          },
        ),
      }
    : { icon: PencilLine, text: t('This is corrected: {changes}.', { changes }) };
  return [line];
}

/** Why the approval of a start before the current set is refused. */
const START_PROBLEMS = {
  not_read_then:
    'The start {start} is before the start of the recorded set ({date}). An earlier set is saved only when the unit was read between its start and the next recorded start. Change the start under Edit before approving, or reject the request.',
  same_day:
    'Another set already starts on {start}, so the order of the two is not known. Choose another start under Edit before approving, or reject the request.',
};

/** A set read before the current one started: a closed period beside the current set. */
function earlierLines(
  { validFrom, validTo, shortened }: Extract<ProposalEffect, { step: 'record' }>,
  code: string,
  t: TFunction,
): Line[] {
  const lines: Line[] = [
    {
      icon: Cpu,
      text: t('{code} gets this as an earlier set, used from {from} to {to}.', {
        code,
        from: formatDate(validFrom),
        to: formatDate(validTo),
      }),
    },
    { icon: Layers, text: t('The set recorded now stays the current one.') },
  ];
  if (shortened) {
    const id = Object.values(typedIds(shortened)).find((value) => value !== '') ?? '';
    lines.push({
      icon: Layers,
      text: t('{id} then ends on {date}.', { id, date: formatDate(validFrom) }),
    });
  }
  return lines;
}

function recordLines(
  effect: Extract<ProposalEffect, { step: 'record' }>,
  { seen }: EffectContext,
  t: TFunction,
): Line[] {
  const { validFrom, validTo, previous, replaced, readBefore, startProblem } = effect;
  if (validTo) return earlierLines(effect, seen.class.code, t);
  const lines: Line[] = [];
  if (readBefore)
    lines.push({
      icon: TriangleAlert,
      warning: true,
      text: `${t('This unit was read before the recorded set started ({date}).', {
        date: formatDate(readBefore),
      })}${startProblem ? '' : ` ${t('With this start its set becomes the current one.')}`}`,
    });
  if (startProblem) {
    lines.push({
      icon: TriangleAlert,
      warning: true,
      text: t(START_PROBLEMS[startProblem.problem], {
        start: formatDate(validFrom),
        date: formatDate(startProblem.currentStart),
      }),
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
    if (seen.wrongSet?.id === replaced.id)
      lines.push(
        ...runsLine(
          seen.wrongSetRuns.filter((run) => run.classId === seen.class.id),
          { one: '{runs} stays linked to it.', many: '{runs} stay linked to it.' },
          t,
        ),
      );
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

function effectOnRecord(
  effect: Exclude<ProposalEffect, { step: 'refused' }>,
  context: EffectContext,
  t: TFunction,
): Line[] {
  switch (effect.step) {
    case 'nothing':
      return [
        {
          icon: Cpu,
          text: `${t('The class has this set already.')} ${
            context.seen.runs.length === 0
              ? t('Nothing changes.')
              : context.seen.runs.length === 1
                ? t('Only the run is linked.')
                : t('Only the runs are linked.')
          }`,
        },
        ...linkedRunsLine(context, t),
      ];
    case 'record':
      return [
        ...editedSetLine(context, t),
        ...recordLines(effect, context, t),
        ...(effect.startProblem ? [] : linkedRunsLine(context, t)),
      ];
    case 'correct':
      return [
        ...correctedIdsLine(effect.wrong, context, t),
        ...correctLines(effect, context.seen.class.code, t),
        ...linkedRunsLine(context, t),
        ...correctedRunsLines(effect, context.ids, t),
      ];
  }
}

/** Everything the approval would do, in the words of the page. */
export function effectLines(effect: ProposalEffect, context: EffectContext, t: TFunction): Line[] {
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
  const lines = effectOnRecord(effect, context, t);
  const label = CATALOG_SET_LABELS[effect.label];
  if (effect.labelStays) lines.push({ icon: Tag, text: t('The set stays {label}.', { label }) });
  else if (effect.step === 'record' && !effect.startProblem)
    lines.push({ icon: Tag, text: t('Its label is {label}.', { label }) });
  return lines;
}

/** "If you approve": only what is true with the values of the form. */
export function ApprovalEffect({ effect, ...context }: EffectContext & { effect: ProposalEffect }) {
  const t = useT();
  return (
    <ul className="flex flex-col gap-2.5 text-sm" aria-live="polite">
      {effectLines(effect, context, t).map(({ icon: Icon, text, warning, rich }) => (
        <li key={text} className="flex items-start gap-2.5">
          <Icon
            aria-hidden
            className={`mt-0.5 size-4 flex-none ${warning ? 'text-warning' : 'text-muted-foreground'}`}
          />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {rich ? (
              <RichText
                text={rich.text}
                values={{ runs: <RunNames runs={rich.runs} />, ids: rich.ids }}
              />
            ) : (
              text
            )}
          </span>
        </li>
      ))}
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
    ? idsThatDiffer(seen.wrongSet, proposalIds(seen, 'id_correction', seen.wrongSet))
    : { before: '', after: '' };
  const date = formatDate(start);
  const currentStart = seen.periods.find((p) => p.validTo === null)?.validFrom ?? null;
  // Before the current set started, the old one does not "stay as the previous set".
  const isEarlier = start !== null && currentStart !== null && start < currentStart;
  return before && after && !isEarlier
    ? t(
        'The tester chose this. Change it if the set of {code} really changed: {after} then starts on {date} and {before} stays as the previous set.',
        { code, after, before, date },
      )
    : t(
        'The tester chose this. Change it if the set of {code} really changed: the new set then starts on {date}.',
        { code, date },
      );
}
