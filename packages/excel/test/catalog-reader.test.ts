import { beforeAll, describe, expect, it } from '@jest/globals';
import {
  catalogFunctionKey,
  catalogImportDecisionsSchema,
  compareCatalogImport,
  type CatalogWorkbook,
} from '@tmt/shared';
import { readCatalogWorkbook } from '../src/import';
import { catalogWorkbook, quirkyCatalogWorkbook } from './fixtures/catalog';

const read = (buffer: Buffer) => readCatalogWorkbook(buffer, 'models.xlsx');
const model = (wb: CatalogWorkbook, code: string) => wb.models.find((m) => m.code === code)!;
/** Values by function name: `[app, remote]`; undefined = not stated. */
function marks(wb: CatalogWorkbook, code: string) {
  const { cells } = model(wb, code);
  return Object.fromEntries(
    wb.columns.map(({ headerKey, name }) => [
      name,
      ['app', 'remote'].map(
        (path) => cells.find((c) => c.headerKey === headerKey && c.controlPath === path)?.value,
      ),
    ]),
  );
}
const ofKind = (wb: CatalogWorkbook, kind: CatalogWorkbook['warnings'][number]['kind']) =>
  wb.warnings.filter((w) => w.kind === kind);

describe('a model workbook without quirks', () => {
  it('reads columns, models, IDs, fields and marks without a warning', async () => {
    const wb = await read(await catalogWorkbook());
    expect(wb.sheet).toBe('Models');
    expect(wb.warnings).toEqual([]);
    expect(wb.columns).toEqual([
      ...['Cool', 'Dry', 'Fan'].map((name) => ({
        headerKey: catalogFunctionKey('Mode', name),
        groupName: 'Mode',
        name,
        markCount: name === 'Cool' ? 6 : 4,
      })),
      { headerKey: 'special mode\teco', groupName: 'Special mode', name: 'Eco', markCount: 2 },
      { headerKey: 'special mode\tturbo', groupName: 'Special mode', name: 'Turbo', markCount: 1 },
    ]);
    expect(wb.models.map((m) => [m.code, m.ids])).toEqual([
      ['ACU**X', { swIndoor: 'SW-4120', eepromIndoor: 'EE-2214' }],
      ['ACK**D', { swIndoor: 'SW-4130', eepromIndoor: 'EE-2230' }],
      ['ACW**H', { swIndoor: 'SW-4190', eepromIndoor: '' }],
    ]);
    expect(wb.models.map((m) => m.fields)).toEqual([
      {
        markets: ['TH'],
        marketStatus: 'current',
        gen: 'Gen 4',
        fitment: 'built_in',
        remark: 'Wall type',
        remoteCode: 'RC-01',
        manualUrl: '',
      },
      {
        markets: ['VN'],
        marketStatus: 'new',
        gen: 'Gen 4',
        fitment: 'option',
        remark: '',
        remoteCode: '',
        manualUrl: '',
      },
      {
        markets: ['TH'],
        marketStatus: 'current',
        gen: 'Gen 3',
        fitment: 'unknown',
        remark: '',
        remoteCode: '',
        manualUrl: '',
      },
    ]);
    expect(marks(wb, 'ACU**X')).toEqual({
      Cool: ['read_write', 'read_write'],
      Dry: ['read_write', 'read_write'],
      Fan: ['read_only', 'read_write'],
      Eco: ['not_supported', 'read_write'],
      Turbo: ['unknown', 'not_supported'],
    });
  });

  it('gives the comparison what it needs', async () => {
    const wb = await read(await catalogWorkbook());
    const comparison = compareCatalogImport(
      wb,
      { latestDate: '2026-12-23', sizes: [], functions: [], headers: [], sets: [], models: [] },
      catalogImportDecisionsSchema.parse({}),
    );
    expect(comparison.stats).toMatchObject({ models: 3, added: 3 });
    expect(comparison.headers.map((h) => [h.name, h.suggestion])).toEqual(
      ['Cool', 'Dry', 'Fan', 'Eco', 'Turbo'].map((name) => [name, 'add']),
    );
  });
});

describe('a model workbook with every quirk', () => {
  let wb: CatalogWorkbook;
  beforeAll(async () => {
    wb = await read(await quirkyCatalogWorkbook());
  });

  it('lists the function columns in the order of the file, also hidden and empty ones', () => {
    expect(wb.sheet).toBe('Capability');
    expect(wb.columns.map((c) => [c.groupName, c.name, c.markCount])).toEqual([
      ['Mode', 'Cool', 9],
      ['Mode', 'Dry', 2],
      ['Mode', 'Fan', 2],
      ['Special mode', 'Eco', 2],
      ['Special mode', 'Turbo', 1],
      ['Energy demand', 'Monitoring', 0],
      ['GPS', 'Interlock', 0],
    ]);
  });

  it('reads the models that have a code of the catalog, each one once', () => {
    expect(wb.models.map((m) => m.code)).toEqual(['ACU**X', 'ACK**D', 'ACW**H']);
    expect(ofKind(wb, 'code_unreadable')).toEqual([
      { kind: 'code_unreadable', row: 12, text: 'ACU25X' },
    ]);
    expect(ofKind(wb, 'duplicate_model')).toEqual([
      { kind: 'duplicate_model', code: 'ACU**X', rows: [5, 10] },
    ]);
  });

  it('reads IDs as text with the zeros that Excel shows; "Not found" is no ID', () => {
    expect(model(wb, 'ACU**X').ids).toEqual({ swIndoor: '4120', eepromIndoor: '0000077' });
    expect(model(wb, 'ACK**D').ids).toEqual({ swIndoor: 'SW-4130', eepromIndoor: '' });
  });

  it('leaves out an ID that breaks the rules, with a warning', () => {
    expect(model(wb, 'ACW**H').ids).toEqual({ eepromIndoor: 'EE-2290' });
    expect(ofKind(wb, 'id_unreadable')).toEqual([
      { kind: 'id_unreadable', code: 'ACW**H', row: 14, place: 'swIndoor', text: 'SW#4190' },
    ]);
  });

  it('reads look-alike marks, rich text and formulas', () => {
    expect(marks(wb, 'ACU**X')).toMatchObject({
      Cool: ['read_write', 'read_write'],
      Dry: ['not_supported', 'not_supported'],
      Fan: ['read_only', 'read_only'],
      Eco: ['read_write', 'read_write'],
      Turbo: ['not_supported', undefined],
      Monitoring: ['unknown', 'unknown'],
    });
  });

  it('leaves out a cell with another text, with a warning that names it', () => {
    expect(marks(wb, 'ACK**D').Dry).toEqual([undefined, 'unknown']);
    expect(
      ofKind(wb, 'mark_unreadable').map((w) =>
        w.kind === 'mark_unreadable' ? [w.code, w.row, w.controlPath, w.name, w.text] : [],
      ),
    ).toEqual([
      ['ACU**X', 6, 'remote', 'Turbo', 'Not found'],
      ['ACK**D', 8, 'app', 'Dry', 'cool only'],
      ['ACK**D', 8, 'app', 'Interlock', 'Not found'],
    ]);
  });

  it('takes a link in a function cell as the manual link, never as a value', () => {
    const link = 'https://manuals.example/acu-gps.pdf';
    expect(wb.models.map((m) => m.fields.manualUrl)).toEqual([link, link, '']);
    expect(marks(wb, 'ACU**X').Interlock).toEqual([undefined, 'unknown']);
    expect(marks(wb, 'ACK**D').Interlock).toEqual([undefined, undefined]);
  });

  it('reads the other fields and leaves out a market that is no code', () => {
    expect(model(wb, 'ACU**X').fields).toMatchObject({
      markets: ['TH', 'VN'],
      marketStatus: 'current',
      gen: 'Gen 4',
      fitment: 'built_in',
      remark: 'Wall type',
      remoteCode: 'RC-01',
    });
    expect(model(wb, 'ACK**D').fields).toMatchObject({ gen: '4', marketStatus: 'new' });
    expect(model(wb, 'ACW**H').fields).toEqual({
      marketStatus: null,
      gen: '',
      fitment: 'unknown',
      remark: '',
      remoteCode: '',
      manualUrl: '',
    });
    expect(ofKind(wb, 'field_unreadable')).toEqual([
      {
        kind: 'field_unreadable',
        code: 'ACW**H',
        row: 14,
        field: 'markets',
        text: 'South region',
      },
    ]);
  });

  it('tells a missing row and a header that is there twice, and nothing else', () => {
    expect(ofKind(wb, 'path_missing')).toEqual([
      { kind: 'path_missing', code: 'ACW**H', row: 14, controlPath: 'remote' },
    ]);
    expect(ofKind(wb, 'duplicate_header')).toEqual([
      {
        kind: 'duplicate_header',
        groupName: 'Special mode',
        name: 'Eco',
        columns: ['G', 'I'],
      },
    ]);
    expect(wb.warnings).toHaveLength(9);
  });
});

describe('the columns in another order', () => {
  it('gives the same models and cells', async () => {
    const usual = await read(await catalogWorkbook());
    const other = await read(
      await catalogWorkbook({
        columns: [
          ...(['functions', 'remoteCode', 'remark', 'path', 'status', 'eeprom', 'sw'] as const),
          ...(['market', 'fitment', 'gen', 'code'] as const),
        ],
      }),
    );
    expect(other).toEqual(usual);
  });
});
