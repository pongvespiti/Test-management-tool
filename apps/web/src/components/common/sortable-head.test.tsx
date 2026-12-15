import { describe, expect, it } from '@jest/globals';
import { nextSort } from './sortable-head';

describe('nextSort', () => {
  it('starts ascending, flips to descending, then back', () => {
    expect(nextSort(null, 'title')).toEqual({ by: 'title', dir: 'asc' });
    expect(nextSort({ by: 'title', dir: 'asc' }, 'title')).toEqual({ by: 'title', dir: 'desc' });
    expect(nextSort({ by: 'title', dir: 'desc' }, 'title')).toEqual({ by: 'title', dir: 'asc' });
    expect(nextSort({ by: 'title', dir: 'desc' }, 'owner')).toEqual({ by: 'owner', dir: 'asc' });
  });
});
