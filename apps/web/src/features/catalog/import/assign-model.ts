import {
  catalogCodeKey,
  type CatalogImportIdsDTO,
  type CatalogImportModelDTO,
  type CatalogImportPreviewDTO,
} from '@tmt/shared';
import type { ImportAnswers } from './import-answers';
import { chooseClass, idsAnswerOf } from './import-questions';
import { idsEntry } from './ids-view';
import type { SizeOption } from './use-import-sizes';

/** A model of the file that has no reference class yet; `question` null = the file has no IDs. */
export interface AssignRow {
  model: CatalogImportModelDTO;
  question: CatalogImportIdsDTO | null;
}

/**
 * The rows of "choose one class for each model": every question about a model without a reference
 * class, and the new models that have no IDs in the file.
 */
export function assignRows({
  models,
  ids,
}: Pick<CatalogImportPreviewDTO, 'models' | 'ids'>): AssignRow[] {
  const byCode = new Map(ids.map((q) => [q.code, q]));
  const rows = models.flatMap((model): AssignRow[] => {
    const question = byCode.get(model.code) ?? null;
    if (question) return question.referenceSize === null ? [{ model, question }] : [];
    return model.status === 'added' ? [{ model, question }] : [];
  });
  return rows.some((r) => r.question) ? rows : [];
}

export const ASSIGN_VIEWS = ['all', 'open', 'chosen', 'none'] as const;
export type AssignView = (typeof ASSIGN_VIEWS)[number];

export function viewOf(row: AssignRow, open: (code: string) => boolean): AssignView {
  if (!row.question) return 'none';
  return open(row.model.code) ? 'open' : 'chosen';
}

/** Matches code and reference number, without case. */
export const matchesModel = ({ model }: AssignRow, search: string): boolean => {
  const text = search.trim().toLowerCase();
  return [model.code, model.refNo ?? ''].some((v) => v.toLowerCase().includes(text));
};

type IdsEntries = Record<string, ImportAnswers['ids'][string]>;
const merged = (entries: IdsEntries[]): IdsEntries => Object.assign({}, ...entries) as IdsEntries;

/** One class for several models. Where the class has another set, its question stays open. */
export const fillClass = (
  questions: readonly CatalogImportIdsDTO[],
  answers: ImportAnswers,
  { size, isNew }: SizeOption,
): IdsEntries =>
  merged(questions.map((q) => idsEntry(q, chooseClass(q, idsAnswerOf(answers, q), size, isNew))));

/** Ticked models as keys, so that they stay ticked in a new preview. */
export const rowKey = (row: AssignRow): string => catalogCodeKey(row.model.code);
