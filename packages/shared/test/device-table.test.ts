import { describe, expect, it } from '@jest/globals';
import {
  deviceTableFromRuns,
  deviceTableFromText,
  deviceTableSchema,
  deviceTableText,
  isEmptyTable,
  mergeSpans,
  updateTestPlanRowSchema,
  type DeviceLibrary,
  type DeviceTable,
} from '../src';

const library: DeviceLibrary = {
  types: [
    { id: 'tu', label: 'Unit', color: null },
    { id: 'tp', label: 'Phone', color: null },
    { id: 'to', label: 'OS', color: null },
  ],
  items: [],
};
const e = (label: string, value: string) => ({ label, value });

describe('deviceTableFromRuns', () => {
  it('orders library columns first, keeps other labels, drops repeated rows', () => {
    const t = deviceTableFromRuns(
      [
        [e('os', '15'), e('Phone', 'Phone A'), e('Unit', 'ACU-01'), e('Router', 'R1')],
        [e('Unit', 'ACU-01'), e('Phone', 'Phone B'), e('OS', '26')],
        [e('Unit', 'ACU-01'), e('Phone', 'Phone A'), e('OS', '15'), e('Router', 'R1')],
        [e('Unit', '  ')],
      ],
      library,
    );
    expect(t.columns).toEqual([
      { label: 'Unit', typeId: 'tu' },
      { label: 'Phone', typeId: 'tp' },
      { label: 'OS', typeId: 'to' },
      { label: 'Router', typeId: null },
    ]);
    expect(t.rows).toEqual([
      ['ACU-01', 'Phone A', '15', 'R1'],
      ['ACU-01', 'Phone B', '26', ''],
    ]);
  });

  it('is empty without runs', () => {
    expect(deviceTableFromRuns([], library)).toEqual({ columns: [], rows: [] });
    expect(isEmptyTable(deviceTableFromRuns([], library))).toBe(true);
  });
});

describe('text and tables', () => {
  it('turns typed text into one row per line and back', () => {
    const t = deviceTableFromText('ACU-01 / Phone A\n\n  ACU-02  ');
    expect(t).toEqual({
      columns: [{ label: 'Device', typeId: null }],
      rows: [['ACU-01 / Phone A'], ['ACU-02']],
    });
    expect(
      deviceTableText({
        columns: [
          { label: 'A', typeId: null },
          { label: 'B', typeId: null },
        ],
        rows: [
          ['x', ''],
          ['', ''],
          ['y', 'z'],
        ],
      }),
    ).toBe('x\ny / z');
  });
});

describe('mergeSpans', () => {
  const table = (rows: string[][]): DeviceTable => ({
    columns: rows[0]!.map((_, i) => ({ label: `C${i}`, typeId: null })),
    rows,
  });

  it('merges repeated values only inside the block of the column to the left', () => {
    expect(
      mergeSpans(
        table([
          ['U1', 'iOS', '26'],
          ['U1', 'iOS', '26'],
          ['U1', 'Android', '26'],
          ['U2', 'Android', '26'],
          ['U2', '', ''],
          ['U2', '', ''],
        ]),
      ),
    ).toEqual([
      [3, 2, 2],
      [0, 0, 0],
      [0, 1, 1],
      [3, 1, 1],
      [0, 1, 1],
      [0, 1, 1],
    ]);
  });
});

describe('deviceTableSchema', () => {
  it('needs one value per column and allows null on the row update', () => {
    const cols = [{ label: 'Unit', typeId: null }];
    expect(deviceTableSchema.safeParse({ columns: cols, rows: [['a']] }).success).toBe(true);
    expect(deviceTableSchema.safeParse({ columns: cols, rows: [['a', 'b']] }).success).toBe(false);
    expect(updateTestPlanRowSchema.parse({ deviceTable: null })).toEqual({ deviceTable: null });
  });
});
