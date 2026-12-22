import { describe, expect, it } from '@jest/globals';
import {
  catalogFunctionKey,
  catalogSpecMap,
  catalogSpecValue,
  filterCatalogFunctions,
  filterCatalogMatrixModels,
  groupCatalogFunctions,
  matchesCatalogCode,
  moveCatalogFunction,
  placeCatalogFunction,
  planCatalogMerge,
  planCatalogSpecChanges,
  type CatalogMergeSpec,
} from '../src';

const fn = (
  id: number,
  groupName: string,
  groupOrder: number,
  sortOrder: number,
  retiredAt: string | null = null,
) => ({ id, groupName, groupOrder, sortOrder, name: `F${id}`, nameTh: null, retiredAt });

const FUNCTIONS = [
  fn(3, 'Mode', 1, 3),
  fn(1, 'Mode', 1, 1),
  fn(2, 'Mode', 1, 2, '2026-12-01T00:00:00.000Z'),
  fn(4, 'Swing', 2, 1),
];

describe('function names', () => {
  it('are the same without case and extra white space', () => {
    expect(catalogFunctionKey(' Special  mode ', 'ECO')).toBe(
      catalogFunctionKey('special mode', 'eco'),
    );
  });

  it('keep the border between group and name', () => {
    expect(catalogFunctionKey('a b', 'c')).not.toBe(catalogFunctionKey('a', 'b c'));
  });
});

describe('order of functions', () => {
  it('groups them in order', () => {
    expect(
      groupCatalogFunctions(FUNCTIONS).map((g) => [g.groupName, g.functions.map((f) => f.id)]),
    ).toEqual([
      ['Mode', [1, 2, 3]],
      ['Swing', [4]],
    ]);
  });

  it('puts a new one at the end of its group, spelled as the group is', () => {
    expect(placeCatalogFunction(FUNCTIONS, ' MODE ')).toEqual({
      groupName: 'Mode',
      groupOrder: 1,
      sortOrder: 4,
    });
  });

  it('puts a new group at the end', () => {
    expect(placeCatalogFunction(FUNCTIONS, 'Timer')).toEqual({
      groupName: 'Timer',
      groupOrder: 3,
      sortOrder: 1,
    });
    expect(placeCatalogFunction([], 'Timer').groupOrder).toBe(1);
  });

  it('changes places over a retired neighbour, which stays', () => {
    const swapped = [
      { id: 3, sortOrder: 1 },
      { id: 1, sortOrder: 3 },
    ];
    expect(moveCatalogFunction(FUNCTIONS, 3, 'up')).toEqual(swapped);
    expect(moveCatalogFunction(FUNCTIONS, 1, 'down')).toEqual(swapped);
  });

  it('does not leave the group, and a retired or unknown one does not move', () => {
    expect(moveCatalogFunction(FUNCTIONS, 1, 'up')).toEqual([]);
    expect(moveCatalogFunction(FUNCTIONS, 3, 'down')).toEqual([]);
    expect(moveCatalogFunction(FUNCTIONS, 4, 'up')).toEqual([]);
    expect(moveCatalogFunction(FUNCTIONS, 2, 'up')).toEqual([]);
    expect(moveCatalogFunction(FUNCTIONS, 9, 'up')).toEqual([]);
  });

  it('searches both names and one group', () => {
    const list = [
      { groupName: 'Mode', name: 'Cool', nameTh: 'ทำความเย็น' },
      { groupName: 'Swing', name: 'Vertical swing', nameTh: null },
    ];
    expect(filterCatalogFunctions(list, { q: 'เย็น', groupName: null })).toEqual([list[0]]);
    expect(filterCatalogFunctions(list, { q: 'SWING', groupName: null })).toEqual([list[1]]);
    expect(filterCatalogFunctions(list, { q: '', groupName: 'Mode' })).toEqual([list[0]]);
  });
});

describe('spec changes', () => {
  const stored = [{ functionId: 1, controlPath: 'app', value: 'read_write' }] as const;

  it('reads a missing cell as unknown', () => {
    const specs = catalogSpecMap(stored);
    expect(catalogSpecValue(specs, 1, 'app')).toBe('read_write');
    expect(catalogSpecValue(specs, 1, 'remote')).toBe('unknown');
  });

  it('writes only what changes', () => {
    const plan = planCatalogSpecChanges(stored, [
      { functionId: 1, controlPath: 'app', value: 'read_only', seen: 'read_write' },
      { functionId: 1, controlPath: 'remote', value: 'unknown', seen: 'unknown' },
    ]);
    expect(plan).toEqual({
      stale: [],
      writes: [{ functionId: 1, controlPath: 'app', value: 'read_only', before: 'read_write' }],
    });
  });

  it('names the cells someone else changed, with the stored value', () => {
    const plan = planCatalogSpecChanges(stored, [
      { functionId: 1, controlPath: 'app', value: 'read_only', seen: 'unknown' },
    ]);
    expect(plan.stale).toEqual([{ functionId: 1, controlPath: 'app', value: 'read_write' }]);
    expect(plan.writes).toEqual([]);
  });
});

describe('planCatalogMerge', () => {
  const spec = (
    modelId: number,
    value: CatalogMergeSpec['value'],
    values: Partial<CatalogMergeSpec> = {},
  ): CatalogMergeSpec => ({
    modelId,
    controlPath: 'app',
    value,
    workbookValue: null,
    source: 'manual',
    ...values,
  });

  it('moves what the target has not, and lets a known value beat unknown', () => {
    const plan = planCatalogMerge(
      [spec(2, 'unknown'), spec(3, 'read_only'), spec(4, 'read_write')],
      [spec(1, 'read_write'), spec(2, 'read_only'), spec(3, 'unknown'), spec(4, 'read_write')],
    );
    expect(plan.writes).toEqual([spec(1, 'read_write'), spec(2, 'read_only')]);
    expect(plan.movedCount).toBe(2);
    expect(plan.unresolved).toEqual([]);
  });

  it('asks for every clash of known values', () => {
    const plan = planCatalogMerge(
      [spec(2, 'read_only'), spec(1, 'read_only')],
      [spec(2, 'read_write'), spec(1, 'not_supported')],
    );
    expect(plan.writes).toEqual([]);
    expect(plan.unresolved.map((c) => [c.modelId, c.targetValue, c.duplicateValue])).toEqual([
      [1, 'read_only', 'not_supported'],
      [2, 'read_only', 'read_write'],
    ]);
  });

  it('takes the chosen side, and asks again when the choice fits neither value', () => {
    const target = [spec(1, 'read_only'), spec(2, 'read_only'), spec(3, 'read_only')];
    const duplicate = [spec(1, 'read_write'), spec(2, 'read_write'), spec(3, 'read_write')];
    const plan = planCatalogMerge(target, duplicate, [
      { modelId: 1, controlPath: 'app', value: 'read_write' },
      { modelId: 2, controlPath: 'app', value: 'read_only' },
      { modelId: 3, controlPath: 'app', value: 'not_supported' },
    ]);
    expect(plan.writes).toEqual([spec(1, 'read_write')]);
    expect(plan.unresolved.map((c) => c.modelId)).toEqual([3]);
    expect(plan.movedCount).toBe(0);
  });

  it('keeps a workbook value of the losing side when the winner has none', () => {
    const plan = planCatalogMerge(
      [spec(1, 'read_only')],
      [spec(1, 'unknown', { workbookValue: 'read_write', source: 'workbook' })],
    );
    expect(plan.writes).toEqual([spec(1, 'read_only', { workbookValue: 'read_write' })]);
  });

  it('keeps the workbook value of the side that was in the last file, whatever was chosen', () => {
    const ours = spec(1, 'read_only', { workbookValue: 'read_only' });
    const theirs = spec(1, 'read_write', { workbookValue: 'read_write' });
    const after = (lastFile: 'target' | 'duplicate', value: 'read_only' | 'read_write') => {
      const choices = [{ modelId: 1, controlPath: 'app' as const, value }];
      const [cell = ours] = planCatalogMerge([ours], [theirs], choices, lastFile).writes;
      return [cell.value, cell.workbookValue];
    };
    expect(after('target', 'read_write')).toEqual(['read_write', 'read_only']);
    expect(after('target', 'read_only')).toEqual(['read_only', 'read_only']);
    expect(after('duplicate', 'read_write')).toEqual(['read_write', 'read_write']);
    expect(after('duplicate', 'read_only')).toEqual(['read_only', 'read_write']);
  });
});

describe('the matrix filter', () => {
  const set = {
    id: 1,
    label: 'final',
    swIndoor: 'SW-1',
    swOutdoor: '',
    eepromIndoor: '',
    eepromOutdoor: '',
  } as const;
  const cls = {
    id: 1,
    sizeId: 1,
    size: 25,
    code: 'ACU25X',
    marketStatus: null,
    isReference: false,
    retiredAt: null,
  };
  const models = [
    { code: 'ACU**X', markets: ['TH'], classes: [{ ...cls, currentSet: set }] },
    {
      code: 'ACK**A',
      markets: ['TW', 'VN'],
      classes: [
        { ...cls, code: 'ACK25A', currentSet: null },
        { ...cls, code: 'ACK50A', currentSet: null, retiredAt: '2026-12-01T00:00:00.000Z' },
      ],
    },
  ];
  const all = { q: '', markets: [] as string[], ids: '' };

  it('filters by code, market and ID', () => {
    const codes = (filter: Partial<typeof all>) =>
      filterCatalogMatrixModels(models, { ...all, ...filter }).map((m) => m.code);
    expect(codes({})).toEqual(['ACU**X', 'ACK**A']);
    expect(codes({ q: 'ack' })).toEqual(['ACK**A']);
    expect(codes({ q: 'acux' })).toEqual(['ACU**X']);
    expect(codes({ q: 'acu25x' })).toEqual(['ACU**X']);
    expect(codes({ q: 'acu35x' })).toEqual([]);
    expect(codes({ markets: ['VN', 'MY'] })).toEqual(['ACK**A']);
    expect(codes({ ids: 'sw-1' })).toEqual(['ACU**X']);
  });

  it('does not find a model by a class that is retired', () => {
    expect(filterCatalogMatrixModels(models, { ...all, q: 'ack25a' })).toHaveLength(1);
    expect(filterCatalogMatrixModels(models, { ...all, q: 'ack50a' })).toHaveLength(0);
  });

  it('finds no code with a lone separator', () => {
    expect(matchesCatalogCode('ACU**X', '-')).toBe(false);
  });
});
