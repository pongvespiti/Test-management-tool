import { describe, expect, it } from '@jest/globals';
import type { DeviceTable } from '@tmt/shared';
import {
  addColumn,
  addEntriesRow,
  addRow,
  cleanTable,
  moveColumn,
  removeColumn,
  sameTable,
  setCell,
} from './device-table-model';

const base: DeviceTable = {
  columns: [
    { label: 'Unit', typeId: 'tu' },
    { label: 'Phone', typeId: 'tp' },
  ],
  rows: [['ACU-01', 'Phone A']],
};

describe('device table edits', () => {
  it('adds rows and columns, moves and removes columns', () => {
    let t = addRow(base);
    t = setCell(t, 1, 1, 'Phone B');
    t = addColumn(t, 'OS');
    expect(t.rows).toEqual([
      ['ACU-01', 'Phone A', ''],
      ['', 'Phone B', ''],
    ]);
    t = moveColumn(t, 2, -1);
    expect(t.columns.map((c) => c.label)).toEqual(['Unit', 'OS', 'Phone']);
    expect(t.rows[1]).toEqual(['', '', 'Phone B']);
    expect(moveColumn(t, 0, -1)).toBe(t);
    t = removeColumn(t, 0);
    expect(t.rows).toEqual([
      ['', 'Phone A'],
      ['', 'Phone B'],
    ]);
    expect(removeColumn(removeColumn(t, 0), 0)).toEqual({ columns: [], rows: [] });
    expect(addColumn({ columns: [], rows: [] }, 'Unit').rows).toEqual([['']]);
  });

  it('adds a row from picked entries, adding missing columns', () => {
    const t = addEntriesRow(
      base,
      [
        { label: 'phone', value: 'Phone C' },
        { label: 'OS', value: '26' },
      ],
      (l) => (l === 'OS' ? 'to' : null),
    );
    expect(t.columns.at(-1)).toEqual({ label: 'OS', typeId: 'to' });
    expect(t.rows).toEqual([
      ['ACU-01', 'Phone A', ''],
      ['', 'Phone C', '26'],
    ]);
  });

  it('trims and drops empty rows before saving', () => {
    expect(
      cleanTable({
        columns: [{ label: ' Unit ', typeId: null }],
        rows: [[' a '], ['  ']],
      }),
    ).toEqual({ columns: [{ label: 'Unit', typeId: null }], rows: [['a']] });
  });

  it('sees no change in spaces, empty rows or a header linked to the library again', () => {
    const typed = addRow(setCell(base, 0, 0, ' ACU-01 '));
    expect(sameTable(base, typed)).toBe(true);
    expect(
      sameTable(base, { ...base, columns: base.columns.map((c) => ({ ...c, typeId: null })) }),
    ).toBe(true);
    expect(sameTable(base, setCell(base, 0, 0, 'ACU-02'))).toBe(false);
    expect(sameTable(base, addColumn(base, 'OS'))).toBe(false);
    expect(sameTable(base, moveColumn(base, 0, 1))).toBe(false);
  });
});
