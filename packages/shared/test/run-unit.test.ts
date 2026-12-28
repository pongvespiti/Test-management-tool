import { describe, expect, it } from '@jest/globals';
import {
  createRunSchema,
  lowerRunLabel,
  runLabelIsOpen,
  runUnitCheckReason,
  runUnitMatch,
  runUnitPlan,
  runUnitRecord,
  runUnitSchema,
  runUnitState,
  saveRunUnitSchema,
  type CatalogClassDTO,
  type CatalogIds,
  type CatalogSetLabel,
  type CatalogUsedSetDTO,
  type RunUnitFacts,
  type RunUnitRecord,
  type RunUnitState,
} from '../src';

const ids = (
  swIndoor: string,
  eepromIndoor: string,
  swOutdoor = 'SW-5120',
  eepromOutdoor = 'EE-3310',
): CatalogIds => ({ swIndoor, swOutdoor, eepromIndoor, eepromOutdoor });
const set = (
  id: number,
  values: CatalogIds,
  label: CatalogSetLabel = 'develop',
  finalisedOn: string | null = null,
): CatalogUsedSetDTO => ({ id, ...values, label, finalisedOn });

const PREVIOUS = set(1, ids('SW-4119', 'EE-2214'));
const NOW = set(2, ids('SW-4120', 'EE-2214'));
const FINAL = set(3, ids('SW-4120', 'EE-2214'), 'final', '2026-12-10');
/** The outdoor EEPROM was never recorded. */
const LACKS = set(4, ids('SW-4120', 'EE-2214', 'SW-5120', ''));

const record = (more: Partial<RunUnitRecord> = {}): RunUnitRecord => ({
  sets: [NOW, PREVIOUS],
  current: NOW,
  waiting: [],
  ...more,
});
const correction = (id: number, right: CatalogIds, recorded = NOW) =>
  ({ id, kind: 'id_correction', ids: right, recorded }) as const;
const newSet = (id: number, values: CatalogIds) =>
  ({ id, kind: 'new_configuration', ids: values, recorded: null }) as const;

describe('runUnitRecord', () => {
  it('has every set of the periods and of the runs once, the current one first', () => {
    const cls = {
      periods: [
        { set: NOW, validTo: null },
        { set: PREVIOUS, validTo: '2026-12-10' },
        { set: NOW, validTo: '2026-11-01' },
      ],
      linkedSets: [LACKS],
      waiting: [],
    } as unknown as CatalogClassDTO;
    expect(runUnitRecord(cls)).toEqual({
      sets: [NOW, PREVIOUS, LACKS],
      current: NOW,
      waiting: [],
    });
  });
});

describe('runUnitMatch', () => {
  it('knows the current set, a previous one and one that only a run has', () => {
    expect(runUnitMatch(record(), NOW)).toEqual({ match: 'known', set: NOW });
    expect(runUnitMatch(record(), PREVIOUS)).toEqual({ match: 'known', set: PREVIOUS });
    const linked = record({ sets: [LACKS], current: null });
    expect(runUnitMatch(linked, LACKS)).toEqual({ match: 'known', set: LACKS });
  });

  it('takes a known set before a request with the same IDs', () => {
    expect(runUnitMatch(record({ waiting: [newSet(7, NOW)] }), NOW)).toMatchObject({
      match: 'known',
    });
  });

  it('joins a waiting request with the same IDs, whatever its kind, also without a set', () => {
    const read = ids('SW-4120', 'EE-2241');
    expect(runUnitMatch(record({ waiting: [newSet(7, read)] }), read)).toEqual({
      match: 'waiting',
      proposalId: 7,
    });
    expect(runUnitMatch(record({ waiting: [correction(8, read)] }), read)).toEqual({
      match: 'waiting',
      proposalId: 8,
    });
    const none = { sets: [], current: null, waiting: [newSet(9, read)] };
    expect(runUnitMatch(none, read)).toEqual({ match: 'waiting', proposalId: 9 });
  });

  it('fills a partial reading from the wrong set of a correction, never from a new set', () => {
    const right = ids('SW-4120', 'EE-2241');
    const read = ids('SW-4120', 'EE-2241', 'SW-5120', '');
    expect(runUnitMatch(record({ waiting: [correction(8, right)] }), read)).toEqual({
      match: 'waiting',
      proposalId: 8,
    });
    expect(runUnitMatch(record({ waiting: [newSet(8, right)] }), read)).toMatchObject({
      match: 'different',
    });
    expect(runUnitMatch(record({ waiting: [newSet(8, read)] }), read)).toMatchObject({
      match: 'waiting',
    });
  });

  it('is the first set of a class without one', () => {
    expect(runUnitMatch({ sets: [], current: null, waiting: [] }, NOW)).toEqual({ match: 'first' });
  });

  it('names every set that fits a reading with empty places, and those places', () => {
    const read = ids('', 'EE-2214', 'SW-5120', '');
    expect(runUnitMatch(record(), read)).toEqual({
      match: 'partial',
      sets: [NOW, PREVIOUS],
      places: ['swIndoor', 'eepromOutdoor'],
    });
    const one = ids('SW-4119', 'EE-2214', '', '');
    expect(runUnitMatch(record(), one)).toMatchObject({ match: 'partial', sets: [PREVIOUS] });
  });

  it('compares an ID that differs with the current set', () => {
    expect(runUnitMatch(record(), ids('SW-4120', 'EE-2241', '', 'EE-3310'))).toEqual({
      match: 'different',
      recorded: NOW,
      places: ['eepromIndoor'],
      incomplete: false,
    });
  });

  it('calls the record incomplete when it only lacks an ID', () => {
    const lacks = record({ sets: [LACKS], current: LACKS });
    expect(runUnitMatch(lacks, NOW)).toEqual({
      match: 'different',
      recorded: LACKS,
      places: ['eepromOutdoor'],
      incomplete: true,
    });
    expect(runUnitMatch(lacks, ids('SW-9', 'EE-2214'))).toMatchObject({ incomplete: false });
  });
});

describe('runUnitPlan', () => {
  const test = { testedOn: '2026-12-20', hasResults: false };
  const read = (values: CatalogIds, more = {}) => ({
    ...values,
    configurationId: null,
    wrongConfigurationId: null,
    ...more,
  });
  const EMPTY = ids('', '', '', '');
  const OTHER = ids('SW-4120', 'EE-2241');

  it('links a Develop set without a question, also when a label was sent', () => {
    const link = { step: 'link', set: NOW, ids: ids('SW-4120', 'EE-2214'), label: 'develop' };
    expect(runUnitPlan(record(), read(ids('SW-4120', 'EE-2214')), test)).toEqual({
      ...link,
      answered: false,
    });
    expect(
      runUnitPlan(record(), read(ids('SW-4120', 'EE-2214'), { label: 'final' }), test),
    ).toEqual({ ...link, answered: false });
  });

  it('ignores the answer to "What happened?" when the IDs are known', () => {
    const late = read(ids('SW-4120', 'EE-2214'), {
      kind: 'id_correction',
      wrongConfigurationId: 1,
      label: 'develop',
    });
    expect(runUnitPlan(record(), late, test)).toMatchObject({ step: 'link', set: NOW });
  });

  it('takes the IDs of a set that is chosen without typing', () => {
    expect(runUnitPlan(record(), read(EMPTY, { configurationId: 1 }), test)).toMatchObject({
      step: 'link',
      set: PREVIOUS,
      ids: ids('SW-4119', 'EE-2214'),
    });
  });

  it('keeps an empty place of a reading whose set is chosen', () => {
    const partial = ids('SW-4120', 'EE-2214', '', 'EE-3310');
    expect(runUnitPlan(record(), read(partial), test)).toEqual({
      step: 'ask',
      details: {
        ask: ['set'],
        sets: [NOW],
        places: ['swOutdoor'],
        incomplete: false,
        recorded: null,
      },
    });
    expect(runUnitPlan(record(), read(partial, { configurationId: 2 }), test)).toMatchObject({
      step: 'link',
      set: NOW,
      ids: partial,
    });
  });

  it.each([
    ['is not of the class', EMPTY, 99],
    ['has another ID than the unit', OTHER, 2],
    ['is not the set with exactly these IDs', LACKS, 2],
  ])('refuses a chosen set that %s', (_, values, configurationId) => {
    const sets = record({ sets: [NOW, PREVIOUS, LACKS] });
    const { swIndoor, swOutdoor, eepromIndoor, eepromOutdoor } = values;
    const typed = { swIndoor, swOutdoor, eepromIndoor, eepromOutdoor };
    expect(runUnitPlan(sets, read(typed, { configurationId }), test)).toEqual({
      step: 'set_differs',
    });
  });

  describe('of a Final set', () => {
    const final = record({ sets: [FINAL], current: FINAL });
    const known = ids('SW-4120', 'EE-2214');
    it.each([
      ['on the day', { testedOn: '2026-12-10', hasResults: false }],
      ['later', { testedOn: '2026-12-11', hasResults: false }],
      ['without a test date', { testedOn: null, hasResults: false }],
    ])('is Final when it was tested %s', (_, when) => {
      expect(runUnitPlan(final, read(known), when)).toMatchObject({
        label: 'final',
        answered: false,
      });
    });

    it.each([
      ['before the day it became Final', { testedOn: '2026-12-09', hasResults: false }],
      ['in a run with results', { testedOn: '2026-12-20', hasResults: true }],
    ])('asks for the label when it was tested %s', (_, when) => {
      expect(runUnitPlan(final, read(known), when)).toMatchObject({
        step: 'ask',
        details: { ask: ['label'] },
      });
      expect(runUnitPlan(final, read(known, { label: 'develop' }), when)).toMatchObject({
        step: 'link',
        label: 'develop',
        answered: true,
      });
    });

    it('does not ask when nobody knows the day', () => {
      const old = { ...FINAL, finalisedOn: null };
      const when = { testedOn: '2020-01-01', hasResults: false };
      expect(runUnitPlan(record({ sets: [old], current: old }), read(known), when)).toMatchObject({
        step: 'link',
        label: 'final',
      });
    });
  });

  it('asks for the label of a first set and of a joined request, and nothing else', () => {
    const none = { sets: [], current: null, waiting: [] };
    expect(runUnitPlan(none, read(OTHER), test)).toMatchObject({ details: { ask: ['label'] } });
    expect(runUnitPlan(none, read(OTHER, { label: 'develop' }), test)).toEqual({
      step: 'request',
      kind: 'new_configuration',
      ids: OTHER,
      requested: OTHER,
      wrongSetId: null,
      label: 'develop',
    });
    const waiting = record({ waiting: [newSet(7, OTHER)] });
    expect(runUnitPlan(waiting, read(OTHER), test)).toMatchObject({ details: { ask: ['label'] } });
    expect(runUnitPlan(waiting, read(OTHER, { label: 'final' }), test)).toEqual({
      step: 'join',
      proposalId: 7,
      ids: OTHER,
      label: 'final',
    });
  });

  it('asks what happened when an ID differs', () => {
    expect(runUnitPlan(record(), read(OTHER), test)).toEqual({
      step: 'ask',
      details: {
        ask: ['kind', 'label'],
        sets: [],
        places: ['eepromIndoor'],
        incomplete: false,
        recorded: NOW,
      },
    });
  });

  it('asks again when the record changed since the ID was called wrong', () => {
    const stale = read(OTHER, { kind: 'id_correction', wrongConfigurationId: 1, label: 'final' });
    expect(runUnitPlan(record(), stale, test)).toMatchObject({
      step: 'ask',
      details: { ask: ['kind'], recorded: NOW },
    });
  });

  const partial = ids('SW-4120', 'EE-2241', '', '');
  it('leaves the empty places of a new set and fills those of a correction', () => {
    const isNew = read(partial, { kind: 'new_configuration', label: 'develop' });
    expect(runUnitPlan(record(), isNew, test)).toMatchObject({
      step: 'request',
      kind: 'new_configuration',
      ids: partial,
      requested: partial,
      wrongSetId: null,
    });
    const wrong = read(partial, {
      kind: 'id_correction',
      wrongConfigurationId: 2,
      label: 'develop',
    });
    expect(runUnitPlan(record(), wrong, test)).toMatchObject({
      step: 'request',
      kind: 'id_correction',
      ids: partial,
      requested: OTHER,
      wrongSetId: 2,
    });
  });

  it('joins the request that a correction becomes once its empty places are filled', () => {
    const waiting = record({ waiting: [newSet(7, OTHER)] });
    const wrong = read(partial, { kind: 'id_correction', wrongConfigurationId: 2, label: 'final' });
    expect(runUnitPlan(waiting, wrong, test)).toEqual({
      step: 'join',
      proposalId: 7,
      ids: partial,
      label: 'final',
    });
  });
});

describe('lowerRunLabel', () => {
  it('is Final only when both are', () => {
    expect(lowerRunLabel('final', 'final')).toBe('final');
    expect(lowerRunLabel('final', 'develop')).toBe('develop');
    expect(lowerRunLabel('develop', 'final')).toBe('develop');
  });
});

describe('runUnitState', () => {
  const READ = ids('SW-4120', 'EE-2241', '', 'EE-3310');
  const facts = (more: Partial<RunUnitFacts> = {}): RunUnitFacts => ({
    source: 'at_test',
    ids: READ,
    set: ids('SW-4120', 'EE-2241'),
    corrected: false,
    proposal: null,
    ...more,
  });
  const approved = (values: CatalogIds) => ({ status: 'approved', approved: values }) as const;
  const RIGHT = ids('SW-4120', 'EE-2241');
  const ELSE = ids('SW-4120', 'EE-2216');

  it.each<[RunUnitState, RunUnitFacts | null]>([
    ['not_recorded', null],
    ['unconfirmed', facts({ source: 'copied', set: null, ids: ids('', '', '', '') })],
    ['waiting', facts({ set: null, proposal: { status: 'waiting', approved: null } })],
    ['rejected', facts({ set: null, proposal: { status: 'rejected', approved: null } })],
    ['withdrawn', facts({ set: null, proposal: { status: 'withdrawn', approved: null } })],
    ['corrected_later', facts({ set: ELSE, corrected: true })],
    ['corrected_later', facts({ set: ELSE, corrected: true, proposal: approved(RIGHT) })],
    ['approved_other', facts({ set: ELSE, proposal: approved(ELSE) })],
    ['approved', facts({ proposal: approved(RIGHT) })],
    ['known', facts()],
    // Only a place that was not read changed.
    ['known', facts({ set: { ...RIGHT, swOutdoor: 'SW-9999' }, corrected: true })],
  ])('%s', (state, unit) => {
    expect(runUnitState(unit)).toBe(state);
  });
});

describe('the question Develop or Final after the test date changed', () => {
  const unit = { label: 'final', labelAnswered: false } as const;
  it('is open only before the day, and until it is answered', () => {
    expect(runLabelIsOpen(unit, FINAL, '2026-12-09')).toBe(true);
    expect(runLabelIsOpen(unit, FINAL, '2026-12-10')).toBe(false);
    expect(runLabelIsOpen(unit, FINAL, null)).toBe(false);
    expect(runLabelIsOpen({ ...unit, labelAnswered: true }, FINAL, '2026-12-09')).toBe(false);
    expect(runLabelIsOpen({ ...unit, label: 'develop' }, FINAL, '2026-12-09')).toBe(false);
    expect(runLabelIsOpen(unit, NOW, '2026-12-09')).toBe(false);
  });
});

describe('runUnitCheckReason', () => {
  const plan = { labelQuestion: false, planHasUnits: true };
  it('names what cannot be put right after the plan is completed', () => {
    for (const state of ['unconfirmed', 'waiting', 'rejected', 'withdrawn'] as const)
      expect(runUnitCheckReason(state, plan)).toBe(state);
    for (const state of ['known', 'approved', 'approved_other', 'corrected_later'] as const) {
      expect(runUnitCheckReason(state, plan)).toBeNull();
      expect(runUnitCheckReason(state, { ...plan, labelQuestion: true })).toBe('label');
    }
  });

  it('names a run without a unit only when another run has one', () => {
    expect(runUnitCheckReason('not_recorded', plan)).toBe('not_recorded');
    expect(runUnitCheckReason('not_recorded', { ...plan, planHasUnits: false })).toBeNull();
  });
});

describe('unit schemas', () => {
  const unit = { ...ids('sw-4120 ', '', '', ''), classId: 3 };
  it('takes one ID, or a set without IDs', () => {
    expect(runUnitSchema.parse(unit)).toMatchObject({
      swIndoor: 'SW-4120',
      configurationId: null,
      wrongConfigurationId: null,
    });
    const empty = { ...ids('', '', '', ''), classId: 3 };
    expect(runUnitSchema.safeParse(empty).success).toBe(false);
    expect(runUnitSchema.safeParse({ ...empty, configurationId: 2 }).success).toBe(true);
  });

  it('ties the wrong set to a correction', () => {
    const wrong = { ...unit, wrongConfigurationId: 2 };
    expect(runUnitSchema.safeParse(wrong).success).toBe(false);
    expect(runUnitSchema.safeParse({ ...wrong, kind: 'id_correction' }).success).toBe(true);
    expect(runUnitSchema.safeParse({ ...unit, kind: 'id_correction' }).success).toBe(false);
  });

  it('needs what the person saw to save, and nothing to create a run', () => {
    expect(saveRunUnitSchema.safeParse({ unit }).success).toBe(false);
    expect(saveRunUnitSchema.safeParse({ unit, updatedAt: null }).success).toBe(true);
    const run = { suiteId: 1, code: 'RUN-1' };
    expect(createRunSchema.parse(run)).not.toHaveProperty('unit');
    expect(createRunSchema.parse({ ...run, unit }).unit).toMatchObject({ classId: 3 });
  });
});
