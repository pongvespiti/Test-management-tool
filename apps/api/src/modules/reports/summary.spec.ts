import { describe, expect, it } from '@jest/globals';
import {
  SUMMARY_FUNCTION,
  SUMMARY_RUN,
  SUMMARY_SUITE,
  SUMMARY_TOPIC,
  emptyCounts,
  type StatusCounts,
} from '@tmt/shared';
import { compareValues, summaryOf, valueOfRun, type SummaryRun } from './summary.js';

const counts = (c: Partial<StatusCounts>): StatusCounts => ({ ...emptyCounts(), ...c });

function run(
  id: number,
  env: Record<string, string>,
  c: Partial<StatusCounts>,
  topic: string | null = 'Unit operation test',
): SummaryRun {
  return {
    id,
    planId: 1,
    code: `R${id}`,
    environment: Object.entries(env).map(([label, value]) => ({ label, value })),
    topic,
    suite: `Suite ${id}`,
    release: 'Step 1',
    build: null,
    counts: counts(c),
  };
}

const RUNS = [
  run(1, { Platform: 'Android', 'OS ver': '15', 'Unit model': 'A' }, { ok: 8, ng: 2 }),
  run(2, { Platform: 'Android', 'OS ver': '14', 'Unit model': 'B' }, { ok: 5, blocked: 1 }),
  run(3, { Platform: 'iOS', 'OS ver': '18', 'Unit model': 'A' }, { ok: 6, untested: 4 }, 'Adapter'),
];
const ORDER = ['Platform', 'OS ver', 'Unit model'];

describe('valueOfRun', () => {
  it('reads labels loosely and the built-ins', () => {
    expect(valueOfRun(RUNS[0]!, ' platform ')).toBe('Android');
    expect(valueOfRun(RUNS[0]!, 'FW version')).toBe('');
    expect(valueOfRun(RUNS[2]!, SUMMARY_TOPIC)).toBe('Adapter');
  });
});

describe('compareValues', () => {
  it('sorts numbers naturally and the empty value last', () => {
    expect(['10', '2', '', '15.1', '15'].sort(compareValues)).toEqual([
      '2',
      '10',
      '15',
      '15.1',
      '',
    ]);
  });
});

describe('summaryOf', () => {
  it('sums everything when nothing is chosen', () => {
    const s = summaryOf(RUNS, { rows: [], cols: [], filters: {}, labelOrder: ORDER });
    expect(s.totals.runs).toBe(3);
    expect(s.totals.counts.ok).toBe(19);
    expect(s.cells).toHaveLength(1);
    expect(s.rowValues).toEqual([[]]);
  });

  it('groups by a row and a column dimension', () => {
    const s = summaryOf(RUNS, {
      rows: ['Platform'],
      cols: ['Unit model'],
      filters: {},
      labelOrder: ORDER,
    });
    expect(s.rowValues).toEqual([['Android'], ['iOS']]);
    expect(s.colValues).toEqual([['A'], ['B']]);
    const androidA = s.cells.find((c) => c.row[0] === 'Android' && c.col[0] === 'A')!;
    expect(androidA.counts.ng).toBe(2);
    expect(androidA.runs.map((r) => r.code)).toEqual(['R1']);
    expect(s.cells.find((c) => c.row[0] === 'iOS' && c.col[0] === 'B')).toBeUndefined();
  });

  it('filters (any of the values within one dimension, all dimensions together)', () => {
    const s = summaryOf(RUNS, {
      rows: ['OS ver'],
      cols: [],
      filters: { Platform: ['Android'], 'Unit model': ['A', 'B'] },
      labelOrder: ORDER,
    });
    expect(s.totals.runs).toBe(2);
    expect(s.rowValues).toEqual([['14'], ['15']]);
    expect(s.scopeRuns).toBe(3);
  });

  it('narrows the options of other dimensions but not of the filtered one', () => {
    const s = summaryOf(RUNS, {
      rows: [],
      cols: [],
      filters: { Platform: ['Android'] },
      labelOrder: ORDER,
    });
    const platform = s.dimensions.find((d) => d.key === 'Platform')!;
    expect(platform.options.map((o) => o.value)).toEqual(['Android', 'iOS']);
    const os = s.dimensions.find((d) => d.key === 'OS ver')!;
    expect(os.options.map((o) => o.value)).toEqual(['14', '15']);
  });

  it('keeps a chosen value that no run has, so it can be unticked', () => {
    const s = summaryOf(RUNS, {
      rows: [],
      cols: [],
      filters: { Platform: ['Windows'] },
      labelOrder: ORDER,
    });
    expect(s.totals.runs).toBe(0);
    expect(s.dimensions.find((d) => d.key === 'Platform')!.options).toContainEqual({
      value: 'Windows',
      runs: 0,
    });
  });

  it('groups runs without the value under the empty one and offers labels the lists lack', () => {
    const runs = [...RUNS, run(4, { Router: 'R-1' }, { ok: 1 })];
    const s = summaryOf(runs, { rows: ['Platform'], cols: [], filters: {}, labelOrder: ORDER });
    expect(s.rowValues).toEqual([['Android'], ['iOS'], ['']]);
    expect(s.dimensions.map((d) => d.key)).toContain('Router');
    expect(s.dimensions.map((d) => d.key)).toContain(SUMMARY_TOPIC);
  });

  it('does not offer a dimension that no run carries', () => {
    const s = summaryOf(RUNS, {
      rows: [],
      cols: [],
      filters: {},
      labelOrder: [...ORDER, 'FW version'],
    });
    expect(s.dimensions.map((d) => d.key)).not.toContain('FW version');
    expect(s.dimensions.map((d) => d.key)).not.toContain('@build');
  });

  it('nests several dimensions per side, outer first', () => {
    const s = summaryOf(RUNS, {
      rows: ['Unit model', 'Platform', 'OS ver'],
      cols: ['@release'],
      filters: {},
      labelOrder: ORDER,
    });
    expect(s.rowValues).toEqual([
      ['A', 'Android', '15'],
      ['A', 'iOS', '18'],
      ['B', 'Android', '14'],
    ]);
    expect(s.colValues).toEqual([['Step 1']]);
    expect(s.cells.find((c) => c.row.join() === 'A,iOS,18')!.counts.ok).toBe(6);
  });

  it('splits runs into functions and keeps runs and functions in their own order', () => {
    const fn = (name: string, c: Partial<StatusCounts>) => ({ name, counts: counts(c) });
    const runs: SummaryRun[] = [
      {
        ...run(9, { Platform: 'iOS' }, { ok: 3, ng: 1 }),
        code: 'Z_09',
        functions: [fn('Power', { ok: 2 }), fn('Timer', { ok: 1, ng: 1 })],
      },
      {
        ...run(2, { Platform: 'iOS' }, { ok: 2 }),
        code: 'A_02',
        functions: [fn('Timer', { ok: 1 }), fn('Power', { ok: 1 })],
      },
    ];
    const s = summaryOf(runs, {
      rows: [SUMMARY_RUN],
      cols: [SUMMARY_FUNCTION],
      filters: {},
      labelOrder: [],
    });
    expect(s.rowValues).toEqual([['Z_09'], ['A_02']]);
    expect(s.colValues).toEqual([['Power'], ['Timer']]);
    expect(s.cells.find((c) => c.row[0] === 'Z_09' && c.col[0] === 'Timer')!.counts).toMatchObject({
      ok: 1,
      ng: 1,
    });
    expect(s.totals.runs).toBe(2);
    // A filter on the function keeps only those functions; options count runs.
    const timer = summaryOf(runs, {
      rows: [],
      cols: [],
      filters: { [SUMMARY_FUNCTION]: ['Timer'] },
      labelOrder: [],
    });
    expect(timer.totals.counts).toMatchObject({ ok: 2, ng: 1 });
    expect(timer.dimensions.find((d) => d.key === SUMMARY_FUNCTION)!.options).toEqual([
      { value: 'Power', runs: 2 },
      { value: 'Timer', runs: 2 },
    ]);
    // Without the function dimension a run counts once.
    expect(
      summaryOf(runs, { rows: [SUMMARY_SUITE], cols: [], filters: {}, labelOrder: [] }).rowValues,
    ).toEqual([['Suite 2'], ['Suite 9']]);
  });

  it('uses the suite name as topic when the suite has none', () => {
    expect(valueOfRun(run(5, {}, {}, null), SUMMARY_TOPIC)).toBe('Suite 5');
  });
});
