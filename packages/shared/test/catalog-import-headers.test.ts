import { describe, expect, it } from '@jest/globals';
import { catalogFunctionKey, type CatalogWorkbook } from '../src';
import {
  compare,
  fileModel,
  keyOf,
  makeFile,
  makeState,
  NOTHING,
  news,
  NO,
  RO,
  runImport,
  RW,
  specOf,
  storedModel,
} from './catalog-import-helpers';

const setup = () => makeState(storedModel('ACU**X'));
const fileWith = (marks: Parameters<typeof fileModel>[1], extra?: string[]) =>
  makeFile([fileModel('ACU**X', marks)], extra);

describe('which function a column stands for', () => {
  it('a function of this group and name takes the column, whatever the letter case', () => {
    const file = fileWith({ marks: { Eco: [RW] } });
    file.columns[0] = { ...file.columns[0]!, groupName: 'SPECIAL MODE', name: 'eco' };
    const next = runImport(file, setup());
    expect(specOf(next, 'ACU**X', 3)).toBe(RW);
  });

  it('its own name comes before a header remembered for another function', () => {
    const state = setup();
    state.headers.push({ headerKey: keyOf('Eco'), functionId: 1, ignoredEmpty: false });
    const next = runImport(fileWith({ marks: { Eco: [RW] } }), state);
    expect([specOf(next, 'ACU**X', 3), specOf(next, 'ACU**X', 1)]).toEqual([RW, 'unknown']);
    expect(next.headers).toEqual([{ headerKey: keyOf('Eco'), functionId: 3, ignoredEmpty: false }]);
  });

  it('a function made later takes a header that was ignored', () => {
    const state = setup();
    state.headers.push({ headerKey: keyOf('Dry'), functionId: null, ignoredEmpty: false });
    expect(specOf(runImport(fileWith({ marks: { Dry: [NO] } }), state), 'ACU**X', 2)).toBe(NO);
  });

  it('a remembered header needs no answer', () => {
    const state = setup();
    state.headers.push({ headerKey: keyOf('Economy'), functionId: 3, ignoredEmpty: false });
    const file = fileWith({ marks: { Economy: [RO] } });
    expect(compare(file, state).headers).toEqual([]);
    expect(specOf(runImport(file, state), 'ACU**X', 3)).toBe(RO);
  });

  it('the header stays known after the function is renamed in TMT', () => {
    const file = fileWith({ marks: { Eco: [RW] } });
    const next = runImport(file, setup());
    next.functions.find((f) => f.id === 3)!.name = 'Energy saving';
    expect(news(compare(file, next))).toEqual(NOTHING);
  });
});

describe('an unknown header', () => {
  const file = fileWith({ marks: { Turbo: [RW, NO] } }, ['GPS']);

  it('has to be answered; a column without any mark is ignored unless the person says else', () => {
    const { headers, problems } = compare(file, setup());
    expect(headers).toEqual([
      expect.objectContaining({ name: 'Turbo', markCount: 2, suggestion: 'add', canAdd: true }),
      expect.objectContaining({ name: 'GPS', markCount: 0, suggestion: 'ignore', canAdd: true }),
    ]);
    expect(problems).toEqual([
      { list: 'headers', key: keyOf('Turbo'), problem: 'missing' },
      { list: 'headers', key: keyOf('GPS'), problem: 'missing' },
    ]);
  });

  it('shows the changes of the suggested answer before there is one', () => {
    expect(compare(file, setup()).changes[0]).toEqual({
      kind: 'function',
      groupName: 'Special mode',
      name: 'Turbo',
    });
  });

  it('Add makes functions at the end of their group, Ignore none; neither is asked again', () => {
    const next = runImport(file, setup(), {
      headers: [
        { headerKey: keyOf('Turbo'), action: 'add' },
        { headerKey: keyOf('GPS'), action: 'ignore' },
      ],
    });
    const turbo = next.functions.at(-1)!;
    expect(turbo).toMatchObject({ groupName: 'Special mode', groupOrder: 2, sortOrder: 4 });
    expect([specOf(next, 'ACU**X', turbo.id), specOf(next, 'ACU**X', turbo.id, 'remote')]).toEqual([
      RW,
      NO,
    ]);
    expect(next.functions).toHaveLength(4);
    expect(news(compare(file, next))).toEqual(NOTHING);
  });

  it('ignored while it was empty is asked again when it has marks, and only then', () => {
    const answered = runImport(file, setup(), {
      headers: [
        { headerKey: keyOf('Turbo'), action: 'ignore' },
        { headerKey: keyOf('GPS'), action: 'ignore' },
      ],
    });
    expect(news(compare(file, answered))).toEqual(NOTHING);

    const filled = fileWith({ marks: { Turbo: [NO, NO], GPS: [RW] } });
    // Turbo had marks when it was ignored: that was a decision.
    expect(compare(filled, answered).headers).toEqual([
      expect.objectContaining({ name: 'GPS', markCount: 1, suggestion: 'add' }),
    ]);

    const decisions = { headers: [{ headerKey: keyOf('GPS'), action: 'ignore' as const }] };
    expect(news(compare(filled, runImport(filled, answered, decisions)))).toEqual(NOTHING);
  });

  it('two new functions of a new group get places one after the other', () => {
    const two = fileWith({ marks: { Turbo: [RW], GPS: [RW] } });
    for (const c of two.columns) c.groupName = 'Extra';
    const { writes } = compare(two, setup(), {
      headers: two.columns.map((c) => ({ headerKey: c.headerKey, action: 'add' as const })),
    });
    expect(writes.functions.map((f) => [f.groupOrder, f.sortOrder])).toEqual([
      [3, 1],
      [3, 2],
    ]);
  });

  it('Same as puts the values in the function there is, and is asked once', () => {
    const economy = fileWith({ marks: { Economy: [RW] } });
    const next = runImport(economy, setup(), {
      headers: [{ headerKey: keyOf('Economy'), action: 'same_as', functionId: 3 }],
    });
    expect(specOf(next, 'ACU**X', 3)).toBe(RW);
    expect(next.functions).toHaveLength(3);
    expect(news(compare(economy, next))).toEqual(NOTHING);
  });

  const answer = (f: CatalogWorkbook, functionId: number, state = setup()) =>
    compare(f, state, {
      headers: [{ headerKey: keyOf('Economy'), action: 'same_as', functionId }],
    }).problems.map((p) => p.problem);

  it('cannot be the same as a function with a column of its own, a retired or a missing one', () => {
    const both = fileWith({ marks: { Economy: [RW], Eco: [NO] } });
    expect(answer(both, 3)).toEqual(['function_taken']);
    expect(compare(both, setup()).functionIdsInFile).toEqual([3]);
    const retired = setup();
    retired.functions[2]!.retired = true;
    const one = fileWith({ marks: { Economy: [RW] } });
    expect(answer(one, 3, retired)).toEqual(['not_possible']);
    expect(answer(one, 999)).toEqual(['not_possible']);
  });

  it('cannot be added without a group or with a name that is too long', () => {
    const odd = fileWith({ marks: { Turbo: [RW] } });
    odd.columns[0]!.groupName = '';
    expect(compare(odd, setup()).headers[0]).toMatchObject({ canAdd: false, suggestion: null });
    const { problems } = compare(odd, setup(), {
      headers: [{ headerKey: keyOf('Turbo'), action: 'add' }],
    });
    expect(problems).toEqual([{ list: 'headers', key: keyOf('Turbo'), problem: 'not_possible' }]);
  });

  it('an answer about a header that is known is refused', () => {
    const { problems } = compare(fileWith({ marks: { Eco: [RW] } }), setup(), {
      headers: [{ headerKey: keyOf('Eco'), action: 'ignore' }],
    });
    expect(problems).toEqual([{ list: 'headers', key: keyOf('Eco'), problem: 'not_asked' }]);
  });
});

describe('columns that are not read', () => {
  it('a retired function is skipped with one warning, and compared after Restore', () => {
    const state = setup();
    state.functions[2]!.retired = true;
    const file = fileWith({ marks: { Eco: [RW, RW] } });
    const { changes, warnings } = compare(file, state);
    expect(changes).toEqual([]);
    expect(warnings).toEqual([
      {
        kind: 'function_retired',
        modelId: null,
        functionId: 3,
        groupName: 'Special mode',
        name: 'Eco',
      },
    ]);
    const next = runImport(file, state);
    next.functions[2]!.retired = false;
    expect(compare(file, next).changes).toHaveLength(2);
  });

  it('of two columns for one function the one with its own name is read', () => {
    const state = setup();
    state.headers.push({ headerKey: keyOf('Economy'), functionId: 3, ignoredEmpty: false });
    const file = fileWith({ marks: { Economy: [NO], Eco: [RW] } });
    expect(specOf(runImport(file, state), 'ACU**X', 3)).toBe(RW);
    expect(compare(file, state).warnings).toEqual([
      expect.objectContaining({ kind: 'function_twice', name: 'Economy', readName: 'Eco' }),
    ]);
  });

  it('marks that cannot be read are only told for columns that are read', () => {
    const file = fileWith({ marks: { Eco: [RW] } }, ['GPS']);
    const unreadable = (name: string) => ({
      kind: 'mark_unreadable' as const,
      code: 'ACU**X',
      row: 3,
      controlPath: 'app' as const,
      headerKey: keyOf(name),
      groupName: 'Special mode',
      name,
      text: 'Not found',
    });
    file.warnings.push(unreadable('GPS'), unreadable('Eco'));
    const state = setup();
    const { warnings } = compare(file, state, {
      headers: [{ headerKey: keyOf('GPS'), action: 'ignore' }],
    });
    expect(warnings).toEqual([{ ...unreadable('Eco'), modelId: state.models[0]!.id }]);
  });
});

it('header keys are made as the reader makes them', () => {
  expect(keyOf('Eco')).toBe(catalogFunctionKey(' special  MODE', 'ECO '));
});
