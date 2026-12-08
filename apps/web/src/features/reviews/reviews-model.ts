import type { TestCaseDTO } from '@tmt/shared';

/** Which cases the queue shows (board 4E): the ones asked of me, of any lead, or all of them. */
export const REVIEW_SCOPES = [
  { value: 'mine', label: 'Assigned to me' },
  { value: 'any', label: 'Any lead' },
  { value: 'all', label: 'All' },
] as const;
export type ReviewScope = (typeof REVIEW_SCOPES)[number]['value'];

/** The scope in the address (`scope=mine`); the old `mine=1` still opens "Assigned to me". */
export function reviewScopeOf(scope: string | null, legacyMine: string | null): ReviewScope {
  const found = REVIEW_SCOPES.find((s) => s.value === scope);
  if (found) return found.value;
  return legacyMine === '1' ? 'mine' : 'all';
}

export interface ReviewFilters {
  scope: ReviewScope;
  text: string;
  /** Signed-in user (for "Assigned to me"). */
  meId: number | null;
}

export function inScope(c: TestCaseDTO, scope: ReviewScope, meId: number | null): boolean {
  const reviewer = c.review.reviewer;
  if (scope === 'mine') return reviewer !== null && reviewer.id === meId;
  if (scope === 'any') return reviewer === null;
  return true;
}

/** Scope plus a search over ID, code, title and the requester's note. */
export function filterReviews(items: readonly TestCaseDTO[], f: ReviewFilters): TestCaseDTO[] {
  const needle = f.text.trim().toLowerCase();
  return items.filter(
    (c) =>
      inScope(c, f.scope, f.meId) &&
      (needle === '' ||
        c.displayId.toLowerCase().includes(needle) ||
        (c.code ?? '').toLowerCase().includes(needle) ||
        c.title.toLowerCase().includes(needle) ||
        (c.review.note ?? '').toLowerCase().includes(needle)),
  );
}

/** How many cases each scope would show (for the labels of the control). */
export function countByScope(
  items: readonly TestCaseDTO[],
  meId: number | null,
): Record<ReviewScope, number> {
  return {
    mine: items.filter((c) => inScope(c, 'mine', meId)).length,
    any: items.filter((c) => inScope(c, 'any', meId)).length,
    all: items.length,
  };
}

export interface ReviewGroup {
  suiteId: number;
  name: string;
  /** Oldest request first (the order the server sends). */
  cases: TestCaseDTO[];
}

/** One group per suite, in the order the suites first appear (oldest request first). */
export function groupBySuite(
  items: readonly TestCaseDTO[],
  suiteName: (id: number) => string,
): ReviewGroup[] {
  const groups = new Map<number, ReviewGroup>();
  for (const c of items) {
    const g = groups.get(c.suiteId) ?? {
      suiteId: c.suiteId,
      name: suiteName(c.suiteId),
      cases: [],
    };
    g.cases.push(c);
    groups.set(c.suiteId, g);
  }
  return [...groups.values()];
}

export interface DiffPart {
  text: string;
  kind: 'same' | 'removed' | 'added';
}

/** Words and the blanks between them, so the parts join back into the original text. */
function tokens(text: string): string[] {
  return text.match(/\s+|[^\s]+/g) ?? [];
}

/**
 * Word-level difference between two texts (longest common subsequence): what was dropped is
 * `removed`, what is new is `added`, the rest `same`. Parts of one kind next to each other merge.
 */
export function wordDiff(before: string, after: string): DiffPart[] {
  const a = tokens(before);
  const b = tokens(after);
  // lcs[i][j] = length of the common run of a[i..] and b[j..]
  const lcs = Array.from({ length: a.length + 1 }, () =>
    Array.from({ length: b.length + 1 }, () => 0),
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i]![j] =
        a[i] === b[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);

  const parts: DiffPart[] = [];
  const push = (text: string, kind: DiffPart['kind']) => {
    const last = parts.at(-1);
    if (last?.kind === kind) last.text += text;
    else parts.push({ text, kind });
  };
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push(a[i]!, 'same');
      i++;
      j++;
    } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) push(a[i++]!, 'removed');
    else push(b[j++]!, 'added');
  }
  while (i < a.length) push(a[i++]!, 'removed');
  while (j < b.length) push(b[j++]!, 'added');
  return parts;
}

/** Below this share of shared text two lines are shown as dropped and added, not word by word. */
const SIMILAR = 0.4;

const lengthOf = (parts: readonly DiffPart[], kinds: DiffPart['kind'][]) =>
  parts.filter((p) => kinds.includes(p.kind)).reduce((n, p) => n + p.text.trim().length, 0);

/** Words of one line against another; a line that has hardly anything in common is replaced whole. */
function lineWords(before: string, after: string): DiffPart[] {
  const parts = wordDiff(before, after);
  const shared = lengthOf(parts, ['same']);
  const longest = Math.max(before.trim().length, after.trim().length);
  if (longest === 0 || shared / longest >= SIMILAR) return parts;
  return [
    { text: before, kind: 'removed' },
    { text: ' ', kind: 'same' },
    { text: after, kind: 'added' },
  ];
}

/**
 * The difference between two texts for reading: line by line when the text has several lines
 * (equal lines stay, the lines in between are paired in order and compared word by word), word
 * by word for a single line. A pair of lines with little in common is shown as one removed and
 * one added line, which reads better than words interleaved.
 */
export function textDiff(before: string, after: string): DiffPart[] {
  if (!before.includes('\n') && !after.includes('\n')) return lineWords(before, after);
  const a = before.split('\n');
  const b = after.split('\n');
  const lcs = Array.from({ length: a.length + 1 }, () =>
    Array.from({ length: b.length + 1 }, () => 0),
  );
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i]![j] =
        a[i] === b[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
  const out: DiffPart[] = [];
  const push = (text: string, kind: DiffPart['kind'], newline = true) =>
    out.push({ text: newline ? `${text}\n` : text, kind });
  let i = 0;
  let j = 0;
  const flush = (oi: number, nj: number) => {
    const olds = a.slice(i, oi);
    const news = b.slice(j, nj);
    const both = Math.min(olds.length, news.length);
    for (let k = 0; k < both; k++) {
      const words = lineWords(olds[k]!, news[k]!);
      out.push(...words, { text: '\n', kind: 'same' });
    }
    for (const o of olds.slice(both)) push(o, 'removed');
    for (const n of news.slice(both)) push(n, 'added');
    i = oi;
    j = nj;
  };
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push(a[i]!, 'same');
      i++;
      j++;
    } else {
      // Collect the unmatched lines up to the next line both texts share.
      let oi = i;
      let nj = j;
      while (oi < a.length && !b.slice(j).includes(a[oi]!)) oi++;
      if (oi < a.length) nj = j + b.slice(j).indexOf(a[oi]!);
      else {
        oi = a.length;
        nj = b.length;
      }
      flush(oi, nj);
    }
  }
  flush(a.length, b.length);
  // The last line has no line break of its own.
  const last = out.at(-1);
  if (last?.text.endsWith('\n')) last.text = last.text.slice(0, -1);
  return out;
}
