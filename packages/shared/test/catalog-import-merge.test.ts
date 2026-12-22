import { describe, expect, it } from '@jest/globals';
import {
  catalogMergeLastFile,
  planCatalogMerge,
  type CatalogMergeSpec,
  type CatalogSpecValue,
} from '../src';
import {
  compare,
  fileModel,
  keyOf,
  makeFile,
  makeState,
  modelOf,
  news,
  NOTHING,
  RO,
  runImport,
  RW,
  specOf,
  storedModel,
} from './catalog-import-helpers';

const ECO = 3;
const CODE = 'ACU**X';

/** What the API does when `Economy` is merged into `Eco`. */
function mergeIntoEco(state: ReturnType<typeof runImport>, value: CatalogSpecValue) {
  const next = structuredClone(state);
  const duplicate = next.functions.find((f) => f.name === 'Economy')!;
  const model = modelOf(next, CODE);
  const of = (id: number): CatalogMergeSpec[] =>
    model.specs.filter((s) => s.functionId === id).map((s) => ({ ...s, modelId: model.id }));
  const { writes, unresolved } = planCatalogMerge(
    of(ECO),
    of(duplicate.id),
    [{ modelId: model.id, controlPath: 'app', value }],
    catalogMergeLastFile(next.lastFunctionIds, ECO, duplicate.id),
  );
  expect(unresolved).toEqual([]);
  const written = (s: { functionId: number; controlPath: string }) =>
    s.functionId === duplicate.id ||
    (s.functionId === ECO && writes.some((w) => w.controlPath === s.controlPath));
  model.specs = [
    ...model.specs.filter((s) => !written(s)),
    ...writes.map(({ modelId: _modelId, ...w }) => ({ ...w, functionId: ECO })),
  ];
  next.functions = next.functions.filter((f) => f !== duplicate);
  next.headers = [
    ...next.headers.filter((h) => h.headerKey !== keyOf('Economy')),
    { headerKey: keyOf('Economy'), functionId: ECO, ignoredEmpty: false },
  ];
  return next;
}

describe('the same file after a merge changes nothing', () => {
  const add = { headers: [{ headerKey: keyOf('Economy'), action: 'add' as const }] };
  const row = (marks: Parameters<typeof fileModel>[1]) => makeFile([fileModel(CODE, marks)]);

  it.each([RO, RW])('both columns were in it, and %s was chosen', (value) => {
    const file = row({ marks: { Eco: [RO], Economy: [RW] } });
    const state = mergeIntoEco(runImport(file, makeState(storedModel(CODE)), add), value);
    expect(specOf(state, CODE, ECO)).toBe(value);
    expect(news(compare(file, state))).toEqual(NOTHING);
  });

  it.each([RO, RW])('the header had another name in it, and %s was chosen', (value) => {
    const old = runImport(row({ marks: { Eco: [RO] } }), makeState(storedModel(CODE)));
    const file = row({ marks: { Economy: [RW] } });
    const state = mergeIntoEco(runImport(file, old, add), value);
    expect(specOf(state, CODE, ECO)).toBe(value);
    expect(news(compare(file, state))).toEqual(NOTHING);
  });
});
