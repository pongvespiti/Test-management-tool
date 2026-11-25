/**
 * Device library: a tree of typed items (Type RA → Unit model ACU-01 → SW ID 1.2.3; Platform
 * Android → Mobile Phone A → OS ver 15; Adapter type Gen 2 → Adapter FW 3.4.3 …). Any item may sit
 * under any item. The type of an item is the label used in a run environment; its value the value.
 *
 * Runs keep their environment as label/value pairs; the library suggests and respells values but
 * never grows by itself (values typed outside it are listed for a lead to add or map).
 */
import { envKey, type EnvDimension } from './env-dimensions';

export interface LibraryType {
  id: string;
  label: string;
  /** `#RRGGBB` or null. */
  color: string | null;
}

export interface LibraryItem {
  id: string;
  typeId: string;
  value: string;
  /** Item this one sits under (null = top level). */
  parentId: string | null;
  note: string;
}

/** Array order is display order (siblings keep their relative order). */
export interface DeviceLibrary {
  types: LibraryType[];
  items: LibraryItem[];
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
