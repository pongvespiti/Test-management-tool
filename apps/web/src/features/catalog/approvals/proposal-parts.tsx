'use client';

import {
  CATALOG_ID_PLACES,
  type CatalogEvidenceDTO,
  type CatalogEvidencePlaceDTO,
  type CatalogProposalDTO,
} from '@tmt/shared';
import Link from 'next/link';
import { MonoId } from '@/components/common/mono-id';
import { formatDate } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { IdChange } from '../id-grid';
import { PLACE_NAMES } from '../set-text';

/** Parts of a request that the list, the opened request, the Classes tab and the history share. */

const LINK =
  'rounded text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring';

/** Who sent a request: a name, or that it was somebody of another project. */
export const senderText = (
  { senderHidden, createdBy }: Pick<CatalogProposalDTO, 'senderHidden' | 'createdBy'>,
  t: TFunction,
): string =>
  senderHidden ? t('A person of another project') : (createdBy?.displayName ?? t('Unknown'));

/** The run the IDs were read in: a link for those who may open it. */
export function RunCode({
  evidence,
}: {
  evidence: Pick<CatalogEvidenceDTO, 'runCode'> & {
    place: Pick<CatalogEvidencePlaceDTO, 'projectId' | 'runId'> | null;
  };
}) {
  const { place, runCode } = evidence;
  if (!place?.projectId || !place.runId)
    return <MonoId className="font-semibold">{runCode}</MonoId>;
  return (
    <Link href={routes.run(place.projectId, place.runId)} className={LINK}>
      <MonoId className="font-semibold">{runCode}</MonoId>
    </Link>
  );
}

/** The class of a request with the way to its model, and the reference number of the model. */
export function ProposalUnit({ cls }: { cls: CatalogProposalDTO['class'] }) {
  const t = useT();
  return (
    <>
      <Link href={routes.catalogModel(cls.modelId, 'classes')} className={LINK}>
        <MonoId className="font-semibold">{cls.code}</MonoId>
      </Link>
      <span className="block text-[13px] text-muted-foreground">
        <MonoId className="font-normal">{cls.modelRefNo}</MonoId>
        {cls.retired && <span className="block">{t('Retired')}</span>}
      </span>
    </>
  );
}

const SIDES = [
  { name: 'Indoor', places: ['swIndoor', 'eepromIndoor'] },
  { name: 'Outdoor', places: ['swOutdoor', 'eepromOutdoor'] },
] as const;

/** The IDs in a line: what a correction changes, or every ID of a new set. */
export function ProposedIds({ proposal }: { proposal: CatalogProposalDTO }) {
  const t = useT();
  const { kind, ids, recorded } = proposal;
  const line = 'flex flex-wrap items-center gap-x-2 gap-y-1';
  if (kind === 'id_correction')
    return (
      <span className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
        {CATALOG_ID_PLACES.filter((place) => ids[place] !== (recorded?.[place] ?? '')).map(
          (place) => (
            <span key={place} className={line}>
              <span className="text-muted-foreground">{t(PLACE_NAMES[place])}</span>
              <IdChange before={recorded?.[place] ?? ''} after={ids[place]} />
            </span>
          ),
        )}
      </span>
    );
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      {SIDES.map(({ name, places }) => {
        const read = places.filter((place) => ids[place] !== '');
        return (
          read.length > 0 && (
            <span key={name} className={line}>
              <span aria-hidden className="text-muted-foreground">
                {t(name)}
              </span>
              {read.map((place) => (
                <span key={place}>
                  <span className="sr-only">{t(PLACE_NAMES[place])}: </span>
                  <MonoId className="font-semibold">{ids[place]}</MonoId>
                </span>
              ))}
            </span>
          )
        );
      })}
    </span>
  );
}

/** "Demo Lead, Nov 26, 2026" and the reason of a decision, or what holds until there is one. */
export function ProposalAnswer({ proposal }: { proposal: CatalogProposalDTO }) {
  const t = useT();
  const { decision, kind, senderHidden } = proposal;
  if (!decision)
    return (
      <span className="block text-[13px] text-muted-foreground">
        {kind === 'id_correction'
          ? t('The old ID stays in use until a decision.')
          : t('You can keep testing.')}
      </span>
    );
  const name =
    decision.by?.displayName ?? (senderHidden ? t('A person of another project') : t('Unknown'));
  return (
    <span className="block text-[13px]">
      <span className="block text-muted-foreground">
        {t('{name}, {date}', { name, date: formatDate(decision.at) })}
      </span>
      {decision.note && (
        <span className="block [overflow-wrap:anywhere]">
          <b className="font-semibold">{t('Reason')}:</b> {decision.note}
        </span>
      )}
      {/* Only a rejection always has a reason. */}
      {!decision.note && senderHidden && proposal.status === 'rejected' && (
        <span className="block text-muted-foreground">
          {t('The note is not shown: it is of another project.')}
        </span>
      )}
    </span>
  );
}
