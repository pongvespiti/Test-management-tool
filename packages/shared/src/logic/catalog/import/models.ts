/** Which model of the catalog each model of the workbook is, and which ones the file misses. */
import type { CatalogImportMissingDTO, CatalogImportModelRef } from '../../../dto-catalog-import';
import type { CatalogImportDecisions } from '../../../schemas/catalog-import';
import { catalogClassCode, catalogCodeKey } from '../codes';
import { CatalogImportAnswers, noFindings, type CatalogImportFindings } from './answers';
import type { CatalogImportState, CatalogImportStoredModel } from './types';
import type { CatalogWorkbook, CatalogWorkbookModel } from './workbook';

/** The class codes there are, so that no new one is given twice. */
export class CatalogClassCodes {
  private readonly owners = new Map<string, { owner: string; code: string }>();

  constructor(models: readonly CatalogImportStoredModel[]) {
    for (const m of models) {
      for (const c of m.classes) {
        this.owners.set(catalogCodeKey(c.code), { owner: catalogCodeKey(m.code), code: c.code });
      }
    }
  }

  /**
   * Gives the class codes of `sizes` to a model, whose code was `ownCode`; returns a code that
   * another model has, or null.
   */
  give(modelCode: string, sizes: readonly number[], ownCode = modelCode): string | null {
    const codes = sizes.map((size) => catalogClassCode(modelCode, size));
    for (const code of codes) {
      const taken = this.owners.get(catalogCodeKey(code));
      if (taken && taken.owner !== catalogCodeKey(ownCode)) return taken.code;
    }
    for (const code of codes) {
      this.owners.set(catalogCodeKey(code), { owner: catalogCodeKey(modelCode), code });
    }
    return null;
  }
}

/** A model of the file with the one of the catalog; `stored` null = it is added. */
export interface CatalogImportPair {
  file: CatalogWorkbookModel;
  stored: CatalogImportStoredModel | null;
  /** The code of the model after the import; the file may have another or a former one. */
  code: string;
}

export interface CatalogImportMatches extends CatalogImportFindings {
  /** In the order of the file. */
  pairs: CatalogImportPair[];
  missing: CatalogImportMissingDTO[];
  /** Models in use that the file does not have; those that get a new code are not among them. */
  notInFile: CatalogImportStoredModel[];
}

export const catalogModelRef = ({ file, stored }: CatalogImportPair): CatalogImportModelRef => ({
  code: file.code,
  modelId: stored?.id ?? null,
  refNo: stored?.refNo ?? null,
});

/**
 * The stored models by the code that the file has for them: their own, else the one of the last
 * file with them, so that a new code typed in TMT does not make another model of the row. Of
 * several with one former code the only one that the last import found counts, else none.
 */
function modelsOfFile(
  codes: readonly string[],
  models: readonly CatalogImportStoredModel[],
): Map<string, CatalogImportStoredModel> {
  const own = new Map(models.map((m) => [catalogCodeKey(m.code), m]));
  const former = new Map<string, CatalogImportStoredModel[]>();
  for (const m of models) {
    const key = catalogCodeKey(m.workbookFields?.code ?? m.code);
    former.set(key, [...(former.get(key) ?? []), m]);
  }
  const keys = codes.map(catalogCodeKey);
  const found = new Map(keys.flatMap((key) => (own.has(key) ? [[key, own.get(key)!]] : [])));
  const taken = new Set(found.values());
  for (const key of keys.filter((k) => !found.has(k))) {
    const possible = (former.get(key) ?? []).filter((m) => !taken.has(m));
    const [only, ...others] = possible.length > 1 ? possible.filter((m) => !m.missing) : possible;
    if (only && others.length === 0) found.set(key, only);
  }
  return found;
}

/**
 * Models are the same when their codes are (`catalogCodeKey`), now or in the last file. While the
 * file has new codes, the person says of each missing model whether it is one of them under a new
 * code.
 */
export function matchCatalogModels(
  file: CatalogWorkbook,
  state: Pick<CatalogImportState, 'models'>,
  codes: CatalogClassCodes,
  decisions: CatalogImportDecisions['missing'],
): CatalogImportMatches {
  const found = noFindings();
  const answers = new CatalogImportAnswers('missing', decisions, (d) => String(d.modelId));
  // Also of a row that could not be read.
  const unread = file.warnings.flatMap((w) => (w.kind === 'code_unreadable' ? [w.text] : []));
  const byKey = modelsOfFile([...file.models.map((m) => m.code), ...unread], state.models);
  const inFile = new Set(byKey.values());
  const absent = state.models.filter((m) => !m.retired && !inFile.has(m));
  /** New codes of the file that no missing model has taken, by key. */
  const free = new Map(
    file.models
      .filter((m) => !byKey.has(catalogCodeKey(m.code)))
      .map((m) => [catalogCodeKey(m.code), m.code]),
  );
  const newCodes = [...free.values()];

  const missing: CatalogImportMissingDTO[] = [];
  const notInFile: CatalogImportStoredModel[] = [];
  const renamed = new Set<CatalogImportStoredModel>();
  for (const model of absent) {
    const answer = newCodes.length > 0 ? answers.take(String(model.id)) : undefined;
    const refuse = (problem: 'missing' | 'not_possible' | 'code_taken', code?: string) =>
      found.problems.push({
        list: 'missing',
        key: String(model.id),
        problem,
        ...(code !== undefined && { code }),
      });
    if (newCodes.length > 0) {
      const { id: modelId, refNo, code } = model;
      const suggestion = model.missing ? 'keep' : null;
      missing.push({ modelId, refNo, code, newCodes, suggestion });
      if (!answer) refuse('missing');
    }
    if (answer?.action !== 'rename') {
      notInFile.push(model);
      continue;
    }
    const key = catalogCodeKey(answer.code);
    const code = free.get(key);
    if (code === undefined) {
      refuse('not_possible');
      notInFile.push(model);
      continue;
    }
    const sizes = model.classes.map((c) => c.size);
    const taken = codes.give(code, sizes, model.code);
    if (taken !== null) refuse('code_taken', taken);
    free.delete(key);
    byKey.set(key, model);
    renamed.add(model);
    found.changes.push({
      kind: 'renamed',
      code,
      modelId: model.id,
      refNo: model.refNo,
      before: model.code,
    });
  }
  for (const m of notInFile) {
    found.warnings.push({
      kind: 'model_missing',
      modelId: m.id,
      code: m.code,
      since: m.missing,
    });
  }
  found.problems.push(...answers.notAsked());
  const pairs = file.models.map((m): CatalogImportPair => {
    const stored = byKey.get(catalogCodeKey(m.code)) ?? null;
    return { file: m, stored, code: stored && !renamed.has(stored) ? stored.code : m.code };
  });
  return { ...found, pairs, missing, notInFile };
}
