import type { CatalogProposal } from '@tmt/database';
import { catalogIdsOf } from '@tmt/shared';
import type {
  CatalogCompareWaitingDTO,
  CatalogEarlierTestDTO,
  CatalogEvidenceAppVersionDTO,
  CatalogEvidenceDTO,
  CatalogEvidencePlaceDTO,
  CatalogProposalRefDTO,
  CatalogRunPlaceDTO,
  CatalogRunRefDTO,
  EnvEntryDTO,
} from '@tmt/shared';
import { evidenceAppVersion, type EvidenceRow, testedOn } from './catalog-evidence.queries.js';
import { dateOnly } from '../../common/users/user-refs.js';
import type { EarlierTestRow } from './catalog-earlier-tests.js';
import type { CatalogReader } from './catalog-reader.service.js';
import type { RunRefRow } from './catalog-run-links.js';

/*
 * The one place that says who sees what of the run behind a request. Every route that returns
 * evidence or runs goes through it, so what a person may not see never leaves the server:
 * - run code, evidence number, test date, class, app version, and on Compare the suite and what the
 *   cases say: every reader;
 * - sender, note and reason: members of the project of the run, admins, who can decide, the sender;
 * - project, plan, environment and the link: members of the project of the run and admins.
 * After the project was deleted nobody is a member of it.
 */

const isMember = (reader: CatalogReader, projectId: number | null): boolean =>
  reader.isAdmin || (projectId !== null && reader.projectIds.has(projectId));

/** Whether who sent a request, the note and the reason stay hidden from the person. */
export const isSenderHidden = (
  { runProjectId, createdById }: Pick<CatalogProposal, 'runProjectId' | 'createdById'>,
  reader: CatalogReader,
): boolean => !isMember(reader, runProjectId) && !reader.edit && createdById !== reader.userId;

const withValue = (environment: unknown): EnvEntryDTO[] =>
  Array.isArray(environment)
    ? (environment as EnvEntryDTO[]).filter((entry) => entry.value.trim() !== '')
    : [];

function toPlaceDTO(p: EvidenceRow): CatalogEvidencePlaceDTO {
  return {
    projectId: p.runProjectId,
    projectKey: p.run?.plan.project.key ?? p.runProjectKey,
    planId: p.run?.planId ?? null,
    planDocNo: p.run?.plan.docNo ?? p.runPlanDocNo,
    runId: p.runId,
    environment: withValue(p.run?.environment),
  };
}

export function toCatalogEvidenceDTO(p: EvidenceRow, reader: CatalogReader): CatalogEvidenceDTO {
  return {
    evidenceNo: p.evidenceNo,
    runCode: p.run?.code ?? p.runCode,
    testedOn: testedOn(p),
    appVersion: p.run
      ? evidenceAppVersion(p.run)
      : (p.runAppVersion as CatalogEvidenceAppVersionDTO | null),
    runDeleted: p.run === null,
    place: isMember(reader, p.runProjectId) ? toPlaceDTO(p) : null,
  };
}

interface PlacedRun {
  code: string;
  testedDate: Date | null;
  planId: number;
  plan: { docNo: string; projectId: number; project: { key: string } };
}

/** What every reader may see of a run, and where it is for those who may open it. */
function runFields(
  runId: number,
  { code, testedDate, planId, plan }: PlacedRun,
  reader: CatalogReader,
) {
  const { projectId, docNo: planDocNo, project } = plan;
  const place: CatalogRunPlaceDTO | null = isMember(reader, projectId)
    ? { projectId, projectKey: project.key, planId, planDocNo, runId }
    : null;
  return { evidenceNo: `E-${runId}`, runCode: code, testedOn: dateOnly(testedDate), place };
}

/** A run that is linked to a set, or whose reading belongs to a request. */
export function toCatalogRunRefDTO(r: RunRefRow, reader: CatalogReader): CatalogRunRefDTO {
  return {
    ...runFields(r.run.id, r.run, reader),
    classId: r.classId,
    classCode: r.classCode,
    setId: r.configurationId,
    label: r.label,
    planCompleted: r.run.plan.status === 'completed',
  };
}

export function toCatalogEarlierTestDTO(
  { runId, run, label, configuration, state, cases }: EarlierTestRow,
  reader: CatalogReader,
): CatalogEarlierTestDTO {
  return {
    ...runFields(runId, run, reader),
    suite: run.suite.name,
    state,
    cases,
    appVersion: evidenceAppVersion(run),
    asDevelop: configuration?.label === 'final' && label !== 'final',
  };
}

type WaitingRow = Pick<
  CatalogProposal,
  | 'id'
  | 'kind'
  | 'configurationId'
  | 'swIndoor'
  | 'swOutdoor'
  | 'eepromIndoor'
  | 'eepromOutdoor'
  | 'runCode'
> & { run: { code: string } | null };

/** Never who sent it, the note or where the run is: Compare does not say so to anybody. */
export const toCatalogCompareWaitingDTO = (p: WaitingRow): CatalogCompareWaitingDTO => ({
  id: p.id,
  kind: p.kind,
  runCode: p.run?.code ?? p.runCode,
  ids: catalogIdsOf(p),
  wrongSetId: p.configurationId,
});

/** The request that a history row or a period comes from. */
export function toCatalogProposalRefDTO(
  p: EvidenceRow,
  reader: CatalogReader,
): CatalogProposalRefDTO {
  const senderHidden = isSenderHidden(p, reader);
  return {
    id: p.id,
    origin: p.origin,
    status: p.status,
    kind: p.kind,
    senderHidden,
    note: senderHidden ? null : p.note,
    decisionNote: senderHidden ? null : p.decisionNote,
    runLeft: p.runLeftAt !== null,
    evidence: toCatalogEvidenceDTO(p, reader),
  };
}
