import type { CatalogProposal } from '@tmt/database';
import type {
  CatalogEvidenceAppVersionDTO,
  CatalogEvidenceDTO,
  CatalogEvidencePlaceDTO,
  CatalogProposalRefDTO,
  CatalogRunRefDTO,
  EnvEntryDTO,
} from '@tmt/shared';
import { evidenceAppVersion, type EvidenceRow, testedOn } from './catalog-evidence.queries.js';
import { dateOnly } from '../../common/users/user-refs.js';
import type { CatalogReader } from './catalog-reader.service.js';
import type { RunRefRow } from './catalog-run-links.js';

/*
 * The one place that says who sees what of the run behind a request. Every route that returns
 * evidence goes through it, so what a person may not see never leaves the server:
 * - run code, evidence number, test date, class and app version: every reader;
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

/** A run that is linked to a set, or whose reading belongs to a request. */
export function toCatalogRunRefDTO(r: RunRefRow, reader: CatalogReader): CatalogRunRefDTO {
  const { id: runId, code, planId, plan } = r.run;
  return {
    evidenceNo: `E-${runId}`,
    runCode: code,
    testedOn: dateOnly(r.run.testedDate),
    classId: r.classId,
    classCode: r.classCode,
    setId: r.configurationId,
    label: r.label,
    planCompleted: plan.status === 'completed',
    place: isMember(reader, plan.projectId)
      ? {
          projectId: plan.projectId,
          projectKey: plan.project.key,
          planId,
          planDocNo: plan.docNo,
          runId,
        }
      : null,
  };
}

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
