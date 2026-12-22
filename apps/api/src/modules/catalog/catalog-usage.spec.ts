import { describe, expect, it } from '@jest/globals';
import {
  catalogClassRow,
  catalogModelRow,
  catalogPeriodRow,
  catalogSizeRow,
} from '../../../test/unit/catalog-fixtures.js';
import { assertClassUnused, assertModelUnused, assertSizeUnused } from './catalog-usage.js';

describe('what is in use', () => {
  const periods = [
    catalogPeriodRow(2, 2, '2026-11-26'),
    catalogPeriodRow(1, 1, null, '2026-11-26'),
  ];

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

  it('lets go what nothing uses', () => {
    expect(() => assertSizeUnused(catalogSizeRow(25))).not.toThrow();
    expect(() => assertClassUnused(catalogClassRow(25))).not.toThrow();
    expect(() => assertModelUnused(catalogModelRow({}, [25]))).not.toThrow();
  });
});
