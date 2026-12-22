import { describe, expect, it } from '@jest/globals';
import { summarizeCatalogImport, type CatalogImportStoredModel } from '../src';
import {
  compare,
  FIELDS,
  fileModel,
  makeFile,
  makeState,
  modelOf,
  news,
  NO,
  NOTHING,
  runImport,
  RW,
  specOf,
  storedClass,
  storedModel,
} from './catalog-import-helpers';

const row = (code: string, marks = {}) => fileModel(code, { fields: FIELDS, marks });

describe('a model that is new', () => {
  it('is added with its values and spec, as one change', () => {
    const file = makeFile([row('ACZ**N', { Eco: [RW, NO], Cool: ['unknown'] })]);
    const c = compare(file, makeState());
    expect(c.changes).toEqual([
      {
        kind: 'added',
        code: 'ACZ**N',
        modelId: null,
        refNo: null,
        markets: ['TH'],
        gen: 'Gen 4',
        marketStatus: 'current',
        specCount: 2,
      },
    ]);
    expect(c.models).toEqual([
      expect.objectContaining({
        code: 'ACZ**N',
        status: 'added',
        ids: { swIndoor: null, eepromIndoor: null },
      }),
    ]);
    const next = runImport(file, makeState());
    expect(specOf(next, 'ACZ**N', 3)).toBe(RW);
    expect(news(compare(file, next))).toEqual(NOTHING);
  });

  it('without a market, gen or status is added all the same, with a warning for each', () => {
    const file = makeFile([fileModel('ACZ**N', { fields: { markets: [], marketStatus: null } })]);
    const { warnings, writes } = compare(file, makeState());
    expect(warnings.map((w) => w.kind === 'field_missing' && w.field)).toEqual([
      'markets',
      'marketStatus',
      'gen',
    ]);
    expect(writes.models[0]!.create).toMatchObject({
      markets: [],
      marketStatus: 'current',
      gen: '',
    });
    expect(compare(file, runImport(file, makeState())).warnings).toEqual([]);
  });

  it('is found whatever `-` and `/` its code has', () => {
    const state = makeState(storedModel('AC-U**X'));
    const file = makeFile([fileModel('ACU**X', { fields: FIELDS, ids: { swIndoor: 'SW-1' } })]);
    const answers = { ids: [{ code: 'ACU**X', action: 'fill' as const, size: 25 }] };
    expect(compare(file, state, answers).stats).toMatchObject({ added: 0, models: 1 });
    // The model and its new class keep the spelling of TMT.
    const [model] = runImport(file, state, answers).models;
    expect([model!.code, model!.classes[0]!.code]).toEqual(['AC-U**X', 'AC-U25X']);
  });
});

describe('a model that is not in the file', () => {
  const file = makeFile([row('ACU**X')]);
  const setup = () => makeState(storedModel('ACU**X'), storedModel('ACP**G'));

  it('stays, with a flag until it is back', () => {
    const c = compare(file, setup());
    expect(c.stats).toEqual({
      models: 1,
      added: 0,
      changed: 0,
      warningOnly: 0,
      same: 1,
      missing: 1,
    });
    expect(c.warnings).toEqual([
      expect.objectContaining({ kind: 'model_missing', code: 'ACP**G', since: false }),
    ]);
    const next = runImport(file, setup());
    expect(modelOf(next, 'ACP**G').missing).toBe(true);
    expect(news(compare(file, next))).toEqual(NOTHING);
    expect(compare(file, next).writes.missingModelIds).toEqual([]);

    const back = makeFile([row('ACU**X'), row('ACP**G')]);
    expect(modelOf(runImport(back, next), 'ACP**G').missing).toBe(false);
  });

  it('is not flagged when it is retired, or when its row could not be read', () => {
    const state = makeState(storedModel('ACU**X'), storedModel('ACP**G', { retired: true }));
    expect(compare(file, state).stats.missing).toBe(0);
    const unread = {
      ...file,
      warnings: [{ kind: 'code_unreadable' as const, row: 9, text: 'acp**g ' }],
    };
    expect(compare(unread, setup()).stats.missing).toBe(0);
  });
});

describe('one code is missing and one is new', () => {
  const file = makeFile([row('ACP**GH', { Eco: [NO] })]);
  const old = () => {
    const state = makeState(
      storedModel('ACP**G', {
        specs: [
          { functionId: 3, controlPath: 'app', value: RW, workbookValue: RW, source: 'workbook' },
        ],
      }),
    );
    modelOf(state, 'ACP**G').classes.push(storedClass('ACP**G', 25));
    return state;
  };

  it('asks whether it is the same model', () => {
    const state = old();
    const { missing, problems } = compare(file, state);
    const [{ id, refNo }] = state.models as [CatalogImportStoredModel];
    expect(missing).toEqual([
      { modelId: id, refNo, code: 'ACP**G', newCodes: ['ACP**GH'], suggestion: null },
    ]);
    expect(problems).toEqual([{ list: 'missing', key: String(id), problem: 'missing' }]);
  });

  it('two models: the old one is flagged, the new one added, and nothing is asked again', () => {
    const state = old();
    const next = runImport(file, state, {
      missing: [{ modelId: state.models[0]!.id, action: 'keep' }],
    });
    expect(next.models.map((m) => [m.code, m.missing])).toEqual([
      ['ACP**G', true],
      ['ACP**GH', false],
    ]);
    expect(news(compare(file, next))).toEqual(NOTHING);
  });

  it('the same model: it gets the new code, its classes too, and is compared with the row', () => {
    const state = old();
    const answer = {
      missing: [{ modelId: state.models[0]!.id, action: 'rename' as const, code: 'ACP**GH' }],
    };
    expect(compare(file, state, answer).changes).toEqual([
      expect.objectContaining({ kind: 'renamed', before: 'ACP**G', code: 'ACP**GH' }),
      expect.objectContaining({ kind: 'spec', before: RW, after: NO }),
    ]);
    const next = runImport(file, state, answer);
    expect(next.models).toHaveLength(1);
    expect(modelOf(next, 'ACP**GH').classes[0]!.code).toBe('ACP25GH');
    expect(news(compare(file, next))).toEqual(NOTHING);
  });

  it('the same model: its IDs are named and written with the new class code', () => {
    const state = old();
    state.models[0]!.classes[0]!.isReference = true;
    const withIds = makeFile([fileModel('ACP**GH', { ids: { swIndoor: 'SW-1' } })]);
    const answer = {
      missing: [{ modelId: state.models[0]!.id, action: 'rename' as const, code: 'ACP**GH' }],
    };
    expect(compare(withIds, state, answer).changes.at(-1)).toMatchObject({
      kind: 'ids',
      classCode: 'ACP25GH',
    });
    expect(news(compare(withIds, runImport(withIds, state, answer)))).toEqual(NOTHING);
  });

  it('a model an earlier file missed too is kept unless the person says else', () => {
    const state = old();
    state.models[0]!.missing = true;
    expect(compare(file, state).missing[0]!.suggestion).toBe('keep');
  });

  it('refuses a code that is not new, one chosen twice, and class codes of another model', () => {
    const state = makeState(storedModel('ACA**A'), storedModel('ACB**B'), storedModel('ACU**X'));
    const [a, b] = state.models.map((m) => m.id) as [number, number];
    const files = makeFile([row('ACU**X'), row('ACN**N')]);
    const problems = (...codes: [string, string]) =>
      compare(files, state, {
        missing: [
          { modelId: a, action: 'rename', code: codes[0] },
          { modelId: b, action: 'rename', code: codes[1] },
        ],
      }).problems.map((p) => [p.key, p.problem]);
    expect(problems('ACU**X', 'ACN**N')).toEqual([[String(a), 'not_possible']]);
    expect(problems('ACN**N', 'ACN**N')).toEqual([[String(b), 'not_possible']]);

    const clash = makeState(storedModel('ACU**X'), storedModel('ACW**X'));
    clash.models[0]!.classes.push(storedClass('ACU**X', 125));
    clash.models[1]!.classes.push(storedClass('ACW**X', 25));
    const c = compare(makeFile([row('ACU**X'), row('ACU1**X')]), clash, {
      missing: [{ modelId: clash.models[1]!.id, action: 'rename', code: 'ACU1**X' }],
    });
    expect(c.problems).toEqual([
      expect.objectContaining({ problem: 'code_taken', code: 'ACU125X' }),
    ]);
  });
});

describe('a retired model', () => {
  it('is skipped with a warning, and compared after Restore', () => {
    const file = makeFile([
      fileModel('ACU**X', { fields: FIELDS, ids: { swIndoor: 'SW-4120' }, marks: { Eco: [RW] } }),
    ]);
    const state = makeState(storedModel('ACU**X', { retired: true }));
    const c = compare(file, state);
    expect(news(c)).toEqual(NOTHING);
    expect(c.warnings).toEqual([expect.objectContaining({ kind: 'model_retired' })]);
    expect(c.stats).toMatchObject({ warningOnly: 1, missing: 0 });
    const next = runImport(file, state);
    next.models[0]!.retired = false;
    expect(compare(file, next).changes).toHaveLength(1);
    expect(compare(file, next).ids).toHaveLength(1);
  });
});

describe('a model that got a new code in TMT', () => {
  const file = makeFile([row('ACU**X', { Eco: [RW, NO] })]);
  const renamed = (code = 'ACU**X2') => {
    const state = runImport(file, makeState(storedModel('ACU**X')));
    state.models[0]!.code = code;
    return state;
  };

  it('is still the one of its row: the same file asks nothing and keeps the new code', () => {
    const state = renamed();
    const c = compare(file, state);
    expect(news(c)).toEqual(NOTHING);
    expect(c.stats).toMatchObject({ added: 0, missing: 0, same: 1 });
    expect(c.models[0]).toMatchObject({ code: 'ACU**X', modelId: state.models[0]!.id });
    const next = makeFile([row('ACU**X', { Eco: [NO, NO] })]);
    expect(compare(next, state).changes).toEqual([
      expect.objectContaining({ kind: 'spec', modelId: state.models[0]!.id }),
    ]);
    expect(modelOf(runImport(next, state), 'ACU**X2')).toBeDefined();
  });

  it('is found by its own code first; the row with the old code is another model then', () => {
    const both = makeFile([row('ACU**X'), row('ACU**X2')]);
    const c = compare(both, renamed());
    expect(c.changes).toEqual([expect.objectContaining({ kind: 'added', code: 'ACU**X' })]);
    expect(c.models[1]).toMatchObject({ code: 'ACU**X2', status: 'same' });
    const next = runImport(both, renamed());
    expect(news(compare(both, next))).toEqual(NOTHING);
    // The new model has the old code now, also after it gets another one itself.
    modelOf(next, 'ACU**X').code = 'ACU**X3';
    expect(news(compare(both, next))).toEqual(NOTHING);
  });

  it('is asked about when the file has another code for it', () => {
    const c = compare(makeFile([row('ACN**X')]), renamed());
    expect(c.missing).toEqual([expect.objectContaining({ code: 'ACU**X2', newCodes: ['ACN**X'] })]);
  });

  it('that was retired is not added again', () => {
    const state = makeState(storedModel('ACU**X', { retired: true }));
    const next = runImport(file, state);
    next.models[0]!.code = 'ACU**X2';
    expect(news(compare(file, next))).toEqual(NOTHING);
    // Nothing else of the file was taken for known.
    next.models[0]!.retired = false;
    expect(compare(file, next).changes).toHaveLength(2);
  });

  it('is not guessed when two models had that code in the last file', () => {
    const state = renamed();
    const [first] = state.models;
    state.models.push(storedModel('ACU**X3', { workbookFields: first!.workbookFields }));
    expect(compare(file, state).missing).toHaveLength(2);
    // One that the last file did not have is not the one.
    state.models[1]!.missing = true;
    expect(news(compare(file, state))).toEqual(NOTHING);
  });
});

it('the summary counts each kind and names each place once', () => {
  const state = makeState(storedModel('ACU**X'), storedModel('ACP**G'));
  const file = makeFile([row('ACU**X', { Eco: [RW, NO] }), row('ACZ**N')]);
  const c = compare(file, state, { missing: [{ modelId: state.models[1]!.id, action: 'keep' }] });
  expect(summarizeCatalogImport(c)).toEqual([
    { kind: 'models_added', count: 1, where: [{ text: 'ACZ**N', modelId: null }] },
    {
      kind: 'spec_changed',
      count: 2,
      where: [{ text: 'ACU**X', modelId: state.models[0]!.id }],
    },
    {
      kind: 'models_missing',
      count: 1,
      where: [{ text: 'ACP**G', modelId: state.models[1]!.id }],
    },
  ]);
});
