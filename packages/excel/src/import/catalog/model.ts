/** One model of the sheet: its IDs, fields and spec cells, from all its rows. */
import {
  CATALOG_CONTROL_PATHS,
  CATALOG_LIMITS,
  CATALOG_WORKBOOK_ID_PLACES,
  normalizeMarkets,
  type CatalogWorkbookField,
  type CatalogWorkbookModel,
  type CatalogWorkbookWarning,
} from '@tmt/shared';
import type { CatalogIdentityField } from './aliases';
import type { CatalogBlock } from './blocks';
import type { CatalogColumns } from './columns';
import { readControlPath } from './control-path';
import { chooseManualLink, linksInCell, type FoundLink } from './manual-links';
import { readCatalogMark } from './marks';
import type { CatalogSheet, ShownText } from './sheet';
import { isDash, quoted } from './text';
import { FIELD_READERS, readMarkets, readUnitId } from './values';

export interface ReadModel {
  model: CatalogWorkbookModel;
  warnings: CatalogWorkbookWarning[];
}

interface FoundText extends ShownText {
  row: number;
}

export function readCatalogModel(
  sheet: CatalogSheet,
  columns: CatalogColumns,
  block: CatalogBlock,
  code: string,
): ReadModel {
  const model: CatalogWorkbookModel = { code, ids: {}, fields: {}, cells: [] };
  const warnings: CatalogWorkbookWarning[] = [];
  readIdentity(sheet, columns, block, model, warnings);
  warnPaths(block, code, warnings);
  readSpec(sheet, columns, block, model, warnings);
  return { model, warnings };
}

/** The different texts of a column in the rows of the model; undefined = no such column. */
function textsIn(
  sheet: CatalogSheet,
  { fields }: CatalogColumns,
  { rows }: CatalogBlock,
  field: CatalogIdentityField,
): FoundText[] | undefined {
  const col = fields.get(field);
  if (col === undefined) return undefined;
  const texts = rows.map(({ row }) => ({ row, ...sheet.shown(row, col) }));
  const filled = texts.filter((t) => t.text !== '');
  return filled.filter((t, i) => filled.findIndex((x) => x.text === t.text) === i);
}

/**
 * The one value of a field. Left out (undefined) when a text cannot be read or the rows of the
 * model say different things; `bad` gets the texts to tell.
 */
function oneValue<T>(
  texts: readonly FoundText[],
  read: (shown: ShownText) => T | null,
  bad: (text: FoundText) => void,
): T | undefined {
  const blank = read({ text: '', sure: true })!;
  const values = texts.map((text) => ({ text, value: read(text) }));
  const unread = values.filter((v) => v.value === null);
  const said = values.filter((v) => v.value !== null && v.value !== blank);
  const others = said.filter((v) => v.value !== said[0]!.value);
  for (const { text } of [...unread, ...others]) bad(text);
  if (unread.length > 0 || others.length > 0) return undefined;
  return said[0]?.value ?? blank;
}

function readIdentity(
  sheet: CatalogSheet,
  columns: CatalogColumns,
  block: CatalogBlock,
  { code, ids, fields }: CatalogWorkbookModel,
  warnings: CatalogWorkbookWarning[],
): void {
  const texts = (field: CatalogIdentityField) => textsIn(sheet, columns, block, field);
  const badField = (field: CatalogWorkbookField) => (t: FoundText) => {
    warnings.push({ kind: 'field_unreadable', code, row: t.row, field, text: quoted(t.text) });
  };

  for (const place of CATALOG_WORKBOOK_ID_PLACES) {
    const found = texts(place);
    const id =
      found &&
      oneValue(found, readUnitId, ({ row, text }) => {
        warnings.push({ kind: 'id_unreadable', code, row, place, text: quoted(text) });
      });
    if (id !== undefined) ids[place] = id;
  }

  const markets = texts('markets');
  if (markets) {
    const value = marketsOf(markets, badField('markets'));
    if (value) fields.markets = value;
  }
  for (const field of ['gen', 'fitment', 'marketStatus', 'remoteCode'] as const) {
    const found = texts(field);
    if (!found) continue;
    const value = oneValue<string>(found, FIELD_READERS[field], badField(field));
    if (value === undefined) continue;
    const stated = field === 'marketStatus' && value === '' ? null : value;
    Object.assign(fields, { [field]: stated });
  }
  const remarks = texts('remark');
  if (remarks) {
    const value = remarkOf(remarks);
    if (value.length <= CATALOG_LIMITS.maxRemark) fields.remark = value;
    else badField('remark')({ row: remarks[0]!.row, text: value, sure: true });
  }
}

/** Markets of both rows together; undefined = one cannot be read. */
function marketsOf(
  texts: readonly FoundText[],
  bad: (text: FoundText) => void,
): string[] | undefined {
  const read = texts.map((text) => ({ text, codes: readMarkets(text) }));
  const unread = read.filter((r) => r.codes === null);
  for (const { text } of unread) bad(text);
  const codes = normalizeMarkets([...new Set(read.flatMap((r) => r.codes ?? []))]);
  if (codes.length > CATALOG_LIMITS.maxMarkets) bad(texts[0]!);
  return unread.length > 0 || codes.length > CATALOG_LIMITS.maxMarkets ? undefined : codes;
}

/** Two different remarks are kept, one below the other. */
const remarkOf = (texts: readonly FoundText[]): string =>
  texts.flatMap(({ text }) => (isDash(text) ? [] : [text])).join('\n');

function warnPaths({ rows }: CatalogBlock, code: string, warnings: CatalogWorkbookWarning[]): void {
  for (const { row, path, pathText } of rows) {
    if (!path) warnings.push({ kind: 'path_unreadable', code, row, text: quoted(pathText) });
  }
  // A row that says neither may be the missing one; that was told.
  if (rows.some((r) => readControlPath(r.pathText) === null)) return;
  for (const controlPath of CATALOG_CONTROL_PATHS) {
    if (rows.some((r) => r.path === controlPath)) continue;
    warnings.push({ kind: 'path_missing', code, row: rows[0]!.row, controlPath });
  }
}

function readSpec(
  sheet: CatalogSheet,
  { functions }: CatalogColumns,
  { rows }: CatalogBlock,
  { code, fields, cells }: CatalogWorkbookModel,
  warnings: CatalogWorkbookWarning[],
): void {
  const links: FoundLink[] = [];
  for (const { row, path: controlPath } of rows) {
    for (const { col, headerKey, groupName, name } of functions) {
      const text = sheet.text(row, col);
      const found = linksInCell(text, sheet.link(row, col));
      links.push(...found.map((url) => ({ row, url })));
      if (!controlPath) continue;
      const value = readCatalogMark(text);
      // Beside a link only a mark is a value; another text is the name of the link.
      if (found.length > 0 && (value === null || value === 'unknown')) continue;
      if (value !== null) cells.push({ headerKey, controlPath, value });
      else {
        const about = { code, row, controlPath, headerKey, groupName, name };
        warnings.push({ kind: 'mark_unreadable', ...about, text: quoted(text) });
      }
    }
  }
  const { manualUrl, refused } = chooseManualLink(links);
  if (manualUrl !== undefined) fields.manualUrl = manualUrl;
  for (const { row, url } of refused) {
    warnings.push({ kind: 'field_unreadable', code, row, field: 'manualUrl', text: quoted(url) });
  }
}
