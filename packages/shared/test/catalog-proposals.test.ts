import { describe, expect, it } from '@jest/globals';
import {
  approveCatalogProposalSchema,
  catalogProposalQuerySchema,
  catalogRights,
  createCatalogProposalSchema,
  fillNotRead,
  listCatalogProposalsQuerySchema,
  placesNotRead,
  proposalEffect,
  proposalIds,
  proposalReadOn,
  proposalStep,
  proposedStart,
  rejectCatalogProposalSchema,
  withdrawCatalogProposalSchema,
  type CatalogIds,
  type CatalogProposalDTO,
  type CatalogProposalPeriodDTO,
  type CatalogRunRefDTO,
  type CatalogSetClassDTO,
  type CatalogSetDTO,
  type CatalogSetLabel,
  type ProjectRole,
  type ProposalEffectInput,
} from '../src';

const ids = (sw: string, eeprom: string, swOut = 'SW-5120', eepromOut = 'EE-3310'): CatalogIds => ({
  swIndoor: sw,
  swOutdoor: swOut,
  eepromIndoor: eeprom,
  eepromOutdoor: eepromOut,
});
const set = (
  id: number,
  values: CatalogIds,
  label: CatalogSetLabel = 'develop',
): CatalogSetDTO => ({
  id,
  ...values,
  label,
});
const OLD = set(1, ids('SW-4119', 'EE-2213'));
const NOW = set(2, ids('SW-4120', 'EE-2214'), 'final');
const OTHER = ids('SW-4120', 'EE-2241');
const PERIODS: CatalogProposalPeriodDTO[] = [
  { id: 12, set: NOW, validFrom: '2026-12-10', validTo: null },
  { id: 11, set: OLD, validFrom: null, validTo: '2026-12-10' },
];
/** A set that a run still has, but no period: a newer set took its place on the same day. */
const LINKED = set(3, ids('SW-4121', 'EE-2299'));
const record = (periods = PERIODS, linkedSets: CatalogSetDTO[] = []) => ({ periods, linkedSets });
const run = (runCode: string, classId: number): CatalogRunRefDTO => ({
  evidenceNo: 'E-9',
  runCode,
  testedOn: null,
  classId,
  classCode: 'ACU50X',
  setId: NOW.id,
  label: 'final',
  planCompleted: false,
  place: null,
});
const cls = (id: number, code: string): CatalogSetClassDTO => ({
  id,
  code,
  size: 50,
  modelId: 1,
  modelCode: 'ACU**X',
  retired: false,
});

describe('IDs that were not read', () => {
  const partial = ids('SW-4120', 'EE-2241', '', '');

  it('names the empty places and fills them from the record, never the others', () => {
    expect(placesNotRead(partial)).toEqual(['swOutdoor', 'eepromOutdoor']);
    expect(fillNotRead(partial, NOW)).toEqual(OTHER);
    expect(fillNotRead(partial, NOW, ['swOutdoor'])).toEqual({ ...OTHER, eepromOutdoor: '' });
  });

  it('keeps them empty in a new set and takes the ID of the chosen wrong set in a correction', () => {
    const sent = { ids: OTHER, notRead: placesNotRead(partial) };
    const elsewhere = set(9, ids('SW-1', 'EE-1', 'SW-2', 'EE-2'));
    expect(proposalIds(sent, 'new_configuration', NOW)).toEqual(partial);
    expect(proposalIds(sent, 'id_correction', NOW)).toEqual(OTHER);
    expect(proposalIds(sent, 'id_correction', elsewhere)).toEqual(
      ids('SW-4120', 'EE-2241', 'SW-2', 'EE-2'),
    );
    expect(proposalIds(sent, 'id_correction', null)).toEqual(partial);
  });
});

describe('proposedStart', () => {
  const days = { sentOn: '2026-12-20', today: '2026-12-22' };
  it.each([
    ['the day of the test', '2026-12-10', '2026-12-10'],
    ['a test of today', '2026-12-22', '2026-12-22'],
    ['no test date', null, '2026-12-20'],
    ['a test date in the future', '2026-12-23', '2026-12-20'],
  ])('%s', (_, testedOn, start) => {
    expect(proposedStart(testedOn, days)).toBe(start);
  });
});

describe('proposalReadOn', () => {
  const evidence = { testedOn: '2026-12-09' } as CatalogProposalDTO['evidence'];
  const runs = [{ ...run('RUN-6', 1), testedOn: '2026-12-12' }];

  it('is the test date of the run behind the request', () => {
    expect(proposalReadOn({ evidence, runs, runLeftAt: null })).toBe('2026-12-09');
    expect(proposalReadOn({ evidence, runs: [], runLeftAt: '2026-12-13' })).toBe('2026-12-09');
  });

  it('is that of the runs left when that run was read again', () => {
    expect(proposalReadOn({ evidence, runs, runLeftAt: '2026-12-13' })).toBe('2026-12-12');
  });
});

describe('proposalStep', () => {
  const isNew = (values: CatalogIds) =>
    proposalStep(record(), { kind: 'new_configuration', ids: values, wrongSetId: null });
  const correct = (values: CatalogIds, wrongSetId: number, periods = PERIODS) =>
    proposalStep(record(periods), { kind: 'id_correction', ids: values, wrongSetId });

  it('records a new set, unless the class uses or used it', () => {
    expect(isNew(OTHER)).toEqual({ step: 'record' });
    expect(isNew(NOW)).toEqual({ step: 'nothing', set: NOW });
    expect(isNew(OLD)).toEqual({ step: 'nothing', set: OLD });
  });

  it('corrects also to the IDs of a previous set', () => {
    expect(correct(OTHER, NOW.id)).toEqual({ step: 'correct', wrong: NOW });
    expect(correct(OLD, NOW.id)).toEqual({ step: 'correct', wrong: NOW });
  });

  it('changes nothing for the recorded IDs, or when the wrong set was put right meanwhile', () => {
    expect(correct(NOW, NOW.id)).toEqual({ step: 'nothing', set: NOW });
    expect(correct(NOW, 77)).toEqual({ step: 'nothing', set: NOW });
  });

  it('refuses a correction of a class without a set, or of a set it does not use', () => {
    expect(correct(OTHER, 77)).toEqual({ step: 'refused', problem: 'wrong_set_gone' });
    expect(correct(OTHER, NOW.id, [])).toEqual({ step: 'refused', problem: 'no_set' });
  });
});

describe('proposalStep with a set that only a run has', () => {
  const step = (choice: Parameters<typeof proposalStep>[1], periods = PERIODS) =>
    proposalStep(record(periods, [LINKED]), choice);

  it('counts it as used', () => {
    const isNew = { kind: 'new_configuration', wrongSetId: null } as const;
    expect(step({ ...isNew, ids: LINKED })).toEqual({ step: 'nothing', set: LINKED });
    expect(step({ ...isNew, ids: LINKED }, [])).toEqual({ step: 'nothing', set: LINKED });
  });

  it('corrects it, also when the class has no period', () => {
    const choice = { kind: 'id_correction', ids: OTHER, wrongSetId: LINKED.id } as const;
    expect(step(choice)).toEqual({ step: 'correct', wrong: LINKED });
    expect(step(choice, [])).toEqual({ step: 'correct', wrong: LINKED });
  });
});

describe('proposalEffect', () => {
  const effect = (more: Partial<ProposalEffectInput>, periods = PERIODS) =>
    proposalEffect(record(periods), {
      kind: 'new_configuration',
      ids: OTHER,
      wrongSetId: null,
      label: 'develop',
      validFrom: '2026-12-18',
      existingSet: null,
      otherClasses: [],
      classIds: [],
      wrongSetRuns: [],
      testedOn: '2026-12-18',
      ...more,
    });

  it('starts a new set and makes the recorded one the previous', () => {
    expect(effect({})).toEqual({
      step: 'record',
      validFrom: '2026-12-18',
      validTo: null,
      shortened: null,
      startProblem: null,
      previous: NOW,
      replaced: null,
      readBefore: null,
      label: 'develop',
      labelStays: false,
    });
    expect(effect({}, [])).toMatchObject({ previous: null, replaced: null, readBefore: null });
  });

  it('replaces the set that has the same start', () => {
    expect(effect({ validFrom: '2026-12-10' })).toMatchObject({ previous: null, replaced: NOW });
    const unknown = [{ ...PERIODS[0]!, validFrom: null }];
    expect(effect({ validFrom: null }, unknown)).toMatchObject({ replaced: NOW });
  });

  it('says that the unit was read before the recorded set started', () => {
    expect(effect({ testedOn: '2026-12-09' })).toMatchObject({ readBefore: '2026-12-10' });
    expect(effect({ testedOn: '2026-12-10' })).toMatchObject({ readBefore: null });
    expect(effect({ testedOn: null })).toMatchObject({ readBefore: null });
  });

  it('saves a set read before the current one started as an earlier set', () => {
    const early = { validFrom: '2026-12-05', testedOn: '2026-12-05' };
    expect(effect(early)).toMatchObject({
      validTo: '2026-12-10',
      shortened: OLD,
      startProblem: null,
      previous: null,
      replaced: null,
      readBefore: '2026-12-10',
    });
  });

  it('refuses such a start when the unit was not read then', () => {
    const problem = { problem: 'not_read_then', currentStart: '2026-12-10' };
    expect(effect({ validFrom: '2026-12-05' })).toMatchObject({
      validTo: null,
      previous: null,
      startProblem: problem,
    });
    expect(effect({ validFrom: '2026-12-05', testedOn: null })).toMatchObject({
      startProblem: problem,
    });
  });

  it('keeps the label of a set that exists', () => {
    const existingSet = set(5, OTHER, 'develop');
    expect(effect({ label: 'final', existingSet })).toMatchObject({
      label: 'develop',
      labelStays: true,
    });
    expect(effect({ label: 'final' })).toMatchObject({ label: 'final', labelStays: false });
    expect(effect({ ids: NOW })).toEqual({
      step: 'nothing',
      set: NOW,
      label: 'final',
      labelStays: true,
    });
  });

  it('names the classes that are corrected too and those that keep the wrong ID', () => {
    const otherClasses = [cls(3, 'ACU50X'), cls(4, 'ACK50D')];
    const correction = { kind: 'id_correction', wrongSetId: NOW.id, otherClasses } as const;
    expect(effect({ ...correction, classIds: [4] })).toEqual({
      step: 'correct',
      wrong: NOW,
      corrected: [otherClasses[1]],
      kept: [otherClasses[0]],
      movedRuns: [],
      keptRuns: [],
      label: 'final',
      labelStays: true,
    });
    const wrongSetRuns = [run('RUN-5', 1), run('RUN-6', 4), run('RUN-7', 5)];
    const both = { otherClasses: [cls(4, 'ACU60X'), cls(5, 'ACU70X')], classIds: [5] };
    expect(effect({ ...correction, ...both, wrongSetRuns })).toMatchObject({
      movedRuns: [{ runCode: 'RUN-5' }, { runCode: 'RUN-7' }],
      keptRuns: [{ runCode: 'RUN-6' }],
    });
    const existingSet = set(5, OTHER, 'develop');
    expect(effect({ ...correction, existingSet })).toMatchObject({ label: 'develop' });
    expect(effect({ ...correction, wrongSetId: 77 })).toEqual({
      step: 'refused',
      problem: 'wrong_set_gone',
    });
  });
});

describe('the right to propose', () => {
  const rights = (roles: ProjectRole[], more = {}) =>
    catalogRights({ isAdmin: false, isTechnician: false, isServerTeam: false, roles, ...more });

  it.each([
    [['lead'], true],
    [['manager'], true],
    [['tester'], true],
    [['viewer', 'tester'], true],
    [['developer'], false],
    [['viewer'], false],
    [[], false],
  ] as [ProjectRole[], boolean][])('%j: %s', (roles, propose) => {
    expect(rights(roles).propose).toBe(propose);
  });

  it('is that of an admin, never that of a technician or of the server team alone', () => {
    expect(rights([], { isAdmin: true }).propose).toBe(true);
    expect(rights([], { isServerTeam: true }).propose).toBe(false);
    expect(rights(['tester'], { isTechnician: true })).toEqual({
      read: false,
      edit: false,
      editServerFeatures: false,
      propose: false,
    });
  });
});

describe('request schemas', () => {
  const sent = {
    ...OTHER,
    classId: 3,
    kind: 'id_correction',
    wrongConfigurationId: 2,
    label: 'final',
    runId: 9,
    note: ' Two digits were swapped. ',
    currentPeriodId: 12,
  };
  const approval = { ...sent, updatedAt: '2026-12-20T03:12:00.000Z', note: '' };
  const accepts = (schema: { safeParse(v: unknown): { success: boolean } }, v: unknown) =>
    schema.safeParse(v).success;

  it('takes a request with a run and a note, and IDs in their stored form', () => {
    const parsed = createCatalogProposalSchema.parse({ ...sent, eepromIndoor: ' ee-2241 ' });
    expect(parsed).toMatchObject({ eepromIndoor: 'EE-2241', note: 'Two digits were swapped.' });
    expect(accepts(createCatalogProposalSchema, { ...sent, note: ' ' })).toBe(false);
    expect(accepts(createCatalogProposalSchema, { ...sent, runId: undefined })).toBe(false);
    expect(accepts(createCatalogProposalSchema, { ...sent, ...ids('', '', '', '') })).toBe(false);
  });

  it('ties the wrong set to a correction', () => {
    const isNew = { ...sent, kind: 'new_configuration' };
    expect(accepts(createCatalogProposalSchema, isNew)).toBe(false);
    expect(accepts(createCatalogProposalSchema, { ...isNew, wrongConfigurationId: null })).toBe(
      true,
    );
    expect(accepts(createCatalogProposalSchema, { ...sent, wrongConfigurationId: null })).toBe(
      false,
    );
  });

  it('wants the start of a new set and other classes only for a correction', () => {
    expect(approveCatalogProposalSchema.parse(approval)).toMatchObject({ classIds: [] });
    expect(approveCatalogProposalSchema.parse(approval).note).toBeUndefined();
    const isNew = { ...approval, kind: 'new_configuration', wrongConfigurationId: null };
    expect(accepts(approveCatalogProposalSchema, isNew)).toBe(false);
    expect(accepts(approveCatalogProposalSchema, { ...isNew, validFrom: null })).toBe(true);
    expect(accepts(approveCatalogProposalSchema, { ...isNew, validFrom: '2999-01-01' })).toBe(
      false,
    );
    expect(
      accepts(approveCatalogProposalSchema, { ...isNew, validFrom: null, classIds: [4] }),
    ).toBe(false);
  });

  it('wants a reason to reject, not to withdraw', () => {
    const { updatedAt } = approval;
    expect(accepts(rejectCatalogProposalSchema, { updatedAt, note: ' ' })).toBe(false);
    expect(accepts(rejectCatalogProposalSchema, { updatedAt, note: 'No' })).toBe(true);
    expect(withdrawCatalogProposalSchema.parse({ note: '' })).toEqual({ note: undefined });
    expect(withdrawCatalogProposalSchema.parse({ note: '  ' })).toEqual({ note: undefined });
    expect(accepts(withdrawCatalogProposalSchema, {})).toBe(true);
  });

  it('reads the list query and all four IDs or none', () => {
    expect(listCatalogProposalsQuerySchema.parse({ mine: 'true', page: '2' })).toMatchObject({
      mine: true,
      page: 2,
    });
    expect(accepts(listCatalogProposalsQuerySchema, { status: 'approved' })).toBe(false);
    expect(accepts(catalogProposalQuerySchema, {})).toBe(true);
    expect(accepts(catalogProposalQuerySchema, OTHER)).toBe(true);
    expect(accepts(catalogProposalQuerySchema, { swIndoor: 'SW-1' })).toBe(false);
  });
});
