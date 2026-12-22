import { describe, expect, it } from '@jest/globals';
import type { CatalogImportWarningDTO } from '@tmt/shared';
import { translate } from '@/lib/i18n';
import { warningText } from './warning-text';

const base = { code: 'ACU**X', modelId: 7 };
const none = { modelId: null };
const WARNINGS: CatalogImportWarningDTO[] = [
  {
    kind: 'mark_unreadable',
    ...base,
    row: 9,
    controlPath: 'app',
    headerKey: 'mode|eco',
    groupName: 'Mode',
    name: 'Eco',
    text: '?',
  },
  { kind: 'id_unreadable', ...base, row: 9, place: 'swIndoor', text: '#' },
  { kind: 'field_unreadable', ...base, row: 9, field: 'marketStatus', text: '?' },
  { kind: 'path_unreadable', ...base, row: 9, text: 'wall' },
  { kind: 'path_missing', ...base, row: 9, controlPath: 'remote' },
  { kind: 'code_unreadable', ...none, row: 9, text: 'x' },
  { kind: 'code_unreadable', ...none, row: 9, text: '' },
  { kind: 'duplicate_model', ...base, rows: [4, 9] },
  { kind: 'duplicate_header', ...none, groupName: 'Mode', name: 'Eco', columns: ['H', 'K'] },
  { kind: 'header_unreadable', ...none, column: 'H', text: 'long' },
  { kind: 'header_unreadable', ...none, column: 'H', text: '' },
  { kind: 'sheet_cut', ...none, row: 900 },
  {
    kind: 'cell_blank',
    ...base,
    functionId: 3,
    functionName: 'Eco',
    controlPath: 'app',
    value: 'read_only',
    cleared: false,
  },
  {
    kind: 'cell_blank',
    ...base,
    functionId: 3,
    functionName: 'Eco',
    controlPath: 'app',
    value: 'read_only',
    cleared: true,
  },
  { kind: 'id_blank', ...base, classCode: 'ACU35X', place: 'eepromIndoor', value: 'EE-2214' },
  { kind: 'field_blank', ...base, field: 'remark', value: 'Note' },
  { kind: 'field_kept', ...base, field: 'gen', value: 'Gen 4', fileValue: 'Gen 5', taken: false },
  { kind: 'field_kept', ...base, field: 'fitment', value: 'option', fileValue: '', taken: true },
  { kind: 'discontinued_kept', ...base, fileValue: 'current' },
  { kind: 'field_missing', ...base, field: 'marketStatus' },
  { kind: 'field_missing', ...base, field: 'gen' },
  { kind: 'size_unknown', ...base, size: 42, adding: false },
  { kind: 'size_unknown', ...base, size: 42, adding: true },
  { kind: 'reference_retired', ...base, classCode: 'ACU35X' },
  { kind: 'model_retired', ...base },
  { kind: 'function_retired', ...none, functionId: 3, groupName: 'Mode', name: 'Eco' },
  {
    kind: 'function_twice',
    ...none,
    groupName: 'Mode',
    name: 'Eco',
    readGroupName: 'Mode',
    readName: 'Economy',
  },
  { kind: 'model_missing', ...base, since: false },
  {
    kind: 'model_missing',
    ...base,
    since: true,
  },
];

describe('texts of the import warnings', () => {
  it('has English and Thai words for every kind, with every value filled in', () => {
    for (const w of WARNINGS)
      for (const locale of ['en', 'th'] as const) {
        const text = warningText(w, (key, values) => translate(locale, key, values));
        expect([w.kind, text]).toEqual([w.kind, expect.not.stringMatching(/[{}|]|undefined|“”/)]);
        if (locale === 'th')
          expect([w.kind, text]).toEqual([w.kind, expect.stringMatching(/[ก-๙]/)]);
      }
  });
});
