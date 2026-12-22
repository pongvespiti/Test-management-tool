import {
  catalogSpecKey,
  catalogSpecValue,
  updateCatalogSpecsSchema,
  type CatalogControlPath,
  type CatalogModelSpecsDTO,
  type CatalogSpecValue,
  type UpdateCatalogSpecsInput,
} from '@tmt/shared';

/** One changed cell of a spec draft; `seen` is the value the person changed it from. */
export type DraftCell = UpdateCatalogSpecsInput['changes'][number];
/** The unsaved spec changes of one model, by `catalogSpecKey`. */
export type SpecDraft = ReadonlyMap<string, DraftCell>;
type Stored = ReadonlyMap<string, CatalogSpecValue>;

export const specDraftKey = (userId: number, modelId: number) =>
  `tmt:catalog-spec-draft:${userId}:${modelId}`;

export const toSpecDraft = (cells: readonly DraftCell[]): SpecDraft =>
  new Map(cells.map((c) => [catalogSpecKey(c.functionId, c.controlPath), c]));

export const serializeSpecDraft = (draft: SpecDraft): string | null =>
  draft.size === 0 ? null : JSON.stringify([...draft.values()]);

/** The stored draft; anything that is not a change the server would take is dropped. */
export function parseSpecDraft(raw: string | null): SpecDraft {
  let stored: unknown;
  try {
    stored = JSON.parse(raw ?? '[]');
  } catch {
    return new Map();
  }
  if (!Array.isArray(stored)) return new Map();
  return toSpecDraft(
    stored.flatMap((cell) => {
      const parsed = updateCatalogSpecsSchema.safeParse({ changes: [cell] });
      return parsed.success ? parsed.data.changes.filter((c) => c.value !== c.seen) : [];
    }),
  );
}

/** The draft after the person chose `value` for a cell. */
export function chooseSpecValue(
  draft: SpecDraft,
  stored: Stored,
  functionId: number,
  controlPath: CatalogControlPath,
  value: CatalogSpecValue,
): SpecDraft {
  const key = catalogSpecKey(functionId, controlPath);
  const now = catalogSpecValue(stored, functionId, controlPath);
  const next = new Map(draft);
  const before = next.get(key);
  // The value the change started from stays, so that a save notices what others did meanwhile.
  const seen = before && before.value !== now ? before.seen : now;
  if (value === now) next.delete(key);
  else next.set(key, { functionId, controlPath, value, seen });
  return next;
}

/** The changes still to save: of functions that are in use, to a value the model does not have. */
export function pendingSpecChanges(
  draft: SpecDraft,
  data: Pick<CatalogModelSpecsDTO, 'functions'>,
  stored: Stored,
): DraftCell[] {
  const inUse = new Set(data.functions.map((f) => f.id));
  return [...draft.values()].filter(
    (c) =>
      inUse.has(c.functionId) && c.value !== catalogSpecValue(stored, c.functionId, c.controlPath),
  );
}

/** The cells somebody else changed since the person saw them, with the value they have now. */
export function staleSpecCells(cells: readonly DraftCell[], stored: Stored) {
  return cells.flatMap((cell) => {
    const now = catalogSpecValue(stored, cell.functionId, cell.controlPath);
    return now === cell.seen ? [] : [{ ...cell, now }];
  });
}

/** "Apply mine again": the person's values on top of what is stored now. */
export const rebaseSpecDraft = (cells: readonly DraftCell[], stored: Stored): DraftCell[] =>
  cells.map((c) => ({ ...c, seen: catalogSpecValue(stored, c.functionId, c.controlPath) }));
