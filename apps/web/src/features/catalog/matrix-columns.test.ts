import { describe, expect, it } from '@jest/globals';
import { groupCatalogFunctions } from '@tmt/shared';
import { functionColumnWidth, matrixLayout, serverColumnWidth } from './matrix-columns';
import { makeFunction } from './test-fixtures';

const groups = groupCatalogFunctions([
  makeFunction(1, 'Eco'),
  makeFunction(2, 'Sleep'),
  makeFunction(3, 'Swing', { groupName: 'Air flow', groupOrder: 2 }),
]);
const layout = (overrides: Partial<Parameters<typeof matrixLayout>[0]> = {}) =>
  matrixLayout({
    groups,
    pinned: ['model', 'found'],
    showFound: false,
    boxWidth: 1000,
    total: 50,
    ...overrides,
  });
const ids = (l: ReturnType<typeof layout>) => l.columns.map((c) => c.id);

describe('functionColumnWidth', () => {
  it('takes the name in two lines, never too narrow or too wide', () => {
    expect(functionColumnWidth('Eco', 50)).toBe(76);
    expect(functionColumnWidth('Set temperature 0.5 step', 50)).toBe(116);
    expect(functionColumnWidth('x'.repeat(60), 50)).toBe(132);
  });

  it('has room for the count of many models', () => {
    expect(functionColumnWidth('Eco', 300)).toBe(84);
    expect(functionColumnWidth('Eco', 1000)).toBe(96);
  });
});

describe('matrixLayout', () => {
  it('puts the pinned functions after the model, under their own heading', () => {
    const l = layout({ pinned: ['model', '3'] });
    expect(ids(l)).toEqual(['model', '3', '1', '2']);
    expect(l.groups.map((g) => [g.name, g.size])).toEqual([
      [null, 1],
      ['Comfort', 2],
    ]);
    expect(l.columns.map((c) => c.left)).toEqual([0, 192, null, null]);
    expect(l.pinnedWidth).toBe(268);
    expect(l.width).toBe(l.columns.reduce((sum, c) => sum + c.width, 0));
  });

  it('starts at the left edge when the model is not pinned', () => {
    expect(layout({ pinned: ['3'] }).columns.map((c) => c.left)).toEqual([null, 0, null, null]);
  });

  it('pins where the ID was found while that column is there', () => {
    expect(ids(layout())).toEqual(['model', '1', '2', '3']);
    const l = layout({ showFound: true });
    expect(l.columns.slice(0, 3).map((c) => [c.id, c.left])).toEqual([
      ['model', 0],
      ['found', 192],
      ['1', null],
    ]);
  });

  it('leaves room for the columns that scroll, and gives up the column that pins itself first', () => {
    const l = layout({ pinned: ['model', 'found', '1'], showFound: true, boxWidth: 800 });
    expect(l.noRoomFor('found')).toBe(true);
    expect(l.columns.map((c) => c.left)).toEqual([0, null, 192, null, null]);
    expect(l.canPin('2')).toBe(true);
    const narrow = layout({ pinned: ['model', '1'], boxWidth: 400 });
    // A pinned function without room goes back to its group.
    expect(ids(narrow)).toEqual(['model', '1', '2', '3']);
    expect(narrow.groups[0]!.name).toBe('Comfort');
    expect(narrow.canPin('2')).toBe(false);
  });

  it('ignores pins of functions that are not shown', () => {
    const l = layout({ pinned: ['model', '99'] });
    expect(ids(l)).toEqual(['model', '1', '2', '3']);
    expect(l.noRoomFor('99')).toBe(false);
  });
});

describe('server columns', () => {
  const server = [
    { feature: { id: 1, name: 'Air card', nameTh: null }, width: 100 },
    { feature: { id: 2, name: 'Usage tips', nameTh: null }, width: 120 },
  ];

  it('come after the functions, under one heading, also with the id of a function', () => {
    const l = layout({ server });
    expect(ids(l)).toEqual(['model', '1', '2', '3', 's1', 's2']);
    expect(l.groups.map((g) => [g.kind, g.size, g.width])).toEqual([
      ['functions', 2, 152],
      ['functions', 1, 76],
      ['server', 2, 220],
    ]);
    expect(l.columns.map((c) => c.col)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(l.serverScroll).toBe(152 + 76);
  });

  it('are pinned beside functions in the order of the person', () => {
    const l = layout({ server, pinned: ['model', 's1', '1'] });
    expect(ids(l)).toEqual(['model', 's1', '1', '2', '3', 's2']);
    expect(l.groups.map((g) => [g.kind, g.size])).toEqual([
      ['pinned', 2],
      ['functions', 1],
      ['functions', 1],
      ['server', 1],
    ]);
    expect(layout({ server, pinned: ['s1', 's2'] }).serverScroll).toBeNull();
  });

  it('are there without a function', () => {
    const l = layout({ server, groups: [] });
    expect(ids(l)).toEqual(['model', 's1', 's2']);
    expect(l.serverScroll).toBe(0);
  });

  it('are as wide as the longest value on one line, wider with a pencil', () => {
    const texts = ['Off', 'Not recorded', '1.1.6 to 1.1.10'];
    const width = serverColumnWidth('Air card', texts, false);
    expect(width).toBeGreaterThan(serverColumnWidth('Air card', ['Not recorded'], false));
    expect(serverColumnWidth('Air card', texts, true)).toBeGreaterThan(width);
    // Marks over and under a Thai letter take no room.
    expect(serverColumnWidth('A', ['ที่นี่'], false)).toBe(serverColumnWidth('A', ['ทน'], false));
  });
});
