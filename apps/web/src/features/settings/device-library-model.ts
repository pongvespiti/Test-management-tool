import {
  childrenOf,
  envKey,
  newLibraryId,
  type DeviceLibrary,
  type LibraryItem,
} from '@tmt/shared';

const tidy = (text: string) => text.trim().replace(/\s+/g, ' ');

/** Drops types no item uses any more. */
function pruneTypes(lib: DeviceLibrary): DeviceLibrary {
  const used = new Set(lib.items.map((i) => i.typeId));
  return { ...lib, types: lib.types.filter((t) => used.has(t.id)) };
}

/** Adds an item; a type label not in the library creates the type. */
export function addItem(
  lib: DeviceLibrary,
  input: { parentId: string | null; typeLabel: string; value: string },
): DeviceLibrary {
  const label = tidy(input.typeLabel);
  let type = lib.types.find((t) => envKey(t.label) === envKey(label));
  const types = [...lib.types];
  if (!type) {
    type = { id: newLibraryId(), label, color: null };
    types.push(type);
  }
  const item: LibraryItem = {
    id: newLibraryId(),
    typeId: type.id,
    value: tidy(input.value),
    parentId: input.parentId,
    note: '',
  };
  return { ...lib, types, items: [...lib.items, item] };
}

/** Removes an item without children (null = it has children). */
export function removeItem(lib: DeviceLibrary, id: string): DeviceLibrary | null {
  if (lib.items.some((i) => i.parentId === id)) return null;
  return pruneTypes({ ...lib, items: lib.items.filter((i) => i.id !== id) });
}

/** Swaps an item with its previous / next sibling (children move along, order is by array). */
export function moveItem(lib: DeviceLibrary, id: string, direction: 'up' | 'down'): DeviceLibrary {
  const item = lib.items.find((i) => i.id === id);
  if (!item) return lib;
  const siblings = lib.items.filter((i) => i.parentId === item.parentId);
  const at = siblings.indexOf(item);
  const other = siblings[direction === 'up' ? at - 1 : at + 1];
  if (!other) return lib;
  const items = [...lib.items];
  const a = items.indexOf(item);
  const b = items.indexOf(other);
  items[a] = other;
  items[b] = item;
  return { ...lib, items };
}

/** Puts an item (with its children) under another item or at the top (null = refused). */
export function moveUnder(
  lib: DeviceLibrary,
  id: string,
  parentId: string | null,
): DeviceLibrary | null {
  if (parentId === id) return null;
  const byId = new Map(lib.items.map((i) => [i.id, i]));
  for (let p = parentId; p !== null; p = byId.get(p)?.parentId ?? null) if (p === id) return null;
  return { ...lib, items: lib.items.map((i) => (i.id === id ? { ...i, parentId } : i)) };
}

export function renameType(lib: DeviceLibrary, typeId: string, label: string): DeviceLibrary {
  return {
    ...lib,
    types: lib.types.map((t) => (t.id === typeId ? { ...t, label: tidy(label) } : t)),
  };
}

export function setTypeColor(
  lib: DeviceLibrary,
  typeId: string,
  color: string | null,
): DeviceLibrary {
  return { ...lib, types: lib.types.map((t) => (t.id === typeId ? { ...t, color } : t)) };
}

/** Group name (view C / Excel C) and header colour of a type's column; '' / null = defaults. */
export function setTypeDetails(
  lib: DeviceLibrary,
  typeId: string,
  details: { group: string; headerColor: string | null },
): DeviceLibrary {
  const group = tidy(details.group);
  return {
    ...lib,
    types: lib.types.map((t) =>
      t.id === typeId ? { ...t, group, headerColor: details.headerColor } : t,
    ),
  };
}

/** Colour of one value's dot; null = the type's colour. */
export function setItemColor(
  lib: DeviceLibrary,
  itemId: string,
  color: string | null,
): DeviceLibrary {
  return { ...lib, items: lib.items.map((i) => (i.id === itemId ? { ...i, color } : i)) };
}

/** Retires an item (and so everything under it) or brings it back; a restored item has no flag. */
export function setItemRetired(
  lib: DeviceLibrary,
  itemId: string,
  retired: boolean,
): DeviceLibrary {
  return {
    ...lib,
    items: lib.items.map((i) => {
      if (i.id !== itemId) return i;
      const { retired: _before, ...rest } = i;
      return retired ? { ...rest, retired: true } : rest;
    }),
  };
}

/** The note of one item (empty = none). */
export function setItemNote(lib: DeviceLibrary, itemId: string, note: string): DeviceLibrary {
  return {
    ...lib,
    items: lib.items.map((i) => (i.id === itemId ? { ...i, note: note.trim() } : i)),
  };
}

/**
 * Type labels to offer for a new item under `parentId`: types already used there, then those used
 * under items of the same type as the parent, then all the others in library order.
 */
export function suggestTypes(lib: DeviceLibrary, parentId: string | null): string[] {
  const parent = lib.items.find((i) => i.id === parentId);
  const kin = new Set(
    lib.items
      .filter((i) => parent && i.typeId === parent.typeId && i.id !== parent.id)
      .map((i) => i.id),
  );
  const ordered = [
    ...lib.items.filter((i) => i.parentId === parentId),
    ...lib.items.filter((i) => i.parentId !== null && kin.has(i.parentId)),
  ].map((i) => i.typeId);
  const ids = [...new Set([...ordered, ...lib.types.map((t) => t.id)])];
  return ids.map((id) => lib.types.find((t) => t.id === id)!.label);
}

/** Items in display order with their depth (children right after their parent). */
export function flattenLibrary(lib: DeviceLibrary): { item: LibraryItem; depth: number }[] {
  const out: { item: LibraryItem; depth: number }[] = [];
  const seen = new Set<string>();
  const walk = (parentId: string | null, depth: number) => {
    for (const item of childrenOf(lib, parentId)) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push({ item, depth });
      walk(item.id, depth + 1);
    }
  };
  walk(null, 1);
  return out;
}
