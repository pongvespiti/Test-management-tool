/** What the comparison of an import needs of the catalog, and what it says to write. */
import type { CatalogFunctionRefDTO, CatalogIds, CatalogSetDTO, UserRef } from '../../../dto';
import type { CatalogImportPreviewDTO } from '../../../dto-catalog-import';
import type {
  CatalogControlPath,
  CatalogFitment,
  CatalogMarketStatus,
  CatalogPeriodSource,
  CatalogSetLabel,
  CatalogSpecSource,
  CatalogSpecValue,
} from '../../../enums';
import type { CatalogStoredPeriod } from '../periods';
import type { CatalogLastFileFields, CatalogWorkbookIdPlace } from './workbook';

export interface CatalogImportStoredSet extends CatalogSetDTO {
  /**
   * `corrected_to_id` is set: the record was a typing mistake. Recorded again it counts as a new
   * set, so its label does not hold.
   */
  correctedAway: boolean;
}

/** The values of a model that a file can change. */
export interface CatalogModelValues {
  code: string;
  markets: string[];
  marketStatus: CatalogMarketStatus;
  gen: string;
  remark: string | null;
  fitment: CatalogFitment;
  remoteCode: string | null;
  manualUrl: string | null;
}

export interface CatalogImportStoredClass {
  id: number;
  size: number;
  code: string;
  isReference: boolean;
  retired: boolean;
  /** In any order. */
  periods: (CatalogStoredPeriod & {
    source: CatalogPeriodSource;
    recordedBy: UserRef | null;
    recordedAt: string;
  })[];
}

export interface CatalogImportStoredSpec {
  functionId: number;
  controlPath: CatalogControlPath;
  value: CatalogSpecValue;
  workbookValue: CatalogSpecValue | null;
  source: CatalogSpecSource;
}

export interface CatalogImportStoredModel extends CatalogModelValues {
  id: number;
  refNo: string;
  retired: boolean;
  /** `missing_since_import_id` is set. */
  missing: boolean;
  /** `workbook_sw_id` and `workbook_eeprom_id`; null = no file said anything. */
  workbookIds: Record<CatalogWorkbookIdPlace, string | null>;
  /** `workbook_fields`. */
  workbookFields: CatalogLastFileFields | null;
  classes: CatalogImportStoredClass[];
  /** Also those with the value `unknown` and those of retired functions. */
  specs: CatalogImportStoredSpec[];
}

/** The whole catalog, retired records included. */
export interface CatalogImportState {
  /** `latestCalendarDate(now)`. */
  latestDate: string;
  sizes: { size: number; retired: boolean }[];
  functions: (CatalogFunctionRefDTO & { retired: boolean })[];
  /**
   * `catalog_function_headers`; `functionId` null = ignored, `ignoredEmpty` = while the column had
   * no mark.
   */
  headers: { headerKey: string; functionId: number | null; ignoredEmpty: boolean }[];
  /** Every set, also those that no class uses. */
  sets: CatalogImportStoredSet[];
  models: CatalogImportStoredModel[];
}

/** A new function; the header `headerKey` and the cells with this key belong to it. */
export interface CatalogImportFunctionWrite {
  headerKey: string;
  groupName: string;
  name: string;
  groupOrder: number;
  sortOrder: number;
}

/** A column that is read; `functionId` null = the function that is added for it. */
export interface CatalogImportReadColumn {
  headerKey: string;
  functionId: number | null;
  functionName: string;
}

/** What a header stands for from now on; `added` = the new function with the same key. */
export type CatalogImportHeaderWrite = { headerKey: string } & (
  | { target: 'function'; functionId: number }
  | { target: 'added' }
  | { target: 'ignored'; empty: boolean }
);

/** A change of the set of a class: for `setClassConfiguration` or `correctClassConfigurations`. */
export type CatalogImportSetWrite = {
  /** Null = the class that `reference` makes. */
  classId: number | null;
  ids: CatalogIds;
  /** Settled for all models of the file. */
  label: CatalogSetLabel;
} & (
  | { kind: 'record'; validFrom: string | null }
  /** Write those with another `label` than `wrongLabel` last: by then the right set is there. */
  | { kind: 'correct'; wrongSetId: number; wrongLabel: CatalogSetLabel; reason: string }
);

/** A stored spec row after the import: a new one, another value, or only another last file value. */
export interface CatalogImportCellWrite {
  headerKey: string;
  /** Null = the function that is added for `headerKey`. */
  functionId: number | null;
  controlPath: CatalogControlPath;
  before: CatalogSpecValue;
  /** The same as `before` when only `workbookValue` changes: no history. */
  value: CatalogSpecValue;
  workbookValue: CatalogSpecValue;
  source: CatalogSpecSource;
}

/** Everything to write for one model; what is null or empty stays as it is. */
export interface CatalogImportModelWrite {
  /** The code of the model after the import; TMT keeps its spelling when only `-` or `/` differ. */
  code: string;
  /** Null = `create` has the values of a new model. */
  modelId: number | null;
  create: CatalogModelValues | null;
  /** Changed values; with `code` the classes get their new codes too. */
  update: Partial<CatalogModelValues>;
  /** `workbook_sw_id` and `workbook_eeprom_id`. */
  workbookIds: Partial<Record<CatalogWorkbookIdPlace, string | null>>;
  /** The whole new value of `workbook_fields`. */
  workbookFields: CatalogLastFileFields | null;
  /** The class that becomes the reference class; `classId` null = a new class of this size. */
  reference: { classId: number | null; size: number } | null;
  set: CatalogImportSetWrite | null;
  cells: CatalogImportCellWrite[];
  /** Clears `missing_since_import_id`. */
  found: boolean;
}

/** In the order in which they can be written. */
export interface CatalogImportWrites {
  /** Sizes to add to the list. */
  sizes: number[];
  functions: CatalogImportFunctionWrite[];
  headers: CatalogImportHeaderWrite[];
  /** Every column that is read: its functions are `catalog_imports.function_ids`. */
  readColumns: CatalogImportReadColumn[];
  /** Only models with something to write. */
  models: CatalogImportModelWrite[];
  /** Models that get `missing_since_import_id`: not in the file, and in the last one they were. */
  missingModelIds: number[];
}

export interface CatalogImportComparison extends Omit<
  CatalogImportPreviewDTO,
  'fileName' | 'sheet' | 'fingerprint'
> {
  /** Only to be used when `problems` is empty. */
  writes: CatalogImportWrites;
}
