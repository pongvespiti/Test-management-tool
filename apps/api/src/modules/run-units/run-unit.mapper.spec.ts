import { describe, expect, it } from '@jest/globals';
import {
  catalogClassRow,
  catalogReader,
  catalogSetRow,
} from '../../../test/unit/catalog-fixtures.js';
import { runRow } from '../../../test/unit/fixtures.js';
import { stateOfUnit } from '../catalog/catalog-run-state.js';
import { toNoUnitDTO, toRunUnitDTO } from './run-unit.mapper.js';
import type { RunUnitRow } from './run-units.queries.js';

const T0 = new Date('2026-12-20T08:00:00.000Z');
const ZONE = 'Asia/Bangkok';
const LEAD = { id: 4, username: 'lead', displayName: 'Demo Lead' };
const run = runRow({ id: 3, testedDate: new Date('2026-12-15T00:00:00.000Z') });
const set = catalogSetRow(7, {
  swOutdoor: 'SW-7-OD',
  eepromIndoor: 'EE-7',
  eepromOutdoor: 'EE-7-OD',
});
const { swIndoor, swOutdoor, eepromIndoor, eepromOutdoor } = set;

function unitRow(over: Partial<RunUnitRow> = {}): RunUnitRow {
  const { periods: _, runs: __, ...cls } = catalogClassRow(25);
  return {
    runId: 3,
    classId: cls.id,
    configurationId: set.id,
    proposalId: null,
    source: 'recorded',
    copiedFromRunId: null,
    copiedFromRun: null,
    modelCode: 'ACU**X',
    classCode: 'ACU25X',
    swIndoor,
    swOutdoor,
    eepromIndoor,
    eepromOutdoor,
    label: set.label,
    labelRead: set.label,
    labelAnswered: false,
    envEntries: [],
    linkedById: LEAD.id,
    linkedBy: LEAD,
    linkedAt: T0,
    correctedById: null,
    correctedBy: null,
    correctedAt: null,
    createdAt: T0,
    updatedAt: T0,
    class: cls,
    configuration: set,
    proposal: null,
    ...over,
  } as unknown as RunUnitRow;
}
const dto = (over: Partial<RunUnitRow> = {}, planCompleted = false, tested = run) =>
  toRunUnitDTO(unitRow(over), { run: tested, planCompleted }, catalogReader());

/** The unit of the run that a copy was made from. */
const source = (over: object): RunUnitRow['copiedFromRun'] => {
  const { configuration, proposal, ...unit } = unitRow();
  return {
    id: 2,
    code: 'RUN-16',
    unit: { ...unit, configuration, proposal, ...over },
  } as RunUnitRow['copiedFromRun'];
};
const NOTHING_READ = {
  source: 'copied',
  configurationId: null,
  configuration: null,
  label: null,
  labelRead: null,
} as const;
const offerOf = (over: object) => dto({ ...NOTHING_READ, copiedFromRun: source(over) }).offer;

describe('the unit of a run as it is sent', () => {
  it('says that there is none', () => {
    expect(stateOfUnit(null, run, ZONE)).toEqual({ state: 'not_recorded', labelQuestion: false });
    expect(toNoUnitDTO(true, null)).toMatchObject({ planCompleted: true, updatedAt: null });
  });

  it('names the places that were not read', () => {
    const read = dto({ swOutdoor: '' });
    expect(read).toMatchObject({ state: 'known', joined: false, offer: null });
    expect(read.reading).toMatchObject({ notRead: ['swOutdoor'], by: LEAD });
  });

  it('keeps the read IDs and label beside a correction', () => {
    const corrected = dto({
      eepromIndoor: 'EE-WRONG',
      label: 'develop',
      labelRead: 'final',
      correctedBy: LEAD,
      correctedAt: T0,
    });
    expect(corrected).toMatchObject({
      state: 'corrected_later',
      labelCorrected: true,
      reading: { ids: { eepromIndoor: 'EE-WRONG' } },
      correction: { by: LEAD, at: T0.toISOString() },
    });
  });

  it('asks for the label only in an open plan, by the day in the time zone of the reports', () => {
    // Dec 15, 01:00 in Bangkok.
    const finalSet = {
      ...set,
      label: 'final' as const,
      finalisedAt: new Date('2026-12-14T18:00:00Z'),
    };
    const final = { configuration: finalSet, label: 'final', labelRead: 'final' } as const;
    const before = runRow({ testedDate: new Date('2026-12-14T00:00:00.000Z') });
    expect(dto(final).labelQuestion).toBe(false);
    expect(dto(final, false, before).labelQuestion).toBe(true);
    expect(dto({ ...final, labelAnswered: true }, false, before).labelQuestion).toBe(false);
    expect(dto(final, true, before).labelQuestion).toBe(false);
  });

  it('offers a copy what counts for its source now', () => {
    expect(offerOf({})).toMatchObject({ runCode: 'RUN-16', configurationId: set.id });
    const right = { ...set, id: 9, eepromIndoor: 'EE-RIGHT' };
    expect(offerOf({ configuration: right, eepromIndoor: 'EE-WRONG' })).toMatchObject({
      configurationId: 9,
      ids: { eepromIndoor: 'EE-RIGHT' },
    });
    const unlinked = { configuration: null, configurationId: null };
    expect(offerOf({ ...unlinked, proposal: { status: 'waiting' } })).toMatchObject({
      configurationId: null,
      ids: { eepromIndoor },
    });
  });

  it.each([
    ['rejected', { configuration: null, proposal: { status: 'rejected' } }],
    ['withdrawn', { configuration: null, proposal: { status: 'withdrawn' } }],
    ['read again as another class', { classId: 999 }],
    ['itself not confirmed', { source: 'copied' }],
  ])('offers nothing when the source was %s', (_, over) => {
    expect(offerOf(over)).toBeNull();
  });
});
