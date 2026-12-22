import { describe, expect, it } from '@jest/globals';
import type { CatalogImportDecisionsInput, CatalogMarketStatus } from '../src';
import {
  compare,
  currentSet,
  fileModel,
  ids,
  makeFile,
  makeState,
  modelOf,
  news,
  NOTHING,
  runImport,
  storedClass,
  storedModel,
  useSet,
} from './catalog-import-helpers';

type Answer = NonNullable<CatalogImportDecisionsInput['ids']>[number];

const CODE = 'ACW**H';
/** A file that says these IDs of `ACW**H`. */
const says = (swIndoor?: string, eepromIndoor?: string, code = CODE) =>
  makeFile([
    fileModel(code, {
      ids: {
        ...(swIndoor !== undefined && { swIndoor }),
        ...(eepromIndoor !== undefined && { eepromIndoor }),
      },
    }),
  ]);
const answer = (...rows: Answer[]) => ({ ids: rows });
const fill = (size?: number, more = {}): Answer => ({ code: CODE, action: 'fill', size, ...more });

/** Class 18 is the reference class and uses SW-4190 / EE-2290 with outdoor IDs, typed in TMT. */
function typed(last: { swIndoor: string | null; eepromIndoor: string | null } | null = null) {
  const cls = storedClass(CODE, 18, { isReference: true });
  const state = makeState(storedModel(CODE, { classes: [cls, storedClass(CODE, 25)] }));
  useSet(state, cls, ids('SW-4190', 'EE-2290', 'SW-5190', 'EE-3390'), 'final', '2026-12-02');
  if (last) state.models[0]!.workbookIds = last;
  return state;
}

describe('a model without a reference class', () => {
  const file = says('SW-4210', 'EE-2410');
  const bare = (marketStatus: CatalogMarketStatus = 'new') =>
    makeState(storedModel(CODE, { marketStatus }));

  it('asks for the class; a model with no classes can only get a new one', () => {
    const state = bare();
    const c = compare(file, state);
    expect(c.ids).toEqual([
      {
        code: CODE,
        modelId: state.models[0]!.id,
        refNo: state.models[0]!.refNo,
        required: true,
        referenceSize: null,
        classes: [],
        newClass: { ids: ids('SW-4210', 'EE-2410'), label: 'develop', labelFixed: false },
      },
    ]);
    expect(c.problems).toEqual([{ list: 'ids', key: CODE, problem: 'missing' }]);
    expect(c.stats.changed).toBe(1);
  });

  it('makes the class, records the IDs with an unknown start, and is silent afterwards', () => {
    const next = runImport(file, bare(), answer(fill(35)));
    expect(currentSet(next, 'ACW35H')).toMatchObject({
      ...ids('SW-4210', 'EE-2410'),
      label: 'develop',
      validFrom: null,
    });
    expect(modelOf(next, CODE).classes[0]!.isReference).toBe(true);
    expect(news(compare(file, next))).toEqual(NOTHING);
  });

  it('Leave the IDs out is asked once per file value', () => {
    const next = runImport(file, bare(), answer({ code: CODE, action: 'leave_out' }));
    expect(news(compare(file, next))).toEqual(NOTHING);
    expect(compare(says('SW-4211', 'EE-2410'), next).ids).toHaveLength(1);
  });

  it('asks nothing when the file has no ID, or none that can be read', () => {
    expect(news(compare(says('', ''), bare()))).toEqual(NOTHING);
    expect(news(compare(says(), bare()))).toEqual(NOTHING);
  });

  it('a size that is not in the list waits for Add size and is asked again', () => {
    const left = compare(file, bare(), answer(fill(42)));
    expect(left.changes).toEqual([]);
    expect(left.warnings).toEqual([
      expect.objectContaining({ kind: 'size_unknown', size: 42, adding: false }),
    ]);
    expect(compare(file, runImport(file, bare(), answer(fill(42)))).ids).toHaveLength(1);

    const add = answer(fill(42, { addSize: true }));
    expect(compare(file, bare(), add).changes[0]).toEqual({ kind: 'size', size: 42 });
    const next = runImport(file, bare(), add);
    expect(next.sizes.at(-1)).toEqual({ size: 42, retired: false });
    expect(currentSet(next, 'ACW42H')).not.toBeNull();
    expect(news(compare(file, next))).toEqual(NOTHING);
  });

  it('refuses a retired size, a retired class and a class code of another model', () => {
    const problem = (state = bare(), size = 25) =>
      compare(file, state, answer(fill(size))).problems.map((p) => p.problem);
    const retiredSize = bare();
    retiredSize.sizes[1]!.retired = true;
    expect(problem(retiredSize)).toEqual(['size_retired']);
    const retiredClass = bare();
    retiredClass.models[0]!.classes.push(storedClass(CODE, 25, { retired: true }));
    expect(problem(retiredClass)).toEqual(['not_possible']);
    const clash = bare();
    clash.models.push(storedModel('AC**W25H', { classes: [] }));
    clash.models[1]!.classes.push({ ...storedClass('AC**H', 25), code: 'ACW25H' });
    expect(problem(clash)).toEqual(['code_taken']);
  });

  it('a class with typed IDs offers its choices without another preview', () => {
    const state = typed();
    state.models[0]!.classes[0]!.isReference = false;
    const [q] = compare(says('SW-4191', 'EE-2290'), state).ids;
    expect(q!.classes.map((c) => [c.size, c.actions])).toEqual([
      [18, ['keep', 'new_set', 'correct']],
      [25, ['fill']],
    ]);
    expect(q!.classes[0]).toMatchObject({
      changed: ['swIndoor'],
      current: { recordedBy: { displayName: 'Demo Lead' }, validFrom: '2026-12-02' },
    });
  });

  it('a class that has these IDs already only becomes the reference class', () => {
    const state = typed();
    state.models[0]!.classes[0]!.isReference = false;
    const same = says('SW-4190', 'EE-2290');
    const keep = answer({ code: CODE, action: 'keep', size: 18 });
    expect(compare(same, state).ids[0]!.classes[0]!.actions).toEqual(['keep']);
    expect(compare(same, state, keep).changes).toEqual([
      expect.objectContaining({ kind: 'reference', size: 18, before: null }),
    ]);
    expect(news(compare(same, runImport(same, state, keep)))).toEqual(NOTHING);
  });
});

describe('the reference class has no IDs yet', () => {
  const setup = () =>
    makeState(
      storedModel(CODE, {
        classes: [storedClass(CODE, 25), storedClass(CODE, 35, { isReference: true })],
      }),
    );
  const file = says('SW-4210', 'EE-2410');

  it('fills them in without a question', () => {
    const c = compare(file, setup());
    expect(c.problems).toEqual([]);
    expect(c.ids[0]).toMatchObject({ required: false, referenceSize: 35 });
    expect(c.changes).toEqual([
      expect.objectContaining({
        kind: 'ids',
        action: 'fill',
        classCode: 'ACW35H',
        before: null,
        after: { ...ids('SW-4210', 'EE-2410'), label: 'final' },
        asked: false,
      }),
    ]);
  });

  it('the label and the class can be changed, or the IDs left out', () => {
    const next = runImport(file, setup(), answer(fill(25, { label: 'develop' })));
    expect(currentSet(next, 'ACW25H')).toMatchObject({ label: 'develop' });
    expect(modelOf(next, CODE).classes.map((c) => c.isReference)).toEqual([true, false]);
    expect(news(compare(file, next))).toEqual(NOTHING);
    const out = runImport(file, setup(), answer({ code: CODE, action: 'leave_out' }));
    expect(currentSet(out, 'ACW35H')).toBeNull();
    expect(news(compare(file, out))).toEqual(NOTHING);
  });
});

it('an ID that was left out comes along when the other one is filled in later', () => {
  const cls = storedClass(CODE, 35, { isReference: true });
  const state = makeState(storedModel(CODE, { classes: [cls] }));
  const out = answer({ code: CODE, action: 'leave_out' });
  const left = runImport(says('SW-4210', 'EE-2410'), state, out);
  // Nothing new: a blank does not bring back what was left out.
  expect(news(compare(says('SW-4210', ''), left))).toEqual(NOTHING);
  const next = runImport(says('SW-4211', 'EE-2410'), left);
  expect(currentSet(next, 'ACW35H')).toMatchObject(ids('SW-4211', 'EE-2410'));
});

it('a place that is empty on purpose is not filled with what the last file said', () => {
  const cls = storedClass(CODE, 18, { isReference: true });
  const state = makeState(storedModel(CODE, { classes: [cls] }));
  useSet(state, cls, ids('SW-4190', ''), 'final', '2026-12-02');
  const keep = answer({ code: CODE, action: 'keep' });
  const kept = runImport(says('SW-4191', 'EE-2290'), state, keep);
  const next = says('SW-4192', 'EE-2290');
  expect(compare(next, kept).ids[0]!.classes[0]).toMatchObject({
    changed: ['swIndoor'],
    newSet: { ids: ids('SW-4192', '') },
  });
  const corrected = runImport(
    next,
    kept,
    answer({ code: CODE, action: 'correct', reason: 'Typing mistake' }),
  );
  expect(currentSet(corrected, 'ACW18H')).toMatchObject(ids('SW-4192', ''));
});

describe('the file has another ID than the reference class', () => {
  const file = says('SW-4191', 'EE-2290');

  it('asks, and tells what each choice does', () => {
    const [q] = compare(file, typed()).ids;
    expect(q).toMatchObject({ required: true, referenceSize: 18 });
    expect(q!.classes[0]).toMatchObject({
      actions: ['keep', 'new_set', 'correct'],
      changed: ['swIndoor'],
      current: { set: ids('SW-4190', 'EE-2290', 'SW-5190', 'EE-3390') },
      newSet: { ids: ids('SW-4191', 'EE-2290'), label: 'final', labelFixed: false },
      start: { earliestStart: '2026-12-02', latestStart: '2026-12-23' },
      correction: {
        ids: ids('SW-4191', 'EE-2290', 'SW-5190', 'EE-3390'),
        label: 'final',
        otherClassCodes: [],
      },
    });
  });

  it('Keep changes nothing and is not asked again, not even for the other ID', () => {
    const next = runImport(file, typed(), answer({ code: CODE, action: 'keep' }));
    expect(currentSet(next, 'ACW18H')).toMatchObject(
      ids('SW-4190', 'EE-2290', 'SW-5190', 'EE-3390'),
    );
    expect(news(compare(file, next))).toEqual(NOTHING);
    // The kept SW stays when only the EEPROM ID of the file changes.
    expect(compare(says('SW-4191', 'EE-2299'), next).ids[0]!.classes[0]).toMatchObject({
      changed: ['eepromIndoor'],
      newSet: { ids: ids('SW-4190', 'EE-2299') },
    });
  });

  it('a new set starts on a date without the outdoor IDs', () => {
    const next = runImport(
      file,
      typed(),
      answer({ code: CODE, action: 'new_set', validFrom: '2026-12-21', label: 'develop' }),
    );
    expect(currentSet(next, 'ACW18H')).toEqual({
      ...ids('SW-4191', 'EE-2290'),
      id: undefined,
      label: 'develop',
      validFrom: '2026-12-21',
    });
    expect(modelOf(next, CODE).classes[0]!.periods).toHaveLength(2);
    expect(news(compare(file, next))).toEqual(NOTHING);
  });

  it('a new set needs a date between the start of the current one and today', () => {
    const problems = (validFrom: string | null) =>
      compare(file, typed(), answer({ code: CODE, action: 'new_set', validFrom })).problems;
    const start = { earliestStart: '2026-12-02', latestStart: '2026-12-23' };
    expect(problems('2026-11-30')).toEqual([{ list: 'ids', key: CODE, problem: 'start', start }]);
    expect(problems(null)).toEqual([{ list: 'ids', key: CODE, problem: 'start', start }]);
    expect(problems('2026-12-02')).toEqual([]);
  });

  it('a correction keeps the outdoor IDs, the start and the label', () => {
    const correct = answer({ code: CODE, action: 'correct', reason: 'Typing mistake' });
    expect(compare(file, typed(), correct).changes).toEqual([
      expect.objectContaining({ kind: 'ids', action: 'correct', asked: true }),
    ]);
    const next = runImport(file, typed(), correct);
    expect(currentSet(next, 'ACW18H')).toMatchObject({
      ...ids('SW-4191', 'EE-2290', 'SW-5190', 'EE-3390'),
      label: 'final',
      validFrom: '2026-12-02',
    });
    expect(modelOf(next, CODE).classes[0]!.periods).toHaveLength(1);
    expect(news(compare(file, next))).toEqual(NOTHING);
  });

  it('a correction names the other classes with the wrong set', () => {
    const state = typed();
    const other = storedClass('ACK**D', 35);
    state.models.push(storedModel('ACK**D', { classes: [other] }));
    useSet(state, other, ids('SW-4190', 'EE-2290', 'SW-5190', 'EE-3390'));
    const [q] = compare(file, state).ids;
    expect(q!.classes[0]!.correction!.otherClassCodes).toEqual(['ACK35D']);
  });

  it('an ID that came from the last file can be kept when the new file is wrong', () => {
    const state = typed({ swIndoor: 'SW-4190', eepromIndoor: 'EE-2290' });
    expect(compare(file, state).ids[0]!.classes[0]!.actions).toEqual([
      'keep',
      'new_set',
      'correct',
    ]);
    const next = runImport(file, state, answer({ code: CODE, action: 'keep' }));
    expect(currentSet(next, 'ACW18H')).toMatchObject({ swIndoor: 'SW-4190' });
    // Neither the same wrong file nor the corrected one asks again.
    expect(news(compare(file, next))).toEqual(NOTHING);
  });

  it('an ID corrected in TMT after the import stays with the same file', () => {
    const state = typed({ swIndoor: 'SW-4191', eepromIndoor: 'EE-2290' });
    expect(compare(file, state)).toMatchObject({ ...NOTHING_ASKED, warnings: [] });
  });

  it('blank and Not found keep the known ID and say so once', () => {
    const c = compare(says('SW-4190', ''), typed());
    expect(c).toMatchObject(NOTHING_ASKED);
    expect(c.warnings).toEqual([
      expect.objectContaining({
        kind: 'id_blank',
        classCode: 'ACW18H',
        place: 'eepromIndoor',
        value: 'EE-2290',
      }),
    ]);
    const next = runImport(says('SW-4190', ''), typed());
    expect(compare(says('SW-4190', ''), next).warnings).toEqual([]);
  });

  it('only the ID columns of the file are compared', () => {
    const [q] = compare(says('SW-4191'), typed()).ids;
    expect(q!.classes[0]!.newSet!.ids).toEqual(ids('SW-4191', 'EE-2290'));
  });

  it('a set with only outdoor IDs is not filled without a question', () => {
    const cls = storedClass(CODE, 18, { isReference: true });
    const state = makeState(storedModel(CODE, { classes: [cls] }));
    useSet(state, cls, ids('', '', 'SW-5190'), 'final');
    const c = compare(file, state);
    expect(c.ids[0]).toMatchObject({ required: true });
    expect(c.ids[0]!.classes[0]!.actions).toEqual(['keep', 'new_set', 'correct']);
  });

  it('moving to another class compares the IDs anew and leaves the old set', () => {
    const next = runImport(file, typed(), answer(fill(25)));
    expect(currentSet(next, 'ACW18H')).toMatchObject({ swIndoor: 'SW-4190' });
    expect(currentSet(next, 'ACW25H')).toMatchObject({ swIndoor: 'SW-4191', label: 'final' });
    expect(news(compare(file, next))).toEqual(NOTHING);
  });

  it('a retired reference class is skipped with a warning until Restore', () => {
    const state = typed();
    state.models[0]!.classes[0]!.retired = true;
    const c = compare(file, state);
    expect(c).toMatchObject(NOTHING_ASKED);
    expect(c.warnings).toEqual([
      expect.objectContaining({ kind: 'reference_retired', classCode: 'ACW18H' }),
    ]);
    const next = runImport(file, state);
    next.models[0]!.classes[0]!.retired = false;
    expect(compare(file, next).ids).toHaveLength(1);
  });

  it('an answer nobody asked for is refused', () => {
    const { problems } = compare(says('SW-4190', 'EE-2290'), typed(), answer(fill(25)));
    expect(problems).toEqual([{ list: 'ids', key: CODE, problem: 'not_asked' }]);
  });
});

const NOTHING_ASKED = { ids: [], changes: [], problems: [] };

describe('two models with the same IDs', () => {
  const pair = (statusA: CatalogMarketStatus, statusB: CatalogMarketStatus) =>
    makeState(
      storedModel('ACA**A', { marketStatus: statusA }),
      storedModel('ACB**B', { marketStatus: statusB }),
    );
  const file = makeFile([
    fileModel('ACA**A', { ids: { swIndoor: 'SW-1', eepromIndoor: 'EE-1' } }),
    fileModel('ACB**B', { ids: { swIndoor: 'SW-1', eepromIndoor: 'EE-1' } }),
  ]);
  const both = (a?: 'develop' | 'final', b?: 'develop' | 'final') =>
    answer(
      { code: 'ACA**A', action: 'fill', size: 25, label: a },
      { code: 'ACB**B', action: 'fill', size: 25, label: b },
    );

  it('make one set, Final when one of them is not New', () => {
    const labels = (state: ReturnType<typeof pair>) =>
      compare(file, state).ids.map((q) => q.newClass.label);
    expect(labels(pair('new', 'new'))).toEqual(['develop', 'develop']);
    expect(labels(pair('new', 'current'))).toEqual(['final', 'final']);
    const next = runImport(file, pair('new', 'current'), both());
    expect(next.sets).toEqual([expect.objectContaining({ swIndoor: 'SW-1', label: 'final' })]);
  });

  it('different labels are refused; one that is not chosen follows the other', () => {
    expect(compare(file, pair('new', 'new'), both('develop', 'final')).problems).toEqual([
      { list: 'ids', key: 'ACB**B', problem: 'label', label: 'develop' },
    ]);
    const next = runImport(file, pair('new', 'new'), both(undefined, 'final'));
    expect(next.sets).toEqual([expect.objectContaining({ label: 'final' })]);
  });

  it('the label of a set that is there cannot be changed', () => {
    const state = pair('new', 'new');
    const cls = storedClass('ACC**C', 25);
    state.models.push(storedModel('ACC**C', { classes: [cls], missing: true }));
    useSet(state, cls, ids('SW-1', 'EE-1'), 'final');
    expect(compare(file, state).ids[0]!.newClass).toMatchObject({
      label: 'final',
      labelFixed: true,
    });
    expect(compare(file, state, both('develop')).problems).toEqual([
      { list: 'ids', key: 'ACA**A', problem: 'label', label: 'final' },
    ]);
  });

  it('a new class may not get the code of a new class of another model', () => {
    const files = makeFile([
      fileModel('ACU**X', { ids: { swIndoor: 'SW-1' } }),
      fileModel('ACU1**X', { ids: { swIndoor: 'SW-2' } }),
    ]);
    const state = makeState();
    state.sizes.push({ size: 125, retired: false });
    const { problems } = compare(
      files,
      state,
      answer(
        { code: 'ACU**X', action: 'fill', size: 125 },
        { code: 'ACU1**X', action: 'fill', size: 25 },
      ),
    );
    expect(problems).toEqual([
      { list: 'ids', key: 'ACU1**X', problem: 'code_taken', code: 'ACU125X' },
    ]);
  });
});

it('a correction and a new set with the same IDs agree on one label', () => {
  const state = typed();
  state.sets[0]!.label = 'develop';
  state.sets[0]!.swOutdoor = '';
  state.sets[0]!.eepromOutdoor = '';
  state.models.push(storedModel('ACB**B'));
  const file = makeFile([
    fileModel(CODE, { ids: { swIndoor: 'SW-4191' } }),
    fileModel('ACB**B', { ids: { swIndoor: 'SW-4191', eepromIndoor: 'EE-2290' } }),
  ]);
  const choose = (label?: 'final') =>
    answer(
      { code: CODE, action: 'correct', reason: 'Typing mistake' },
      { code: 'ACB**B', action: 'fill', size: 25, label },
    );
  expect(compare(file, state, choose('final')).problems).toEqual([
    { list: 'ids', key: 'ACB**B', problem: 'label', label: 'develop' },
  ]);
  const next = runImport(file, state, choose());
  expect(currentSet(next, 'ACB25B')).toMatchObject({ label: 'develop' });
  expect(news(compare(file, next))).toEqual(NOTHING);
});

it('two corrections to one new set make it Final when one of the wrong sets was', () => {
  const file = makeFile(
    ['ACA**A', 'ACB**B'].map((code) =>
      fileModel(code, { ids: { swIndoor: 'SW-1', eepromIndoor: 'EE-1' } }),
    ),
  );
  const classes = ['ACA**A', 'ACB**B'].map((code) => storedClass(code, 25, { isReference: true }));
  const state = makeState(
    storedModel('ACA**A', { classes: [classes[0]!] }),
    storedModel('ACB**B', { classes: [classes[1]!] }),
  );
  useSet(state, classes[0]!, ids('SW-7', 'EE-1'), 'develop');
  useSet(state, classes[1]!, ids('SW-8', 'EE-1'), 'final');
  const correct = answer(
    { code: 'ACA**A', action: 'correct', reason: 'Typing mistake' },
    { code: 'ACB**B', action: 'correct', reason: 'Typing mistake' },
  );
  const { problems, writes } = compare(file, state, correct);
  expect(problems).toEqual([]);
  expect(writes.models.map((m) => m.set)).toMatchObject([
    { label: 'final', wrongLabel: 'develop' },
    { label: 'final', wrongLabel: 'final' },
  ]);
  const next = runImport(file, state, correct);
  expect(currentSet(next, 'ACA25A')).toMatchObject({ label: 'final' });
  expect(news(compare(file, next))).toEqual(NOTHING);
});
