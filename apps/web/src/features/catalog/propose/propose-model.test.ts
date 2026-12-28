import { describe, expect, it } from '@jest/globals';
import { makeClassWithSets, makePeriod, makeSet } from '../test-fixtures';
import {
  isIncomplete,
  isProposeTyped,
  kindsFor,
  placesDifferent,
  proposalOnTop,
  proposeBody,
  proposeErrors,
  proposeFormValues,
  type ProposeTarget,
} from './propose-model';

const current = makePeriod({ set: makeSet({ swOutdoor: '' }) });
const previous = makePeriod({ id: 400, validTo: '2026-12-08', set: makeSet({ id: 40 }) });
const cls = makeClassWithSets([current, previous]);
const target: ProposeTarget = { cls, kind: 'id_correction', period: current };
const RUN = { id: 9, code: 'RUN-9', testedDate: '2026-12-10', planDocNo: null as never };

describe('a proposal', () => {
  it('never takes an ID that was not read for a difference', () => {
    const values = { ...proposeFormValues(target), swIndoor: '' };
    expect(placesDifferent(values)).toEqual([]);
    expect(proposeErrors(values, cls.id).swIndoor).toBe('These are the recorded IDs');
    expect(placesDifferent({ ...values, eepromIndoor: 'EE-9' })).toEqual(['eepromIndoor']);
  });

  it('is about an incomplete record when it only adds IDs', () => {
    const added = { ...proposeFormValues(target), swOutdoor: 'SW-5120' };
    expect(isIncomplete(added)).toBe(true);
    expect(isIncomplete({ ...added, eepromIndoor: 'EE-9' })).toBe(false);
    expect(isIncomplete(proposeFormValues(target))).toBe(false);
  });

  it('asks what happened only for the current set of a class in use', () => {
    expect(kindsFor(target, false)).toHaveLength(2);
    expect(kindsFor(target, true)).toEqual(['id_correction']);
    expect(kindsFor({ ...target, period: previous }, false)).toEqual(['id_correction']);
    expect(
      kindsFor({ ...target, cls: { ...cls, retiredAt: '2026-12-20T00:00:00.000Z' } }, false),
    ).toEqual(['id_correction']);
    expect(kindsFor({ ...target, period: null }, false)).toEqual(['new_configuration']);
  });

  it('names the wrong set of a correction and keeps its label', () => {
    const values = {
      ...proposeFormValues({ ...target, period: previous }),
      eepromIndoor: 'ee-9',
      reason: 'Read again',
      run: RUN,
    };
    expect(proposeErrors(values, cls.id)).toEqual({});
    expect(proposeBody(values, cls.id)).toMatchObject({
      classId: cls.id,
      kind: 'id_correction',
      wrongConfigurationId: 40,
      label: previous.set.label,
      eepromIndoor: 'EE-9',
      runId: 9,
      note: 'Read again',
      // The set the class uses now, also when a previous one is corrected.
      currentPeriodId: current.id,
    });
  });

  it('needs a label for a new set, a run and a note', () => {
    const errors = proposeErrors(
      proposeFormValues({ ...target, kind: 'new_configuration' }),
      cls.id,
    );
    expect(errors).toMatchObject({
      swIndoor: 'Type at least one ID',
      run: 'Choose the run',
      reason: 'Type a note',
    });
    expect(errors.label).toBeDefined();
  });

  it('keeps every ID typed into empty fields when the record changed', () => {
    const asNew = { ...target, kind: 'new_configuration' as const };
    const fresh = makePeriod({ id: 900, set: makeSet({ id: 90, swIndoor: 'SW-4999' }) });
    const now = { ...asNew, cls: makeClassWithSets([fresh]) };
    const values = { ...proposeFormValues(asNew), swIndoor: 'SW-1', eepromIndoor: 'EE-9' };
    expect(proposalOnTop(values, now, fresh)).toMatchObject({
      swIndoor: 'SW-1',
      swOutdoor: '',
      eepromIndoor: 'EE-9',
      base: fresh,
      currentPeriodId: 900,
    });
  });

  it('counts as typed once something is there', () => {
    const values = proposeFormValues(target);
    expect(isProposeTyped(values, target)).toBe(false);
    expect(isProposeTyped({ ...values, reason: 'x' }, target)).toBe(true);
    expect(isProposeTyped({ ...values, run: RUN }, target)).toBe(true);
  });
});
