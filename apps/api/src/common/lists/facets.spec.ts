import { describe, expect, it } from '@jest/globals';
import { countBy, withoutFilters } from './facets.js';

describe('facets', () => {
  it('leaves out the given filters and keeps the others', () => {
    const q = { a: 1, b: [2], c: 'x' };
    expect(withoutFilters(q, ['a', 'b'])).toEqual({ c: 'x' });
    expect(q).toEqual({ a: 1, b: [2], c: 'x' });
  });

  it('counts each key once per row and skips empty keys', () => {
    const rows = [{ k: ['1', '2'] }, { k: ['1', '1'] }, { k: [null] }];
    expect(countBy(rows, (r) => r.k)).toEqual({ 1: 2, 2: 1 });
  });
});
