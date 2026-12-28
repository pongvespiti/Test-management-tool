import { describe, expect, it } from '@jest/globals';
import {
  appVersionRow,
  catalogClassRow,
  catalogFunctionRow,
  catalogModelRow,
  catalogPeriodRow,
  catalogSizeRow,
  serverFeatureRow,
} from '../../../test/unit/catalog-fixtures.js';
import {
  assertClassUnused,
  assertFunctionUnused,
  assertModelUnused,
  assertServerFeatureUnused,
  assertSizeUnused,
  assertVersionUnused,
} from './catalog-usage.js';

describe('what is in use', () => {
  const periods = [
    catalogPeriodRow(2, 2, '2026-11-26'),
    catalogPeriodRow(1, 1, null, '2026-11-26'),
  ];

  it('counts requests and runs as a use of a class and its model', () => {
    const cls = catalogClassRow(25, { _count: { proposals: 1, runs: 2 } });
    expect(() => assertClassUnused(cls)).toThrow(
      expect.objectContaining({
        status: 409,
        code: 'CATALOG_IN_USE',
        message: 'Class ACU25X is used by 3 request(s) or run(s): retire it instead',
        details: { count: 3, runs: 2 },
      }),
    );
    const model = catalogModelRow({}, [25, 60]);
    model.classes[0] = cls;
    expect(() => assertModelUnused(model)).toThrow(
      expect.objectContaining({
        code: 'CATALOG_IN_USE',
        message: 'Model ACU**X has 1 class(es) in use and is used in 2 run(s): retire it instead',
        details: { count: 1, runs: 2 },
      }),
    );
    const recorded = catalogClassRow(25, { periods, _count: { proposals: 0, runs: 4 } });
    expect(() => assertClassUnused(recorded)).toThrow(
      expect.objectContaining({
        message:
          'Class ACU25X has SW/EEPROM IDs recorded and is used in 4 run(s): retire it instead',
        details: { count: 2, runs: 4 },
      }),
    );
  });

  it('says in words that fit the record what uses it', () => {
    const inUse = { status: 409, code: 'CATALOG_IN_USE' };
    expect(() => assertSizeUnused(catalogSizeRow(25, { _count: { classes: 3 } }))).toThrow(
      expect.objectContaining({
        ...inUse,
        message: 'Size 25 is used by 3 model(s): retire it instead',
        details: { count: 3 },
      }),
    );
    expect(() => assertClassUnused(catalogClassRow(25, { periods }))).toThrow(
      expect.objectContaining({
        ...inUse,
        message: 'Class ACU25X has SW/EEPROM IDs recorded: retire it instead',
        details: { count: 2 },
      }),
    );
    const model = catalogModelRow({}, [25, 60]);
    // A retired class and a set of long ago count too.
    model.classes[0] = catalogClassRow(25, { periods: [periods[1]!], retiredAt: new Date() });
    expect(() => assertModelUnused(model)).toThrow(
      expect.objectContaining({
        ...inUse,
        message: 'Model ACU**X has 1 class(es) with SW/EEPROM IDs recorded: retire it instead',
        details: { count: 1 },
      }),
    );
  });

  it('counts the change points that name a function', () => {
    const changePoints = [{ changePointId: 8 }, { changePointId: 9 }];
    expect(() => assertFunctionUnused(catalogFunctionRow(1, { changePoints }))).toThrow(
      expect.objectContaining({
        code: 'CATALOG_IN_USE',
        message: 'Function F1 is named by 2 change point(s): retire it instead',
        details: { count: 2 },
      }),
    );
  });

  const ofModel = (id: number, retiredAt: Date | null = null) => ({
    class: { model: { id, code: `M${id}`, retiredAt } },
  });

  it('counts the models with a value of a server feature, retired ones too', () => {
    const values = [ofModel(1), ofModel(1), ofModel(2, new Date())];
    expect(() => assertServerFeatureUnused(serverFeatureRow(1, { values }))).toThrow(
      expect.objectContaining({
        code: 'CATALOG_IN_USE',
        message: 'Server feature F1 has a value in 2 model(s): retire it instead',
        details: { count: 2 },
      }),
    );
  });

  it('names the models of an app version, one of both kinds counted once', () => {
    const plannedSupports = [{ model: ofModel(1).class.model }];
    const serverStarts = [ofModel(1), ofModel(1), ofModel(2, new Date())];
    const one = { id: 1, code: 'M1', retired: false };
    expect(() =>
      assertVersionUnused(appVersionRow(8, '1.1.8', { plannedSupports, serverStarts })),
    ).toThrow(
      expect.objectContaining({
        status: 409,
        code: 'CATALOG_IN_USE',
        message:
          'Version 1.1.8 is used by 1 model(s), the server features of 2 model(s) and 0 release(s): it cannot be deleted',
        details: {
          count: 2,
          models: [one],
          serverModels: [one, { id: 2, code: 'M2', retired: true }],
          releases: 0,
        },
      }),
    );
  });

  it('lets go what nothing uses', () => {
    expect(() => assertServerFeatureUnused(serverFeatureRow(1))).not.toThrow();
    expect(() => assertVersionUnused(appVersionRow(8, '1.1.8'))).not.toThrow();
    expect(() => assertSizeUnused(catalogSizeRow(25))).not.toThrow();
    expect(() => assertClassUnused(catalogClassRow(25))).not.toThrow();
    expect(() => assertFunctionUnused(catalogFunctionRow(1))).not.toThrow();
    expect(() => assertModelUnused(catalogModelRow({}, [25]))).not.toThrow();
  });
});
