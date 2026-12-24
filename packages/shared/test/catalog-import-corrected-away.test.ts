/**
 * A set that was corrected away was a typing mistake. Recorded again it counts as a new set: the
 * preview offers the label of a new one, and nobody is held to the old label.
 */
import { describe, expect, it } from '@jest/globals';
import type { CatalogMarketStatus, CatalogSetLabel } from '../src';
import {
  compare,
  currentSet,
  fileModel,
  ids,
  makeFile,
  makeState,
  news,
  NOTHING,
  runImport,
  storedClass,
  storedModel,
  useSet,
} from './catalog-import-helpers';

const CODE = 'ACW**H';
const TYPED = ids('SW-4210', 'EE-2410');
const file = makeFile([
  fileModel(CODE, { ids: { swIndoor: TYPED.swIndoor, eepromIndoor: TYPED.eepromIndoor } }),
]);
const fill = (label?: CatalogSetLabel) => ({
  ids: [{ code: CODE, action: 'fill' as const, size: 35, addSize: false, label }],
});

/** A model without classes, and the record of the same IDs that was corrected away. */
function away(marketStatus: CatalogMarketStatus, label: CatalogSetLabel) {
  const state = makeState(storedModel(CODE, { marketStatus }));
  state.sets.push({ id: 999, ...TYPED, label, correctedAway: true });
  return state;
}

describe.each([
  ['new', 'final', 'develop'],
  ['current', 'develop', 'final'],
] as const)('recorded again for a %s model, stored as %s', (status, old, fresh) => {
  it(`previews ${fresh}, not fixed, and stores it`, () => {
    const state = away(status, old);
    expect(compare(file, state).ids[0]!.newClass).toEqual({
      ids: TYPED,
      label: fresh,
      labelFixed: false,
    });
    const c = compare(file, state, fill());
    expect(c.problems).toEqual([]);
    expect(c.changes).toMatchObject([{ kind: 'ids', after: { ...TYPED, label: fresh } }]);
    expect(c.writes.models[0]!.set).toMatchObject({ kind: 'record', label: fresh });

    const next = runImport(file, state, fill());
    expect(currentSet(next, 'ACW35H')).toMatchObject({ ...TYPED, label: fresh });
    expect(next.sets).toEqual([{ id: 999, ...TYPED, label: fresh, correctedAway: false }]);
    expect(news(compare(file, next))).toEqual(NOTHING);
  });

  it('takes the label that is chosen', () => {
    const c = compare(file, away(status, old), fill(old));
    expect(c.problems).toEqual([]);
    expect(c.writes.models[0]!.set).toMatchObject({ label: old });
  });
});

it('gives it the label of the wrong set when a correction goes to it', () => {
  const cls = storedClass(CODE, 18, { isReference: true });
  const state = makeState(storedModel(CODE, { classes: [cls] }));
  useSet(state, cls, ids('SW-4190', 'EE-2290'), 'develop', '2026-12-02');
  state.sets.push({ id: 999, ...TYPED, label: 'final', correctedAway: true });
  const answer = {
    ids: [{ code: CODE, action: 'correct' as const, size: 18, reason: 'Typing mistake' }],
  };
  const c = compare(file, state, answer);
  expect(c.ids[0]!.classes[0]!.correction).toMatchObject({ ids: TYPED, label: 'develop' });
  expect(c.changes).toMatchObject([{ action: 'correct', after: { ...TYPED, label: 'develop' } }]);
  expect(c.writes.models[0]!.set).toMatchObject({ kind: 'correct', label: 'develop' });
  // The mark is for the comparison only; the sets it shows do not carry it.
  expect(c.ids[0]!.classes[0]!.current!.set).not.toHaveProperty('correctedAway');
});
