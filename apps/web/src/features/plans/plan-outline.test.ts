import { describe, expect, it } from '@jest/globals';
import type { RunDTO } from '@tmt/shared';
import { planOutline } from './plan-outline';
import { makeRun } from './test-fixtures';

const suite = (id: number, name: string, topic: string | null, sortOrder: number) =>
  ({
    id,
    name,
    prefix: name.slice(0, 3).toUpperCase(),
    fieldDefs: [],
    topic,
    sortOrder,
    isGuiTest: false,
    envPins: [],
  }) satisfies RunDTO['suite'];

describe('planOutline', () => {
  it('numbers topics and their suites in library order, runs in their order', () => {
    const install = suite(1, 'App install/update', 'Mobile application', 1);
    const language = suite(2, 'Language checking', ' mobile application ', 2);
    const unit = suite(3, 'Unit operation', 'System', 5);
    const loose = suite(4, 'Air card operation', null, 9);
    const outline = planOutline([
      makeRun({ id: 11, code: 'UO_B', suite: unit, sortOrder: 2 }),
      makeRun({ id: 10, code: 'UO_A', suite: unit, sortOrder: 1 }),
      makeRun({ id: 12, code: 'LANG', suite: language }),
      makeRun({ id: 13, code: 'AIR', suite: loose }),
      makeRun({ id: 14, code: 'INST', suite: install }),
    ]);
    expect(
      outline.map((t) => [
        t.number,
        t.topic,
        t.suites.map((s) => [s.number, s.suite.name, s.runs.map((r) => r.code)]),
      ]),
    ).toEqual([
      [
        '1',
        'Mobile application',
        [
          ['1.1', 'App install/update', ['INST']],
          ['1.2', 'Language checking', ['LANG']],
        ],
      ],
      ['2', 'System', [['2.1', 'Unit operation', ['UO_A', 'UO_B']]]],
      ['3', null, [['3', 'Air card operation', ['AIR']]]],
    ]);
  });

  it('is empty without runs', () => {
    expect(planOutline([])).toEqual([]);
  });
});
