/**
 * The comparison of an Excel import: the workbook, the catalog and the answers so far give the
 * changes to show, the questions, the warnings and the writes. The preview and the confirm both
 * call `compareCatalogImport`; only the confirm uses the writes, and only without problems.
 *
 * First rule everywhere: what the last file said already changes nothing and asks nothing.
 */
import type {
  CatalogImportChangeDTO,
  CatalogImportIdsDTO,
  CatalogImportModelDTO,
} from '../../../dto-catalog-import';
import type { CatalogImportDecisions } from '../../../schemas/catalog-import';
import { catalogCodeKey } from '../codes';
import { CatalogImportAnswers, noFindings, type CatalogImportFindings } from './answers';
import { clearCellKey, compareCatalogCells } from './cells';
import { resolveCatalogColumns } from './columns';
import { compareCatalogFields, fileFieldKey } from './fields';
import {
  catalogSizesWith,
  planCatalogIds,
  settleCatalogLabels,
  toCatalogSetWrite,
  type CatalogIdContext,
  type CatalogIdPlan,
} from './id-answers';
import { catalogLabels, findCatalogIds, toCatalogIdsDTO, type CatalogIdCase } from './id-options';
import {
  CatalogClassCodes,
  catalogModelRef,
  matchCatalogModels,
  type CatalogImportPair,
} from './models';
import type { CatalogImportComparison, CatalogImportModelWrite, CatalogImportState } from './types';
import { CatalogSetIndex } from './set-index';
import {
  catalogModelStatus,
  catalogReaderWarnings,
  countCatalogStatuses,
  type CatalogImportModelFindings,
} from './statuses';
import type { CatalogWorkbook } from './workbook';

/** One model of the file with everything found about it. */
interface ModelResult extends CatalogImportModelFindings {
  write: CatalogImportModelWrite;
  markets: string[];
  gen: string;
  ids: CatalogIdCase | null;
}

export function compareCatalogImport(
  file: CatalogWorkbook,
  state: CatalogImportState,
  decisions: CatalogImportDecisions,
): CatalogImportComparison {
  const columns = resolveCatalogColumns(file.columns, state, decisions.headers);
  const codes = new CatalogClassCodes(state.models);
  const matches = matchCatalogModels(file, state, codes, decisions.missing);
  const clear = new CatalogImportAnswers('clearCells', decisions.clearCells, clearCellKey, (d) =>
    [d.code, d.functionId, d.controlPath].join(':'),
  );
  const useFile = new CatalogImportAnswers(
    'useFileFields',
    decisions.useFileFields,
    fileFieldKey,
    (d) => `${d.code}:${d.field}`,
  );
  const sets = new CatalogSetIndex(state);

  const results = matches.pairs.map((pair) => {
    const result = emptyResult(pair);
    const { stored } = pair;
    if (stored?.retired) {
      const { code } = pair.file;
      result.warnings.push({ kind: 'model_retired', modelId: stored.id, code });
      // Only that it is this model; its values are compared after Restore.
      const last = stored.workbookFields;
      if (last?.code !== code) result.write.workbookFields = { ...last, code };
      return result;
    }
    const fields = compareCatalogFields(pair, useFile);
    const cells = compareCatalogCells(pair, columns.read, clear);
    addFindings(result, fields, cells);
    result.markets = fields.create?.markets ?? fields.update.markets ?? result.markets;
    result.gen = fields.create?.gen ?? fields.update.gen ?? result.gen;
    Object.assign(result.write, {
      create: fields.create,
      update: { ...result.write.update, ...fields.update },
      workbookFields: fields.workbookFields,
      cells: cells.writes,
    });
    if (fields.create) {
      const { markets, gen, marketStatus } = fields.create;
      const specCount = cells.writes.filter((c) => c.value !== 'unknown').length;
      const added = { ...catalogModelRef(pair), markets, gen, marketStatus, specCount };
      result.changes.push({ kind: 'added', ...added });
    }
    const ids = findCatalogIds(pair, fields.marketStatus, sets);
    if (ids.kind === 'remember') result.write.workbookIds = pair.file.ids;
    if (ids.kind === 'case') result.ids = ids;
    else if (ids.kind !== 'same') result.warnings.push(...ids.warnings);
    return result;
  });

  const sizes = catalogSizesWith(state.sizes, decisions.ids);
  const context = { sets, codes, sizes, latestDate: state.latestDate };
  const ids = answerIds(results, decisions.ids, context);

  const used = new Set(ids.usedSizes);
  const newSizes = [...sizes].flatMap(([size, s]) => (s.added && used.has(size) ? [size] : []));
  const sizeChanges = newSizes.map((size): CatalogImportChangeDTO => ({ kind: 'size', size }));
  const readable = catalogReaderWarnings(file, results, new Set(columns.read.keys()));
  const missing = matches.notInFile.length;
  return {
    stats: { ...countCatalogStatuses(results, matches.changes, readable), missing },
    models: results.map((r) => toModelDTO(r, catalogModelStatus(r, matches.changes, readable))),
    headers: columns.headers,
    functionIdsInFile: columns.functionIdsInFile,
    missing: matches.missing,
    ids: ids.questions,
    changes: [
      ...columns.changes,
      ...sizeChanges,
      ...matches.changes,
      ...results.flatMap((r) => r.changes),
    ],
    warnings: [
      ...columns.warnings,
      ...results.flatMap((r) => r.warnings),
      ...matches.warnings,
      ...readable,
    ],
    problems: [
      ...columns.problems,
      ...matches.problems,
      ...results.flatMap((r) => r.problems),
      ...ids.notAsked,
      ...clear.notAsked(),
      ...useFile.notAsked(),
    ],
    writes: {
      sizes: newSizes,
      ...columns.writes,
      readColumns: [...columns.read.values()],
      models: results.map((r) => r.write).filter(writesSomething),
      missingModelIds: matches.notInFile.filter((m) => !m.missing).map((m) => m.id),
    },
  };
}

function emptyResult(pair: CatalogImportPair): ModelResult {
  const { stored, code } = pair;
  return {
    ...noFindings(),
    pair,
    markets: stored?.markets ?? [],
    gen: stored?.gen ?? '',
    ids: null,
    write: {
      code,
      modelId: stored?.id ?? null,
      create: null,
      update: stored && stored.code !== code ? { code } : {},
      workbookIds: {},
      workbookFields: null,
      reference: null,
      set: null,
      cells: [],
      found: stored?.missing ?? false,
    },
  };
}

function addFindings(result: ModelResult, ...parts: CatalogImportFindings[]): void {
  for (const { changes, warnings, problems } of parts) {
    result.changes.push(...changes);
    result.warnings.push(...warnings);
    result.problems.push(...problems);
  }
}

/** Puts the answers about IDs into the results; the labels are settled over all models. */
function answerIds(
  results: readonly ModelResult[],
  decisions: CatalogImportDecisions['ids'],
  context: CatalogIdContext,
) {
  const answers = new CatalogImportAnswers(
    'ids',
    decisions,
    (d) => catalogCodeKey(d.code),
    (d) => d.code,
  );
  const cases = results.flatMap((r) => (r.ids ? [{ result: r, ids: r.ids }] : []));
  const labelOf = catalogLabels(
    cases.map((c) => c.ids),
    context.sets,
  );
  const plans = cases.map(({ result, ids }) => {
    const plan = planCatalogIds(ids, answers.take(catalogCodeKey(ids.pair.file.code)), context);
    result.warnings.push(...plan.warnings);
    Object.assign(result.write, {
      workbookIds: plan.workbookIds,
      reference: plan.reference && { classId: plan.reference.classId, size: plan.reference.size },
    });
    const refuse = (problem: NonNullable<CatalogIdPlan['problem']>) =>
      result.problems.push({ list: 'ids', key: ids.pair.file.code, ...problem });
    if (plan.problem) refuse(plan.problem);
    if (plan.reference && !plan.set) result.changes.push(referenceChange(ids, plan.reference));
    return { result, ids, set: plan.set, reference: plan.reference, refuse };
  });

  const withSet = plans.flatMap((p) => (p.set ? [{ ...p, set: p.set }] : []));
  const { labels, refused } = settleCatalogLabels(
    withSet.map((p) => p.set),
    labelOf,
  );
  for (const [i, { result, ids, set, refuse }] of withSet.entries()) {
    const label = labels[i]!;
    if (refused[i]) refuse({ problem: 'label', label });
    result.write.set = toCatalogSetWrite(set, label);
    const { action, size, classCode, before, validFrom } = set;
    result.changes.push({
      kind: 'ids',
      ...catalogModelRef(ids.pair),
      action,
      size,
      classCode,
      before,
      after: { ...set.ids, label },
      validFrom,
      asked: ids.required,
    });
  }
  return {
    questions: cases.map(({ ids }): CatalogImportIdsDTO =>
      toCatalogIdsDTO(ids, labelOf, context.sets, context.latestDate),
    ),
    notAsked: answers.notAsked(),
    usedSizes: plans.flatMap((p) => p.reference?.size ?? []),
  };
}

const referenceChange = (
  { pair, reference }: CatalogIdCase,
  { size, classCode }: NonNullable<CatalogIdPlan['reference']>,
): CatalogImportChangeDTO => ({
  kind: 'reference',
  ...catalogModelRef(pair),
  size,
  classCode,
  before: reference?.size ?? null,
});

function toModelDTO(
  result: ModelResult,
  status: CatalogImportModelDTO['status'],
): CatalogImportModelDTO {
  const { swIndoor = null, eepromIndoor = null } = result.pair.file.ids;
  return {
    ...catalogModelRef(result.pair),
    status,
    markets: result.markets,
    gen: result.gen,
    ids: { swIndoor, eepromIndoor },
  };
}

const writesSomething = (w: CatalogImportModelWrite): boolean =>
  w.create !== null ||
  w.workbookFields !== null ||
  w.reference !== null ||
  w.set !== null ||
  w.found ||
  w.cells.length > 0 ||
  Object.keys(w.update).length > 0 ||
  Object.keys(w.workbookIds).length > 0;
