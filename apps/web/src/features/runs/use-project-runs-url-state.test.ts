import { describe, expect, it } from '@jest/globals';
import { applyProjectRunsPatch, parseProjectRunsUrl } from './use-project-runs-url-state';

const parse = (search: string) => parseProjectRunsUrl(new URLSearchParams(search));

describe('parseProjectRunsUrl', () => {
  it('reads the defaults from an empty URL', () => {
    expect(parse('')).toEqual({
      q: '',
      planStatus: [],
      planId: null,
      topic: null,
      suiteId: null,
      tester: null,
      buildId: null,
      from: null,
      to: null,
      page: 1,
    });
  });

  it('reads every filter', () => {
    expect(
      parse(
        'q=cold&plan=4&topic=System%20test&suite=6&status=draft,completed&tester=7&build=8&from=2026-12-01&to=2026-12-18&page=3',
      ),
    ).toEqual({
      q: 'cold',
      planStatus: ['draft', 'completed'],
      planId: 4,
      topic: 'System test',
      suiteId: 6,
      tester: 7,
      buildId: 8,
      from: '2026-12-01',
      to: '2026-12-18',
      page: 3,
    });
    expect(parse('tester=me').tester).toBe('me');
  });

  it('drops unknown statuses, bad dates and bad numbers', () => {
    const state = parse('status=bogus,draft&from=12/01/2026&to=x&tester=abc&build=0&page=-2');
    expect(state).toMatchObject({
      planStatus: ['draft'],
      from: null,
      to: null,
      tester: null,
      buildId: null,
      page: 1,
    });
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
      tester: 'me',
      buildId: 8,
      from: '2026-12-01',
      planId: 4,
    });
    expect(next.toString()).toBe('q=cold&plan=4&tester=me&build=8&from=2026-12-01');
  });

  it('keeps the page only when it is patched, and page 1 is not written', () => {
    const prev = new URLSearchParams('q=a');
    expect(applyProjectRunsPatch(prev, { page: 3 }).toString()).toBe('q=a&page=3');
    expect(applyProjectRunsPatch(new URLSearchParams('page=3'), { page: 1 }).toString()).toBe('');
  });

  it('clears a date and the tester', () => {
    const prev = new URLSearchParams('from=2026-12-01&to=2026-12-18&tester=7');
    expect(applyProjectRunsPatch(prev, { from: null, to: null, tester: null }).toString()).toBe('');
  });
});
