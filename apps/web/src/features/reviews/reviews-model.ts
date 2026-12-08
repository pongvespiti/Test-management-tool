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
