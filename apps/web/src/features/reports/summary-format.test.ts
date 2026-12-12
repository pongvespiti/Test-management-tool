import { describe, expect, it } from '@jest/globals';
import { counts } from '@/features/plans/test-fixtures';
import { makeSavedView, makeSummary } from './test-fixtures';
import {
  activeSavedView,
  cleanFilters,
  dimensionsLabel,
  filterCount,
  rateText,
  readDisplay,
  readView,
  sameView,
  summaryCsv,
  tupleLabel,
  valueLabel,
  writeView,
} from './summary-format';

describe('summary view in the URL', () => {
  it('reads several rows and columns and filters and writes them back, keeping other params', () => {
    const params = new URLSearchParams(
      'tab=summary&release=5&rows=Unit+model&rows=Platform&rows=Unit+model&cols=%40topic&f=Platform%3DAndroid&f=Platform%3DiOS&f=FW%20version%3D',
    );
    const view = readView(params);
    expect(view).toEqual({
      rows: ['Unit model', 'Platform'],
      cols: ['@topic'],
      filters: { Platform: ['Android', 'iOS'], 'FW version': [''] },
    });
    const next = writeView(params, {
      rows: [],
      cols: ['Unit model', '@build'],
      filters: { Platform: ['iOS'] },
    });
    expect(next.get('tab')).toBe('summary');
    expect(next.get('release')).toBe('5');
    expect(next.has('rows')).toBe(false);
    expect(next.getAll('cols')).toEqual(['Unit model', '@build']);
    expect(next.getAll('f')).toEqual(['Platform=iOS']);
  });

  it('reads how the cells are shown', () => {
    expect(readDisplay(new URLSearchParams('show=result'))).toBe('result');
    expect(readDisplay(new URLSearchParams(''))).toBe('rate');
  });

  it('counts only filters that have a value', () => {
    const view = { rows: [], cols: [], filters: { Platform: [], 'Unit model': ['A'] } };
    expect(cleanFilters(view.filters)).toEqual({ 'Unit model': ['A'] });
    expect(filterCount(view)).toBe(1);
  });
});

describe('saved views', () => {
  const view = {
    rows: ['Platform'],
    cols: ['Unit model'],
    filters: { Platform: ['iOS', 'Android'] },
  };

  it('matches a saved view that is exactly on screen, whatever the order of values', () => {
    expect(
      sameView(view, {
        rows: ['Platform'],
        cols: ['Unit model'],
        filters: { Platform: ['Android', 'iOS'] },
      }),
    ).toBe(true);
    expect(sameView(view, { ...view, rows: [] })).toBe(false);
    // The order of dimensions matters (outer first).
    expect(sameView({ ...view, rows: ['A', 'B'] }, { ...view, rows: ['B', 'A'] })).toBe(false);
    expect(sameView(view, { ...view, filters: { Platform: ['Android'] } })).toBe(false);
    expect(sameView(view, { ...view, filters: {} })).toBe(false);
  });

  it('finds the active view in a list', () => {
    const a = makeSavedView({ id: 1, config: { rows: [], cols: [], filters: {} } });
    const b = makeSavedView({ id: 2, config: view });
    expect(activeSavedView([a, b], view)?.id).toBe(2);
    expect(activeSavedView([a], view)).toBeNull();
  });
});

describe('labels', () => {
  it('names empty values, combinations and formats rates', () => {
    expect(valueLabel('')).toBe('(not set)');
    expect(valueLabel('15')).toBe('15');
    expect(tupleLabel(['A', '', '15'])).toBe('A · (not set) · 15');
    expect(dimensionsLabel(makeSummary(), ['Unit model', '@topic', '@run'])).toBe(
      'Unit model × Topic × run',
    );
    expect(rateText(null)).toBe('—');
    expect(rateText(0.8571)).toBe('86%');
  });
});

describe('summaryCsv', () => {
  it('writes one row per combination with a column per row dimension', () => {
    const data = makeSummary({
      rows: ['Platform', 'Unit model'],
      rowValues: [
        ['Android', 'A'],
        ['', 'B'],
      ],
      cells: [
        {
          row: ['Android', 'A'],
          col: [],
          counts: counts({ ok: 3, ng: 1 }),
          runs: [{ id: 1, planId: 7, code: 'R1' }],
        },
        {
          row: ['', 'B'],
          col: [],
          counts: counts({ ok: 1 }),
          runs: [{ id: 2, planId: 7, code: 'R2' }],
        },
      ],
    });
    const lines = summaryCsv(data).trim().split('\n');
    expect(lines[0]).toBe(
      'Platform,Unit model,Runs,Pass rate,Untested,OK,NG,OK w/ cond.,Blocked,N/T,N/A',
    );
    expect(lines[1]!.startsWith('Android,A,1,75%,')).toBe(true);
    expect(lines[2]!.startsWith('(not set),B,1,100%,')).toBe(true);
  });

  it('writes runs and pass rate per column combination for a matrix', () => {
    const data = makeSummary({
      rows: ['Platform'],
      cols: ['Unit model', '@topic'],
      rowValues: [['Android']],
      colValues: [
        ['A', 'Unit'],
        ['B', 'Unit'],
      ],
      cells: [
        {
          row: ['Android'],
          col: ['A', 'Unit'],
          counts: counts({ ok: 1, ng: 1 }),
          runs: [{ id: 1, planId: 7, code: 'R1' }],
        },
      ],
    });
    expect(summaryCsv(data).trim().split('\n')).toEqual([
      'Platform,A · Unit runs,A · Unit pass rate,B · Unit runs,B · Unit pass rate',
      'Android,1,50%,,',
    ]);
  });
});
