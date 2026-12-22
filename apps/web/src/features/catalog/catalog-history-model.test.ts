import { afterEach, describe, expect, it } from '@jest/globals';
import type { CatalogHistoryEntryDTO } from '@tmt/shared';
import { translate } from '@/lib/i18n';
import { setCurrentLocale } from '@/lib/i18n/current';
import {
  historyAction,
  historySentence,
  historySubject,
  historyValues,
  operationAction,
  operationSubjects,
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
