/** The unit a run tested: its class, the IDs read from it and the set they stand for. */
import type { CatalogIds, CatalogSetClassDTO, CatalogSetDTO, UserRef } from './dto';
import type { CatalogEvidencePlaceDTO, CatalogProposalDTO } from './dto-catalog-proposals';
import type {
  CatalogIdPlace,
  CatalogSetLabel,
  RunUnitAsk,
  RunUnitCheckReason,
  RunUnitState,
} from './enums';

/** A set that a class uses or used, with the day it became Final. */
export interface CatalogUsedSetDTO extends CatalogSetDTO {
  /** Calendar date in the time zone of the reports; null = Develop, or Final without a review. */
  finalisedOn: string | null;
}

/** Where a run is, without its environment. */
export type CatalogRunPlaceDTO = Omit<CatalogEvidencePlaceDTO, 'environment'>;

/** A run that has a class as its unit, as the pages of the catalog name it. */
export interface CatalogRunRefDTO {
  /** `E-` and the id of the run. */
  evidenceNo: string;
  runCode: string;
  testedOn: string | null;
  classId: number;
  /** The code of the class when the unit was read. */
  classCode: string;
  /** The set the run is linked to; null = it waits, or its request was rejected or withdrawn. */
  setId: number | null;
  /** The label that counts for the run; null without a linked set. */
  label: CatalogSetLabel | null;
  /** The plan of the run is completed, so its unit cannot be read again. */
  planCompleted: boolean;
  /** Null = the person may not see where it is. */
  place: CatalogRunPlaceDTO | null;
}

/** `filled`: TMT wrote the value into the row. `typed`: a person had typed the same. */
export type RunUnitEnvBy = 'filled' | 'typed';

/** An environment row that says what was read from the unit. */
export interface RunUnitEnvEntry {
  label: string;
  value: string;
  by: RunUnitEnvBy;
}

/** What an environment row can say of a unit. */
export type RunUnitEnvPlace = 'classCode' | CatalogIdPlace;

/** "Environment says SW-4119, the unit was read as SW-4120." */
export interface RunUnitEnvDifference {
  label: string;
  place: RunUnitEnvPlace;
  environment: string;
  read: string;
}

/** What was read from the unit; it stays as it was read. */
export interface RunUnitReadingDTO {
  modelCode: string;
  classCode: string;
  ids: CatalogIds;
  /** The places that were left empty. */
  notRead: CatalogIdPlace[];
  /** Develop or Final as it was read. */
  label: CatalogSetLabel;
  /** The tester chose the label; false = it was taken from the set. */
  labelAnswered: boolean;
  by: UserRef | null;
  at: string;
}

/** `GET`, `PUT` and `DELETE /projects/:projectId/runs/:runId/configuration`. */
export interface RunUnitDTO {
  state: RunUnitState;
  /** The plan is completed: nothing here can be changed. */
  planCompleted: boolean;
  /** Send it back with `PUT` and `DELETE`; null = the run has no unit. */
  updatedAt: string | null;
  /** The class as the catalog has it now. */
  class: CatalogSetClassDTO | null;
  /** Null: not recorded, or the unit of a copied run was not confirmed. */
  reading: RunUnitReadingDTO | null;
  /** The linked set as the catalog has it now. */
  set: CatalogUsedSetDTO | null;
  /** The label that counts; null without a linked set. */
  label: CatalogSetLabel | null;
  /** The test date was moved before the day the set became Final: ask Develop or Final. */
  labelQuestion: boolean;
  /** "The set is now Final, but this run tested it as Develop." */
  finalSince: boolean;
  /** "Read as Final, corrected to Develop". */
  labelCorrected: boolean;
  /** The last correction that moved the run to another set. */
  correction: { by: UserRef | null; at: string } | null;
  /** The request the reading belongs to, with only what the person may see of it. */
  proposal: CatalogProposalDTO | null;
  /** The request was sent for another run: this one only joined it. */
  joined: boolean;
  /** Only `unconfirmed`: the run it was copied from, and its IDs; null = type them. */
  offer: RunUnitOfferDTO | null;
  /** Rows of the environment that say something else than the reading. */
  differences: RunUnitEnvDifference[];
  /** What `runUnitEnvironment` needs to tell which rows a save changes. */
  envEntries: RunUnitEnvEntry[];
  /** Only `not_recorded`: what the environment says of the unit; null = nothing. */
  fromEnvironment: RunUnitFromEnvironmentDTO | null;
}

export interface RunUnitOfferDTO {
  runId: number;
  runCode: string;
  ids: CatalogIds;
  /** The set they are; null = the request of that run waits. */
  configurationId: number | null;
}

export interface RunUnitFromEnvironmentDTO {
  /** The text of the row; '' = no row says it. */
  classCode: string;
  /** The class with this code; null = there is none, or it is retired. */
  class: CatalogSetClassDTO | null;
  ids: CatalogIds;
}

/** `details` of 422 `RUN_UNIT_ANSWER_REQUIRED`: what the reading needs, with the record as it is now. */
export interface RunUnitAnswerDetails {
  ask: RunUnitAsk[];
  /** `set`: the sets that fit, to choose one. */
  sets: CatalogUsedSetDTO[];
  /** `set`: places that were not read. `kind`: places that differ, or that the record does not have. */
  places: CatalogIdPlace[];
  /** `kind`: an ID differs, or the record only lacks one. */
  incomplete: boolean;
  /** `kind`: the set to send as `wrongConfigurationId`. */
  recorded: CatalogUsedSetDTO | null;
}

/** `details` of 409 `RUN_UNIT_CHANGED`. */
export interface RunUnitChangedDetails {
  unit: RunUnitDTO;
}

/** A run that the question before a plan is completed names. */
export interface RunUnitCheckRunDTO {
  runId: number;
  runCode: string;
  /** Null for `not_recorded`. */
  classCode: string | null;
  reason: RunUnitCheckReason;
}

/** `GET /projects/:projectId/plans/:planId/unit-check`, in the order of the plan. */
export interface RunUnitCheckDTO {
  runs: RunUnitCheckRunDTO[];
}
