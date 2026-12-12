import { describe, expect, it } from '@jest/globals';
import {
  filterMatrixRows,
  formatRate,
  matrixCsv,
  parseBuildIds,
  parseMatrixFilter,
} from './build-matrix-format';
import { makeBuildMatrix } from './test-fixtures';

describe('parseBuildIds', () => {
  it('reads ids, drops repeats and junk, and keeps at most max', () => {
    expect(parseBuildIds('3,5,3,x,0,8', 8)).toEqual([3, 5, 8]);
    expect(parseBuildIds('1,2,3,4', 2)).toEqual([1, 2]);
    expect(parseBuildIds(null, 8)).toEqual([]);
    expect(parseBuildIds('', 8)).toEqual([]);
  });
});

describe('formatRate', () => {
  it('shows a percent with one decimal, or a dash', () => {
    expect(formatRate(0.8532)).toBe('85.3%');
    expect(formatRate(1)).toBe('100%');
    expect(formatRate(null)).toBe('—');
  });
});

describe('filterMatrixRows / parseMatrixFilter', () => {
  const { rows } = makeBuildMatrix();
  it('filters by change', () => {
    expect(filterMatrixRows(rows, 'all')).toHaveLength(3);
    expect(filterMatrixRows(rows, 'changed')).toHaveLength(2);
    expect(filterMatrixRows(rows, 'regression').map((r) => r.displayId)).toEqual(['UO-001']);
  });
  it('falls back to all for an unknown value', () => {
    expect(parseMatrixFilter('nonsense')).toBe('all');
    expect(parseMatrixFilter('fixed')).toBe('fixed');
  });
});

describe('matrixCsv', () => {
  it('has one column per build and quotes commas', () => {
    const data = makeBuildMatrix();
    data.rows[0]!.title = 'Power, on';
    const lines = matrixCsv(data, data.rows).trim().split('\n');
    expect(lines[0]).toBe('Case,Title,Suite,B1,B2,B3,Change');
    expect(lines[1]).toBe('UO-001,"Power, on",Unit operation test,OK,NG,NG,Regression');
    expect(lines[2]).toBe('UO-002,Power off,Unit operation test,NG,,OK,Fixed');
  });
});
