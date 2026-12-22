import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import {
  correctBody,
  correctFormErrors,
  correctFormValues,
  correctionOnTop,
  correctStartRange,
  NOTHING_TO_CORRECT,
  placesChanged,
  recordBody,
  recordFormErrors,
  recordFormValues,
  recordStartRange,
  SAME_SET,
  samePeriodIn,
  START_MISSING,
  START_MISSING_OR_UNKNOWN,
} from './set-form-model';
import { freezeToday, makeClassWithSets, makePeriod, makeSet } from './test-fixtures';

const current = makePeriod();
const previous = makePeriod({
  id: 400,
  set: makeSet({ id: 40, eepromIndoor: 'EE-2210', label: 'develop' }),
  validFrom: '2026-11-14',
  validTo: '2026-12-08',
});
const cls = makeClassWithSets([current, previous]);

beforeAll(() => void freezeToday());
afterAll(() => void jest.useRealTimers());

describe('a new set', () => {
  const first = { ...recordFormValues(null), swIndoor: ' sw-4120 ', label: 'final' as const };

  it('asks for the label and for a start or "not known"; nothing is chosen before', () => {
    const errors = recordFormErrors(recordFormValues(null));
    expect(errors.label).toBeTruthy();
    expect(errors.swIndoor).toBe('Type at least one ID');
    expect(errors.start).toBe(START_MISSING_OR_UNKNOWN);
    expect(recordFormErrors({ ...first, startUnknown: true })).toEqual({});
  });

  it('sends the IDs as they are stored, the plain date and the period the person saw', () => {
    expect(recordBody({ ...first, start: '2026-12-08' })).toEqual({
      swIndoor: 'SW-4120',
      swOutdoor: '',
      eepromIndoor: '',
      eepromOutdoor: '',
      label: 'final',
      validFrom: '2026-12-08',
      currentPeriodId: null,
    });
    const later = { ...recordFormValues(current), swIndoor: 'SW-9', label: 'final' as const };
    expect(recordBody({ ...later, start: '2026-12-10' }).currentPeriodId).toBe(401);
  });

  it('needs a date and other IDs when the class has a set', () => {
    const same = { ...recordFormValues(current), ...makeSet(), swIndoor: 'sw-4120' };
    const errors = recordFormErrors({ ...same, label: 'final', startUnknown: true });
    expect(errors).toEqual({ start: START_MISSING, swIndoor: SAME_SET });
  });

  it('starts between the start of the current set and today', () => {
    expect(recordStartRange(current, '1990-01-01', '2026-12-22')).toEqual({
      min: '2026-12-08',
      max: '2026-12-22',
    });
    expect(recordStartRange(null, '1990-01-01', '2026-12-22').min).toBe('1990-01-01');
  });
});

describe('a correction', () => {
  const typed = {
    ...correctFormValues(current),
    eepromIndoor: 'ee-2241',
    reason: ' Typed wrong ',
  };

  it('names the changed IDs and refuses a correction without a change or a reason', () => {
    expect(placesChanged(typed)).toEqual(['eepromIndoor']);
    expect(placesChanged({ ...typed, eepromIndoor: ' ee-2214 ' })).toEqual([]);
    const errors = correctFormErrors(correctFormValues(current), 250);
    expect(errors.swIndoor).toBe(NOTHING_TO_CORRECT);
    expect(errors.reason).toBeTruthy();
    expect(correctFormErrors(typed, 250)).toEqual({});
  });

  it('sends the start only when it changed, and the ticked classes only with an ID', () => {
    const ids = correctBody({ ...typed, otherClassIds: [350] }, 250);
    expect(ids).toEqual({
      swIndoor: 'SW-4120',
      swOutdoor: 'SW-3301',
      eepromIndoor: 'EE-2241',
      eepromOutdoor: 'EE-1180',
      classIds: [250, 350],
      reason: 'Typed wrong',
    });
    const start = {
      ...correctFormValues(current),
      reason: 'Wrong day',
      start: '2026-12-01',
      otherClassIds: [350],
    };
    const body = correctBody(start, 250);
    expect(body.classIds).toEqual([250]);
    expect(body.period).toEqual({ id: 401, validFrom: '2026-12-01' });
    expect(correctBody({ ...start, startUnknown: true }, 250).period?.validFrom).toBeNull();
    expect(correctBody(typed, 250, 'develop').label).toBe('develop');
  });

  it('moves a start only between its neighbours', () => {
    expect(correctStartRange(cls, current, '1990-01-01', '2026-12-22')).toEqual({
      min: '2026-11-15',
      max: '2026-12-22',
    });
    expect(correctStartRange(cls, previous, '1990-01-01', '2026-12-22')).toEqual({
      min: '1990-01-01',
      max: '2026-12-07',
    });
  });

  it('keeps my changes on top of the newest record and takes over the rest', () => {
    const fresh = makePeriod({
      id: 410,
      set: makeSet({ id: 44, swOutdoor: 'SW-3309' }),
      validFrom: '2026-12-07',
    });
    expect(samePeriodIn(makeClassWithSets([fresh]), { ...current, id: 410 })).toBe(fresh);
    expect(samePeriodIn(makeClassWithSets([]), current)).toBeNull();
    const mine = correctionOnTop(typed, fresh);
    expect(mine).toMatchObject({
      swOutdoor: 'SW-3309',
      eepromIndoor: 'EE-2241',
      start: '2026-12-07',
      base: fresh,
    });
    expect(placesChanged(mine)).toEqual(['eepromIndoor']);
    expect(correctBody(mine, 250).period).toBeUndefined();
  });
});
