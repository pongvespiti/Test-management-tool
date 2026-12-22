import {
  CATALOG_CONTROL_PATHS,
  CATALOG_IMPORT_ID_ACTIONS,
  CATALOG_IMPORT_KEPT_FIELDS,
  CATALOG_SET_LABEL_VALUES,
} from '@tmt/shared';
import { z } from 'zod';

/**
 * The person's answers to the questions of an import, as they are kept in this browser. Each has
 * `seen`: what the question said when it was answered, so that it is asked again when the file or
 * the catalog says something else.
 */

/** `seen` and the answer. */
const kept = <T extends z.ZodType>(value: T) => z.object({ seen: z.string(), value });

const headerAnswer = z.discriminatedUnion('action', [
  z.object({ action: z.literal('add') }),
  z.object({ action: z.literal('ignore') }),
  /** Null = the function is not chosen yet. */
  z.object({ action: z.literal('same_as'), functionId: z.number().nullable() }),
]);
export type HeaderAnswer = z.infer<typeof headerAnswer>;

const missingAnswer = z.discriminatedUnion('action', [
  z.object({ action: z.literal('keep') }),
  /** Null = the new code is not chosen yet. */
  z.object({ action: z.literal('rename'), code: z.string().nullable() }),
]);
export type MissingAnswer = z.infer<typeof missingAnswer>;

const idsAnswer = z.object({
  /** Null = the class is chosen, but not what happens with its set; or only a label is. */
  action: z.enum([...CATALOG_IMPORT_ID_ACTIONS, 'leave_out']).nullable(),
  /** Null = the reference class there is, or no class chosen yet. */
  size: z.number().nullable(),
  /** The size is added to the list when the import is confirmed. */
  addSize: z.boolean(),
  /** Null = the suggested one. */
  label: z.enum(CATALOG_SET_LABEL_VALUES).nullable(),
  validFrom: z.string().nullable(),
  reason: z.string(),
});
export type IdsAnswer = z.infer<typeof idsAnswer>;

const cell = z.object({
  code: z.string(),
  functionId: z.number(),
  controlPath: z.enum(CATALOG_CONTROL_PATHS),
});
const fileField = z.object({ code: z.string(), field: z.enum(CATALOG_IMPORT_KEPT_FIELDS) });

const answersSchema = z.object({
  /** By header key. */
  headers: z.record(z.string(), kept(headerAnswer)),
  /** By model id. */
  missing: z.record(z.string(), kept(missingAnswer)),
  /** By `catalogCodeKey` of the code in the file. */
  ids: z.record(z.string(), kept(idsAnswer)),
  /** By `cellKey` and `fieldKey` of the question model. */
  clearCells: z.record(z.string(), kept(cell)),
  useFileFields: z.record(z.string(), kept(fileField)),
});
export type ImportAnswers = z.infer<typeof answersSchema>;
export type AnswerList = keyof ImportAnswers;

export const NO_ANSWERS: ImportAnswers = {
  headers: {},
  missing: {},
  ids: {},
  clearCells: {},
  useFileFields: {},
};

export const EMPTY_IDS_ANSWER: IdsAnswer = {
  action: null,
  size: null,
  addSize: false,
  label: null,
  validFrom: null,
  reason: '',
};

export const countAnswers = (answers: ImportAnswers): number =>
  Object.values(answers).reduce((sum, list) => sum + Object.keys(list).length, 0);

/** Puts answers into one list; null takes one back. */
export function withAnswers<L extends AnswerList>(
  answers: ImportAnswers,
  list: L,
  changes: Readonly<Record<string, ImportAnswers[L][string] | null>>,
): ImportAnswers {
  const next: Record<string, unknown> = { ...answers[list] };
  for (const [key, answer] of Object.entries(changes)) {
    if (answer === null) delete next[key];
    else next[key] = answer;
  }
  return { ...answers, [list]: next };
}

const draftSchema = z.object({ fileName: z.string(), answers: answersSchema });
/** The file itself is never kept, only its name. */
export type ImportDraft = z.infer<typeof draftSchema>;

export const importDraftKey = (userId: number) => `tmt:catalog-import-draft:${userId}`;

export const serializeImportDraft = (draft: ImportDraft): string | null =>
  countAnswers(draft.answers) === 0 ? null : JSON.stringify(draft);

/** Null when there is none, or it cannot be read. */
export function parseImportDraft(raw: string | null): ImportDraft | null {
  try {
    const draft = draftSchema.parse(JSON.parse(raw ?? 'null'));
    return countAnswers(draft.answers) > 0 ? draft : null;
  } catch {
    return null;
  }
}
