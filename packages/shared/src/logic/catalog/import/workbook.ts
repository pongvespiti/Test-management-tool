/**
 * What the reader of the model workbook returns (`packages/excel`). It knows nothing of the
 * catalog. A value the file does not state is left out: no such column or row, or a cell that
 * could not be read (then with a warning). A blank cell is stated: `unknown`, `''`, `[]` or null.
 */
import type {
  CatalogControlPath,
  CatalogFitment,
  CatalogIdPlace,
  CatalogMarketStatus,
  CatalogSpecValue,
} from '../../../enums';

/** The file has only the indoor IDs: its SW ID and its EEPROM ID. */
export const CATALOG_WORKBOOK_ID_PLACES = [
  'swIndoor',
  'eepromIndoor',
] as const satisfies readonly CatalogIdPlace[];
export type CatalogWorkbookIdPlace = (typeof CATALOG_WORKBOOK_ID_PLACES)[number];

/** Values of a model besides its IDs and its spec. */
export interface CatalogWorkbookFields {
  /** As `normalizeMarkets` gives them; [] = blank. */
  markets?: string[];
  /** Null = blank. */
  marketStatus?: Exclude<CatalogMarketStatus, 'discontinued'> | null;
  gen?: string;
  /** `unknown` = blank. */
  fitment?: CatalogFitment;
  remark?: string;
  remoteCode?: string;
  /** The first link in a function cell of the model (`isCatalogManualUrl`); '' = no link. */
  manualUrl?: string;
}
export type CatalogWorkbookField = keyof CatalogWorkbookFields;

/** What is kept with a model of the last file that had it (`catalog_models.workbook_fields`). */
export interface CatalogLastFileFields extends CatalogWorkbookFields {
  /** The code in the file: a model that gets a new code in TMT is still found by it. */
  code?: string;
  /** For a value that is blank now: the last one a file had, so that it is not taken for typed. */
  given?: CatalogWorkbookFields;
}

/** A function column. Two columns never have the same `headerKey`: the first one counts. */
export interface CatalogWorkbookColumn {
  /** `catalogFunctionKey(groupName, name)`. */
  headerKey: string;
  /** As the file writes them, `normalizeCatalogName`; the group is '' when there is none. */
  groupName: string;
  name: string;
  /** Cells with O, X or a triangle. */
  markCount: number;
}

export interface CatalogWorkbookCell {
  headerKey: string;
  controlPath: CatalogControlPath;
  /** `unknown` = blank. */
  value: CatalogSpecValue;
}

export interface CatalogWorkbookModel {
  /** `normalizeCatalogCode`; no two models have the same `catalogCodeKey`: the first one counts. */
  code: string;
  /** `normalizeCatalogId`; '' = blank or "Not found". */
  ids: Partial<Record<CatalogWorkbookIdPlace, string>>;
  fields: CatalogWorkbookFields;
  cells: CatalogWorkbookCell[];
}

/** Rows and columns as Excel names them: row 1 is the first, column `A`. */
export type CatalogWorkbookWarning =
  /** Another text than O, X, triangle or a link. */
  | {
      kind: 'mark_unreadable';
      code: string;
      row: number;
      controlPath: CatalogControlPath;
      headerKey: string;
      groupName: string;
      name: string;
      text: string;
    }
  | {
      kind: 'id_unreadable';
      code: string;
      row: number;
      place: CatalogWorkbookIdPlace;
      text: string;
    }
  /** Too long, not a market code, another word than new or current, a link that is not http(s) … */
  | {
      kind: 'field_unreadable';
      code: string;
      row: number;
      field: CatalogWorkbookField;
      text: string;
    }
  /** The row neither says app nor remote; its marks are not read. */
  | { kind: 'path_unreadable'; code: string; row: number; text: string }
  /** The model has no row for this path. */
  | { kind: 'path_missing'; code: string; row: number; controlPath: CatalogControlPath }
  /** The whole model is not read. */
  | { kind: 'code_unreadable'; row: number; text: string }
  /** `rows`: the one that counts first. */
  | { kind: 'duplicate_model'; code: string; rows: number[] }
  | { kind: 'duplicate_header'; groupName: string; name: string; columns: string[] }
  /** A header longer than `MAX_CATALOG_HEADER_KEY`; the column is not read. */
  | { kind: 'header_unreadable'; column: string; text: string }
  /** The sheet is larger than the limit; `row` is the last one that was read. */
  | { kind: 'sheet_cut'; row: number };

export interface CatalogWorkbook {
  sheet: string;
  /** In the order of the file. */
  columns: CatalogWorkbookColumn[];
  models: CatalogWorkbookModel[];
  warnings: CatalogWorkbookWarning[];
}
