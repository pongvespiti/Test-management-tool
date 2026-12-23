import { describe, expect, it } from '@jest/globals';
import { compareSpecs, groupByIndoorSw, type CatalogMatrixModelDTO } from '@tmt/shared';
import { makeFunction } from '../test-fixtures';
import {
  compareColumns,
  modelColumns,
  pathWithDifferences,
  shownGroups,
  unitColumns,
} from './compare-functions-model';
import { compareModel } from './compare-functions-fixtures';

const functions = [
  makeFunction(1, 'Eco'),
  makeFunction(2, 'Sleep'),
  makeFunction(3, 'Swing', { groupName: 'Air flow', groupOrder: 2 }),
];
const acu = compareModel(7, 'ACU**X', {
  sw: { 25: 'SW-1', 35: 'SW-1', 60: 'SW-2' },
  app: { 1: 'read_write', 2: 'read_only' },
  remote: { 1: 'read_only', 2: 'read_only', 3: 'read_only' },
});
const ack = compareModel(8, 'ACK**D', {
  sw: { 35: 'SW-1' },
  app: { 1: 'not_supported', 2: 'read_only', 3: 'read_only' },
  remote: { 1: 'read_only', 2: 'read_only', 3: 'read_only' },
});
const models: CatalogMatrixModelDTO[] = [ack, acu];

describe('columns', () => {
  it('has a column per unit with the SW number', () => {
    expect(unitColumns(models, 'SW-1').map((c) => c.cls!.code)).toEqual([
      'ACK35D',
      'ACU25X',
      'ACU35X',
    ]);
    expect(unitColumns(models, 'SW-2')).toHaveLength(1);
    expect(unitColumns(models, 'SW-9')).toEqual([]);
  });

  it('has a column per model in use, and counts the ones gone and those over the limit', () => {
    const { columns, missing, over } = modelColumns(models, [7, 8, 99], 1);
    expect(columns.map((c) => c.model.code)).toEqual(['ACK**D']);
    expect([missing, over]).toEqual([1, 1]);
  });
});

describe('comparison', () => {
  const comparisons = compareColumns(functions, unitColumns(models, 'SW-1'));

  it('counts each control path, and both together', () => {
    expect(comparisons.app.counts).toEqual({ same: 1, different: 1, unknown: 1 });
    expect(comparisons.remote.counts).toEqual({ same: 3, different: 0, unknown: 0 });
    expect(comparisons.both.counts).toEqual({ same: 1, different: 1, unknown: 1 });
  });

  it('counts App and Remote together as the line of the group on Compare SW/EEPROM does', () => {
    // Two units of one model, a retired class with the same number, and a value that is not known.
    const retired = compareModel(9, 'ACM**R', { sw: { 25: 'SW-1' }, app: { 2: 'read_write' } });
    retired.classes[0]!.retiredAt = '2026-01-01T00:00:00.000Z';
    const all = [...models, retired];
    const group = groupByIndoorSw(all).groups.find((g) => g.swIndoor === 'SW-1')!;
    const line = compareSpecs(
      functions,
      group.models.map((m) => m.specs),
      'both',
    );
    expect(compareColumns(functions, unitColumns(all, 'SW-1')).both).toEqual(line);
    expect(line.counts).toEqual({ same: 1, different: 1, unknown: 1 });
    expect(line.total).toBe(functions.length);
  });

  it('shows the functions that differ, or all, by group', () => {
    const names = (all: boolean) =>
      shownGroups(functions, comparisons.app, all).map((g) => [
        g.groupName,
        ...g.functions.map((f) => f.name),
      ]);
    expect(names(false)).toEqual([['Comfort', 'Eco']]);
    expect(names(true)).toEqual([
      ['Comfort', 'Eco', 'Sleep'],
      ['Air flow', 'Swing'],
    ]);
  });

  it('finds the other control path only when that one has differences', () => {
    expect(pathWithDifferences(['app', 'remote'], 'remote', comparisons)).toBe('app');
    expect(pathWithDifferences(['app', 'remote'], 'app', comparisons)).toBeNull();
  });
});
