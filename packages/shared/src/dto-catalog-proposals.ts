/** Requests to change the SW/EEPROM IDs of a class. What a person may not see is left out by the API. */
import type {
  CatalogIds,
  CatalogPeriodDTO,
  CatalogSetClassDTO,
  CatalogSetDTO,
  EnvEntryDTO,
  Paged,
  UserRef,
} from './dto';
import type {
  CatalogIdPlace,
  CatalogProposalKind,
  CatalogProposalOrigin,
  CatalogProposalStatus,
  CatalogSetLabel,
} from './enums';

/** The app version of the release a run belongs to. */
export interface CatalogEvidenceAppVersionDTO {
  name: string;
  /** Tested before the version was released, or it is not released. */
  testBuild: boolean;
}

/** Where a run is: only for members of its project and admins. */
export interface CatalogEvidencePlaceDTO {
  /** Null = the project is gone. */
  projectId: number | null;
  projectKey: string;
  /** Null = the plan is gone. */
  planId: number | null;
  planDocNo: string;
  /** For the link; null = the run is gone. */
  runId: number | null;
  /** Rows with a value; empty when the run is gone. */
  environment: EnvEntryDTO[];
}

/** The run in which IDs were read. The first five values are open to every reader. */
export interface CatalogEvidenceDTO {
  /** `E-` and the id of the run; the same on every page, also after the run was deleted. */
  evidenceNo: string;
  runCode: string;
  /** Null = the run has no test date. */
  testedOn: string | null;
  /** Null = the plan has no release, or the release no app version. */
  appVersion: CatalogEvidenceAppVersionDTO | null;
  runDeleted: boolean;
  /** Null = the person may not see it: "Tested in another project". */
  place: CatalogEvidencePlaceDTO | null;
}

/** How a request ended. */
export interface CatalogProposalDecisionDTO {
  at: string;
  /** Who approved, rejected or withdrew it. Hidden (null) only of a withdrawal, with `senderHidden`. */
  by: UserRef | null;
  /** The reason; null = none, or hidden with `senderHidden`. */
  note: string | null;
  /** What was approved, with the label the set has now; null when it was not approved. */
  approved: {
    kind: CatalogProposalKind;
    set: CatalogSetDTO;
    /** The set that was put right; null for a new set. */
    wrongSet: CatalogSetDTO | null;
  } | null;
}

/** A row of `GET /catalog/proposals`, also in `CatalogClassDTO.waiting`. */
export interface CatalogProposalDTO {
  id: number;
  kind: CatalogProposalKind;
  origin: CatalogProposalOrigin;
  status: CatalogProposalStatus;
  /** `retired`: the class or its model. */
  class: CatalogSetClassDTO & { modelRefNo: string };
  /**
   * What stands in the catalog. Of a correction: the set that is said to be wrong. Of a new set: the
   * current set of the class while the request waits, null = none; null after the decision.
   */
  recorded: CatalogSetDTO | null;
  /** What was sent; it never changes. Of a correction, places not read hold the recorded ID. */
  ids: CatalogIds;
  /** The places the sender left empty. */
  notRead: CatalogIdPlace[];
  label: CatalogSetLabel;
  /** Start of a new set: the one to propose while it waits, then the one that was proposed; null for a correction. */
  validFrom: string | null;
  /** True: the person may not see who sent it, the note and the reason; those are null then. */
  senderHidden: boolean;
  createdBy: UserRef | null;
  note: string | null;
  createdAt: string;
  /** The person sent it. */
  own: boolean;
  evidence: CatalogEvidenceDTO;
  /** Null = it waits. */
  decision: CatalogProposalDecisionDTO | null;
  /** Send it back with Approve and Reject. */
  updatedAt: string;
}

export interface CatalogProposalCountsDTO {
  waiting: number;
  /** Approved, rejected and withdrawn. */
  decided: number;
  /** Those the person sent, whatever their status. */
  mine: number;
}

/** `GET /catalog/proposals`; the counts are those of the same search and type. */
export interface CatalogProposalListDTO extends Paged<CatalogProposalDTO> {
  counts: CatalogProposalCountsDTO;
}

/** `GET /catalog/proposals/count`. */
export interface CatalogProposalCountDTO {
  waiting: number;
}

export type CatalogProposalPeriodDTO = Pick<CatalogPeriodDTO, 'id' | 'validFrom' | 'validTo'> & {
  set: CatalogSetDTO;
};

/** `GET /catalog/proposals/:id`: with what is recorded now, for `proposalEffect`. */
export interface CatalogProposalDetailDTO extends CatalogProposalDTO {
  /** Send it back with Approve; null = the class has no set. */
  currentPeriodId: number | null;
  /** The periods of the class, newest first. */
  periods: CatalogProposalPeriodDTO[];
  /**
   * The set a correction would put right now: that of the request while the class uses it, else the
   * one it was corrected to, else the current one. Null = the class has no set.
   */
  wrongSet: CatalogSetDTO | null;
  /** The other classes that use or used `wrongSet`, by code. */
  otherClasses: CatalogSetClassDTO[];
  /** The set that has the IDs of the query, else those of the request; null = it would be new. */
  existingSet: CatalogSetDTO | null;
}

/** What a history row or a period says about the request it came from. */
export interface CatalogProposalRefDTO {
  id: number;
  origin: CatalogProposalOrigin;
  status: CatalogProposalStatus;
  kind: CatalogProposalKind;
  senderHidden: boolean;
  note: string | null;
  /** The reason of the decision or withdrawal. */
  decisionNote: string | null;
  evidence: CatalogEvidenceDTO;
}

/** `details` of 409 `CATALOG_PROPOSAL_WAITING`. */
export interface CatalogProposalWaitingDetails {
  proposalId: number;
}
