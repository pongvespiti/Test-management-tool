import {
  catalogIdsOf,
  catalogRefNo,
  proposedStart,
  type CatalogIdPlace,
  type CatalogProposalDecisionDTO,
  type CatalogProposalDTO,
  type ProposalRecord,
} from '@tmt/shared';
import { dateOnly, iso } from '../../common/users/user-refs.js';
import { localDate } from '../reports/report-dates.js';
import {
  isSenderHidden,
  toCatalogEvidenceDTO,
  toCatalogRunRefDTO,
} from './catalog-evidence.mapper.js';
import { testedOn } from './catalog-evidence.queries.js';
import type { ProposalRow } from './catalog-proposal.queries.js';
import type { CatalogReader } from './catalog-reader.service.js';
import { linkedSetsOf } from './catalog-run-links.js';
import { toCatalogSetClassDTO, toCatalogSetDTO } from './catalog-set.mapper.js';
import type { ClassRow } from './catalog.queries.js';

/**
 * The day the unit was read, as `proposalReadOn` gives it to the page: after the run of the request
 * was read again, the oldest test of those that are left counts.
 */
export const testOf = (p: ProposalRow): string | null =>
  p.runLeftAt !== null && p.runs.length > 0 ? dateOnly(p.runs[0]!.run.testedDate) : testedOn(p);

/**
 * The start of the new set that a request asks for: while it waits it follows the test date, then it
 * is what was proposed when it ended. Null for a correction.
 */
export function startOfProposal(
  p: ProposalRow,
  timeZone: string,
  now: Date = new Date(),
): string | null {
  if (p.kind === 'id_correction') return null;
  if (p.status !== 'waiting') return dateOnly(p.validFrom);
  return proposedStart(testOf(p), {
    sentOn: localDate(p.createdAt, timeZone),
    today: localDate(now, timeZone),
  });
}

function toRecorded({ kind, status, configuration, class: cls }: ProposalRow) {
  if (kind === 'id_correction') return configuration && toCatalogSetDTO(configuration);
  const [current] = cls.periods;
  return status === 'waiting' && current ? toCatalogSetDTO(current.configuration) : null;
}

/** The run of a waiting correction whose own reading has the wrong ID. */
const keepsWrongId = ({ kind, status, run, configurationId }: ProposalRow): boolean =>
  kind === 'id_correction' &&
  status === 'waiting' &&
  configurationId !== null &&
  run?.unit?.configurationId === configurationId;

/** A reading of somebody else belongs to the request: the sender cannot withdraw it. */
export const isShared = ({ runs, createdById }: Pick<ProposalRow, 'runs' | 'createdById'>) =>
  runs.some((r) => r.linkedById !== createdById);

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
    runs: p.runs.map((r) => toCatalogRunRefDTO(r, reader)),
    runLeftAt: iso(p.runLeftAt),
    runKeepsId: keepsWrongId(p),
    decision: toDecision(p, senderHidden),
    updatedAt: iso(p.updatedAt)!,
  };
}

/** What is recorded for a class, as `proposalStep` takes it; the periods newest first. */
export const toProposalRecord = (cls: Pick<ClassRow, 'periods' | 'runs'>): ProposalRecord => ({
  periods: cls.periods.map((p) => ({
    id: p.id,
    set: toCatalogSetDTO(p.configuration),
    validFrom: dateOnly(p.validFrom),
    validTo: dateOnly(p.validTo),
  })),
  linkedSets: linkedSetsOf(cls).map(toCatalogSetDTO),
});
