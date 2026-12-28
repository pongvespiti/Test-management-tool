/**
 * The unsaved values of one feature of one model. Pure: what is stored comes from the queries, and
 * what can no longer be saved is found by comparing the two, never dropped in silence.
 */
import {
  CATALOG_ALL_MARKETS,
  serverClasses,
  type CatalogServerValueDTO,
  type CatalogStaleServerValueDTO,
  type SaveServerValuesInput,
  type ServerChange,
  type ServerClass,
  type ServerModel,
  type ServerVersion,
} from '@tmt/shared';
import { z } from 'zod';

const versionRef = z.object({ id: z.number().int(), name: z.string() });

/** What a line is set to. The two unfinished ones cannot be saved: nothing is chosen for people. */
const choiceSchema = z.discriminatedUnion('state', [
  /** `from`: a version, null = every version, left out = On without a choice yet. */
  z.object({ state: z.literal('on'), from: versionRef.nullable().optional() }),
  z.object({ state: z.literal('off') }),
  /** Not recorded; the line of a market is taken away. */
  z.object({ state: z.literal('clear') }),
  /** A line for one market, neither On nor Off yet. */
  z.object({ state: z.literal('open') }),
]);
export type ServerChoice = z.infer<typeof choiceSchema>;

const entrySchema = z.object({
  classId: z.number().int(),
  /** To name the class when it is gone. */
  classCode: z.string(),
  market: z.string(),
  /** `updatedAt` of the value the person changed; null = it was Not recorded. */
  seen: z.string().nullable(),
  choice: choiceSchema,
});
export type ServerDraftEntry = z.infer<typeof entrySchema>;

const draftSchema = z.object({ entries: z.array(entrySchema), reason: z.string() });
export type ServerDraft = z.infer<typeof draftSchema>;

export const EMPTY_SERVER_DRAFT: ServerDraft = { entries: [], reason: '' };

export const serverDraftKey = (userId: number, modelId: number, featureId: number) =>
  `tmt:catalog-server-draft:${userId}:${modelId}:${featureId}`;

export const serializeServerDraft = (draft: ServerDraft): string | null =>
  draft.entries.length === 0 && draft.reason.trim() === '' ? null : JSON.stringify(draft);

export function parseServerDraft(raw: string | null): ServerDraft {
  if (raw === null) return EMPTY_SERVER_DRAFT;
  try {
    return draftSchema.parse(JSON.parse(raw));
  } catch {
    return EMPTY_SERVER_DRAFT;
  }
}

/** One line of the panel: a class, and the market when it is only for one. */
export interface ServerRef {
  cls: Pick<ServerClass, 'id' | 'code'>;
  market: string;
}
const isOf = (entry: { classId: number; market: string }, { cls, market }: ServerRef) =>
  entry.classId === cls.id && entry.market === market;

type StoredValues = readonly CatalogServerValueDTO[];

/** `values`: of this model and feature only. */
export const storedValue = (values: StoredValues, ref: ServerRef) =>
  values.find((v) => isOf(v, ref)) ?? null;

export function storedChoice(stored: CatalogServerValueDTO | null): ServerChoice {
  if (!stored) return { state: 'clear' };
  return stored.enabled
    ? { state: 'on', from: stored.version && { id: stored.version.id, name: stored.version.name } }
    : { state: 'off' };
}

const sameChoice = (a: ServerChoice, b: ServerChoice): boolean => {
  if (a.state !== 'on' || b.state !== 'on') return a.state === b.state;
  if (a.from === undefined || b.from === undefined) return a.from === b.from;
  return a.from?.id === b.from?.id;
};

export const draftEntry = (draft: ServerDraft, ref: ServerRef) =>
  draft.entries.find((e) => isOf(e, ref)) ?? null;

/** The draft after a line is set; one that says what is stored is no change. */
export function setServerChoice(
  draft: ServerDraft,
  values: StoredValues,
  ref: ServerRef,
  choice: ServerChoice,
): ServerDraft {
  const stored = storedValue(values, ref);
  const before = draftEntry(draft, ref);
  const entries = draft.entries.filter((e) => e !== before);
  if (sameChoice(choice, storedChoice(stored))) return { ...draft, entries };
  const entry: ServerDraftEntry = {
    classId: ref.cls.id,
    classCode: ref.cls.code,
    market: ref.market,
    // What the change started from stays, so that a save notices what others did meanwhile.
    seen: before ? before.seen : (stored?.updatedAt ?? null),
    choice,
  };
  return { ...draft, entries: [...entries, entry] };
}

/**
 * The draft without the lines that say what is stored by now: somebody else saved the same value,
 * so there is nothing to save, to discard or to ask about. The same object when nothing goes.
 */
export function withoutSettled(draft: ServerDraft, values: StoredValues): ServerDraft {
  const entries = draft.entries.filter(
    ({ classId, market, choice }) =>
      !sameChoice(
        choice,
        storedChoice(storedValue(values, { cls: { id: classId, code: '' }, market })),
      ),
  );
  return entries.length === draft.entries.length ? draft : { ...draft, entries };
}

/** The value for all markets of every class in use; what is set for one market stays. */
export const setAllClasses = (
  draft: ServerDraft,
  values: StoredValues,
  model: ServerModel,
  choice: ServerChoice,
): ServerDraft =>
  serverClasses(model).reduce(
    (next, cls) => setServerChoice(next, values, { cls, market: CATALOG_ALL_MARKETS }, choice),
    draft,
  );

export interface ServerDraftState {
  /** Changes that can be saved now, as the rules and the server take them. */
  ready: ServerDraftEntry[];
  /** A start version or On/Off is still missing. */
  unfinished: ServerDraftEntry[];
  /** The chosen version was retired or deleted meanwhile: choose again. Also in `unfinished`. */
  versionGone: ServerDraftEntry[];
  /** The class was retired or deleted meanwhile. */
  classGone: ServerDraftEntry[];
  /** The model lost the market meanwhile. */
  marketGone: ServerDraftEntry[];
}

/** What the draft means beside what is there now. */
export function serverDraftState(
  draft: ServerDraft,
  model: ServerModel,
  values: StoredValues,
  versions: readonly ServerVersion[],
): ServerDraftState {
  const inUse = new Set(serverClasses(model).map((c) => c.id));
  const state: ServerDraftState = {
    ready: [],
    unfinished: [],
    versionGone: [],
    classGone: [],
    marketGone: [],
  };
  for (const entry of withoutSettled(draft, values).entries) {
    const { choice, market } = entry;
    const stored = storedValue(values, { cls: { id: entry.classId, code: '' }, market });
    if (!inUse.has(entry.classId)) state.classGone.push(entry);
    else if (market && choice.state !== 'clear' && !model.markets.includes(market))
      state.marketGone.push(entry);
    else if (choice.state === 'open' || (choice.state === 'on' && choice.from === undefined))
      state.unfinished.push(entry);
    else if (
      choice.state === 'on' &&
      choice.from &&
      !canStartIn(choice.from.id, stored, versions)
    ) {
      state.versionGone.push(entry);
      state.unfinished.push(entry);
    } else state.ready.push(entry);
  }
  return state;
}

/** A retired version stays only where it is stored already. */
const canStartIn = (
  versionId: number,
  stored: CatalogServerValueDTO | null,
  versions: readonly ServerVersion[],
): boolean =>
  versions.some((v) => v.id === versionId && (!v.retired || v.id === stored?.version?.id));

export const toServerChange = (
  { classId, market, choice }: ServerDraftEntry,
  featureId: number,
): ServerChange => ({
  classId,
  featureId,
  market,
  value:
    choice.state === 'on'
      ? { state: 'on', fromVersionId: choice.from?.id ?? null }
      : { state: choice.state === 'off' ? 'off' : 'clear' },
});

/** Body of `PUT /catalog/server-enablements` for entries that are `ready`. */
export const toSaveInput = (
  ready: readonly ServerDraftEntry[],
  featureId: number,
  reason: string,
): SaveServerValuesInput => ({
  changes: ready.map((e) => ({ ...toServerChange(e, featureId), updatedAt: e.seen })),
  reason: reason.trim() || undefined,
});

export const isStale = (entry: ServerDraftEntry, stale: readonly CatalogStaleServerValueDTO[]) =>
  stale.find((s) => s.classId === entry.classId && s.market === entry.market);

/**
 * "Keep mine": the changes now start from the values the answer of the server named, and only from
 * those: a value that changed once more must be shown first.
 */
export const keepMine = (
  draft: ServerDraft,
  stale: readonly CatalogStaleServerValueDTO[],
): ServerDraft => ({
  ...draft,
  entries: draft.entries.map((e) => {
    const theirs = isStale(e, stale);
    return theirs ? { ...e, seen: theirs.value?.updatedAt ?? null } : e;
  }),
});

/** "Take theirs": those changes go, every other one stays. */
export const takeTheirs = (
  draft: ServerDraft,
  stale: readonly CatalogStaleServerValueDTO[],
): ServerDraft => ({ ...draft, entries: draft.entries.filter((e) => !isStale(e, stale)) });
