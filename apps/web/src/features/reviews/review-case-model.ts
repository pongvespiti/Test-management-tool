import type { CaseStepDTO, FieldDef, PlainStepDTO, TestCaseDTO } from '@tmt/shared';
import { diffCaseVersions, type FieldChange } from '@/features/cases/case-diff';
import { textDiff, type DiffPart } from './reviews-model';

/** What happened to one line of the case between the compared version and the current one. */
export type StepChange = 'same' | 'edited' | 'new' | 'removed';

/** One item of the steps list: a plain step, or a shared-steps block shown as one item. */
type Item =
  | { kind: 'step'; action: string; expected: string }
  | { kind: 'shared'; id: number; name: string; steps: PlainStepDTO[] };

interface Side {
  item: Item;
  /** First step number of the item in its version (1-based). */
  from: number;
}

export interface StepRow {
  change: StepChange;
  /** Current version of the item (null for a removed one). */
  now: Side | null;
  /** Compared version of the item (null for a new one). */
  was: Side | null;
  /** Words of the action / expected text with the differences marked (plain steps only). */
  action: DiffPart[];
  expected: DiffPart[];
}

/** One line of the "changes" list, in the order the case reads. */
export interface ChangeItem {
  kind: 'edited' | 'new' | 'removed' | 'field';
  /** English label, translated by the view (`Step {no} edited`, the field name …). */
  label: string;
  no?: number;
  /** Short before → after text (words that differ). */
  detail: string;
}

export interface ReviewDiff {
  rows: StepRow[];
  /** Fields other than the steps (title, precondition, priority, text procedure …). */
  fields: FieldChange[];
  changes: ChangeItem[];
  counts: { edited: number; added: number; removed: number; fields: number };
}

const plainParts = (text: string): DiffPart[] => (text === '' ? [] : [{ text, kind: 'same' }]);
const markAll = (text: string, kind: 'added' | 'removed'): DiffPart[] =>
  text === '' ? [] : [{ text, kind }];

function itemsOfCase(steps: readonly CaseStepDTO[]): Item[] {
  return steps.map((s): Item => {
    if (s.kind === 'shared') {
      return { kind: 'shared', id: s.sharedStepId, name: s.name, steps: s.steps };
    }
    return { kind: 'step', action: s.action ?? '', expected: s.expected ?? '' };
  });
}

/** A stored version keeps raw steps (`{kind:'step', action, expected}` / `{kind:'shared', sharedStepId}`). */
function itemsOfStored(value: unknown): Item[] {
  if (!Array.isArray(value)) return [];
  return value.map((raw: unknown): Item => {
    const s = (raw ?? {}) as Record<string, unknown>;
    if (s.kind === 'shared') {
      return { kind: 'shared', id: Number(s.sharedStepId), name: '', steps: [] };
    }
    return {
      kind: 'step',
      action: typeof s.action === 'string' ? s.action : '',
      expected: typeof s.expected === 'string' ? s.expected : '',
    };
  });
}

const sameItem = (a: Item, b: Item) =>
  a.kind === 'step' && b.kind === 'step'
    ? a.action.trim() === b.action.trim() && a.expected.trim() === b.expected.trim()
    : a.kind === 'shared' && b.kind === 'shared' && a.id === b.id;

const span = (item: Item) => (item.kind === 'shared' ? Math.max(item.steps.length, 1) : 1);

function withPositions(items: Item[]): Side[] {
  let from = 1;
  return items.map((item) => {
    const side = { item, from };
    from += span(item);
    return side;
  });
}

/** Pairs of equal items (longest common subsequence of the two lists). */
function commonPairs(was: Item[], now: Item[]): [number, number][] {
  const lcs = Array.from({ length: was.length + 1 }, () =>
    Array.from({ length: now.length + 1 }, () => 0),
  );
  for (let i = was.length - 1; i >= 0; i--)
    for (let j = now.length - 1; j >= 0; j--)
      lcs[i]![j] = sameItem(was[i]!, now[j]!)
        ? lcs[i + 1]![j + 1]! + 1
        : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
  const pairs: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < was.length && j < now.length) {
    if (sameItem(was[i]!, now[j]!)) pairs.push([i++, j++]);
    else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) i++;
    else j++;
  }
  return pairs;
}

function rowOf(was: Side | null, now: Side | null, change: StepChange): StepRow {
  const w = was?.item.kind === 'step' ? was.item : null;
  const n = now?.item.kind === 'step' ? now.item : null;
  if (change === 'edited' && w && n) {
    return {
      change,
      was,
      now,
      action: textDiff(w.action, n.action),
      expected: textDiff(w.expected, n.expected),
    };
  }
  if (change === 'new') {
    return {
      change,
      was,
      now,
      action: markAll(n?.action ?? '', 'added'),
      expected: markAll(n?.expected ?? '', 'added'),
    };
  }
  if (change === 'removed') {
    return {
      change,
      was,
      now,
      action: markAll(w?.action ?? '', 'removed'),
      expected: markAll(w?.expected ?? '', 'removed'),
    };
  }
  return {
    change,
    was,
    now,
    action: plainParts(n?.action ?? ''),
    expected: plainParts(n?.expected ?? ''),
  };
}

/**
 * Lines of the current steps against the compared version: equal lines stay `same`, between two
 * equal lines the unmatched old and new lines are paired in order as `edited`, and the extra ones
 * are `new` or `removed`.
 */
export function diffSteps(now: readonly CaseStepDTO[], wasSteps: unknown): StepRow[] {
  const nowSides = withPositions(itemsOfCase(now));
  const wasSides = withPositions(itemsOfStored(wasSteps));
  const pairs = commonPairs(
    wasSides.map((s) => s.item),
    nowSides.map((s) => s.item),
  );
  const rows: StepRow[] = [];
  let wi = 0;
  let ni = 0;
  const gap = (wEnd: number, nEnd: number) => {
    const olds = wasSides.slice(wi, wEnd);
    const news = nowSides.slice(ni, nEnd);
    const both = Math.min(olds.length, news.length);
    for (let k = 0; k < both; k++) {
      const o = olds[k]!;
      const n = news[k]!;
      // A shared block against a plain step (or another block) is a removal plus an addition.
      if (o.item.kind === 'step' && n.item.kind === 'step') rows.push(rowOf(o, n, 'edited'));
      else {
        rows.push(rowOf(o, null, 'removed'));
        rows.push(rowOf(null, n, 'new'));
      }
    }
    for (const o of olds.slice(both)) rows.push(rowOf(o, null, 'removed'));
    for (const n of news.slice(both)) rows.push(rowOf(null, n, 'new'));
  };
  for (const [w, n] of pairs) {
    gap(w, n);
    rows.push(rowOf(wasSides[w]!, nowSides[n]!, 'same'));
    wi = w + 1;
    ni = n + 1;
  }
  gap(wasSides.length, nowSides.length);
  return rows;
}

/** The steps as they read now, with no comparison (a case that has no earlier version). */
export function plainRows(now: readonly CaseStepDTO[]): StepRow[] {
  return withPositions(itemsOfCase(now)).map((side) => rowOf(null, side, 'same'));
}

const clip = (s: string) => (s.length > 40 ? `${s.slice(0, 40)}…` : s);

/** The words that differ, as `“once” → “twice”`; empty when nothing but blanks changed. */
export function shortDetail(parts: readonly DiffPart[]): string {
  const removed = parts
    .filter((p) => p.kind === 'removed')
    .map((p) => p.text.trim())
    .filter(Boolean)
    .join(' ');
  const added = parts
    .filter((p) => p.kind === 'added')
    .map((p) => p.text.trim())
    .filter(Boolean)
    .join(' ');
  if (removed && added) return `“${clip(removed)}” → “${clip(added)}”`;
  if (added) return `+ “${clip(added)}”`;
  if (removed) return `− “${clip(removed)}”`;
  return '';
}

const STEP_FIELD = 'Steps';
/** Moving through Draft → In review → Ready is the review itself, not a change to the case. */
const WORKFLOW_FIELDS = new Set(['Status']);

/**
 * What changed between the current case and an older stored version: the step lines and the other
 * fields (steps are left out of `fields`, they have their own rows).
 */
export function diffCase(
  current: Pick<TestCaseDTO, 'template' | 'steps'>,
  currentData: Record<string, unknown>,
  was: Record<string, unknown>,
  fieldDefs: FieldDef[],
): ReviewDiff {
  const rows = current.template === 'steps' ? diffSteps(current.steps, was.steps) : [];
  const fields = diffCaseVersions(currentData, was, fieldDefs, () => null).filter(
    (c) => c.label !== STEP_FIELD && !WORKFLOW_FIELDS.has(c.label),
  );
  const changes: ChangeItem[] = [];
  for (const r of rows) {
    if (r.change === 'same') continue;
    const no = (r.now ?? r.was)?.from;
    const detail =
      r.change === 'edited'
        ? [shortDetail(r.action), shortDetail(r.expected)].filter(Boolean).join(' · ')
        : r.change === 'new'
          ? r.now?.item.kind === 'step'
            ? r.now.item.action
            : (r.now?.item.name ?? '')
          : r.was?.item.kind === 'step'
            ? r.was.item.action
            : '';
    changes.push({
      kind: r.change,
      label:
        r.change === 'edited'
          ? 'Step {no} edited'
          : r.change === 'new'
            ? 'Step {no} added'
            : 'Step {no} removed',
      no,
      detail,
    });
  }
  for (const f of fields) {
    changes.push({
      kind: 'field',
      label: f.label,
      detail: shortDetail(textDiff(f.before, f.after)),
    });
  }
  return {
    rows,
    fields,
    changes,
    counts: {
      edited: rows.filter((r) => r.change === 'edited').length,
      added: rows.filter((r) => r.change === 'new').length,
      removed: rows.filter((r) => r.change === 'removed').length,
      fields: fields.length,
    },
  };
}
