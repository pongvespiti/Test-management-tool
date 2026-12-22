import { describe, expect, it } from '@jest/globals';
import {
  catalogMatrixExportQuerySchema,
  type CatalogFunctionMatrixDTO,
  type CatalogFunctionRefDTO,
  type CatalogMatrixModelDTO,
} from '@tmt/shared';
import { catalogMatrixSheetData } from './catalog-matrix-export.js';

const fn = (id: number, name: string, groupName: string) =>
  ({ id, name, nameTh: null, groupName, groupOrder: 1, sortOrder: id }) as CatalogFunctionRefDTO;
const model = (code: string, value: 'read_write' | 'read_only') =>
  ({
    code,
    markets: ['TH'],
    classes: [],
    specs: [{ functionId: 1, controlPath: 'remote', value }],
  }) as unknown as CatalogMatrixModelDTO;

const matrix: CatalogFunctionMatrixDTO = {
  functions: [fn(1, 'Eco', 'Comfort'), fn(2, 'Swing', 'Air flow')],
  models: [
    model('ACA**X', 'read_only'),
    model('ACB**X', 'read_write'),
    model('ACK**D', 'read_only'),
  ],
};
const view = (query: object) => {
  const data = catalogMatrixSheetData(
    matrix,
    catalogMatrixExportQuerySchema.parse(query),
    '2026-12-22 15:00',
  );
  return {
    data,
    models: data.models.map((m) => m.code),
    functions: data.functions.map((f) => f.name),
  };
};

describe('catalogMatrixSheetData', () => {
  it('filters and orders the models by the value of a function', () => {
    expect(view({ sort: '1.remote.asc' }).models).toEqual(['ACB**X', 'ACA**X', 'ACK**D']);
    // The path of the screen is not the path of the filter.
    expect(view({ path: 'app', values: '1.remote.read_only' }).models).toEqual([
      'ACA**X',
      'ACK**D',
    ]);
    expect(view({ q: 'ack' })).toMatchObject({ models: ['ACK**D'], data: { modelTotal: 3 } });
  });

  it('takes the functions of a group and a name; a group that is gone means all', () => {
    expect(view({ group: 'Comfort' }).functions).toEqual(['Eco']);
    expect(view({ fq: 'sw' }).functions).toEqual(['Swing']);
    const gone = view({ group: 'Gone' });
    expect(gone.functions).toEqual(['Eco', 'Swing']);
    expect(gone.data.filters.groupName).toBeNull();
  });

  it('ignores a filter and an order of a function that is not there, like the page', () => {
    const { data, models } = view({
      values: '99.app.read_write,1.remote.read_only',
      sort: '99.app.desc',
    });
    expect(models).toEqual(['ACA**X', 'ACK**D']);
    expect(data.filters.values.map((v) => v.functionId)).toEqual([1]);
    expect(data.filters.sort).toBeNull();
  });
});
