import { describe, expect, it } from '@jest/globals';
import {
  BLANK,
  compare,
  FIELDS,
  fileModel,
  makeFile,
  makeState,
  modelOf,
  news,
  NO,
  NOTHING,
  RO,
  runImport,
  RW,
  specOf,
  storedModel,
} from './catalog-import-helpers';
import type { CatalogImportState, CatalogSpecValue, CatalogWorkbookFields } from '../src';

const CODE = 'ACU**X';
const eco = (...marks: CatalogSpecValue[]) =>
  makeFile([fileModel(CODE, { marks: { Eco: marks as [CatalogSpecValue] } })]);

/** Eco via app is `value`; the last file said `workbookValue`. */
const withEco = (value: CatalogSpecValue, workbookValue: CatalogSpecValue | null) =>
  makeState(
    storedModel(CODE, {
      specs: [{ functionId: 3, controlPath: 'app', value, workbookValue, source: 'manual' }],
    }),
  );
const type = (state: CatalogImportState, value: CatalogSpecValue) => {
  const spec = modelOf(state, CODE).specs.find((s) => s.functionId === 3)!;
  Object.assign(spec, { value, source: 'manual' });
  return state;
};

describe('spec cells', () => {
  it('takes what the file says, per path', () => {
    const { changes } = compare(eco(RW, RO), withEco(NO, NO));
    expect(changes).toEqual([
      expect.objectContaining({
        kind: 'spec',
        functionName: 'Eco',
        controlPath: 'app',
        before: NO,
        after: RW,
        typedInTmt: false,
      }),
      expect.objectContaining({ controlPath: 'remote', before: BLANK, after: RO }),
    ]);
  });

  it('keeps the value of TMT when the file says what the last file said', () => {
    expect(news(compare(eco(RW), withEco(NO, RW)))).toEqual(NOTHING);
    expect(compare(eco(BLANK), withEco(NO, BLANK)).warnings).toEqual([]);
  });

  it('a value corrected in TMT stays with the same file, and gives way to another file value', () => {
    const corrected = type(runImport(eco(RW), withEco(NO, null)), RO);
    expect(news(compare(eco(RW), corrected))).toEqual(NOTHING);
    expect(compare(eco(NO), corrected).changes).toEqual([
      expect.objectContaining({ before: RO, after: NO, typedInTmt: true }),
    ]);
  });

  it('a blank cell keeps the known value, says so once, and is remembered', () => {
    const { changes, warnings, stats } = compare(eco(BLANK), withEco(RW, null));
    expect(changes).toEqual([]);
    expect(warnings).toEqual([
      expect.objectContaining({
        kind: 'cell_blank',
        functionName: 'Eco',
        value: RW,
        cleared: false,
      }),
    ]);
    expect(stats).toMatchObject({ changed: 0, warningOnly: 1, same: 0 });
    const next = runImport(eco(BLANK), withEco(RW, null));
    expect(specOf(next, CODE, 3)).toBe(RW);
    expect(compare(eco(BLANK), next).warnings).toEqual([]);
  });

  it('a blank cell is remembered before anybody types a value', () => {
    const next = type(runImport(eco(BLANK), makeState(storedModel(CODE))), RW);
    expect(compare(eco(BLANK), next)).toMatchObject({ changes: [], warnings: [] });
  });

  it('a value of a file is not called typed after a blank cell', () => {
    const next = runImport(eco(BLANK), runImport(eco(RW), makeState(storedModel(CODE))));
    expect(compare(eco(NO), next).changes).toEqual([
      expect.objectContaining({ before: RW, after: NO, typedInTmt: false }),
    ]);
  });

  it('Set to not known clears the value; the same file is then silent', () => {
    const clear = { clearCells: [{ code: CODE, functionId: 3, controlPath: 'app' as const }] };
    const c = compare(eco(BLANK), withEco(RW, null), clear);
    expect(c.changes).toEqual([expect.objectContaining({ before: RW, after: BLANK })]);
    expect(c.warnings).toEqual([expect.objectContaining({ kind: 'cell_blank', cleared: true })]);
    const next = runImport(eco(BLANK), withEco(RW, null), clear);
    expect(specOf(next, CODE, 3)).toBe(BLANK);
    expect(news(compare(eco(BLANK), next))).toEqual(NOTHING);
  });

  it('only a cell that is listed can be cleared', () => {
    const { problems } = compare(eco(RW), withEco(RW, null), {
      clearCells: [{ code: CODE, functionId: 3, controlPath: 'app' }],
    });
    expect(problems).toEqual([{ list: 'clearCells', key: `${CODE}:3:app`, problem: 'not_asked' }]);
  });

  it('a path the file does not state is left alone and not remembered', () => {
    const { writes } = compare(eco(RW), withEco(RW, RW));
    expect(writes.models.flatMap((m) => m.cells)).toEqual([]);
  });

  it('the source of a value that stays does not change', () => {
    const [cell] = compare(eco(RW), withEco(RW, null)).writes.models[0]!.cells;
    expect(cell).toMatchObject({ before: RW, value: RW, workbookValue: RW, source: 'manual' });
  });
});

describe('other values of a model', () => {
  const file = (fields: CatalogWorkbookFields) => makeFile([fileModel(CODE, { fields })]);
  const state = (overrides: Parameters<typeof storedModel>[1]) =>
    makeState(storedModel(CODE, overrides));

  it('fills what is empty, without a question', () => {
    const next = runImport(
      file({ remark: 'With filter', fitment: 'option', manualUrl: 'https://example.com/m' }),
      state({}),
    );
    expect(modelOf(next, CODE)).toMatchObject({
      remark: 'With filter',
      fitment: 'option',
      manualUrl: 'https://example.com/m',
    });
  });

  it('takes a new file value where the old one came from the last file', () => {
    const last = state({ gen: 'Gen 4', workbookFields: { gen: 'Gen 4' } });
    expect(compare(file({ gen: 'Gen 5' }), last).changes).toEqual([
      expect.objectContaining({ kind: 'field', field: 'gen', before: 'Gen 4', after: 'Gen 5' }),
    ]);
  });

  it('keeps what was typed in TMT and lists it with the file value, unless that is chosen', () => {
    const typed = state({ gen: 'Gen 4' });
    const kept = compare(file({ gen: 'Gen 5' }), typed);
    expect(kept.changes).toEqual([]);
    expect(kept.warnings).toEqual([
      expect.objectContaining({
        kind: 'field_kept',
        value: 'Gen 4',
        fileValue: 'Gen 5',
        taken: false,
      }),
    ]);
    const next = runImport(file({ gen: 'Gen 5' }), typed);
    expect(modelOf(next, CODE).gen).toBe('Gen 4');
    expect(compare(file({ gen: 'Gen 5' }), next).warnings).toEqual([]);

    const taken = runImport(file({ gen: 'Gen 5' }), typed, {
      useFileFields: [{ code: CODE, field: 'gen' }],
    });
    expect(modelOf(taken, CODE).gen).toBe('Gen 5');
  });

  it('a blank keeps the value and is told once, also over a value typed in TMT', () => {
    const typed = state({ remark: 'Mine' });
    expect(compare(file({ remark: '' }), typed)).toMatchObject({
      changes: [],
      warnings: [{ kind: 'field_blank', field: 'remark', value: 'Mine' }],
    });
    expect(compare(file({ remark: '' }), runImport(file({ remark: '' }), typed)).warnings).toEqual(
      [],
    );
    const fromFile = state({ remark: 'Old', workbookFields: { remark: 'Old' } });
    expect(compare(file({ remark: '' }), fromFile).warnings).toEqual([
      expect.objectContaining({ kind: 'field_blank', field: 'remark', value: 'Old' }),
    ]);
  });

  it('a blank market or status is told as well, once', () => {
    const next = runImport(file({ markets: ['TH'], marketStatus: 'new' }), state({}));
    const blank = file({ markets: [], marketStatus: null });
    expect(compare(blank, next)).toMatchObject({
      changes: [],
      warnings: [
        { kind: 'field_blank', field: 'markets', value: 'TH' },
        { kind: 'field_blank', field: 'marketStatus', value: 'new' },
      ],
    });
    expect(compare(blank, runImport(blank, next)).warnings).toEqual([]);
    // Also when no file said anything before.
    expect(compare(blank, state({ markets: ['VN'] })).warnings).toHaveLength(2);
    expect(compare(blank, runImport(blank, state({}))).warnings).toEqual([]);
  });

  it('a value of a file is not taken for typed because a later file left it blank', () => {
    const [full, blank] = [
      file({ gen: 'Gen 4', marketStatus: 'new' }),
      file({ gen: '', marketStatus: null }),
    ];
    const next = runImport(blank, runImport(full, state({ gen: '' })));
    expect(modelOf(next, CODE).gen).toBe('Gen 4');
    expect(compare(file({ gen: 'Gen 5', marketStatus: 'current' }), next)).toMatchObject({
      changes: [
        { field: 'gen', before: 'Gen 4', after: 'Gen 5' },
        { kind: 'market_status', before: 'new', after: 'current', typedInTmt: false },
      ],
      warnings: [],
    });
    modelOf(next, CODE).gen = 'Gen 7';
    expect(compare(file({ gen: 'Gen 5' }), next).warnings).toEqual([
      expect.objectContaining({ kind: 'field_kept', value: 'Gen 7', fileValue: 'Gen 5' }),
    ]);
  });

  it('adds a market and keeps those typed in TMT; one removed in TMT stays away', () => {
    const next = runImport(file({ markets: ['VN'] }), state({ markets: ['TH', 'TW'] }));
    expect(modelOf(next, CODE).markets).toEqual(['TH', 'TW', 'VN']);
    modelOf(next, CODE).markets = ['TH'];
    expect(news(compare(file({ markets: ['VN'] }), next))).toEqual(NOTHING);
    expect(compare(file({ markets: ['SG', 'VN'] }), next).changes).toEqual([
      expect.objectContaining({ field: 'markets', before: ['TH'], after: ['SG', 'TH'] }),
    ]);
  });

  it('takes a new market status, but Discontinued stays and is told once', () => {
    const { changes } = compare(file({ marketStatus: 'new' }), state({}));
    expect(changes).toEqual([
      expect.objectContaining({ kind: 'market_status', before: 'current', after: 'new' }),
    ]);
    const gone = state({ marketStatus: 'discontinued' });
    const c = compare(file({ marketStatus: 'new' }), gone);
    expect(c.changes).toEqual([]);
    expect(c.warnings).toEqual([
      expect.objectContaining({ kind: 'discontinued_kept', fileValue: 'new' }),
    ]);
    const next = runImport(file({ marketStatus: 'new' }), gone);
    expect(modelOf(next, CODE).marketStatus).toBe('discontinued');
    expect(compare(file({ marketStatus: 'new' }), next).warnings).toEqual([]);
  });

  it('a value corrected in TMT after the import stays with the same file', () => {
    const all = file({ ...FIELDS, gen: 'Gen 5', remark: 'From the file', fitment: 'built_in' });
    const next = runImport(all, makeState());
    Object.assign(modelOf(next, CODE), {
      gen: 'Gen 6',
      remark: null,
      fitment: 'option',
      marketStatus: 'new',
      markets: ['TW'],
    });
    expect(compare(all, next)).toMatchObject({ changes: [], warnings: [], problems: [] });
  });
});
