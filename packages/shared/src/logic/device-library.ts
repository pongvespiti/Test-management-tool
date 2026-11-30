/**
 * Device library: a tree of typed items (Type RA → Unit model ACU-01 → SW ID 1.2.3; Platform
 * Android → Mobile Phone A → OS ver 15; Adapter type Gen 2 → Adapter FW 3.4.3 …). Any item may sit
 * under any item. The type of an item is the label used in a run environment; its value the value.
 *
 * Runs keep their environment as label/value pairs; the library suggests and respells values but
 * never grows by itself (values typed outside it are listed for a lead to add or map).
 */
import { envKey, type EnvDimension, type EnvRename, type EnvRenameError } from './env-dimensions';

export interface LibraryType {
  id: string;
  label: string;
  /** `#RRGGBB` or null. */
  color: string | null;
  /** Name of the group row in view C / Excel C for columns of this type's branch (''= the label). */
  group?: string;
  /** Header colour of this type's column (`#RRGGBB`, null = the project's). */
  headerColor?: string | null;
}

export interface LibraryItem {
  id: string;
  typeId: string;
  value: string;
  /** Item this one sits under (null = top level). */
  parentId: string | null;
  note: string;
  /** Colour of this value's dot (`#RRGGBB`, null / missing = the type's). */
  color?: string | null;
  /**
   * Retired: no longer offered (Pick from library, suggestions, device links) together with
   * everything under it, but still a valid value for runs that already use it.
   */
  retired?: boolean;
}

/** Array order is display order (siblings keep their relative order). */
export interface DeviceLibrary {
  types: LibraryType[];
  items: LibraryItem[];
  /** Saved version (missing = 0): a save based on an older version is refused. */
  revision?: number;
}

export const EMPTY_LIBRARY: DeviceLibrary = { types: [], items: [] };

export type LibraryProblemCode =
  'TYPE_DUPLICATE' | 'TYPE_UNKNOWN' | 'PARENT_UNKNOWN' | 'CYCLE' | 'ITEM_DUPLICATE' | 'VALUE_EMPTY';

export interface LibraryProblem {
  code: LibraryProblemCode;
  /** Id of the type or item at fault. */
  id: string;
}

/** A short random id for a new type or item. */
export function newLibraryId(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
}

/**
 * The library built from the old environment lists: each list becomes a type; a value listed
 * under a parent value goes under the item of that value in the parent list; values listed under
 * "Any" (or under a parent value that no longer exists) are top-level. Ids are deterministic.
 */
export function libraryFromDimensions(dims: readonly EnvDimension[]): DeviceLibrary {
  const types: LibraryType[] = dims.map((d, i) => ({
    id: `t${i + 1}`,
    label: d.label,
    color: null,
  }));
  const items: LibraryItem[] = [];
  const byList = new Map<string, LibraryItem[]>();
  // Lists without a parent first, so parent items exist (the lists allow one level of parent).
  const order = dims
    .map((d, i) => i)
    .sort((a, b) => Number(!!dims[a]!.parent) - Number(!!dims[b]!.parent) || a - b);
  let n = 0;
  for (const i of order) {
    const d = dims[i]!;
    const parents = d.parent ? (byList.get(envKey(d.parent)) ?? []) : [];
    const mine: LibraryItem[] = [];
    for (const v of d.values) {
      const parent =
        v.parent === null ? undefined : parents.find((p) => envKey(p.value) === envKey(v.parent!));
      // Old lists could hold the same value twice once a parent was removed: keep one.
      const twin = mine.some(
        (m) => m.parentId === (parent?.id ?? null) && envKey(m.value) === envKey(v.value),
      );
      if (twin || envKey(v.value) === '') continue;
      const item: LibraryItem = {
        id: `i${++n}`,
        typeId: types[i]!.id,
        value: v.value,
        parentId: parent?.id ?? null,
        note: '',
      };
      mine.push(item);
    }
    byList.set(envKey(d.label), mine);
  }
  for (const d of dims) items.push(...(byList.get(envKey(d.label)) ?? []));
  return { types, items };
}

/** What is wrong with a library (empty = valid). */
export function libraryProblems(lib: DeviceLibrary): LibraryProblem[] {
  const out: LibraryProblem[] = [];
  const typeKeys = new Set<string>();
  for (const t of lib.types) {
    const key = envKey(t.label);
    if (typeKeys.has(key)) out.push({ code: 'TYPE_DUPLICATE', id: t.id });
    typeKeys.add(key);
  }
  const typeIds = new Set(lib.types.map((t) => t.id));
  const byId = new Map(lib.items.map((i) => [i.id, i]));
  const siblings = new Set<string>();
  for (const item of lib.items) {
    if (!typeIds.has(item.typeId)) out.push({ code: 'TYPE_UNKNOWN', id: item.id });
    if (envKey(item.value) === '') out.push({ code: 'VALUE_EMPTY', id: item.id });
    if (item.parentId !== null && !byId.has(item.parentId))
      out.push({ code: 'PARENT_UNKNOWN', id: item.id });
    const key = `${item.parentId ?? ''}\u0000${item.typeId}\u0000${envKey(item.value)}`;
    if (envKey(item.value) !== '' && siblings.has(key))
      out.push({ code: 'ITEM_DUPLICATE', id: item.id });
    siblings.add(key);
    const seen = new Set<string>([item.id]);
    for (let p = item.parentId; p !== null; p = byId.get(p)?.parentId ?? null) {
      if (seen.has(p)) {
        out.push({ code: 'CYCLE', id: item.id });
        break;
      }
      seen.add(p);
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------ lookups

type Entry = { label: string; value: string };

/** Lookup tables of one library object (libraries are treated as immutable). */
interface LibraryIndex {
  byId: Map<string, LibraryItem>;
  typeById: Map<string, LibraryType>;
  typeByKey: Map<string, LibraryType>;
  itemsOfType: Map<string, LibraryItem[]>;
  children: Map<string | null, LibraryItem[]>;
  /** `typeId + envKey(value)` of every item. */
  valueKeys: Set<string>;
  ancestors: Map<string, LibraryItem[]>;
  /** Ids of retired items and of every item under a retired one. */
  inactive: Set<string>;
}

const indexes = new WeakMap<DeviceLibrary, LibraryIndex>();

function indexOf(lib: DeviceLibrary): LibraryIndex {
  const hit = indexes.get(lib);
  if (hit) return hit;
  const index: LibraryIndex = {
    byId: new Map(lib.items.map((i) => [i.id, i])),
    typeById: new Map(lib.types.map((t) => [t.id, t])),
    typeByKey: new Map(),
    itemsOfType: new Map(),
    children: new Map(),
    valueKeys: new Set(),
    ancestors: new Map(),
    inactive: new Set(),
  };
  for (const t of lib.types)
    if (!index.typeByKey.has(envKey(t.label))) index.typeByKey.set(envKey(t.label), t);
  for (const i of lib.items) {
    index.itemsOfType.set(i.typeId, [...(index.itemsOfType.get(i.typeId) ?? []), i]);
    const list = index.children.get(i.parentId);
    if (list) list.push(i);
    else index.children.set(i.parentId, [i]);
    index.valueKeys.add(`${i.typeId}\u0000${envKey(i.value)}`);
  }
  const retire = (item: LibraryItem) => {
    if (index.inactive.has(item.id)) return;
    index.inactive.add(item.id);
    for (const child of index.children.get(item.id) ?? []) retire(child);
  };
  for (const i of lib.items) if (i.retired) retire(i);
  indexes.set(lib, index);
  return index;
}

/** The type a run environment label stands for. */
export function typeOfLabel(lib: DeviceLibrary, label: string): LibraryType | undefined {
  return indexOf(lib).typeByKey.get(envKey(label));
}

/** Whether an item is retired, or sits under a retired item: it is no longer offered. */
export function isInactive(lib: DeviceLibrary, itemId: string): boolean {
  return indexOf(lib).inactive.has(itemId);
}

/** Items above an item, nearest first. */
export function ancestorsOf(lib: DeviceLibrary, itemId: string): LibraryItem[] {
  const index = indexOf(lib);
  const cached = index.ancestors.get(itemId);
  if (cached) return cached;
  const out: LibraryItem[] = [];
  const seen = new Set<string>();
  for (let p = index.byId.get(itemId)?.parentId ?? null; p !== null && !seen.has(p);) {
    seen.add(p);
    const item = index.byId.get(p);
    if (!item) break;
    out.push(item);
    p = item.parentId;
  }
  index.ancestors.set(itemId, out);
  return out;
}

/** Items directly under an item (null = top level), in library order. */
export function childrenOf(lib: DeviceLibrary, parentId: string | null): LibraryItem[] {
  return indexOf(lib).children.get(parentId) ?? [];
}

/** Items directly under an item that are not retired. */
export function activeChildrenOf(lib: DeviceLibrary, parentId: string | null): LibraryItem[] {
  return childrenOf(lib, parentId).filter((c) => !isInactive(lib, c.id));
}

/** Whether every ancestor of the item agrees with the entry of its type, when there is one. */
function agrees(lib: DeviceLibrary, item: LibraryItem, entries: readonly Entry[]): boolean {
  const index = indexOf(lib);
  const chosen = new Map<string, string>();
  for (const e of entries) if (envKey(e.value) !== '') chosen.set(envKey(e.label), envKey(e.value));
  if (chosen.size === 0) return true;
  return ancestorsOf(lib, item.id).every((a) => {
    const label = index.typeById.get(a.typeId)?.label;
    const value = label === undefined ? undefined : chosen.get(envKey(label));
    return value === undefined || value === envKey(a.value);
  });
}

/** Values to offer for a label, given the other entries of the same environment. */
export function suggestValues(
  lib: DeviceLibrary,
  label: string,
  entries: readonly Entry[],
): string[] {
  const type = typeOfLabel(lib, label);
  if (!type) return [];
  const others = entries.filter((e) => envKey(e.label) !== envKey(label));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of indexOf(lib).itemsOfType.get(type.id) ?? []) {
    if (isInactive(lib, item.id) || !agrees(lib, item, others)) continue;
    const key = envKey(item.value);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item.value);
  }
  return out;
}

export interface ValueSuggestion {
  value: string;
  /** Value of the item it sits under (Android for Phone A), null at top level. */
  parent: string | null;
  /** First chain of items below it, "OS 15 · 1600 × 2560" (type label on the first only). */
  detail: string;
}

/** Like {@link suggestValues}, with where each value sits and what hangs under it. */
export function suggestItems(
  lib: DeviceLibrary,
  label: string,
  entries: readonly Entry[],
): ValueSuggestion[] {
  const type = typeOfLabel(lib, label);
  if (!type) return [];
  const index = indexOf(lib);
  const others = entries.filter((e) => envKey(e.label) !== envKey(label));
  const out: ValueSuggestion[] = [];
  const seen = new Set<string>();
  for (const item of index.itemsOfType.get(type.id) ?? []) {
    if (isInactive(lib, item.id) || !agrees(lib, item, others)) continue;
    const key = envKey(item.value);
    if (seen.has(key)) continue;
    seen.add(key);
    const parts: string[] = [];
    const visited = new Set<string>([item.id]);
    for (
      let c = activeChildrenOf(lib, item.id)[0];
      c && !visited.has(c.id);
      c = activeChildrenOf(lib, c.id)[0]
    ) {
      visited.add(c.id);
      parts.push(
        parts.length === 0
          ? `${index.typeById.get(c.typeId)?.label ?? ''} ${c.value}`.trim()
          : c.value,
      );
    }
    out.push({
      value: item.value,
      parent: index.byId.get(item.parentId ?? '')?.value ?? null,
      detail: parts.join(' · '),
    });
  }
  return out;
}

/**
 * Gives the entries the spelling of the library (labels = type labels; values = an item of that
 * type, preferring one whose ancestors agree with the other entries). Nothing is added.
 */
export function respellEntries(
  entries: readonly Entry[],
  lib: DeviceLibrary,
): { entries: Entry[]; changed: number } {
  let changed = 0;
  const out = entries.map((e) => {
    const type = typeOfLabel(lib, e.label);
    if (!type) return { ...e };
    const next = { ...e };
    if (next.label !== type.label) {
      next.label = type.label;
      changed += 1;
    }
    const key = envKey(e.value);
    if (key === '') return next;
    const others = entries.filter((o) => o !== e);
    const candidates = (indexOf(lib).itemsOfType.get(type.id) ?? []).filter(
      (i) => envKey(i.value) === key,
    );
    const found = candidates.find((i) => agrees(lib, i, others)) ?? candidates[0];
    if (found && next.value !== found.value) {
      next.value = found.value;
      changed += 1;
    }
    return next;
  });
  return { entries: out, changed };
}

/** Values of run environments that are not in the library, with how many environments use them. */
export function unlistedValues(
  lib: DeviceLibrary,
  envs: readonly (readonly Entry[])[],
): { label: string; value: string; runs: number }[] {
  const found = new Map<string, { label: string; value: string; runs: number }>();
  for (const env of envs) {
    const inThis = new Set<string>();
    for (const e of env) {
      const valueKey = envKey(e.value);
      if (valueKey === '') continue;
      const type = typeOfLabel(lib, e.label);
      if (type && indexOf(lib).valueKeys.has(`${type.id}\u0000${valueKey}`)) continue;
      const key = `${envKey(e.label)}\u0000${valueKey}`;
      if (inThis.has(key)) continue;
      inThis.add(key);
      const hit = found.get(key);
      if (hit) hit.runs += 1;
      else
        found.set(key, {
          label: type?.label ?? e.label.trim(),
          value: e.value.trim().replace(/\s+/g, ' '),
          runs: 1,
        });
    }
  }
  return [...found.values()].sort(
    (a, b) =>
      envKey(a.label).localeCompare(envKey(b.label)) ||
      envKey(a.value).localeCompare(envKey(b.value)),
  );
}

/** The library after renaming a type (`list`) or every item of a type with a value (`value`). */
export function renameInLibrary(
  lib: DeviceLibrary,
  rename: EnvRename,
): { library: DeviceLibrary } | { error: EnvRenameError } {
  const to = rename.to.trim().replace(/\s+/g, ' ');
  const library: DeviceLibrary = {
    ...lib,
    types: lib.types.map((t) => ({ ...t })),
    items: lib.items.map((i) => ({ ...i })),
  };
  if (rename.kind === 'list') {
    const from = envKey(rename.from);
    const type = library.types.find((t) => envKey(t.label) === from);
    if (!type) return { error: 'LIST_NOT_FOUND' };
    if (type.label === to) return { error: 'SAME_NAME' };
    if (envKey(to) !== from && library.types.some((t) => envKey(t.label) === envKey(to)))
      return { error: 'NAME_TAKEN' };
    type.label = to;
    return { library };
  }
  const type = library.types.find((t) => envKey(t.label) === envKey(rename.list));
  if (!type) return { error: 'LIST_NOT_FOUND' };
  const from = envKey(rename.from);
  const hits = library.items.filter((i) => i.typeId === type.id && envKey(i.value) === from);
  if (hits.length === 0) return { error: 'VALUE_NOT_FOUND' };
  if (hits.every((i) => i.value === to)) return { error: 'SAME_NAME' };
  if (
    envKey(to) !== from &&
    hits.some((h) =>
      library.items.some(
        (i) => i.typeId === type.id && i.parentId === h.parentId && envKey(i.value) === envKey(to),
      ),
    )
  )
    return { error: 'NAME_TAKEN' };
  for (const i of hits) i.value = to;
  return { library };
}

/** A child type with several values under one item: the user picks one of `options`. */
export interface PickChoice {
  /** Identifies the choice in the `chosen` map of `resolvePick`: `<item it is under>:<type id>`. */
  key: string;
  /** The item the options sit under. */
  ownerId: string;
  type: LibraryType;
  options: LibraryItem[];
  /** The option chosen for it (null = still to choose). */
  picked: LibraryItem | null;
}

/**
 * The environment entries for one picked item: its ancestors (top first), the item, then its
 * children — a child type with one value is filled (and followed down); with several it becomes a
 * choice for the user. `chosen` maps a choice key to the option picked; a picked option is filled
 * and followed down in the same way, so its own choices appear (and may be answered) too.
 * Every choice reached is returned, in order, with its picked option or null.
 */
export function resolvePick(
  lib: DeviceLibrary,
  itemId: string,
  chosen: Readonly<Record<string, string>> = {},
): { entries: Entry[]; choices: PickChoice[] } {
  const typeById = new Map(lib.types.map((t) => [t.id, t]));
  const item = lib.items.find((i) => i.id === itemId);
  if (!item) return { entries: [], choices: [] };
  const entryOf = (i: LibraryItem): Entry => ({
    label: typeById.get(i.typeId)?.label ?? '',
    value: i.value,
  });
  const entries = [...ancestorsOf(lib, itemId).reverse(), item].map(entryOf);
  const choices: PickChoice[] = [];
  const seen = new Set<string>([itemId]);
  const take = (child: LibraryItem) => {
    seen.add(child.id);
    entries.push(entryOf(child));
    descend(child);
  };
  const descend = (parent: LibraryItem) => {
    const groups = new Map<string, LibraryItem[]>();
    for (const c of activeChildrenOf(lib, parent.id)) {
      if (seen.has(c.id)) continue;
      groups.set(c.typeId, [...(groups.get(c.typeId) ?? []), c]);
    }
    for (const [typeId, options] of groups) {
      const type = typeById.get(typeId);
      if (!type) continue;
      const key = `${parent.id}:${typeId}`;
      const answer = options.find((o) => o.id === chosen[key]);
      if (options.length === 1) take(options[0]!);
      else {
        choices.push({ key, ownerId: parent.id, type, options, picked: answer ?? null });
        if (answer) take(answer);
      }
    }
  };
  descend(item);
  return { entries, choices };
}

/** `resolvePick` with nothing chosen yet. */
export function expandPick(
  lib: DeviceLibrary,
  itemId: string,
): { entries: Entry[]; choices: PickChoice[] } {
  return resolvePick(lib, itemId);
}

/** Entries after adding picked ones: a label already present gets the new value in place. */
export function mergeEntries(current: readonly Entry[], add: readonly Entry[]): Entry[] {
  const out = current.map((e) => ({ ...e }));
  for (const a of add) {
    const hit = out.find((e) => envKey(e.label) === envKey(a.label));
    if (hit) hit.value = a.value;
    else out.push({ ...a });
  }
  return out;
}

// ------------------------------------------------------------------------------- lab devices

/** Values from the top item down to the item, e.g. `Android › Phone A` (null = no such item). */
export function itemPath(lib: DeviceLibrary, itemId: string): string | null {
  const item = indexOf(lib).byId.get(itemId);
  if (!item) return null;
  return [...ancestorsOf(lib, itemId).reverse(), item].map((i) => i.value).join(' › ');
}

/**
 * The library item a lab device's model text stands for: the only item with items under it
 * (a model, not a version) whose value matches; null when none or several match.
 */
export function linkCandidate(lib: DeviceLibrary, modelText: string | null): LibraryItem | null {
  const key = envKey(modelText ?? '');
  if (key === '') return null;
  const index = indexOf(lib);
  const hits = lib.items.filter(
    (i) =>
      envKey(i.value) === key &&
      !index.inactive.has(i.id) &&
      (index.children.get(i.id)?.length ?? 0) > 0,
  );
  return hits.length === 1 ? hits[0]! : null;
}

const OS_TYPE = /\b(os|fw|firmware|version|ver)\b/;

/** OS / firmware values found below an item (types named like OS, FW, firmware or version). */
export function osSuggestions(lib: DeviceLibrary, itemId: string): string[] {
  const index = indexOf(lib);
  const out: string[] = [];
  const seen = new Set<string>();
  const walk = (parentId: string) => {
    for (const child of activeChildrenOf(lib, parentId)) {
      const label = envKey(index.typeById.get(child.typeId)?.label ?? '');
      if (OS_TYPE.test(label) && !seen.has(envKey(child.value))) {
        seen.add(envKey(child.value));
        out.push(child.value);
      }
      walk(child.id);
    }
  };
  walk(itemId);
  return out;
}
