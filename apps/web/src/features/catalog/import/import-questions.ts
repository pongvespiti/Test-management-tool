import {
  catalogCodeKey,
  catalogImportDecisionsSchema,
  CATALOG_WORKBOOK_ID_PLACES,
  type CatalogImportClassDTO,
  type CatalogImportDecisionsInput,
  type CatalogImportHeaderDTO,
  type CatalogImportIdsDTO,
  type CatalogImportMissingDTO,
  type CatalogImportPreviewDTO,
  type CatalogImportWarningDTO,
} from '@tmt/shared';
import {
  EMPTY_IDS_ANSWER,
  withAnswers,
  type AnswerList,
  type HeaderAnswer,
  type IdsAnswer,
  type ImportAnswers,
  type MissingAnswer,
} from './import-answers';

/** Which answer belongs to which question of a preview, and what is sent for it. */

type Preview = Pick<CatalogImportPreviewDTO, 'headers' | 'missing' | 'ids' | 'warnings'>;
export type BlankCell = Extract<CatalogImportWarningDTO, { kind: 'cell_blank' }>;
export type KeptField = Extract<CatalogImportWarningDTO, { kind: 'field_kept' }>;

export const cellKey = (c: Pick<BlankCell, 'code' | 'functionId' | 'controlPath'>): string =>
  [catalogCodeKey(c.code), c.functionId, c.controlPath].join(':');
export const fieldKey = (c: Pick<KeptField, 'code' | 'field'>): string =>
  `${catalogCodeKey(c.code)}:${c.field}`;

/** What an answer was given to. When it says something else, the question is open again. */
export const headerSeen = (q: CatalogImportHeaderDTO): string =>
  JSON.stringify([q.suggestion, q.canAdd]);
export const missingSeen = (q: CatalogImportMissingDTO): string =>
  JSON.stringify([q.code, q.newCodes]);
export const cellSeen = (q: BlankCell): string => q.value;
export const fieldSeen = (q: KeptField): string => JSON.stringify([q.value, q.fileValue]);

/** The class of a size; undefined = the model has no such class (yet). */
export const classOfSize = (
  q: CatalogImportIdsDTO,
  size: number | null,
): CatalogImportClassDTO | undefined => q.classes.find((c) => c.size === size);

/** The IDs of the file, the reference class, and the set the chosen class uses now. */
export function idsSeen(q: CatalogImportIdsDTO, chosen: number | null): string {
  const cls = classOfSize(q, chosen ?? q.referenceSize);
  return JSON.stringify([
    CATALOG_WORKBOOK_ID_PLACES.map((place) => q.newClass.ids[place]),
    q.referenceSize,
    cls ? [cls.current?.set.id, cls.current?.validFrom, cls.changed] : null,
  ]);
}

const suggested = (q: CatalogImportHeaderDTO): HeaderAnswer | null =>
  q.suggestion && { action: q.suggestion };

export function headerAnswerOf(
  answers: ImportAnswers,
  q: CatalogImportHeaderDTO,
): HeaderAnswer | null {
  const own = answers.headers[q.headerKey];
  return own?.seen === headerSeen(q) ? own.value : suggested(q);
}

export function missingAnswerOf(
  answers: ImportAnswers,
  q: CatalogImportMissingDTO,
): MissingAnswer | null {
  const own = answers.missing[q.modelId];
  if (own?.seen === missingSeen(q)) return own.value;
  return q.suggestion && { action: q.suggestion };
}

/** Null = nothing is said yet; the reference class then takes the IDs when nothing is asked. */
export function idsAnswerOf(answers: ImportAnswers, q: CatalogImportIdsDTO): IdsAnswer | null {
  const own = answers.ids[catalogCodeKey(q.code)];
  return own && own.seen === idsSeen(q, own.value.size) ? own.value : null;
}

/** The answer after choosing a class: its set needs a second choice unless only one is possible. */
export function chooseClass(
  q: CatalogImportIdsDTO,
  before: IdsAnswer | null,
  size: number,
  addSize: boolean,
): IdsAnswer {
  const actions = classOfSize(q, size)?.actions ?? ['fill'];
  return {
    ...EMPTY_IDS_ANSWER,
    label: before?.label ?? null,
    size,
    addSize,
    action: actions.length === 1 ? actions[0]! : null,
  };
}

type Decision<L extends AnswerList> = NonNullable<CatalogImportDecisionsInput[L]>[number];
type IdsDecision = Decision<'ids'>;

const headerDecision = (headerKey: string, a: HeaderAnswer | null): Decision<'headers'> | null => {
  if (a?.action !== 'same_as') return a && { headerKey, action: a.action };
  const { action, functionId } = a;
  return functionId === null ? null : { headerKey, action, functionId };
};

const missingDecision = (modelId: number, a: MissingAnswer | null): Decision<'missing'> | null => {
  if (a?.action !== 'rename') return a && { modelId, action: a.action };
  const { action, code } = a;
  return code === null ? null : { modelId, action, code };
};

/** The answer as the server takes it; null = something is still missing. */
export function idsDecision(q: CatalogImportIdsDTO, a: IdsAnswer | null): IdsDecision | null {
  if (!a?.action) return null;
  const { code } = q;
  if (a.action === 'leave_out') return { code, action: 'leave_out' };
  const size = a.size ?? q.referenceSize;
  if (size === null) return null;
  const cls = classOfSize(q, size);
  const where = { code, size, ...(a.addSize && { addSize: true }) };
  // A set that is there has its label.
  const fixed = (cls?.newSet ?? q.newClass).labelFixed;
  const label = a.label === null || fixed ? {} : { label: a.label };
  switch (a.action) {
    case 'keep':
      return { ...where, action: 'keep' };
    case 'fill':
      return { ...where, action: 'fill', ...label };
    case 'new_set':
      return a.validFrom === null
        ? null
        : { ...where, action: 'new_set', validFrom: a.validFrom, ...label };
    case 'correct': {
      const reason = a.reason.trim();
      return reason === '' ? null : { ...where, action: 'correct', reason };
    }
  }
}

const blankCells = (p: Preview) =>
  p.warnings.filter((w): w is BlankCell => w.kind === 'cell_blank');
const keptFields = (p: Preview) =>
  p.warnings.filter((w): w is KeptField => w.kind === 'field_kept');

const LISTS = ['headers', 'missing', 'ids', 'clearCells', 'useFileFields'] as const;

/** Only the lists with something in them, in one order: the same answers give the same text. */
const withoutEmpty = (decisions: CatalogImportDecisionsInput): CatalogImportDecisionsInput =>
  Object.fromEntries(
    LISTS.filter((l) => (decisions[l]?.length ?? 0) > 0).map((l) => [l, decisions[l]]),
  );

/** Everything that is decided, for the questions this preview asks. */
export function decisionsFor(
  answers: ImportAnswers,
  preview: Preview,
): CatalogImportDecisionsInput {
  return withoutEmpty({
    headers: preview.headers.flatMap(
      (q) => headerDecision(q.headerKey, headerAnswerOf(answers, q)) ?? [],
    ),
    missing: preview.missing.flatMap(
      (q) => missingDecision(q.modelId, missingAnswerOf(answers, q)) ?? [],
    ),
    ids: preview.ids.flatMap((q) => idsDecision(q, idsAnswerOf(answers, q)) ?? []),
    clearCells: blankCells(preview).flatMap((q) => {
      const own = answers.clearCells[cellKey(q)];
      return own?.seen === cellSeen(q) ? [own.value] : [];
    }),
    useFileFields: keptFields(preview).flatMap((q) => {
      const own = answers.useFileFields[fieldKey(q)];
      return own?.seen === fieldSeen(q) ? [own.value] : [];
    }),
  });
}

/**
 * The kept answers for a file nobody has looked at yet. Only the first request sends them: the
 * preview then shows which questions there are.
 */
export function keptDecisions(answers: ImportAnswers): CatalogImportDecisionsInput {
  const decisions: CatalogImportDecisionsInput = {
    missing: Object.entries(answers.missing).flatMap(
      ([modelId, { value }]) => missingDecision(Number(modelId), value) ?? [],
    ),
    // A column that is read can have blank cells to ask about; the other lists open no question.
    headers: Object.entries(answers.headers).flatMap(
      ([headerKey, { value }]) => headerDecision(headerKey, value) ?? [],
    ),
  };
  // From storage: what the server would refuse as a whole is left out.
  return catalogImportDecisionsSchema.safeParse(decisions).success ? withoutEmpty(decisions) : {};
}

/** Takes out the answers whose question is there and says something else now. */
export function dropStaleAnswers(
  answers: ImportAnswers,
  preview: Preview,
): { answers: ImportAnswers; dropped: number } {
  let next = answers;
  let dropped = 0;
  const check = (list: AnswerList, key: string, seen: (value: never) => string) => {
    const own = next[list][key];
    if (!own || own.seen === seen(own.value as never)) return;
    next = withAnswers(next, list, { [key]: null });
    dropped += 1;
  };
  for (const q of preview.headers) check('headers', q.headerKey, () => headerSeen(q));
  for (const q of preview.missing) check('missing', String(q.modelId), () => missingSeen(q));
  for (const q of preview.ids)
    check('ids', catalogCodeKey(q.code), (a: IdsAnswer) => idsSeen(q, a.size));
  for (const q of blankCells(preview)) check('clearCells', cellKey(q), () => cellSeen(q));
  for (const q of keptFields(preview)) check('useFileFields', fieldKey(q), () => fieldSeen(q));
  return { answers: next, dropped };
}

/** One question, as `CatalogImportProblemDTO` names it. */
export const questionId = (list: AnswerList, key: string | number): string => `${list}:${key}`;

/** The questions that need an answer, and which of them have none that is complete. */
export function questionsOf(
  answers: ImportAnswers,
  preview: Preview,
): { asked: string[]; open: Set<string> } {
  const decisions = decisionsFor(answers, preview);
  const headers = new Set(decisions.headers?.map((d) => d.headerKey));
  const missing = new Set(decisions.missing?.map((d) => d.modelId));
  const ids = new Set(decisions.ids?.map((d) => d.code));
  const asked: string[] = [];
  const open = new Set<string>();
  const ask = (id: string, answered: boolean) => {
    asked.push(id);
    if (!answered) open.add(id);
  };
  for (const q of preview.headers)
    ask(questionId('headers', q.headerKey), headers.has(q.headerKey));
  for (const q of preview.missing) ask(questionId('missing', q.modelId), missing.has(q.modelId));
  for (const q of preview.ids) {
    // Without a question the IDs go to the reference class; a half given answer is one.
    if (q.required || idsAnswerOf(answers, q)) ask(questionId('ids', q.code), ids.has(q.code));
  }
  return { asked, open };
}
