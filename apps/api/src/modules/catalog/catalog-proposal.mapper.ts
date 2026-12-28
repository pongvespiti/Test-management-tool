import {
  catalogIdsOf,
  catalogRefNo,
  proposedStart,
  type CatalogIdPlace,
  type CatalogProposalDecisionDTO,
  type CatalogProposalDTO,
} from '@tmt/shared';
import { dateOnly, iso } from '../../common/users/user-refs.js';
import { localDate } from '../reports/report-dates.js';
import { isSenderHidden, toCatalogEvidenceDTO } from './catalog-evidence.mapper.js';
import { type EvidenceRow, testedOn } from './catalog-evidence.queries.js';
import type { ProposalRow } from './catalog-proposal.queries.js';
import type { CatalogReader } from './catalog-reader.service.js';
import { toCatalogSetClassDTO, toCatalogSetDTO } from './catalog-set.mapper.js';
import type { ClassRow } from './catalog.queries.js';

/**
 * The start of the new set that a request asks for: while it waits it follows the test date, then it
 * is what was proposed when it ended. Null for a correction.
 */
export function startOfProposal(
  p: EvidenceRow,
  timeZone: string,
  now: Date = new Date(),
): string | null {
  if (p.kind === 'id_correction') return null;
  if (p.status !== 'waiting') return dateOnly(p.validFrom);
  return proposedStart(testedOn(p), {
    sentOn: localDate(p.createdAt, timeZone),
    today: localDate(now, timeZone),
  });
}

function toRecorded({ kind, status, configuration, class: cls }: ProposalRow) {
  if (kind === 'id_correction') return configuration && toCatalogSetDTO(configuration);
  const [current] = cls.periods;
  return status === 'waiting' && current ? toCatalogSetDTO(current.configuration) : null;
}

function toDecision(p: ProposalRow, senderHidden: boolean): CatalogProposalDecisionDTO | null {
  if (!p.decidedAt) return null;
  const { decidedKind: kind, decidedConfiguration: set, decidedWrongConfiguration: wrong } = p;
  return {
    at: p.decidedAt.toISOString(),
    // Who withdrew it is the sender.
    by: senderHidden && p.status === 'withdrawn' ? null : p.decidedBy,
    note: senderHidden ? null : p.decisionNote,
    approved:
      kind && set
        ? { kind, set: toCatalogSetDTO(set), wrongSet: wrong && toCatalogSetDTO(wrong) }
        : null,
  };
}

export function toCatalogProposalDTO(p: ProposalRow, reader: CatalogReader): CatalogProposalDTO {
  const senderHidden = isSenderHidden(p, reader);
  return {
    id: p.id,
    kind: p.kind,
    origin: p.origin,
    status: p.status,
    class: { ...toCatalogSetClassDTO(p.class), modelRefNo: catalogRefNo(p.class.model.refNo) },
    recorded: toRecorded(p),
    ids: catalogIdsOf(p),
    notRead: p.notRead as CatalogIdPlace[],
    label: p.label,
    validFrom: startOfProposal(p, reader.timeZone),
    senderHidden,
    createdBy: senderHidden ? null : p.createdBy,
    note: senderHidden ? null : p.note,
    createdAt: p.createdAt.toISOString(),
    own: p.createdById === reader.userId,
    evidence: toCatalogEvidenceDTO(p, reader),
    decision: toDecision(p, senderHidden),
    updatedAt: iso(p.updatedAt)!,
  };
}

/** The periods of a class, newest first, as `proposalStep` takes them. */
export const toProposalPeriods = ({ periods }: Pick<ClassRow, 'periods'>) =>
  periods.map((p) => ({
    id: p.id,
    set: toCatalogSetDTO(p.configuration),
    validFrom: dateOnly(p.validFrom),
    validTo: dateOnly(p.validTo),
  }));
