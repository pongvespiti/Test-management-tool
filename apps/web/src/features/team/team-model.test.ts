import { describe, expect, it } from '@jest/globals';
import { activeRuns, otherActiveLeft, sortPeople } from './team-model';
import { makeTeamLoad, makeTeamTopics } from './test-fixtures';
import { isNarrowed, parseTeamUrl, teamQueryFilters, withTeamChoices } from './team-url';

const url = (text: string) => parseTeamUrl(new URLSearchParams(text));

describe('the address of the Team page', () => {
  it('reads release choices, views, search and filters', () => {
    expect(url('release=all').release).toBe('all');
    expect(url('release=none').release).toBe('none');
    expect(url('release=4').release).toBe(4);
    expect(url('release=x').release).toBeUndefined();
    expect(
      url(
        'view=overdue&q=a+b&person=5&topic=Remote&suite=2&state=done&build=8&due=2026-11-02&nodue=true',
      ),
    ).toMatchObject({
      view: 'overdue',
      q: 'a b',
      person: 5,
      topic: 'Remote',
      suiteId: 2,
      state: 'done',
      buildId: 8,
      dueBefore: '2026-11-02',
      noDue: true,
    });
  });

  it('drops what cannot be right', () => {
    expect(url('view=nope&person=99999999999&state=x&due=2026-13-45')).toMatchObject({
      view: 'all',
      person: undefined,
      state: undefined,
      dueBefore: undefined,
    });
  });

  it('still opens the links of the earlier page, and replaces them when a view is picked', () => {
    expect(url('show=unassigned').view).toBe('noTester');
    expect(url('show=overdue&person=5')).toMatchObject({ view: 'overdue', person: 5 });
    const next = withTeamChoices(new URLSearchParams('show=overdue&release=4'), { view: 'all' });
    expect(next.toString()).toBe('release=4');
  });

  it('knows a narrowed list, and sends only what is set', () => {
    expect(isNarrowed(url('release=4'))).toBe(false);
    for (const text of ['view=overdue', 'q=a', 'person=1', 'nodue=true']) {
      expect(isNarrowed(url(text))).toBe(true);
    }
    expect(JSON.parse(JSON.stringify(teamQueryFilters(url('release=4&q=+&suite=2'))))).toEqual({
      release: 4,
      suiteId: 2,
    });
  });
});

describe('the people of the Team page', () => {
  const [nobody, ann, tom] = makeTeamLoad().rows;
  const active = new Set([5]);

  it('adds the other releases being tested only when one release is shown', () => {
    expect(otherActiveLeft(tom!, 'active', active)).toBe(0);
    expect(otherActiveLeft(tom!, 'all', active)).toBe(0);
    expect(otherActiveLeft(tom!, 5, active)).toBe(2);
    expect(otherActiveLeft(tom!, 'none', active)).toBe(2);
    // A finished release is not among them: all of them is "the other".
    expect(otherActiveLeft(tom!, 4, active)).toBe(4);
  });

  it('puts nobody first, then least or most left', () => {
    const rows = [tom!, ann!, nobody!];
    const names = (order: 'least' | 'most') =>
      sortPeople(rows, order, () => 0).map((r) => r.user?.displayName ?? 'nobody');
    expect(names('least')).toEqual(['nobody', 'Tom', 'Ann']);
    expect(names('most')).toEqual(['nobody', 'Ann', 'Tom']);
    const boosted = sortPeople(rows, 'least', (r) => (r.user?.id === 5 ? 100 : 0));
    expect(boosted.map((r) => r.user?.id)).toEqual([undefined, 6, 5]);
  });

  it('counts the runs being tested', () => {
    expect(activeRuns(makeTeamTopics())).toBe(5);
  });
});
