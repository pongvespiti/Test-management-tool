/** Responses of the Excel import of the product catalog (`/catalog/imports`). */
import type { CatalogIds, CatalogPeriodOverlapDetails, CatalogSetDTO, UserRef } from './dto';
import type {
  CatalogControlPath,
  CatalogMarketStatus,
  CatalogPeriodSource,
  CatalogSetLabel,
  CatalogSpecValue,
} from './enums';
import type {
  CatalogWorkbookField,
  CatalogWorkbookIdPlace,
  CatalogWorkbookWarning,
} from './logic/catalog/import/workbook';
import type { CatalogImportDecisions, CatalogImportIdAction } from './schemas/catalog-import';

/** Models of the file by what the import does with them, and those the file does not have. */
export interface CatalogImportStatsDTO {
  /** In the file: the sum of the next four. */
  models: number;
  added: number;
  /** With a change, or with a question about its IDs that is still open. */
  changed: number;
  /** Nothing changes, but there is a warning. */
  warningOnly: number;
  same: number;
  /** In TMT (not retired) and not in the file. */
  missing: number;
}

/** A model of the file, in the order of the file. */
export interface CatalogImportModelDTO {
  /** As in the file; the key of the decisions about it. */
  code: string;
  /** Null = not in TMT yet. */
  modelId: number | null;
  refNo: string | null;
  status: 'added' | 'changed' | 'warning' | 'same';
  /** As they are after the import. */
  markets: string[];
  gen: string;
  /** What the file says; '' = none, null = it could not be read or there is no such column. */
  ids: Record<CatalogWorkbookIdPlace, string | null>;
}

/**
 * A function column nobody has decided about. An answer is always needed; `suggestion` is the one
 * to choose beforehand (null = the person has to choose).
 */
export interface CatalogImportHeaderDTO {
  headerKey: string;
  groupName: string;
  name: string;
  /** Cells with O, X or a triangle. */
  markCount: number;
  suggestion: 'add' | 'ignore' | null;
  /** False: no group, or a name that is too long; `add` is refused. */
  canAdd: boolean;
}

/**
 * A model that is not in the file while the file has new codes. An answer is always needed: `keep`
 * (two models) or `rename` (same model, one of `newCodes`).
 */
export interface CatalogImportMissingDTO {
  modelId: number;
  refNo: string;
  code: string;
  newCodes: string[];
  /** `keep` when an earlier file did not have the model either. */
  suggestion: 'keep' | null;
}

/** A set the class gets when the person says fill or new set. */
export interface CatalogImportNewSetDTO {
  /** Outdoor IDs are not in the file, so they start as not recorded. */
  ids: CatalogIds;
  /** The label to choose beforehand, and the one used when none is sent. */
  label: CatalogSetLabel;
  /** The set is there already: no other label is possible. */
  labelFixed: boolean;
}

/** What can be done with the IDs of the file when they belong to this class. */
export interface CatalogImportClassDTO {
  classId: number;
  size: number;
  code: string;
  /** What the class uses now; null = nothing recorded. */
  current: {
    set: CatalogSetDTO;
    validFrom: string | null;
    source: CatalogPeriodSource;
    recordedBy: UserRef | null;
    recordedAt: string;
  } | null;
  /** The possible answers. Only `keep` = the class has these IDs already. */
  actions: CatalogImportIdAction[];
  /** Where the file has another ID than the class. */
  changed: CatalogWorkbookIdPlace[];
  /** For `fill` and `new_set`. */
  newSet: CatalogImportNewSetDTO | null;
  /** Starts possible for `new_set`; `fill` has an unknown start. */
  start: CatalogPeriodOverlapDetails | null;
  /** For `correct`; the outdoor IDs stay. */
  correction: {
    ids: CatalogIds;
    label: CatalogSetLabel;
    /** Other classes that use or used the wrong set; they keep it. */
    otherClassCodes: string[];
  } | null;
}

/** The IDs of one model that need to go somewhere. */
export interface CatalogImportIdsDTO {
  code: string;
  modelId: number | null;
  refNo: string | null;
  /** True: an answer is needed. False: the IDs fill the reference class unless something else is said. */
  required: boolean;
  /** Size of the reference class; null = none yet. */
  referenceSize: number | null;
  /** Classes in use of the model, by size. */
  classes: CatalogImportClassDTO[];
  /** For a size the model has no class of; the only answer is `fill`. */
  newClass: CatalogImportNewSetDTO;
}

/** The model of a change; `modelId` is null in a preview when the model is added. */
export interface CatalogImportModelRef {
  code: string;
  modelId: number | null;
  refNo: string | null;
}

/** Four IDs with their label. */
export interface CatalogImportSetValues extends CatalogIds {
  label: CatalogSetLabel;
}

/** One line of "what changes". An added model is one line, with its values and spec. */
export type CatalogImportChangeDTO =
  | (CatalogImportModelRef & {
      kind: 'added';
      markets: string[];
      gen: string;
      marketStatus: CatalogMarketStatus;
      /** Known spec values it gets. */
      specCount: number;
    })
  /** The same model with a new code; `before` is the old one. */
  | (CatalogImportModelRef & { kind: 'renamed'; before: string })
  /** `asked`: the answer to a question (`CatalogImportIdsDTO.required`). */
  | (CatalogImportModelRef & {
      kind: 'ids';
      action: Extract<CatalogImportIdAction, 'fill' | 'new_set' | 'correct'>;
      size: number;
      classCode: string;
      before: CatalogImportSetValues | null;
      after: CatalogImportSetValues;
      validFrom: string | null;
      asked: boolean;
    })
  /** Another class becomes the reference class and its set stays; `before` is the old size. */
  | (CatalogImportModelRef & {
      kind: 'reference';
      size: number;
      classCode: string;
      before: number | null;
    })
  /** `typedInTmt`: the old value was typed in TMT, not taken from a file. */
  | (CatalogImportModelRef & {
      kind: 'spec';
      /** Null = the function is added too. */
      functionId: number | null;
      functionName: string;
      controlPath: CatalogControlPath;
      before: CatalogSpecValue;
      after: CatalogSpecValue;
      typedInTmt: boolean;
    })
  | (CatalogImportModelRef & {
      kind: 'market_status';
      before: CatalogMarketStatus;
      after: CatalogMarketStatus;
      typedInTmt: boolean;
    })
  /** `before` '' = nothing. */
  | (CatalogImportModelRef & {
      kind: 'field';
      field: Exclude<CatalogWorkbookField, 'marketStatus'>;
      before: string | string[];
      after: string | string[];
    })
  | { kind: 'function'; groupName: string; name: string }
  | { kind: 'size'; size: number };

/** What the comparison warns about. No warning stops an import. */
export type CatalogCompareWarning =
  /** Blank in the file: the known value stays. `cleared`: the person chose "Set to not known". */
  | {
      kind: 'cell_blank';
      code: string;
      functionId: number;
      functionName: string;
      controlPath: CatalogControlPath;
      value: CatalogSpecValue;
      cleared: boolean;
    }
  /** Blank or "Not found" in the file: the known ID stays. */
  | {
      kind: 'id_blank';
      code: string;
      classCode: string;
      place: CatalogWorkbookIdPlace;
      value: string;
    }
  /** The last file had a value, this one is blank: the value stays. */
  | { kind: 'field_blank'; code: string; field: CatalogWorkbookField; value: string }
  /** A value typed in TMT stays, unless the person chose the one of the file (`taken`). */
  | {
      kind: 'field_kept';
      code: string;
      field: CatalogWorkbookField;
      value: string;
      fileValue: string;
      taken: boolean;
    }
  | { kind: 'discontinued_kept'; code: string; fileValue: CatalogMarketStatus }
  /** A new model without this value: it is added with an empty one, or as Current. */
  | {
      kind: 'field_missing';
      code: string;
      field: Extract<CatalogWorkbookField, 'markets' | 'marketStatus' | 'gen'>;
    }
  /** Without `adding` the class and its IDs are left out, and asked again with the next file. */
  | { kind: 'size_unknown'; code: string; size: number; adding: boolean }
  /** Retired records are skipped: nothing of the file is taken or remembered until Restore. */
  | { kind: 'reference_retired'; code: string; classCode: string }
  | { kind: 'model_retired'; code: string }
  | { kind: 'function_retired'; functionId: number; groupName: string; name: string }
  /** Two columns stand for one function; this one is not read, the other one is. */
  | {
      kind: 'function_twice';
      groupName: string;
      name: string;
      readGroupName: string;
      readName: string;
    }
  /** In TMT and not in the file: it stays, with a flag. `since`: an earlier file missed it too. */
  | { kind: 'model_missing'; code: string; since: boolean };

/** `modelId`: the model to open; null when there is none (yet). */
export type CatalogImportWarningDTO = { modelId: number | null } & (
  CatalogWorkbookWarning | CatalogCompareWarning
);

/** An answer that is missing or does not fit. Any = Confirm is refused (422). */
export interface CatalogImportProblemDTO {
  /** Which list of the decisions, and the entry in it: a header key, a model id or a code. */
  list: keyof CatalogImportDecisions;
  key: string;
  /**
   * `missing`: still open. `not_asked`: there is no such question (any more). `not_possible`: not
   * one of the answers. `function_taken`: another column of the file stands for that function.
   * `code_taken`: another model has the class code `code`. `size_retired`: restore the size first.
   * `start`: not between the dates of `start`. `label`: other models make the same set, or it is
   * there, with the label `label`.
   */
  problem:
    | 'missing'
    | 'not_asked'
    | 'not_possible'
    | 'function_taken'
    | 'code_taken'
    | 'size_retired'
    | 'start'
    | 'label';
  code?: string;
  start?: CatalogPeriodOverlapDetails;
  label?: CatalogSetLabel;
}

/** `POST /catalog/imports/preview`: what the file would do with the decisions sent so far. */
export interface CatalogImportPreviewDTO {
  fileName: string;
  sheet: string;
  /** Send it back to confirm; it stands for this file and this state of the catalog. */
  fingerprint: string;
  stats: CatalogImportStatsDTO;
  models: CatalogImportModelDTO[];
  headers: CatalogImportHeaderDTO[];
  /** Functions that have a column in the file already: no header can be the same as these. */
  functionIdsInFile: number[];
  missing: CatalogImportMissingDTO[];
  ids: CatalogImportIdsDTO[];
  /** With the decisions sent; an open question with a suggestion counts as answered that way. */
  changes: CatalogImportChangeDTO[];
  warnings: CatalogImportWarningDTO[];
  /** Empty = Confirm is possible. */
  problems: CatalogImportProblemDTO[];
}

export type CatalogImportSummaryKind =
  | 'models_added'
  | 'models_renamed'
  | 'functions_added'
  | 'sizes_added'
  | 'sets_recorded'
  | 'sets_corrected'
  | 'references_changed'
  | 'spec_changed'
  | 'market_status_changed'
  | 'fields_changed'
  | 'models_missing';

/** One line of "what was imported"; only those with a count above 0. */
export interface CatalogImportSummaryLineDTO {
  kind: CatalogImportSummaryKind;
  count: number;
  /** Each once: model codes, class codes, sizes or function names. */
  where: { text: string; modelId: number | null }[];
}

/** `GET /catalog/imports`, newest first. */
export interface CatalogImportDTO {
  id: number;
  fileName: string;
  sheet: string;
  importedBy: UserRef | null;
  importedAt: string;
  stats: CatalogImportStatsDTO;
}

/** What is kept of a confirmed import. */
export interface CatalogImportDiffDTO {
  summary: CatalogImportSummaryLineDTO[];
  changes: CatalogImportChangeDTO[];
  warnings: CatalogImportWarningDTO[];
}

/** `GET /catalog/imports/:id`, and the answer of `POST /catalog/imports`. */
export interface CatalogImportDetailDTO extends CatalogImportDTO, CatalogImportDiffDTO {
  /** Answers the person gave (`countCatalogImportChoices`). */
  choiceCount: number;
}

/** The import a change came from. */
export interface CatalogImportRefDTO {
  id: number;
  fileName: string;
}

/** `details` of 422 `CATALOG_IMPORT_NO_MODELS`: no column for the model code. */
export interface CatalogImportNoModelsDetails {
  sheet: string;
  /** The headers that were found. */
  headers: string[];
}

/** `details` of 422 `CATALOG_IMPORT_DECISIONS`. */
export interface CatalogImportDecisionsDetails {
  problems: CatalogImportProblemDTO[];
}
