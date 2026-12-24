import { expect, it } from '@jest/globals';
import {
  catalogClassCode,
  catalogIdsKey,
  type CatalogImportComparison,
  type CatalogImportDecisionsInput,
  type CatalogImportState,
  type CatalogMarketStatus,
  type CatalogSpecValue,
  type CatalogWorkbook,
} from '../src';
import {
  BLANK,
  compare,
  fileModel,
  ids,
  makeFile,
  makeState,
  news,
  NO,
  NOTHING,
  RO,
  runImport,
  RW,
  storedClass,
  storedModel,
  TODAY,
  useSet,
} from './catalog-import-helpers';

/** A small generator with a fixed start, so a failure can be repeated (mulberry32). */
function randomFrom(seed: number) {
  let a = seed;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const chance = (p: number) => next() < p;
  const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)]!;
  return { chance, pick };
}
type Random = ReturnType<typeof randomFrom>;

const CODES = ['ACA**A', 'ACB**B', 'ACC**C', 'ACD**D', 'ACE**E'];
const SW = ['', 'SW-1', 'SW-2', 'SW-3'];
const EE = ['', 'EE-1', 'EE-2'];
const VALUES: CatalogSpecValue[] = [RW, RO, NO, BLANK];
const STATUSES: CatalogMarketStatus[] = ['new', 'current', 'discontinued'];

/** Models as people typed them, before any file. */
function randomState({ chance, pick }: Random): CatalogImportState {
  const state = makeState();
  for (const code of CODES.filter(() => chance(0.6))) {
    const classes = [18, 25, 35]
      .filter(() => chance(0.6))
      .map((size) => storedClass(code, size, { retired: chance(0.1) }));
    const reference = chance(0.6) ? classes[0] : undefined;
    if (reference) reference.isReference = true;
    state.models.push(
      storedModel(code, {
        classes,
        marketStatus: pick(STATUSES),
        gen: pick(['', 'Gen 3', 'Gen 4']),
        remark: pick([null, 'Typed']),
        retired: chance(0.1),
        specs: ([1, 2, 3] as const).flatMap((functionId) =>
          chance(0.5)
            ? [
                {
                  functionId,
                  controlPath: 'app',
                  value: pick(VALUES),
                  workbookValue: null,
                  source: 'manual',
                },
              ]
            : [],
        ),
      }),
    );
    for (const cls of classes) {
      if (chance(0.4)) continue;
      const setIds = ids(pick(SW), pick(EE), pick(['', 'SW-9']), 'EE-9');
      const label = state.sets.find((s) => s.swIndoor === setIds.swIndoor)?.label ?? 'final';
      for (const s of state.sets) if (s.label !== label) s.label = label;
      useSet(state, cls, setIds, label, chance(0.5) ? '2026-12-01' : null);
    }
  }
  return state;
}

function randomFile({ chance, pick }: Random): CatalogWorkbook {
  const mark = () => [pick(VALUES), pick(VALUES)] as const;
  const models = CODES.filter(() => chance(0.7)).map((code) =>
    fileModel(code, {
      ids: { swIndoor: pick(SW), ...(chance(0.8) && { eepromIndoor: pick(EE) }) },
      fields: {
        marketStatus: pick(['new', 'current', null]),
        markets: pick([[], ['TH'], ['VN']]),
        gen: pick(['', 'Gen 4', 'Gen 5']),
        ...(chance(0.5) && { remark: pick(['', 'Of the file']) }),
      },
      marks: {
        Cool: mark(),
        ...(chance(0.8) && { Eco: mark() }),
        ...(chance(0.4) && { Turbo: mark() }),
        ...(chance(0.4) && { Economy: mark() }),
      },
    }),
  );
  return makeFile(models, chance(0.5) ? ['GPS'] : []);
}

/** Any of the answers that the comparison offers; labels are left as suggested. */
function randomAnswers(
  c: CatalogImportComparison,
  { functions: known }: CatalogImportState,
  { chance, pick }: Random,
) {
  const gone = new Set<string>();
  const functions = new Set([
    ...c.functionIdsInFile,
    ...known.filter((f) => f.retired).map((f) => f.id),
  ]);
  return {
    headers: c.headers.map(({ headerKey }) => {
      const free = [1, 2, 3].filter((id) => !functions.has(id));
      const action = pick(
        free.length > 0 ? (['add', 'ignore', 'same_as'] as const) : ['add' as const],
      );
      if (action !== 'same_as') return { headerKey, action };
      const functionId = pick(free);
      functions.add(functionId);
      return { headerKey, action, functionId };
    }),
    missing: c.missing.map(({ modelId, newCodes }) => {
      const code = newCodes.find((x) => !gone.has(x));
      if (!code || chance(0.5)) return { modelId, action: 'keep' as const };
      gone.add(code);
      return { modelId, action: 'rename' as const, code };
    }),
  };
}

type IdAnswer = NonNullable<CatalogImportDecisionsInput['ids']>[number];

function answerIds(
  c: CatalogImportComparison,
  { models }: CatalogImportState,
  { chance, pick }: Random,
): IdAnswer[] {
  return c.ids.flatMap((q): IdAnswer[] => {
    const { code, classes, referenceSize } = q;
    const sizes = models.find((m) => m.id === q.modelId)?.classes.map((x) => x.size) ?? [];
    if (!q.required && chance(0.5)) return [];
    if ((referenceSize === null || !q.required) && chance(0.2)) {
      return [{ code, action: 'leave_out' as const }];
    }
    if (classes.length === 0 || chance(0.2)) {
      // Not in the size list at first, and no class of the model has it.
      const size = [60, 71, 80, 90, 100].find((s) => !sizes.includes(s))!;
      return [{ code, action: 'fill' as const, size, addSize: true }];
    }
    const cls = pick(classes);
    const action = pick(cls.actions);
    const base = { code, size: cls.size };
    if (action === 'new_set') return [{ ...base, action, validFrom: TODAY }];
    if (action === 'correct') return [{ ...base, action, reason: 'Typing mistake' }];
    return [{ ...base, action }];
  });
}

/** What people may do in TMT between two imports. A restore or another reference class asks anew. */
function editInTmt(before: CatalogImportState, { chance, pick }: Random): CatalogImportState {
  const state = structuredClone(before);
  for (const model of state.models) {
    if (chance(0.3)) {
      Object.assign(model, {
        gen: pick(['Gen 4', 'Gen 9']),
        remark: pick([null, 'Typed later']),
        markets: pick([['TH'], ['TW'], ['TH', 'VN']]),
        marketStatus: pick(STATUSES),
      });
    }
    for (const spec of model.specs) {
      if (chance(0.2)) Object.assign(spec, { value: pick(VALUES), source: 'manual' });
    }
    if (chance(0.2)) {
      const code = `${model.code.slice(0, -1)}${pick(['P', 'Q', 'R'])}`;
      const taken = state.models.some((m) => m.code === code);
      if (!taken) {
        model.code = code;
        for (const c of model.classes) c.code = catalogClassCode(code, c.size);
      }
    }
    for (const cls of model.classes) {
      if (chance(0.2)) {
        const typed = ids(pick(SW), pick(EE), 'SW-8', pick(['', 'EE-8']));
        const known = state.sets.find((s) => catalogIdsKey(s) === catalogIdsKey(typed));
        const now = cls.periods.find((p) => p.validTo === null);
        if (known && known.id === now?.configurationId) continue;
        useSet(state, cls, typed, known?.label ?? pick(['develop', 'final']), TODAY);
      }
      if (chance(0.05)) cls.retired = true;
    }
    if (chance(0.05)) model.retired = true;
  }
  for (const fn of state.functions) {
    if (chance(0.1)) fn.name = `${fn.name} new`;
    if (chance(0.05)) fn.retired = true;
  }
  return state;
}

/** Everything a person sees of the models, one line each. */
function values(state: CatalogImportState): Map<string, unknown> {
  const all = new Map<string, unknown>();
  for (const m of state.models) {
    const own = (name: string, value: unknown) => all.set(`${m.id}:${name}`, value);
    own('code', m.code);
    own('marketStatus', m.marketStatus);
    for (const f of ['gen', 'markets', 'remark', 'fitment'] as const) own(f, m[f] ?? '');
    for (const s of m.specs) {
      if (s.value !== 'unknown') own(`spec:${s.functionId}:${s.controlPath}`, s.value);
    }
    for (const c of m.classes) {
      const now = c.periods.find((p) => p.validTo === null);
      const set = state.sets.find((s) => s.id === now?.configurationId);
      own(`set:${c.size}`, set ? { ...set, id: undefined } : null);
      if (c.isReference) own('reference', c.size);
    }
  }
  return all;
}

/** The changes that a preview names, as lines of `values`. */
function named(c: CatalogImportComparison): Set<string> {
  return new Set(
    c.changes.flatMap((change): string[] => {
      if (!('modelId' in change) || change.modelId === null) return [];
      const line = (name: string) => `${change.modelId}:${name}`;
      switch (change.kind) {
        case 'renamed':
          return [line('code')];
        case 'market_status':
          return [line('marketStatus')];
        case 'field':
          return [line(change.field)];
        case 'spec':
          // A function that is added has no id yet.
          return [line(`spec:${change.functionId ?? 'new'}:${change.controlPath}`)];
        case 'ids':
          return [line(`set:${change.size}`), line('reference')];
        case 'reference':
          return [line('reference')];
        default:
          return [];
      }
    }),
  );
}

it('changes only what the preview names, and never what was typed meanwhile', () => {
  let confirmed = 0;
  for (let seed = 1; seed <= 500; seed += 1) {
    const random = randomFrom(seed);
    let state = randomState(random);
    for (let i = 0; i < 4; i += 1) {
      const file = randomFile(random);
      const first = randomAnswers(compare(file, state), state, random);
      const decisions = { ...first, ids: answerIds(compare(file, state, first), state, random) };
      const plan = compare(file, state, decisions);
      if (plan.problems.some((p) => p.problem === 'label')) continue;
      expect({ seed, i, problems: plan.problems }).toEqual({ seed, i, problems: [] });
      const next = runImport(file, state, decisions);

      const [old, now] = [values(state), values(next)];
      const known = new Set(state.functions.map((f) => String(f.id)));
      const changed = [...new Set([...old.keys(), ...now.keys()])].filter((key) => {
        const added = !state.models.some((m) => key.startsWith(`${m.id}:`));
        return !added && JSON.stringify(old.get(key)) !== JSON.stringify(now.get(key));
      });
      const lines = changed.map((key) => {
        const [model, name, fn, path] = key.split(':');
        return name === 'spec' && !known.has(fn!) ? `${model}:spec:new:${path}` : key;
      });
      const told = named(plan);
      expect({ seed, i, lines: lines.filter((l) => !told.has(l)) }).toEqual({ seed, i, lines: [] });
      // No label of a set that was there, and no outdoor ID without an answer that says so. A
      // record that was corrected away counts as new, so the file may give it another label.
      for (const { correctedAway, ...set } of state.sets) {
        if (!correctedAway) expect(next.sets).toContainEqual(expect.objectContaining(set));
      }

      state = editInTmt(next, random);
      const again = compare(file, state);
      expect({ seed, i, ...news(again) }).toEqual({ seed, i, ...NOTHING });
      confirmed += 1;
    }
  }
  expect(confirmed).toBeGreaterThan(1500);
});

it('whatever the catalog, the file and the answers: the same file again changes and asks nothing', () => {
  let confirmed = 0;
  for (let seed = 1; seed <= 1500; seed += 1) {
    const random = randomFrom(seed);
    let state = randomState(random);
    for (const file of [randomFile(random), randomFile(random)]) {
      const first = randomAnswers(compare(file, state), state, random);
      const between = compare(file, state, first);
      const decisions = { ...first, ids: answerIds(between, state, random) };
      const { problems } = compare(file, state, decisions);
      // Two answers can ask for two labels of one set; a person then chooses again.
      if (problems.some((p) => p.problem === 'label')) continue;
      expect({ seed, problems }).toEqual({ seed, problems: [] });
      const before = structuredClone(state);
      state = runImport(file, state, decisions);
      const again = compare(file, state);
      expect({ seed, ...news(again) }).toEqual({ seed, ...NOTHING });
      const { readColumns: _readColumns, ...writes } = again.writes;
      expect(Object.values(writes).flat()).toEqual([]);
      // Nothing that was there is gone.
      expect(state.models.length).toBeGreaterThanOrEqual(before.models.length);
      expect(state.sets.length).toBeGreaterThanOrEqual(before.sets.length);
      confirmed += 1;
    }
  }
  expect(confirmed).toBeGreaterThan(2000);
});
