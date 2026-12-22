/** The made-up model workbook with everything odd that a workbook kept by hand has. */
import {
  catalogWorkbook,
  type CatalogSheetModel,
  type CatalogWorkbookOptions,
} from './catalog-workbook';

const LINK = 'https://manuals.example/acu-gps.pdf';

const COLUMNS: CatalogWorkbookOptions['columns'] = [
  ...(['no', 'path', 'code', 'functions', 'status', 'market', 'eeprom', 'sw'] as const),
  ...(['gen', 'fitment', 'remoteCode', 'remark'] as const),
];

const MODELS: readonly (CatalogSheetModel | null)[] = [
  {
    // Spaces after the text, look-alike marks, IDs as numbers, a link behind another text.
    code: 'ACU**X ',
    sw: 4120,
    eeprom: 77,
    formats: { eeprom: '0000000' },
    gen: 'Gen 4 ',
    fitment: 'Built-in',
    market: 'TH, VN',
    status: 'cur',
    remark: { richText: [{ text: 'Wall ' }, { font: { bold: true }, text: 'type' }] },
    remoteCode: 'RC-01',
    app: {
      'Mode/Cool': 'O ',
      Dry: '×',
      Fan: '▲',
      'Special mode/Eco': { formula: 'UPPER("o")', result: 'O' },
      Turbo: { richText: [{ font: { bold: true }, text: 'X' }, { text: ' ' }] },
      Interlock: { text: 'Manual', hyperlink: LINK },
    },
    remote: {
      'Mode/Cool': '○',
      Dry: 'x',
      Fan: 'Δ',
      'Special mode/Eco': '\u041e',
      Turbo: 'Not found',
    },
  },
  null,
  {
    // "Not found" for an ID and for a function, a word that is no mark, a formula with a link.
    code: { richText: [{ text: 'ACK' }, { font: { bold: true }, text: '**D' }] },
    sw: { formula: '"SW-"&4130', result: 'SW-4130' },
    eeprom: 'NOT FOUND ',
    gen: 4,
    fitment: 'option',
    market: 'VN',
    status: 'NEW',
    app: { 'Mode/Cool': 'O', Dry: 'cool only', Interlock: 'Not found' },
    remote: {
      'Mode/Cool': 'O',
      Interlock: { formula: `HYPERLINK("${LINK}","Open")`, result: 'Open' },
    },
  },
  // The code of the first model again, written in another way.
  { code: 'acu-**x', sw: 'SW-9999', app: { 'Mode/Cool': 'X' }, remote: { 'Mode/Cool': 'X' } },
  {
    // No size in the code: not a model of the catalog.
    code: 'ACU25X',
    app: { 'Mode/Cool': 'O' },
    remote: { 'Mode/Cool': 'O' },
  },
  {
    // An ID that breaks the rules, a market that is no code; one row only.
    code: 'ACW**H',
    sw: 'SW#4190',
    eeprom: 'EE-2290',
    market: 'South region',
    app: { 'Mode/Cool': 'O' },
    remote: null,
  },
];

/**
 * A title, merged headers, functions before the IDs, hidden columns, a header twice, a group without
 * marks, a group of links, blank rows and notes below. `models` go after the odd ones.
 */
export function quirkyCatalogWorkbook(models: readonly CatalogSheetModel[] = []): Promise<Buffer> {
  return catalogWorkbook({
    sheetName: 'Capability',
    columns: COLUMNS,
    headers: { code: 'Model\ncode ', remark: 'หมายเหตุ', sw: 'SW ID (Indoor)', path: '' },
    groups: [
      { group: 'Mode ', functions: ['Cool', 'Dry ', 'Fan'] },
      { group: 'Special  mode', functions: ['Eco', 'Turbo', 'eco '] },
      { group: 'Energy demand', functions: ['Monitoring'] },
      { group: 'GPS', functions: ['Interlock'] },
    ],
    hidden: ['gen', 'Mode/Fan'],
    models: [...MODELS, ...models],
    notes: ['O = supported', 'X = not supported'],
  });
}
