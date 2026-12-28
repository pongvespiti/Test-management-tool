import { afterEach, describe, expect, it } from '@jest/globals';
import {
  appSupportHistoryWords,
  groupCatalogHistory,
  type CatalogHistoryEntryDTO,
} from '@tmt/shared';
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
import { makeEntry, makeSupportEntry } from './test-fixtures';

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

    it('names a set recorded as an earlier one and shows where it ends', () => {
      const earlier = { ...set, validTo: '2026-12-20' };
      const entry = classEntry({ action: 'recorded', before: null, after: earlier });
      expect(historyAction(entry, t)).toBe('Earlier SW/EEPROM set recorded');
      expect(setHistoryValues(entry, 'after', t)?.start).toBe('Dec 8, 2026 to Dec 20, 2026');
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

const V8 = { id: 8, name: '1.1.8' };
const V9 = { id: 9, name: '1.1.9' };
const versionEntry = (
  action: CatalogHistoryEntryDTO['action'],
  before: CatalogHistoryEntryDTO['before'],
  after: CatalogHistoryEntryDTO['after'],
) => makeEntry({ entityType: 'app_version', entityId: 8, modelId: null, action, before, after });
const named = { versionName: '1.1.8' };

describe('history of app support and app versions', () => {
  afterEach(() => setCurrentLocale('en'));

  it('reads an app support row with the words of the whole history', () => {
    const rows = [
      makeSupportEntry(1, null, ['planned', V9]),
      makeSupportEntry(2, ['planned', V9], ['planned', V8]),
    ];
    const words = appSupportHistoryWords(rows);
    expect(historySubject(rows[1]!, t)).toBe('App support');
    expect(rows.map((r) => historyAction(r, t, words))).toEqual(['First plan', 'Moved earlier']);
    // Without the other rows the words come from this row alone.
    expect(historyAction(rows[1]!, t)).toBe('Moved earlier');
    const confirmed = makeSupportEntry(3, ['planned', V8], ['supported', V8], {
      action: 'confirmed',
    });
    expect(historyAction(confirmed, t)).toBe('Support confirmed');
  });

  it('says which version a row of the version list was about', () => {
    const rows = [
      versionEntry('created', null, { ...named, targetOn: '2027-01-20' }),
      versionEntry('updated', { versionName: '1.1.7' }, named),
      versionEntry(
        'updated',
        { ...named, targetOn: '2027-01-20' },
        { ...named, targetOn: '2027-02-03' },
      ),
      versionEntry(
        'updated',
        { ...named, releasedOn: null },
        { ...named, releasedOn: '2026-12-01' },
      ),
      versionEntry(
        'updated',
        { ...named, releasedOn: '2026-12-01' },
        { ...named, releasedOn: null },
      ),
      versionEntry(
        'updated',
        { ...named, releasedOn: '2026-12-01' },
        { ...named, releasedOn: '2026-12-02' },
      ),
      versionEntry('updated', { ...named, note: null }, { ...named, note: 'Late' }),
      versionEntry('retired', { ...named, retired: false }, { ...named, retired: true }),
      versionEntry('deleted', named, null),
    ];
    expect(rows.map((r) => historySentence(r, t))).toEqual([
      'Version 1.1.8 added',
      '1.1.7 renamed to 1.1.8',
      'Planned release of 1.1.8: Jan 20, 2027 to Feb 3, 2027',
      '1.1.8 marked as released on Dec 1, 2026',
      'Release date of 1.1.8 cleared',
      'Release date of 1.1.8: Dec 1, 2026 to Dec 2, 2026',
      'Note of 1.1.8 changed',
      'Version 1.1.8 retired',
      'Version 1.1.8 deleted',
    ]);
    setCurrentLocale('th');
    expect(historySentence(rows[0]!, th)).toBe('เพิ่มเวอร์ชัน 1.1.8');
  });
});
