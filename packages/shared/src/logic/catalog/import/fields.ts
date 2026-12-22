/** Markets, status, gen, remark …: what a file says of a model besides its IDs and its spec. */
import type { CatalogMarketStatus } from '../../../enums';
import {
  CATALOG_IMPORT_KEPT_FIELDS,
  type CatalogImportDecisions,
  type CatalogImportKeptField,
} from '../../../schemas/catalog-import';
import { catalogCodeKey } from '../codes';
import { normalizeMarkets } from '../markets';
import { noFindings, type CatalogImportAnswers, type CatalogImportFindings } from './answers';
import { catalogModelRef, type CatalogImportPair } from './models';
import type { CatalogImportStoredModel, CatalogModelValues } from './types';
import type {
  CatalogLastFileFields,
  CatalogWorkbookField,
  CatalogWorkbookFields,
  CatalogWorkbookModel,
} from './workbook';

type UseFileField = CatalogImportDecisions['useFileFields'][number];
export const fileFieldKey = (c: UseFileField) => `${catalogCodeKey(c.code)}:${c.field}`;

export interface CatalogImportFields extends CatalogImportFindings {
  create: CatalogModelValues | null;
  update: Partial<CatalogModelValues>;
  /** The whole new "last file"; null = as it is. */
  workbookFields: CatalogLastFileFields | null;
  /** The status after the import. */
  marketStatus: CatalogMarketStatus;
}

/** In any order: the database does not keep the order of the keys. */
function differ(remembered: CatalogLastFileFields, before: CatalogLastFileFields): boolean {
  const { given: a, ...now } = remembered;
  const { given: b, ...last } = before;
  const keys = Object.keys({ ...now, ...last }) as (keyof typeof now)[];
  const changed = keys.some((k) => JSON.stringify(now[k]) !== JSON.stringify(last[k]));
  return changed || ((a !== undefined || b !== undefined) && differ(a ?? {}, b ?? {}));
}

/** Nothing is '' for a text, `unknown` for the fitment, [] for markets and null for the status. */
const isBlank = (value: string | readonly string[] | null | undefined): boolean =>
  !value || value.length === 0 || value === 'unknown';

/** What to remember of the file; a value that it does not state stays as it was. */
function lastFile(
  last: CatalogLastFileFields,
  { code, fields }: CatalogWorkbookModel,
): CatalogLastFileFields {
  const now = { ...last, ...fields };
  const given = Object.fromEntries(
    (Object.keys(now) as (keyof typeof now)[]).flatMap((key) => {
      if (key === 'code' || key === 'given' || !isBlank(now[key])) return [];
      const value = isBlank(last[key]) ? last.given?.[key] : last[key];
      return value === undefined ? [] : [[key, value]];
    }),
  ) as CatalogWorkbookFields;
  const { given: _, ...rest } = now;
  return { ...rest, code, ...(Object.keys(given).length > 0 && { given }) };
}

/** A text value as the form of the file: '' = nothing. */
const textOf = (values: CatalogModelValues, field: CatalogImportKeptField): string =>
  values[field] ?? '';

const setText = (
  values: Partial<CatalogModelValues>,
  field: CatalogImportKeptField,
  value: string,
): void => {
  Object.assign(values, { [field]: value === '' && field !== 'gen' ? null : value });
};

export function compareCatalogFields(
  pair: CatalogImportPair,
  useFile: CatalogImportAnswers<UseFileField>,
): CatalogImportFields {
  return pair.stored ? changedFields(pair, pair.stored, useFile) : newModel(pair);
}

/** A new model is added also without a market, gen or status; what is missing is told. */
function newModel(pair: CatalogImportPair): CatalogImportFields {
  const found = noFindings();
  const { code, fields } = pair.file;
  const marketStatus = fields.marketStatus ?? 'current';
  const create: CatalogModelValues = {
    code,
    markets: normalizeMarkets(fields.markets ?? []),
    marketStatus,
    gen: fields.gen ?? '',
    fitment: fields.fitment ?? 'unknown',
    remark: fields.remark || null,
    remoteCode: fields.remoteCode || null,
    manualUrl: fields.manualUrl || null,
  };
  const missing = (field: 'markets' | 'marketStatus' | 'gen') =>
    found.warnings.push({ kind: 'field_missing', modelId: null, code, field });
  if (create.markets.length === 0) missing('markets');
  if (!fields.marketStatus) missing('marketStatus');
  if (create.gen === '') missing('gen');
  return { ...found, create, update: {}, workbookFields: lastFile({}, pair.file), marketStatus };
}

/**
 * Per value: what the last file said already changes nothing. A blank keeps the value. A text that
 * was typed in TMT stays unless the person takes the one of the file; markets are only added, and
 * Discontinued stays. Only what the file has is remembered.
 */
function changedFields(
  pair: CatalogImportPair,
  stored: CatalogImportStoredModel,
  useFile: CatalogImportAnswers<UseFileField>,
): CatalogImportFields {
  const found = noFindings();
  const update: Partial<CatalogModelValues> = {};
  const { code, fields } = pair.file;
  const last = stored.workbookFields ?? {};
  const ref = catalogModelRef(pair);
  const about = { modelId: stored.id, code };
  /** The last value that a file had for it. */
  const fromFile = <K extends CatalogWorkbookField>(field: K) =>
    isBlank(last[field]) ? last.given?.[field] : last[field];
  const blank = (field: CatalogWorkbookField, value: string) =>
    found.warnings.push({ kind: 'field_blank', ...about, field, value });

  for (const field of CATALOG_IMPORT_KEPT_FIELDS) {
    const said = fields[field];
    if (said === undefined || said === last[field]) continue;
    const value = textOf(stored, field);
    if (isBlank(said)) {
      // Told once: not when the last file had none either.
      const known = last[field] !== undefined && isBlank(last[field]);
      if (!isBlank(value) && !known) blank(field, value);
      continue;
    }
    if (said === value) continue;
    if (!isBlank(value) && value !== fromFile(field)) {
      const taken = useFile.take(fileFieldKey({ code, field })) !== undefined;
      found.warnings.push({ kind: 'field_kept', ...about, field, value, fileValue: said, taken });
      if (!taken) continue;
    }
    setText(update, field, said);
    found.changes.push({ kind: 'field', ...ref, field, before: value, after: said });
  }

  if (fields.markets?.length === 0 && last.markets?.length !== 0 && stored.markets.length > 0) {
    blank('markets', stored.markets.join(', '));
  }
  const added = (fields.markets ?? []).filter(
    (m) => !last.markets?.includes(m) && !stored.markets.includes(m),
  );
  if (added.length > 0) {
    update.markets = normalizeMarkets([...stored.markets, ...added]);
    const [before, after] = [stored.markets, update.markets];
    found.changes.push({ kind: 'field', ...ref, field: 'markets', before, after });
  }

  const status = fields.marketStatus;
  if (status === null && last.marketStatus !== null) blank('marketStatus', stored.marketStatus);
  if (status && status !== last.marketStatus && status !== stored.marketStatus) {
    const before = stored.marketStatus;
    if (before === 'discontinued') {
      found.warnings.push({ kind: 'discontinued_kept', ...about, fileValue: status });
    } else {
      update.marketStatus = status;
      const typedInTmt = before !== fromFile('marketStatus');
      found.changes.push({ kind: 'market_status', ...ref, before, after: status, typedInTmt });
    }
  }

  const remembered = lastFile(last, pair.file);
  return {
    ...found,
    create: null,
    update,
    workbookFields: differ(remembered, last) ? remembered : null,
    marketStatus: update.marketStatus ?? stored.marketStatus,
  };
}
