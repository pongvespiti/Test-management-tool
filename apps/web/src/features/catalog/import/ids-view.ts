import {
  catalogCodeKey,
  type CatalogImportChangeDTO,
  type CatalogImportIdsDTO,
  type CatalogImportPreviewDTO,
  type CatalogSetLabel,
} from '@tmt/shared';
import type { IdsAnswer, ImportAnswers } from './import-answers';
import { classOfSize, idsSeen } from './import-questions';

export type IdsChange = Extract<CatalogImportChangeDTO, { kind: 'ids' }>;

/** The change the preview shows for the IDs of a model. */
export const idsChangeOf = (
  { changes }: Pick<CatalogImportPreviewDTO, 'changes'>,
  code: string,
): IdsChange | undefined =>
  changes.find((c): c is IdsChange => c.kind === 'ids' && c.code === code);

/**
 * The label to show: the chosen one, else the one the preview settled (another model with the same
 * IDs may decide it), else the suggestion.
 */
export function labelView(
  q: CatalogImportIdsDTO,
  answer: IdsAnswer | null,
  settled: IdsChange | undefined,
): { label: CatalogSetLabel; fixed: boolean } {
  const cls = classOfSize(q, answer?.size ?? q.referenceSize);
  const set = cls?.newSet ?? q.newClass;
  if (set.labelFixed) return { label: set.label, fixed: true };
  const other = settled && settled.action !== 'correct' ? settled.after.label : null;
  return { label: answer?.label ?? other ?? set.label, fixed: false };
}

/** The entry of the answer list for a question about IDs. */
export const idsEntry = (
  q: CatalogImportIdsDTO,
  value: IdsAnswer,
): Record<string, ImportAnswers['ids'][string]> => ({
  [catalogCodeKey(q.code)]: { seen: idsSeen(q, value.size), value },
});
