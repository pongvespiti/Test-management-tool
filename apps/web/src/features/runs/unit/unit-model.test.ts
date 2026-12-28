import { describe, expect, it } from '@jest/globals';
import type { RunUnitRecord } from '@tmt/shared';
import { makeSet } from '@/features/catalog/test-fixtures';
import { makeUnit } from './test-fixtures';
import {
  changedRows,
  changeValues,
  EMPTY_UNIT,
  environmentValues,
  isUnitChanged,
  offeredValues,
  OTHER_IDS,
  readIds,
  resolveUnit,
  unitErrors,
  type UnitContext,
  type UnitFormValues,
} from './unit-model';

const current = makeSet({ id: 41 });
const previous = makeSet({ id: 40, swIndoor: 'SW-4118', eepromIndoor: 'EE-2209' });
const record: RunUnitRecord = { sets: [current, previous], current, waiting: [] };
const context = (over: Partial<UnitContext> = {}): UnitContext => ({
  classId: 250,
  isRetired: false,
  record,
  unit: null,
  test: { testedOn: '2026-12-20', hasResults: false },
  ...over,
});
const values = (over: Partial<UnitFormValues> = {}): UnitFormValues => ({
  ...EMPTY_UNIT,
  modelId: '7',
  classId: '250',
  ...over,
});
const { swIndoor, swOutdoor, eepromIndoor, eepromOutdoor } = current;
const typed = (over: Partial<UnitFormValues> = {}) =>
  values({ choice: OTHER_IDS, swIndoor, swOutdoor, eepromIndoor, eepromOutdoor, ...over });
const errorsOf = (v: UnitFormValues, c = context()) => unitErrors(v, resolveUnit(v, c), c.record);

describe('the unit of a run in the form', () => {
  it('sends only the id of a chosen set', () => {
    const { input, plan } = resolveUnit(values({ choice: '40' }), context());
    expect(input).toMatchObject({ classId: 250, configurationId: 40, swIndoor: '' });
    expect(plan).toMatchObject({ step: 'link', set: { id: 40 }, label: 'final' });
  });

  it('links typed IDs of a previous set at once', () => {
    const v = typed({ swIndoor: 'sw-4118', eepromIndoor: ' EE-2209 ' });
    expect(resolveUnit(v, context()).plan).toMatchObject({ step: 'link', set: { id: 40 } });
  });

  it('asks what happened, and sends the wrong set only with a correction', () => {
    const v = typed({ eepromIndoor: 'EE-2241' });
    const first = resolveUnit(v, context());
    expect(first.asked).toMatchObject({ kind: { places: ['eepromIndoor'] }, label: 'new' });
    expect(Object.keys(errorsOf(v))).toEqual(['kind', 'label']);

    const wrong = { ...v, kind: 'id_correction', newLabel: 'final', note: ' Seen twice ' } as const;
    expect(resolveUnit(wrong, context()).input).toMatchObject({
      kind: 'id_correction',
      wrongConfigurationId: 41,
      label: 'final',
      note: 'Seen twice',
    });
    const isNew = { ...wrong, kind: 'new_configuration' } as const;
    expect(resolveUnit(isNew, context()).input.wrongConfigurationId).toBeNull();
  });

  it('does not send answers that are no longer asked for', () => {
    const v = typed({ kind: 'new_configuration', newLabel: 'develop', note: 'x' });
    const { input, plan } = resolveUnit(v, context());
    expect(plan).toMatchObject({ step: 'link', label: 'final', answered: false });
    expect([input.kind, input.label, input.note]).toEqual([undefined, undefined, undefined]);
  });

  it('asks Develop or Final of a Final set apart from the label of a new one', () => {
    const c = context({ test: { testedOn: null, hasResults: true } });
    const v = values({ choice: '41', newLabel: 'develop' });
    expect(resolveUnit(v, c).asked.label).toBe('tested');
    expect(errorsOf(v, c)).toHaveProperty('label');
    expect(resolveUnit({ ...v, testedLabel: 'develop' }, c).plan).toMatchObject({
      step: 'link',
      label: 'develop',
    });
  });

  it('names what was not read and keeps it empty with the set that fits', () => {
    const v = typed({ eepromOutdoor: '' });
    expect(resolveUnit(v, context()).asked.set).toMatchObject({ places: ['eepromOutdoor'] });
    expect(errorsOf(v)).toHaveProperty('set');
    const fits = { ...v, fittingSetId: '41' };
    expect(errorsOf(fits)).toEqual({});
    expect(resolveUnit(fits, context()).input).toMatchObject({
      configurationId: 41,
      eepromOutdoor: '',
    });
  });

  it('asks nothing but the label for the first set of a class', () => {
    const none = context({ record: { sets: [], current: null, waiting: [] } });
    const v = values({ swIndoor: 'SW-9', newLabel: 'develop' });
    expect(resolveUnit(v, none)).toMatchObject({
      plan: { step: 'request', kind: 'new_configuration' },
      asked: { kind: null, label: 'new' },
    });
    expect(errorsOf(values(), none)).toHaveProperty('swIndoor');
  });

  it('joins a request with these IDs, which is not a new request', () => {
    const ids = { swIndoor, swOutdoor, eepromIndoor: 'EE-2241', eepromOutdoor };
    const waiting = [{ id: 5, kind: 'new_configuration' as const, ids, recorded: null }];
    const v = typed({ eepromIndoor: 'EE-2241', newLabel: 'final' });
    expect(resolveUnit(v, context({ record: { ...record, waiting } })).plan).toMatchObject({
      step: 'join',
      proposalId: 5,
    });
  });

  it('gives a retired class no new set, but links one that it has', () => {
    const retired = context({ isRetired: true });
    expect(errorsOf(typed({ eepromIndoor: 'EE-1' }), retired)).toHaveProperty('retired');
    expect(errorsOf(values({ choice: '41' }), retired)).toEqual({});
  });

  it('asks for the class, the set and an ID', () => {
    expect(errorsOf(EMPTY_UNIT)).toEqual({});
    expect(errorsOf(values({ classId: null }))).toHaveProperty('classId');
    expect(errorsOf(values())).toHaveProperty('choice');
    expect(errorsOf(values({ choice: OTHER_IDS }))).toHaveProperty('swIndoor');
  });

  it('keeps a reading that was corrected later and only answers its label', () => {
    const ids = { swIndoor, swOutdoor, eepromIndoor: 'EE-WRONG', eepromOutdoor };
    const unit = makeUnit({ state: 'corrected_later', ids, labelQuestion: true });
    const c = context({ unit });
    const v = changeValues(unit);
    expect(v).toMatchObject({ choice: OTHER_IDS, eepromIndoor: 'EE-WRONG' });
    expect(resolveUnit(v, c)).toMatchObject({ plan: { step: 'ask' }, asked: { label: 'tested' } });
    expect(resolveUnit({ ...v, testedLabel: 'develop' }, c)).toMatchObject({
      plan: { step: 'keep' },
      input: { configurationId: null, label: 'develop', eepromIndoor: 'EE-WRONG' },
    });
  });

  it('starts from the offer of a copied run, and from the environment', () => {
    const unit = makeUnit({ state: 'unconfirmed' });
    expect(offeredValues(unit, unit.offer!)).toMatchObject({ classId: '250', choice: '41' });
    const waiting = { ...unit.offer!, configurationId: null };
    expect(offeredValues(unit, waiting)).toMatchObject({ choice: OTHER_IDS, swIndoor });
    const ids = { swIndoor, swOutdoor: '', eepromIndoor: '', eepromOutdoor: '' };
    expect(environmentValues({ classCode: 'ACU25X', class: unit.class, ids })).toMatchObject({
      modelId: '7',
      choice: OTHER_IDS,
    });
  });

  it('names the rows that a save fills or empties', () => {
    const environment = [
      { label: 'SW ID', value: '' },
      { label: 'Phone', value: 'Phone A' },
    ];
    const v = values({ choice: '41' });
    const read = readIds(resolveUnit(v, context()), record);
    expect(changedRows(environment, null, { classCode: 'ACU25X', ...read })).toEqual([
      { label: 'SW ID', value: swIndoor },
    ]);
    const unit = makeUnit({ envEntries: [{ label: 'SW ID', value: swIndoor, by: 'filled' }] });
    const filled = [{ label: 'SW ID', value: swIndoor }];
    expect(changedRows(filled, unit, null)).toEqual([{ label: 'SW ID', value: '' }]);
  });

  it('keeps the reading when its set is chosen from the list, without a new match', () => {
    const ids = { swIndoor, swOutdoor, eepromIndoor, eepromOutdoor };
    const unit = makeUnit({ state: 'approved', ids });
    const set = unit.set!.id;
    const c = context({ unit, classId: unit.class!.id });
    expect(resolveUnit(values({ choice: String(set) }), c).plan).toEqual({ step: 'keep' });
  });

  it('sees another spelling of an ID as no change', () => {
    expect(isUnitChanged(typed({ swIndoor: ' sw-4120' }), typed())).toBe(false);
    expect(isUnitChanged(typed({ note: 'x' }), typed())).toBe(true);
  });
});
