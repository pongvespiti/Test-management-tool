import { describe, expect, it } from '@jest/globals';
import type { TestCaseDTO } from '@tmt/shared';
import { makeCase, userRef } from '@/features/cases/test-utils';
import {
  countByScope,
  filterReviews,
  groupBySuite,
  reviewScopeOf,
  textDiff,
  wordDiff,
} from './reviews-model';

const review = (reviewer: ReturnType<typeof userRef> | null, note: string | null = null) => ({
  reviewer,
  requestedBy: userRef(1, 'Alice Tester'),
  requestedAt: '2026-01-02T00:00:00.000Z',
  reviewedBy: null,
  reviewedAt: null,
  note,
});
const mine = makeCase({
  id: 1,
  displayId: 'UO-001',
  title: 'Power on',
  review: review(userRef(2, 'Bob Lead')),
});
const any = makeCase({
  id: 2,
  suiteId: 2,
  displayId: 'MB-001',
  title: 'Read register',
  review: review(null, 'Fixed the address'),
});
const other = makeCase({
  id: 3,
  displayId: 'UO-002',
  title: 'Power off',
  review: review(userRef(9, 'Eve Lead')),
});
const all: TestCaseDTO[] = [mine, any, other];

describe('reviews model', () => {
  it('reads the scope from the address, and the old mine=1', () => {
    expect(reviewScopeOf('any', null)).toBe('any');
    expect(reviewScopeOf(null, '1')).toBe('mine');
    expect(reviewScopeOf('nonsense', null)).toBe('all');
  });

  it('filters by scope and by search text', () => {
    const f = { scope: 'all', text: '', meId: 2 } as const;
    expect(filterReviews(all, { ...f, scope: 'mine' }).map((c) => c.id)).toEqual([1]);
    expect(filterReviews(all, { ...f, scope: 'any' }).map((c) => c.id)).toEqual([2]);
    expect(filterReviews(all, { ...f, text: 'power' }).map((c) => c.id)).toEqual([1, 3]);
    expect(filterReviews(all, { ...f, text: 'address' }).map((c) => c.id)).toEqual([2]);
    expect(countByScope(all, 2)).toEqual({ mine: 1, any: 1, all: 3 });
  });

  it('groups by suite in the order of the queue', () => {
    const groups = groupBySuite(all, (id) => `Suite ${id}`);
    expect(groups.map((g) => [g.name, g.cases.map((c) => c.id)])).toEqual([
      ['Suite 1', [1, 3]],
      ['Suite 2', [2]],
    ]);
  });

  it('marks the words dropped and added, and joins back into both texts', () => {
    const parts = wordDiff('Press SWING once on the remote', 'Press SWING twice on the remote');
    expect(parts).toEqual([
      { kind: 'same', text: 'Press SWING ' },
      { kind: 'removed', text: 'once' },
      { kind: 'added', text: 'twice' },
      { kind: 'same', text: ' on the remote' },
    ]);
    expect(
      parts
        .filter((p) => p.kind !== 'added')
        .map((p) => p.text)
        .join(''),
    ).toBe('Press SWING once on the remote');
    expect(wordDiff('', 'New line')).toEqual([{ kind: 'added', text: 'New line' }]);
    expect(wordDiff('Same', 'Same')).toEqual([{ kind: 'same', text: 'Same' }]);
  });
});

describe('textDiff', () => {
  it('compares a single line word by word', () => {
    const parts = textDiff('Press MODE once', 'Press MODE twice');
    expect(parts.filter((p) => p.kind !== 'same').map((p) => `${p.kind}:${p.text}`)).toEqual([
      'removed:once',
      'added:twice',
    ]);
  });

  it('shows lines with little in common as one dropped and one added line', () => {
    const parts = textDiff('Louver moves through 4 positions.', 'The unit responds within 1 s.');
    expect(parts.map((p) => p.kind)).toEqual(['removed', 'same', 'added']);
  });

  it('keeps equal lines, compares paired lines and marks extra lines', () => {
    const parts = textDiff(
      '1. Open\n2. Press once\n3. Done',
      '1. Open\n2. Press twice\n3. Done\n4. Check',
    );
    const joined = parts
      .map((p) => (p.kind === 'same' ? p.text : `[${p.kind}:${p.text.trim()}]`))
      .join('');
    expect(joined).toBe('1. Open\n2. Press [removed:once][added:twice]\n3. Done\n[added:4. Check]');
  });
});
