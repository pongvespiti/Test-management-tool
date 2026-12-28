'use client';

import type { CatalogEvidenceDTO, CatalogProposalDTO } from '@tmt/shared';
import { CircleOff, Lock } from 'lucide-react';
import { MonoId } from '@/components/common/mono-id';
import { MultilineText } from '@/components/common/multiline-text';
import { formatDate } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { ReplacedIds } from '../id-grid';
import { placesText } from '../set-text';
import { RunCode, senderText } from './proposal-parts';
import { RequestRun } from './run-lines';

/** "App 1.1.8 test build". */
export const appVersionText = ({ appVersion }: CatalogEvidenceDTO, t: TFunction): string | null =>
  appVersion &&
  t(appVersion.testBuild ? 'App {version} test build' : 'App {version}', {
    version: appVersion.name,
  });

/** Where the IDs were read, as far as the person may see it. */
function Evidence({ proposal }: { proposal: CatalogProposalDTO }) {
  const t = useT();
  const { evidence } = proposal;
  const { place } = evidence;
  const app = appVersionText(evidence, t);
  return (
    <div className="flex flex-col gap-1 text-sm text-muted-foreground [overflow-wrap:anywhere]">
      <p>
        <RunCode evidence={evidence} />{' '}
        {t('{name}, {date}', {
          name: senderText(proposal, t),
          date: evidence.testedOn ? formatDate(evidence.testedOn) : t('no test date'),
        })}
      </p>
      {(proposal.runLeftAt !== null || proposal.runKeepsId) && (
        <p>
          <RequestRun proposal={proposal} />
        </p>
      )}
      {evidence.runDeleted && (
        <p className="flex items-center gap-1.5">
          <CircleOff aria-hidden className="size-3.5 flex-none" /> {t('Run deleted')}
        </p>
      )}
      {app && <p>{app}</p>}
      {place && place.environment.length > 0 && (
        <p>{place.environment.map(({ label, value }) => `${label} ${value}`).join(' · ')}</p>
      )}
      {place && (
        <p>{[place.projectKey, place.planDocNo].filter((text) => text !== '').join(', ')}</p>
      )}
      <p>
        {t('Evidence no.')} <MonoId className="font-normal">{evidence.evidenceNo}</MonoId>
      </p>
      {!place && (
        <p className="flex items-start gap-1.5">
          <Lock aria-hidden className="mt-0.5 size-3.5 flex-none" />
          {t('Tested in another project: the project, plan and run page are not shown.')}
        </p>
      )}
    </div>
  );
}

/** Which IDs the tester could not read. */
function NotRead({
  places,
  stays = false,
}: {
  places: CatalogProposalDTO['notRead'];
  /** They keep the ID they have in the record. */
  stays?: boolean;
}) {
  const t = useT();
  if (places.length === 0) return null;
  return (
    <p className="text-[13px] text-muted-foreground">
      {t(places.length === 1 ? '{places} was not read.' : '{places} were not read.', {
        places: placesText(places, t),
      })}{' '}
      {stays && t('The recorded value stays there.')}
    </p>
  );
}

/** What was sent: the IDs beside the recorded ones, the note and where they were read. */
export function RequestDetails({ proposal }: { proposal: CatalogProposalDTO }) {
  const t = useT();
  const { kind, recorded, ids, notRead, note } = proposal;
  const isCorrection = kind === 'id_correction';
  // A correction leaves the places nobody read as they are recorded, if they are.
  const staying = isCorrection ? notRead.filter((place) => recorded?.[place]) : [];
  const title = isCorrection
    ? t('Recorded ID and right ID')
    : recorded
      ? t('Recorded set and new set')
      : t('IDs of the unit');
  return (
    <>
      <h3 className="text-sm font-semibold">{title}</h3>
      <ReplacedIds narrow label={title} before={recorded} after={ids} />
      <NotRead places={staying} stays />
      <NotRead places={notRead.filter((place) => !staying.includes(place))} />
      {note && <MultilineText value={note} className="[overflow-wrap:anywhere]" />}
      <Evidence proposal={proposal} />
    </>
  );
}
