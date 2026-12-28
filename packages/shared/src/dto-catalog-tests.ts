/** Earlier tests of a unit. What a person may not see of a run is left out by the API. */
import type { CatalogIds } from './dto';
import type { CatalogEvidenceAppVersionDTO } from './dto-catalog-proposals';
import type { CatalogRunPlaceDTO, CatalogRunRefDTO } from './dto-run-unit';
import type { CatalogProposalKind, CatalogTestState, RunUnitState } from './enums';

/** A run that tested a class with one of its sets. */
export interface CatalogEarlierTestDTO {
  /** `E-` and the id of the run. */
  evidenceNo: string;
  runCode: string;
  /** Null = the run has no test date. */
  testedOn: string | null;
  suite: string;
  /** It speaks of test cases, never of functions. */
  state: CatalogTestState;
  /** The cases the state speaks of; 0 for `in_progress` and `done`. */
  cases: number;
  /** Null = the plan has no release, or the release no app version. */
  appVersion: CatalogEvidenceAppVersionDTO | null;
  /** The set is Final now, and the run tested it as Develop. */
  asDevelop: boolean;
  /** Null = the run is of another project: no link, project or plan. */
  place: CatalogRunPlaceDTO | null;
}

/** A request that waits, with only what every reader may see. */
export interface CatalogCompareWaitingDTO {
  id: number;
  kind: CatalogProposalKind;
  /** The run the IDs were read in. */
  runCode: string;
  /** What was sent. Of a correction, places not read hold the recorded ID. */
  ids: CatalogIds;
  /** Of a correction: the set that is said to be wrong; else null. */
  wrongSetId: number | null;
}

/** A class in use of a model in use. */
export interface CatalogCompareUnitDTO {
  classId: number;
  /** The current set, which `tests` are of; null = none. */
  setId: number | null;
  /** Newest first. */
  tests: CatalogEarlierTestDTO[];
  /** Only without `tests`: the newest test with any other set of the class. */
  previous: CatalogEarlierTestDTO | null;
  /** Oldest first. */
  waiting: CatalogCompareWaitingDTO[];
}

/** `GET /catalog/compare`. */
export interface CatalogCompareDTO {
  units: CatalogCompareUnitDTO[];
}

/** A row of `GET /catalog/models/:modelId/runs`: nothing about its cases. */
export interface CatalogModelRunDTO extends CatalogRunRefDTO {
  state: RunUnitState;
}
