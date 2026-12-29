/**
 * Environment dimensions: the lists of values behind the labels of a run's environment
 * (Platform, OS ver, Mobile model, Unit model, FW version …). A dimension may depend on another
 * one (OS ver and Mobile model on Platform), so "15" is listed under Android and "18" under iOS.
 *
 * Runs keep their environment as label/value pairs; these lists only give every value one spelling
 * so that the summary can group and filter by it.
 */
import type { EnvEntryDTO } from '../dto';

export interface EnvDimensionValue {
  value: string;
  /** Value of the parent dimension this value belongs to (null = any / no parent). */
  parent: string | null;
}

export interface EnvDimension {
  label: string;
  /** Label of the dimension whose chosen value scopes this one (null = independent). */
  parent: string | null;
  values: EnvDimensionValue[];
}

/** The team's usual set, offered as a starting point (values are added as runs are saved). */
export const DEFAULT_ENV_DIMENSIONS: readonly EnvDimension[] = [
  {
    label: 'Platform',
    parent: null,
    values: [
      { value: 'Android', parent: null },
      { value: 'iOS', parent: null },
    ],
  },
  { label: 'OS ver', parent: 'Platform', values: [] },
  { label: 'Mobile model', parent: 'Platform', values: [] },
  { label: 'App version', parent: null, values: [] },
  { label: 'Unit model', parent: null, values: [] },
  { label: 'FW version', parent: null, values: [] },
  { label: 'ADP&FW', parent: null, values: [] },
  { label: 'Router', parent: null, values: [] },
];

/** Comparison key: trimmed, single-spaced, case-insensitive. */
export function envKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

function tidy(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

export interface CanonicalEnvironment {
  entries: EnvEntryDTO[];
  dimensions: EnvDimension[];
  /** Values added to the lists. */
  added: number;
  /** Entries whose label or value was respelled to match a list. */
  changed: number;
}

/**
 * Gives the entries of one environment the spelling of the lists and adds values that are new.
 * Parents are handled first so a child value can be listed under the parent value of the same
 * environment. Entries of labels without a list, and blank values, are left as they are.
 */
export function canonicalizeEnvironment(
  entries: readonly EnvEntryDTO[],
  dimensions: readonly EnvDimension[],
): CanonicalEnvironment {
  const dims = dimensions.map((d) => ({ ...d, values: [...d.values] }));
  const byLabel = new Map(dims.map((d) => [envKey(d.label), d]));
  const out: EnvEntryDTO[] = entries.map((e) => ({ ...e }));
  const valueOf = new Map<string, string>(); // dimension key → canonical value of this run
  let added = 0;
  let changed = 0;

  const indexes = out.map((_, i) => i);
  const depth = (i: number) => (byLabel.get(envKey(out[i]!.label))?.parent ? 1 : 0);
  indexes.sort((a, b) => depth(a) - depth(b) || a - b);

  for (const i of indexes) {
    const entry = out[i]!;
    const dim = byLabel.get(envKey(entry.label));
    if (!dim) continue;
    if (entry.label !== dim.label) {
      entry.label = dim.label;
      changed += 1;
    }
    const text = tidy(entry.value);
    if (text === '') continue;
    const parentValue = dim.parent ? (valueOf.get(envKey(dim.parent)) ?? null) : null;
    const key = envKey(text);
    const candidates = dim.values.filter((v) => envKey(v.value) === key);
    const parentKey = parentValue === null ? null : envKey(parentValue);
    let found =
      parentKey === null
        ? candidates[0]
        : (candidates.find((v) => v.parent !== null && envKey(v.parent) === parentKey) ??
          candidates.find((v) => v.parent === null));
    if (!found) {
      found = { value: text, parent: dim.parent ? parentValue : null };
      dim.values.push(found);
      added += 1;
    }
    if (entry.value !== found.value) {
      entry.value = found.value;
      changed += 1;
    }
    valueOf.set(envKey(dim.label), found.value);
  }
  return { entries: out, dimensions: dims, added, changed };
}

/** Values of a dimension to offer, given the value chosen for its parent dimension. */
export function valuesFor(
  dimension: EnvDimension | undefined,
  parentValue: string | null | undefined,
): string[] {
  if (!dimension) return [];
  const parentKey = parentValue ? envKey(parentValue) : null;
  return dimension.values
    .filter(
      (v) =>
        dimension.parent === null ||
        parentKey === null ||
        v.parent === null ||
        envKey(v.parent) === parentKey,
    )
    .map((v) => v.value);
}

// ------------------------------------------------------------------------------------ renaming

/** What to rename: a whole list (its label) or one value of a list. */
export type EnvRename =
  | { kind: 'list'; from: string; to: string }
  | { kind: 'value'; list: string; from: string; to: string };

export type EnvRenameError = 'LIST_NOT_FOUND' | 'VALUE_NOT_FOUND' | 'NAME_TAKEN' | 'SAME_NAME';

/**
 * The lists after a rename, or why it cannot be done. Renaming a list also renames the `parent`
 * of the lists that depend on it; renaming a value also renames it as the parent of the values of
 * the dependent lists. Names compare like {@link envKey}; a change of case only is allowed.
 */
export function renameInDimensions(
  dimensions: readonly EnvDimension[],
  rename: EnvRename,
): { dimensions: EnvDimension[] } | { error: EnvRenameError } {
  const to = tidy(rename.to);
  const dims = dimensions.map((d) => ({ ...d, values: d.values.map((v) => ({ ...v })) }));
  if (rename.kind === 'list') {
    const from = envKey(rename.from);
    const dim = dims.find((d) => envKey(d.label) === from);
    if (!dim) return { error: 'LIST_NOT_FOUND' };
    if (dim.label === to) return { error: 'SAME_NAME' };
    if (envKey(to) !== from && dims.some((d) => envKey(d.label) === envKey(to)))
      return { error: 'NAME_TAKEN' };
    for (const d of dims) if (d.parent !== null && envKey(d.parent) === from) d.parent = to;
    dim.label = to;
    return { dimensions: dims };
  }
  const dim = dims.find((d) => envKey(d.label) === envKey(rename.list));
  if (!dim) return { error: 'LIST_NOT_FOUND' };
  const from = envKey(rename.from);
  const hits = dim.values.filter((v) => envKey(v.value) === from);
  if (hits.length === 0) return { error: 'VALUE_NOT_FOUND' };
  if (hits.every((v) => v.value === to)) return { error: 'SAME_NAME' };
  if (
    envKey(to) !== from &&
    hits.some((h) =>
      dim.values.some(
        (v) =>
          envKey(v.value) === envKey(to) &&
          (v.parent === null ? null : envKey(v.parent)) ===
            (h.parent === null ? null : envKey(h.parent)),
      ),
    )
  )
    return { error: 'NAME_TAKEN' };
  for (const v of hits) v.value = to;
  for (const d of dims) {
    if (d.parent === null || envKey(d.parent) !== envKey(dim.label)) continue;
    for (const v of d.values) if (v.parent !== null && envKey(v.parent) === from) v.parent = to;
  }
  return { dimensions: dims };
}

/** Whether a run environment holds the type (`list`) or the value that a rename would change. */
export function usesInEntries(
  entries: readonly EnvEntryDTO[],
  target: { kind: 'list'; from: string } | { kind: 'value'; list: string; from: string },
): boolean {
  return entries.some((e) =>
    target.kind === 'list'
      ? envKey(e.label) === envKey(target.from)
      : envKey(e.label) === envKey(target.list) && envKey(e.value) === envKey(target.from),
  );
}

/** A run environment after a rename; `changed` = whether any entry was rewritten. */
export function renameInEntries(
  entries: readonly EnvEntryDTO[],
  rename: EnvRename,
): { entries: EnvEntryDTO[]; changed: boolean } {
  const to = tidy(rename.to);
  let changed = false;
  const out = entries.map((e) => {
    if (rename.kind === 'list') {
      if (envKey(e.label) !== envKey(rename.from) || e.label === to) return { ...e };
      changed = true;
      return { ...e, label: to };
    }
    if (
      envKey(e.label) !== envKey(rename.list) ||
      envKey(e.value) !== envKey(rename.from) ||
      e.value === to
    )
      return { ...e };
    changed = true;
    return { ...e, value: to };
  });
  return { entries: out, changed };
}

/** Environment labels of a suite template after a list rename (values are not in templates). */
export function renameInTemplate(
  labels: readonly string[],
  rename: EnvRename,
): { labels: string[]; changed: boolean } {
  if (rename.kind !== 'list') return { labels: [...labels], changed: false };
  const to = tidy(rename.to);
  let changed = false;
  const out = labels.map((l) => {
    if (envKey(l) !== envKey(rename.from) || l === to) return l;
    changed = true;
    return to;
  });
  return { labels: out, changed };
}

/** The pins that still name a template label, in the order given, spelled as the template does. */
export function prunePins(pins: readonly string[], template: readonly string[]): string[] {
  const byKey = new Map(template.map((l) => [envKey(l), l]));
  return pins.flatMap((p) => byKey.get(envKey(p)) ?? []);
}

/**
 * The environment values the head of the run page shows: those of the pinned labels the run has
 * (a missing one is skipped), or the first `limit` values when the suite pins nothing.
 */
export function pinnedEnv<T extends { label: string }>(
  entries: readonly T[],
  pins: readonly string[],
  limit: number,
): T[] {
  if (pins.length === 0) return entries.slice(0, limit);
  return pins.flatMap((p) => entries.find((e) => envKey(e.label) === envKey(p)) ?? []);
}

/** A saved summary view (`rows`, `cols`, `filters` keyed by list label) after a rename. */
export function renameInSummaryView<
  T extends { rows: string[]; cols: string[]; filters: Record<string, string[]> },
>(config: T, rename: EnvRename): { config: T; changed: boolean } {
  const to = tidy(rename.to);
  let changed = false;
  if (rename.kind === 'list') {
    const swap = (key: string) => {
      if (envKey(key) !== envKey(rename.from) || key === to) return key;
      changed = true;
      return to;
    };
    const filters: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(config.filters)) filters[swap(k)] = v;
    return {
      config: { ...config, rows: config.rows.map(swap), cols: config.cols.map(swap), filters },
      changed,
    };
  }
  const filters: Record<string, string[]> = {};
  for (const [k, values] of Object.entries(config.filters)) {
    filters[k] =
      envKey(k) !== envKey(rename.list)
        ? values
        : values.map((v) => {
            if (envKey(v) !== envKey(rename.from) || v === to) return v;
            changed = true;
            return to;
          });
  }
  return { config: { ...config, filters }, changed };
}
