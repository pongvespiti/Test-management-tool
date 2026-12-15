import { describe, expect, it } from '@jest/globals';
import { makeSessionItem } from './test-fixtures';
import { groupSessions, searchSessions, sortSessions } from './session-list-model';

const NOW = Date.parse('2026-11-10T12:00:00.000Z');
const STATUSES = ['planned', 'in_progress', 'completed'] as const;
const planned = makeSessionItem({ id: 1, key: 'EXP-1', title: 'Pairing after reset' });
const running = makeSessionItem({
  id: 2,
  key: 'EXP-2',
  title: 'Defrost modes',
  status: 'in_progress',
  startedAt: '2026-11-10T09:00:00.000Z',
  release: { id: 6, name: 'FW 3.0' },
  owner: { id: 7, username: 'somchai', displayName: 'Somchai' },
});
const done = makeSessionItem({
  id: 3,
  key: 'EXP-3',
  title: 'Router restart',
  status: 'completed',
  startedAt: '2026-11-10T09:00:00.000Z',
  endedAt: '2026-11-10T09:30:00.000Z',
  release: null,
  build: { id: 9, name: 'b102' },
});
const all = [planned, running, done];

describe('searchSessions', () => {
  it('matches key, title, tester, release and build; empty text keeps everything', () => {
    expect(searchSessions(all, '')).toHaveLength(3);
    expect(searchSessions(all, 'exp-3').map((s) => s.id)).toEqual([3]);
    expect(searchSessions(all, 'defrost').map((s) => s.id)).toEqual([2]);
    expect(searchSessions(all, 'somchai').map((s) => s.id)).toEqual([2]);
    expect(searchSessions(all, 'fw 3').map((s) => s.id)).toEqual([2]);
    expect(searchSessions(all, 'b102').map((s) => s.id)).toEqual([3]);
  });
});

describe('sortSessions', () => {
  it('keeps the server order without a sort', () => {
    expect(sortSessions(all, null, NOW).map((s) => s.id)).toEqual([1, 2, 3]);
  });

  it('sorts by time spent, a session not started counting as none', () => {
    expect(sortSessions(all, { by: 'time', dir: 'asc' }, NOW).map((s) => s.id)).toEqual([1, 3, 2]);
    expect(sortSessions(all, { by: 'time', dir: 'desc' }, NOW).map((s) => s.id)).toEqual([2, 3, 1]);
  });
});

describe('groupSessions', () => {
  const releases = [{ id: 6 }, { id: 5 }];

  it('groups by status in the order of the server and leaves empty ones out', () => {
    const groups = groupSessions([planned, done], 'status', STATUSES, releases);
    expect(groups.map((g) => [g.key, g.sessions.length])).toEqual([
      ['planned', 1],
      ['completed', 1],
    ]);
  });

  it('groups by release in the order of the release list, sessions without one last', () => {
    const groups = groupSessions(all, 'release', STATUSES, releases);
    expect(groups.map((g) => g.key)).toEqual(['release-6', 'release-5', 'no-release']);
    expect(groups.at(-1)!.sessions.map((s) => s.id)).toEqual([3]);
  });

  it('makes one group for None, and none for an empty list', () => {
    expect(groupSessions(all, 'none', STATUSES, releases)).toHaveLength(1);
    expect(groupSessions([], 'none', STATUSES, releases)).toEqual([]);
  });
});
