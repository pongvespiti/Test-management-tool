import { describe, expect, it } from '@jest/globals';
import { holderChips } from './defect-holders-model';

const one = { id: 3, username: 'dev.one', displayName: 'Dev One' };
const two = { id: 4, username: 'dev.two', displayName: 'Dev Two' };

describe('holderChips', () => {
  it('lists the most defects first, then by name, and Unassigned last', () => {
    const chips = holderChips({ 4: 1, none: 2, 3: 3, 5: 1 }, [one, two]);
    expect(chips.map((c) => [c.value, c.user?.displayName ?? null, c.count])).toEqual([
      [3, 'Dev One', 3],
      [5, '5', 1],
      [4, 'Dev Two', 1],
      ['none', null, 2],
    ]);
  });

  it('leaves out zero counts and waits for the counts', () => {
    expect(holderChips({ 3: 0, none: 0 }, [one])).toEqual([]);
    expect(holderChips(undefined, [one])).toEqual([]);
  });
});
