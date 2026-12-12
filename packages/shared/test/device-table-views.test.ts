import { describe, expect, it } from '@jest/globals';
import {
  columnGroups,
  combineRows,
  defaultAxes,
  deviceCards,
  deviceMatrix,
  deviceTableSettingsSchema,
  deviceTree,
  DEFAULT_DEVICE_TABLE_SETTINGS,
  filterTable,
  headerGroups,
  parentHint,
  suggestItems,
  tableSummary,
  treeLeaves,
  type DeviceLibrary,
  type DeviceTable,
} from '../src';

const lib: DeviceLibrary = {
  types: [
    { id: 'tu', label: 'Unit', color: null },
    { id: 'tf', label: 'FW', color: null },
    { id: 'tp', label: 'Platform', color: null },
    { id: 'tm', label: 'Mobile', color: null },
  ],
  items: [
    { id: 'u1', typeId: 'tu', value: 'ACU-01', parentId: null, note: '' },
    { id: 'f1', typeId: 'tf', value: '1.0', parentId: 'u1', note: '' },
    { id: 'p1', typeId: 'tp', value: 'Android', parentId: null, note: '' },
    { id: 'm1', typeId: 'tm', value: 'Phone A', parentId: 'p1', note: '' },
  ],
};
const table: DeviceTable = {
  columns: [
    { label: 'Unit', typeId: 'tu' },
    { label: 'FW', typeId: 'tf' },
    { label: 'Platform', typeId: 'tp' },
    { label: 'Mobile', typeId: 'tm' },
    { label: 'Note', typeId: null },
  ],
  rows: [
    ['ACU-01', '1.0', 'Android', 'Phone A', ''],
    ['ACU-01', '1.0', 'iOS', 'Phone C', ''],
    ['ACU-02', '1.1', 'Android', 'Phone B', 'x'],
  ],
};

describe('groups', () => {
  it('finds the top-level branch of each column and the header groups', () => {
    expect(columnGroups(table, lib)).toEqual(['tu', 'tu', 'tp', 'tp', null]);
    expect(headerGroups(table, lib)).toEqual([
      { label: 'Unit', span: 2 },
      { label: 'Platform', span: 2 },
      { label: '', span: 1 },
    ]);
    expect(tableSummary(table, lib)).toEqual({
      groups: [
        { label: 'Unit', count: 2 },
        { label: 'Platform', count: 3 },
      ],
      rows: 3,
    });
  });

  it('names a group in the summary by its group name, else by the type label', () => {
    const named: DeviceLibrary = {
      ...lib,
      types: lib.types.map((t) => (t.id === 'tp' ? { ...t, group: 'PHONE' } : t)),
    };
    expect(tableSummary(table, named).groups.map((g) => g.label)).toEqual(['Unit', 'PHONE']);
  });

  it('puts the most varied group on the matrix rows', () => {
    expect(defaultAxes(table, lib)).toEqual({ rowCol: 3, colCol: 0 });
    const plain: DeviceTable = {
      columns: [
        { label: 'A', typeId: null },
        { label: 'B', typeId: null },
      ],
      rows: [
        ['1', 'x'],
        ['2', 'x'],
      ],
    };
    expect(defaultAxes(plain, lib)).toEqual({ rowCol: 0, colCol: 1 });
    expect(defaultAxes({ columns: [plain.columns[0]!], rows: [] }, lib)).toBeNull();
  });
});

describe('deviceMatrix', () => {
  it('shows the worst result of the runs having both values, null without a run', () => {
    const env = (unit: string, mobile: string) => [
      { label: 'unit', value: unit },
      { label: 'Mobile', value: mobile },
    ];
    const m = deviceMatrix(table, 3, 0, [
      { code: 'R1', environment: env('ACU-01', 'Phone A'), result: 'pass' },
      { code: 'R2', environment: env('acu-01', 'phone a'), result: 'not_pass' },
      { code: 'R3', environment: env('ACU-02', 'Phone B'), result: 'in_progress' },
    ]);
    expect(m.rows).toEqual(['Phone A', 'Phone C', 'Phone B']);
    expect(m.cols).toEqual(['ACU-01', 'ACU-02']);
    expect(m.cells).toEqual([
      ['not_pass', null],
      [null, null],
      [null, 'in_progress'],
    ]);
  });
});

describe('tree, cards, filter, combinations', () => {
  it('builds a tree with one node per value under a parent', () => {
    const tree = deviceTree(table);
    expect(tree.map((n) => n.value)).toEqual(['ACU-01', 'ACU-02']);
    expect(tree[0]!.children.map((n) => n.value)).toEqual(['1.0']);
    expect(tree[0]!.children[0]!.children.map((n) => n.value)).toEqual(['Android', 'iOS']);
    expect(treeLeaves(tree)).toBe(3);
  });

  it('makes no node for an empty cell: what follows moves up a level', () => {
    const t: DeviceTable = {
      columns: [
        { label: 'Unit', typeId: null },
        { label: 'Platform', typeId: null },
        { label: 'Phone', typeId: null },
      ],
      rows: [
        ['ACU-01', '', ''],
        ['ACU-01', 'Android', 'Phone A'],
        ['ACU-02', '  ', 'Phone B'],
      ],
    };
    const tree = deviceTree(t);
    expect(tree.map((n) => n.value)).toEqual(['ACU-01', 'ACU-02']);
    // ACU-01: the empty platform row has nothing below it; the Android row keeps its phone.
    expect(tree[0]!.children.map((n) => [n.column, n.value])).toEqual([['Platform', 'Android']]);
    // ACU-02: no platform, so the phone sits directly under the unit.
    expect(tree[1]!.children.map((n) => [n.column, n.value])).toEqual([['Phone', 'Phone B']]);
  });

  it('makes one card per unit with the rest of its rows', () => {
    const cards = deviceCards(table);
    expect(cards.map((c) => [c.value, c.items.length])).toEqual([
      ['ACU-01', 2],
      ['ACU-02', 1],
    ]);
    expect(cards[1]!.items[0]).toContainEqual({ label: 'Note', value: 'x' });
  });

  it('filters by text and by a column value', () => {
    expect(filterTable(table, { search: 'phone c' }).rows).toHaveLength(1);
    expect(filterTable(table, { column: 2, value: 'Android' }).rows).toHaveLength(2);
    expect(filterTable(table, {}).rows).toHaveLength(3);
  });

  it('crosses picks of different groups and keeps picks of one group apart', () => {
    const u1 = [{ label: 'Unit', value: 'ACU-01' }];
    const u2 = [{ label: 'Unit', value: 'ACU-02' }];
    const pa = [
      { label: 'Platform', value: 'Android' },
      { label: 'Mobile', value: 'Phone A' },
    ];
    expect(combineRows([u1, u2, pa])).toEqual([
      [...u1, ...pa],
      [...u2, ...pa],
    ]);
    expect(combineRows([])).toEqual([]);
  });
});

describe('settings', () => {
  it('accepts the defaults and refuses a zero limit', () => {
    expect(deviceTableSettingsSchema.parse(DEFAULT_DEVICE_TABLE_SETTINGS)).toEqual(
      DEFAULT_DEVICE_TABLE_SETTINGS,
    );
    expect(
      deviceTableSettingsSchema.safeParse({
        ...DEFAULT_DEVICE_TABLE_SETTINGS,
        limits: { ...DEFAULT_DEVICE_TABLE_SETTINGS.limits, A: 0 },
      }).success,
    ).toBe(false);
  });
});

describe('print setup', () => {
  it('fills defaults for missing or old setups and validates', async () => {
    const { DEFAULT_PRINT_SETUP, resolvePrintSetup, printSetupSchema } = await import('../src');
    expect(resolvePrintSetup(null)).toEqual(DEFAULT_PRINT_SETUP);
    expect(resolvePrintSetup({ paper: 'A5' })).toEqual(DEFAULT_PRINT_SETUP);
    const custom = { ...DEFAULT_PRINT_SETUP, paper: 'A3', breaks: [4, 9], deviceStyle: 'C' };
    expect(resolvePrintSetup(custom)).toEqual(custom);
    expect(printSetupSchema.safeParse({ ...custom, deviceStyle: 'E' }).success).toBe(false);
  });
});

describe('look helpers', () => {
  it("puts every column of the first one's group into the card header", () => {
    const [card] = deviceCards(table, lib);
    expect(card!.head.map((e) => e.label)).toEqual(['Unit', 'FW']);
    expect(card!.items[0]!.map((e) => e.label)).toEqual(['Platform', 'Mobile']);
    // Without the library the unit side is the first column only.
    expect(deviceCards(table)[0]!.head.map((e) => e.label)).toEqual(['Unit']);
  });

  it('names the parent of a value when the parent is not a column', () => {
    const noPlatform: DeviceTable = {
      columns: [
        { label: 'Unit', typeId: 'tu' },
        { label: 'Mobile', typeId: 'tm' },
      ],
      rows: [['ACU-01', 'Phone A']],
    };
    expect(parentHint(noPlatform, lib, 1, 'Phone A')).toBe('Android');
    expect(parentHint(table, lib, 3, 'Phone A')).toBe('');
    expect(parentHint(noPlatform, lib, 0, 'ACU-01')).toBe('');
    expect(parentHint(noPlatform, lib, 1, 'Unknown')).toBe('');
  });

  it('suggests values with their parent and the first chain below them', () => {
    expect(suggestItems(lib, 'Mobile', [])).toEqual([
      { value: 'Phone A', parent: 'Android', detail: '' },
    ]);
    expect(suggestItems(lib, 'Unit', [])).toEqual([
      { value: 'ACU-01', parent: null, detail: 'FW 1.0' },
    ]);
    expect(suggestItems(lib, 'Nothing', [])).toEqual([]);
  });
});

describe('group names', () => {
  it("uses the type's group name for the header group row, else its label", () => {
    const lib: DeviceLibrary = {
      types: [
        { id: 'u', label: 'Type RA', color: null, group: 'UNIT' },
        { id: 'm', label: 'Model', color: null },
      ],
      items: [
        { id: 'i1', typeId: 'u', value: 'RA-1', parentId: null, note: '' },
        { id: 'i2', typeId: 'm', value: 'M-1', parentId: null, note: '' },
      ],
    };
    const table = {
      columns: [
        { label: 'Type RA', typeId: 'u' },
        { label: 'Model', typeId: 'm' },
      ],
      rows: [['RA-1', 'M-1']],
    };
    expect(headerGroups(table, lib)).toEqual([
      { label: 'UNIT', span: 1 },
      { label: 'Model', span: 1 },
    ]);
  });
});
