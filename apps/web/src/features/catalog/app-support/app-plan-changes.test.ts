import { describe, expect, it } from '@jest/globals';
import { makeEntry, makeSupportEntry, makeVersion } from '../test-fixtures';
import { historySupport, planChanges } from './app-plan-changes';

const V7 = makeVersion(7, '1.1.7');
const V8 = makeVersion(8, '1.1.8');
const V9 = makeVersion(9, '1.1.9');

const history = [
  makeSupportEntry(1, null, ['not_planned', null]),
  makeSupportEntry(2, ['not_planned', null], ['planned', V7]),
  makeSupportEntry(3, ['planned', V7], ['planned', V9]),
  makeSupportEntry(4, ['planned', V9], ['planned', V8]),
  makeSupportEntry(5, ['planned', V8], null),
];

describe('planChanges', () => {
  it('gives the changes newest first, numbering the ones that set a version', () => {
    const changes = planChanges(history.toReversed().concat(makeEntry({ id: 99 })));
    expect(changes.map((c) => [c.entry.id, c.words, c.no])).toEqual([
      [5, 'cleared', null],
      [4, 'moved_earlier', 3],
      [3, 'moved_later', 2],
      [2, 'first_plan', 1],
      [1, 'set_not_planned', null],
    ]);
  });

  it('reads a side of a row for the pill, never as released', () => {
    expect(historySupport(history[1]!.after)).toEqual({
      status: 'planned',
      version: { name: '1.1.7', releasedOn: null },
    });
    expect(historySupport(history[0]!.after)).toEqual({ status: 'not_planned', version: null });
    expect(historySupport(null)).toBeNull();
  });
});
