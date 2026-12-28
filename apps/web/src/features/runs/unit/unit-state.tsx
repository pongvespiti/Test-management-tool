'use client';

import type { CatalogIds, RunUnitDTO } from '@tmt/shared';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { RichText } from '@/components/common/rich-text';
import { senderText } from '@/features/catalog/approvals/proposal-parts';
import { RecordedIds } from '@/features/catalog/id-grid';
import { SetIdsLine } from '@/features/catalog/change-points/set-head';
import { placesText } from '@/features/catalog/set-text';
import { formatDate } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { movedIds } from './unit-text';

const nameOf = (by: { displayName: string } | null | undefined, t: TFunction) =>
  by?.displayName ?? t('Unknown');

/** "Recorded as EE-2261, corrected to EE-2216 by …" with the IDs in their own font. */
function MovedText({
  text,
  read,
  now,
  name,
  at,
}: {
  text: string;
  read: CatalogIds;
  now: CatalogIds;
  name: string;
  at: string;
}) {
  const { before, after } = movedIds(read, now, useT());
  const mono = (ids: string) => <MonoId className="whitespace-normal">{ids}</MonoId>;
  return (
    <RichText
      text={text}
      values={{ before: mono(before), after: mono(after), name, date: formatDate(at) }}
    />
  );
}

/** What the page says of the state, below the IDs (picture 10b). */
function StateText({ unit }: { unit: RunUnitDTO }): ReactNode {
  const t = useT();
  const { state, reading, set, proposal, joined, correction } = unit;
  const decision = proposal?.decision;
  switch (state) {
    case 'waiting':
      return (
        <p>
          {joined
            ? unit.planCompleted
              ? t('A request with these IDs waits')
              : t('A request with these IDs waits. You can keep testing.')
            : [
                proposal &&
                  t('Sent by {name}, {date}.', {
                    name: senderText(proposal, t),
                    date: formatDate(proposal.createdAt),
                  }),
                !unit.planCompleted && t('You can keep testing.'),
              ]
                .filter(Boolean)
                .join(' ')}
        </p>
      );
    case 'rejected':
    case 'withdrawn':
      return (
        <>
          {decision?.note && (
            <p className="[overflow-wrap:anywhere]">
              <b className="font-semibold">{t('Reason')}:</b> {decision.note}
            </p>
          )}
          {decision && !decision.note && proposal?.senderHidden && state === 'rejected' && (
            <p className="text-muted-foreground">
              {t('The note is not shown: it is of another project.')}
            </p>
          )}
          {decision && (
            <p className="text-muted-foreground">
              {t('{name}, {date}', {
                name:
                  decision.by || !proposal?.senderHidden
                    ? nameOf(decision.by, t)
                    : t('A person of another project'),
                date: formatDate(decision.at),
              })}
            </p>
          )}
        </>
      );
    case 'corrected_later':
      return (
        reading &&
        set &&
        correction && (
          <p>
            <MovedText
              text="Recorded as {before}, corrected to {after} by {name}, {date}."
              read={reading.ids}
              now={set}
              name={nameOf(correction.by, t)}
              at={correction.at}
            />{' '}
            {t('The run keeps the ID as recorded in it.')}
          </p>
        )
      );
    case 'approved_other':
      return (
        reading &&
        decision?.approved && (
          <p>
            <MovedText
              text="Read as {before}, approved as {after} by {name}, {date}."
              read={reading.ids}
              now={decision.approved.set}
              name={nameOf(decision.by, t)}
              at={decision.at}
            />
          </p>
        )
      );
    case 'approved':
      return (
        decision && (
          <p>
            {t('Approved by {name}, {date}.', {
              name: nameOf(decision.by, t),
              date: formatDate(decision.at),
            })}
          </p>
        )
      );
    default:
      return null;
  }
}

/** The class only: the IDs of the run it was copied from are an offer, not a reading. */
function Offer({ unit }: { unit: RunUnitDTO }) {
  const t = useT();
  const { projectId } = useProject();
  const { offer } = unit;
  if (!offer) return <p>{t('No IDs are offered. Read them from the unit.')}</p>;
  return (
    <div className="flex w-fit max-w-full flex-col gap-1.5 rounded-lg border border-dashed px-4 py-3">
      <p className="text-muted-foreground">
        <RichText
          text="IDs of {run}, only offered"
          values={{
            run: (
              <Link
                href={routes.run(projectId, offer.runId)}
                className="rounded text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                <MonoId>{offer.runCode}</MonoId>
              </Link>
            ),
          }}
        />
      </p>
      <SetIdsLine set={offer.ids} />
    </div>
  );
}

/** The IDs as read, the text of the state and what holds beside it. */
export function UnitState({ unit }: { unit: RunUnitDTO }) {
  const t = useT();
  const { state, reading, differences } = unit;
  if (state === 'not_recorded') return <p>{t('No unit is recorded for this run.')}</p>;
  return (
    <>
      {state === 'unconfirmed' ? (
        <Offer unit={unit} />
      ) : (
        reading && (
          <RecordedIds
            narrow
            label={t('Read from this unit')}
            ids={reading.ids}
            emptyText={t('Not read|id')}
          />
        )
      )}
      <StateText unit={unit} />
      {reading && reading.notRead.length > 0 && (
        <p>
          {t(reading.notRead.length === 1 ? '{places} was not read.' : '{places} were not read.', {
            places: placesText(reading.notRead, t),
          })}
        </p>
      )}
      {unit.labelCorrected && <p>{t('Read as Final, corrected to Develop')}</p>}
      {unit.finalSince && (
        <p>
          {t(
            'The set is now Final, but this run tested it as Develop. To test again, make a re-run.',
          )}
        </p>
      )}
      {differences.map(({ label, environment, read }) => (
        <p key={label} className="text-warning">
          {t('Environment says {environment}, the unit was read as {read}.', { environment, read })}
        </p>
      ))}
    </>
  );
}
