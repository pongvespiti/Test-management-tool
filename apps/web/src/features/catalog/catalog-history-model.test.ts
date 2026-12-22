import { afterEach, describe, expect, it } from '@jest/globals';
import { groupCatalogHistory, type CatalogHistoryEntryDTO } from '@tmt/shared';
import { translate } from '@/lib/i18n';
import { setCurrentLocale } from '@/lib/i18n/current';
import {
  groupReason,
  historyAction,
  historySentence,
  historySubject,
  functionNames,
  historyValues,
  operationAction,
  operationSubjects,
  setHistoryValues,
  specHistoryLines,
} from './catalog-history-model';
import { makeEntry } from './test-fixtures';

const t = (text: string, values?: Parameters<typeof translate>[2]) => translate('en', text, values);
const th = (text: string, values?: Parameters<typeof translate>[2]) =>
  translate('th', text, values);
const classEntry = (overrides: Partial<CatalogHistoryEntryDTO> = {}) =>
  makeEntry({ entityType: 'class', entityId: 250, classId: 250, size: 25, ...overrides });

describe('history wording', () => {
  afterEach(() => setCurrentLocale('en'));

  it('names the thing that changed', () => {
    expect(historySubject(makeEntry(), t)).toBe('ACU**X');
    expect(historySubject(makeEntry({ modelCode: null }), t)).toBe('Model');
    expect(historySubject(classEntry(), t)).toBe('Class 25');
    expect(historySubject(classEntry({ size: null }), t)).toBe('Class');
  });

  it('names the action, and the value of an edit', () => {
    const actions = (['created', 'retired', 'restored', 'deleted', 'updated'] as const).map(
      (action) => historyAction(makeEntry({ action }), t),
    );
    expect(actions).toEqual(['Added', 'Retired', 'Restored', 'Deleted', 'Market status']);
    expect(historyAction(classEntry({ before: { code: 'A' }, after: { code: 'B' } }), t)).toBe(
      'Class code',
    );
    expect(historyAction(makeEntry({ before: null, after: null }), t)).toBe('Changed');
    const after = { remoteCode: 'RC-100', gen: 'Gen 5' };
    expect(historyAction(makeEntry({ before: { gen: 'Gen 4', remoteCode: null }, after }), t)).toBe(
      'Gen, Remote control code',
    );
  });

  it('words the values before and after', () => {
    expect(historyValues(makeEntry(), 'before', t)).toBe('New');
    expect(historyValues(makeEntry({ before: null }), 'before', t)).toBeNull();
    expect(historyValues(makeEntry({ after: { remark: null } }), 'after', t)).toBeNull();
    expect(historyValues(classEntry({ after: { marketStatus: null } }), 'after', t)).toBe(
      'Same as the model',
    );
    expect(historyValues(makeEntry({ after: { retired: true } }), 'after', t)).toBe('Retired');
    expect(historyValues(makeEntry({ after: { retired: false } }), 'after', t)).toBe('In use');
  });

  it('lists the values of a new record in a fixed order and leaves the size to the subject', () => {
    const after = {
      gen: 'Gen 4',
      marketStatus: 'new',
      markets: ['TH', 'VN'],
      code: 'ACU**X',
    } as const;
    const created = { action: 'created', before: null } as const;
    expect(
      historyValues(
        makeEntry({ ...created, after: { ...after, markets: ['TH', 'VN'] } }),
        'after',
        t,
      ),
    ).toBe('ACU**X · TH, VN · New · Gen 4');
    expect(
      historyValues(classEntry({ ...created, after: { size: 25, code: 'ACU25X' } }), 'after', t),
    ).toBe('ACU25X');
    expect(
      historyValues(makeEntry({ ...created, entityType: 'size', after: { size: 71 } }), 'after', t),
    ).toBe('71');
  });

  it('writes one sentence for the history of a list', () => {
    const size = { entityType: 'size', size: 71 } as const;
    const sentences = (['created', 'retired', 'restored', 'deleted', 'updated'] as const).map(
      (action) => historySentence(makeEntry({ ...size, action }), t),
    );
    expect(sentences).toEqual([
      'Class 71 added',
      'Class 71 retired',
      'Class 71 restored',
      'Class 71 deleted',
      'Class 71 changed',
    ]);
  });

  it('sums up an operation: each thing once, and an edit of several values as "Changed"', () => {
    const rows = [makeEntry(), makeEntry({ after: { gen: 'Gen 5' } }), classEntry()];
    expect(operationSubjects(rows, t)).toBe('ACU**X, Class 25');
    expect(operationAction(rows, t)).toBe('Changed');
    expect(operationAction([makeEntry({ action: 'created' }), classEntry()], t)).toBe('Added');
  });

  describe('of an SW/EEPROM set', () => {
    const ids = {
      swIndoor: 'SW-4120',
      swOutdoor: '',
      eepromIndoor: 'EE-2214',
      eepromOutdoor: 'EE-1180',
    };
    const set = { ...ids, label: 'final', validFrom: '2026-12-08' } as const;
    const corrected = (after: object, overrides: Partial<CatalogHistoryEntryDTO> = {}) =>
      classEntry({ action: 'corrected', before: set, after: { ...set, ...after }, ...overrides });

    it('shows a recorded set in full, with every ID named', () => {
      const entry = classEntry({ action: 'recorded', before: null, after: set });
      expect(historyAction(entry, t)).toBe('SW/EEPROM set recorded');
      expect(setHistoryValues(entry, 'before', t)).toBeNull();
      expect(setHistoryValues(entry, 'after', t)).toEqual({
        ids: [
          { name: 'SW indoor', id: 'SW-4120' },
          { name: 'SW outdoor', id: '' },
          { name: 'EEPROM indoor', id: 'EE-2214' },
          { name: 'EEPROM outdoor', id: 'EE-1180' },
        ],
        label: 'final',
        start: 'Dec 8, 2026',
      });
      const unknown = classEntry({ action: 'recorded', after: { ...set, validFrom: null } });
      expect(setHistoryValues(unknown, 'after', t)?.start).toBe('Start not known');
    });

    it('shows only what a correction changed', () => {
      const id = corrected({ eepromIndoor: 'EE-2241' });
      expect(historyAction(id, t)).toBe('ID corrected');
      expect(setHistoryValues(id, 'before', t)).toEqual({
        ids: [{ name: 'EEPROM indoor', id: 'EE-2214' }],
        label: null,
        start: null,
      });
      const start = corrected({ validFrom: null });
      expect(historyAction(start, t)).toBe('Start date corrected');
      expect(setHistoryValues(start, 'before', t)).toEqual({
        ids: [],
        label: null,
        start: 'Dec 8, 2026',
      });
      expect(setHistoryValues(start, 'after', t)?.start).toBe('Start not known');
    });

    it('gives the reason of an operation once, or says that each row has its own', () => {
      const reasonOf = (...reasons: (string | null)[]) =>
        groupReason(
          groupCatalogHistory(reasons.map((reason, id) => corrected({}, { id, reason })))[0]!,
          t,
        );
      expect(reasonOf('Typed wrong', 'Typed wrong')).toBe('Typed wrong');
      expect(reasonOf('Typed wrong', 'Read again')).toBe('Reason in each change');
      expect(reasonOf(null, null)).toBeNull();
    });
  });

  it('words actions, values and field names in Thai', () => {
    setCurrentLocale('th');
    expect(historyAction(makeEntry(), th)).toBe('สถานะในตลาด');
    expect(historyValues(makeEntry(), 'before', th)).toBe('รุ่นใหม่');
    for (const key of ['code', 'markets', 'gen', 'remark', 'size', 'retired'] as const) {
      const entry = makeEntry({ before: { [key]: undefined }, after: { [key]: key } as never });
      expect([key, /[ก-๙]|^Gen$/.test(historyAction(entry, th))]).toEqual([key, true]);
    }
  });
});

describe('history of functions and specs', () => {
  const entry = (overrides: Partial<CatalogHistoryEntryDTO>) =>
    makeEntry({
      modelId: null,
      modelCode: null,
      entityType: 'function',
      entityId: 1,
      ...overrides,
    });
  const cell = { functionId: 1, name: 'Eco', controlPath: 'app' as const };
  const spec = makeEntry({
    entityType: 'spec',
    before: { cells: [{ ...cell, value: 'read_write' }] },
    after: { cells: [{ ...cell, value: 'read_only' }] },
  });

  it('writes each changed spec value in words', () => {
    expect(historySubject(spec, t)).toBe('Spec');
    expect(specHistoryLines(spec, t)).toEqual(['Eco via app: Read/Write to Read only']);
    expect(specHistoryLines(spec, th)).toEqual([
      'Eco ผ่านแอป: อ่านและสั่งได้ เป็น อ่านได้อย่างเดียว',
    ]);
  });

  it('says in Thai that an added name is a function', () => {
    const added = entry({ action: 'created', before: null, after: { name: 'Eco' } });
    expect(historySentence(added, t)).toBe('Eco added');
    expect(historySentence(added, th)).toBe('เพิ่มฟังก์ชัน Eco');
  });

  it('names a function also in a row that holds only what changed', () => {
    const moved = entry({ before: { sortOrder: 2 }, after: { sortOrder: 1 } });
    const names = functionNames([moved], [{ id: 1, name: 'Eco' }]);
    expect(historySubject(moved, t, names)).toBe('Eco');
    expect(historySentence(moved, t, names)).toBe('Eco moved');
    const renamed = entry({ before: { name: 'Eko' }, after: { name: 'Eco' } });
    expect(historySentence(renamed, t)).toBe('Eko renamed to Eco');
    const merged = entry({
      action: 'merged',
      before: { name: 'Eco mode', groupName: 'Comfort' },
      after: { name: 'Eco', groupName: 'Comfort' },
    });
    expect(historySentence(merged, t)).toBe('“Eco mode” merged into “Eco”');
  });
});
