import { describe, expect, it } from '@jest/globals';
import { idsOf } from '@/lib/url-lists';
import { applyProjectRunsPatch, parseProjectRunsUrl } from './use-project-runs-url-state';

const parse = (search: string) => parseProjectRunsUrl(new URLSearchParams(search));

describe('parseProjectRunsUrl', () => {
  it('reads the defaults from an empty URL', () => {
    expect(parse('')).toEqual({
      q: '',
      planStatus: [],
      planIds: [],
      topic: null,
      suiteIds: [],
      testers: [],
      buildIds: [],
      from: null,
      to: null,
      page: 1,
      size: null,
    });
  });

  it('reads every filter, several values where a menu allows it', () => {
    expect(
      parse(
        'q=cold&plan=4,5&topic=System%20test&suite=6&status=draft,completed&tester=me,7&build=8&from=2026-12-01&to=2026-12-18&page=3&size=50',
      ),
    ).toEqual({
      q: 'cold',
      planStatus: ['draft', 'completed'],
      planIds: [4, 5],
      topic: 'System test',
      suiteIds: [6],
      testers: ['me', 7],
      buildIds: [8],
      from: '2026-12-01',
      to: '2026-12-18',
      page: 3,
      size: 50,
    });
  });

  it('drops unknown statuses, bad dates and bad numbers', () => {
    const state = parse('status=bogus,draft&from=12/01/2026&to=x&tester=abc&build=0,3,3&page=-2');
    expect(state).toMatchObject({
      planStatus: ['draft'],
      from: null,
      to: null,
      testers: [],
      buildIds: [3],
      page: 1,
    });
    expect(idsOf('1, x ,2')).toEqual([1, 2]);
  });

  it('reads a range that is the wrong way round the right way round', () => {
    const state = parse('from=2026-12-18&to=2026-12-01');
    expect([state.from, state.to]).toEqual(['2026-12-01', '2026-12-18']);
  });
});

describe('applyProjectRunsPatch', () => {
  it('sets and clears filters and goes back to page 1', () => {
    const prev = new URLSearchParams('q=a&page=4&status=draft');
    const next = applyProjectRunsPatch(prev, {
      q: ' cold ',
      planStatus: [],
      testers: ['me'],
      buildIds: [8, 9],
      from: '2026-12-01',
      planIds: [4],
    });
    expect(next.toString()).toBe('q=cold&plan=4&tester=me&build=8%2C9&from=2026-12-01');
  });

  it('keeps the page only when it is patched, and page 1 is not written', () => {
    const prev = new URLSearchParams('q=a');
    expect(applyProjectRunsPatch(prev, { page: 3 }).toString()).toBe('q=a&page=3');
    expect(applyProjectRunsPatch(new URLSearchParams('page=3'), { page: 1 }).toString()).toBe('');
    expect(applyProjectRunsPatch(prev, { size: 50 }).toString()).toBe('q=a&size=50');
  });

  it('clears a date and the testers', () => {
    const prev = new URLSearchParams('from=2026-12-01&to=2026-12-18&tester=7');
    expect(applyProjectRunsPatch(prev, { from: null, to: null, testers: [] }).toString()).toBe('');
  });
});
