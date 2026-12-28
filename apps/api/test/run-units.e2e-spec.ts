/** The unit of a run: matching what was read, Develop or Final, the environment, and its states. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import type { CatalogIds, RunUnitCheckDTO, RunUnitDTO } from '@tmt/shared';
import { catalogSnapshot, details, expectRefused } from './catalog-helpers.js';
import { ids, PROPOSALS } from './catalog-proposal-helpers.js';
import type { ServerClass } from './catalog-server-helpers.js';
import { errorCode, expectBody } from './helpers.js';
import { NOT_READ, setupRunUnits, type RunUnits } from './run-unit-helpers.js';

const OLD = ids('SW-1', 'EE-1');
const NOW = ids('SW-2', 'EE-1');
const OTHER = ids('SW-2', 'EE-9');
const FINAL_DAY = '2026-12-10';

let c: RunUnits;
let c25: ServerClass;
let c35: ServerClass;
let serial = 0;
const code = () => `U-${++serial}`;

beforeAll(async () => {
  c = await setupRunUnits();
});
afterAll(() => c.t.close());
beforeEach(async () => {
  await c.reset();
  [c25, c35] = (await c.addClasses('ACU**X', [25, 35])).classes as [ServerClass, ServerClass];
  await c.record(c25, OLD);
  await c.record(c25, NOW, { validFrom: '2026-12-01' });
});

const setId = async (cls: ServerClass) => (await c.cls(cls)).currentSet!.id;
const waiting = () => c.t.prisma.db.catalogProposal.count({ where: { status: 'waiting' } });
/** The current set of the class is Final since that day. */
const makeFinal = async (cls: ServerClass) => {
  const id = await setId(cls);
  await c.t.prisma.db.catalogConfiguration.update({
    where: { id },
    data: { label: 'final', finalisedAt: new Date(`${FINAL_DAY}T03:00:00Z`) },
  });
  return id;
};

describe('a run without a unit', () => {
  it('says so, and offers what its environment names', async () => {
    const plain = await c.makeRun(code(), { environment: { Phone: 'Phone A', 'SW ID': '' } });
    expect(await c.unit(plain)).toEqual({
      state: 'not_recorded',
      planCompleted: false,
      updatedAt: null,
      class: null,
      reading: null,
      set: null,
      label: null,
      labelQuestion: false,
      finalSince: false,
      labelCorrected: false,
      correction: null,
      proposal: null,
      joined: false,
      offer: null,
      differences: [],
      envEntries: [],
      fromEnvironment: null,
    } satisfies RunUnitDTO);
    const named = await c.makeRun(code(), {
      environment: { 'Unit model': 'acu25x', 'SW ID': 'sw-2', EEPROM: 'EE-1' },
    });
    expect((await c.unit(named)).fromEnvironment).toEqual({
      classCode: 'acu25x',
      class: expect.objectContaining({ id: c25.id, code: 'ACU25X' }),
      ids: { ...NOT_READ, swIndoor: 'SW-2', eepromIndoor: 'EE-1' },
    });
    const unknown = await c.makeRun(code(), { environment: { 'Unit model': 'ACU99X' } });
    expect((await c.unit(unknown)).fromEnvironment).toMatchObject({
      classCode: 'ACU99X',
      class: null,
    });
  });
});

describe('matching a reading', () => {
  it('links the current set and a previous one at once, without a request', async () => {
    const run = await c.makeRun(code());
    const unit = await c.read(run, c25, NOW);
    expect(unit).toMatchObject({
      state: 'known',
      class: { id: c25.id, code: 'ACU25X' },
      reading: {
        modelCode: 'ACU**X',
        classCode: 'ACU25X',
        ids: NOW,
        notRead: [],
        label: 'develop',
        labelAnswered: false,
        by: { username: 'tester' },
      },
      set: { id: await setId(c25), label: 'develop' },
      label: 'develop',
      proposal: null,
    });
    expect(await c.read(run, c25, OLD)).toMatchObject({ state: 'known', set: OLD });
    expect(await waiting()).toBe(0);
  });

  it('takes the IDs of a set that is chosen without typing', async () => {
    const run = await c.makeRun(code());
    const configurationId = await setId(c25);
    const unit = await c.read(run, c25, NOT_READ, { configurationId });
    expect(unit).toMatchObject({ state: 'known', reading: { ids: NOW } });
  });

  it('asks which set fits when an ID was not read, and keeps the empty place', async () => {
    const run = await c.makeRun(code());
    const partial = { ...NOW, swIndoor: '' };
    const res = await expectRefused(
      c.t,
      () => c.put(run, { ...partial, classId: c25.id }),
      422,
      'RUN_UNIT_ANSWER_REQUIRED',
    );
    expect(details(res)).toEqual({
      ask: ['set'],
      sets: [expect.objectContaining(NOW), expect.objectContaining(OLD)],
      places: ['swIndoor'],
      incomplete: false,
      recorded: null,
    });
    const configurationId = await setId(c25);
    const unit = await c.read(run, c25, partial, { configurationId });
    expect(unit).toMatchObject({
      state: 'known',
      set: NOW,
      reading: { ids: partial, notRead: ['swIndoor'] },
      differences: [],
    });
  });

  it('refuses a chosen set with another ID, or of another class', async () => {
    const run = await c.makeRun(code());
    await c.record(c35, OTHER);
    const wrong = { ...OTHER, classId: c25.id, configurationId: await setId(c25) };
    await expectRefused(c.t, () => c.put(run, wrong), 422, 'RUN_UNIT_SET_DIFFERS');
    const foreign = { ...NOT_READ, classId: c25.id, configurationId: await setId(c35) };
    await expectRefused(c.t, () => c.put(run, foreign), 422, 'RUN_UNIT_SET_DIFFERS');
  });

  it('asks what happened for other IDs, also when only another class has them', async () => {
    const run = await c.makeRun(code());
    await c.record(c35, OTHER);
    const res = await expectRefused(
      c.t,
      () => c.put(run, { ...OTHER, classId: c25.id }),
      422,
      'RUN_UNIT_ANSWER_REQUIRED',
    );
    expect(details(res)).toEqual({
      ask: ['kind', 'label'],
      sets: [],
      places: ['eepromIndoor'],
      incomplete: false,
      recorded: expect.objectContaining({ id: await setId(c25), ...NOW }),
    });
  });

  it('calls the record incomplete when it only lacks an ID', async () => {
    await c.record(c35, { ...NOW, eepromOutdoor: '' });
    const run = await c.makeRun(code());
    const res = await c.put(run, { ...NOW, classId: c35.id });
    expect(details(res)).toMatchObject({
      ask: ['kind', 'label'],
      places: ['eepromOutdoor'],
      incomplete: true,
    });
  });

  it.each(['new_configuration', 'id_correction'] as const)(
    'sends one request for a %s and leaves the record as it is',
    async (kind) => {
      const run = await c.makeRun(code());
      const partial = { ...OTHER, swOutdoor: '' };
      const recordedId = await setId(c25);
      const before = await catalogSnapshot(c.t);
      const unit = await c.read(run, c25, partial, {
        kind,
        label: 'final',
        note: 'Read twice.',
        ...(kind === 'id_correction' && { wrongConfigurationId: recordedId }),
      });
      expect(unit).toMatchObject({
        state: 'waiting',
        set: null,
        label: null,
        joined: false,
        reading: { ids: partial, notRead: ['swOutdoor'], label: 'final', labelAnswered: true },
        proposal: {
          kind,
          origin: 'run',
          status: 'waiting',
          own: true,
          label: 'final',
          note: 'Read twice.',
          notRead: ['swOutdoor'],
          // A correction never removes a recorded ID.
          ids: { ...OTHER, swOutdoor: kind === 'id_correction' ? 'SW-3301' : '' },
          runs: [{ evidenceNo: `E-${run}`, setId: null, label: null }],
        },
      });
      const after = await catalogSnapshot(c.t);
      expect(after.proposals).toHaveLength(1);
      for (const part of ['classes', 'sets', 'periods'] as const)
        expect(after[part]).toEqual(before[part]);
    },
  );

  it('sends the first set of a class without one, and asks only for the label', async () => {
    const run = await c.makeRun(code());
    const res = await c.put(run, { ...NOW, classId: c35.id });
    expect(details(res)).toMatchObject({ ask: ['label'], recorded: null });
    const unit = await c.read(run, c35, NOW, { label: 'develop' });
    expect(unit).toMatchObject({
      state: 'waiting',
      proposal: { kind: 'new_configuration', recorded: null, validFrom: '2026-12-20' },
    });
  });

  it('asks again when the record changed since the ID was called wrong', async () => {
    const run = await c.makeRun(code());
    const wrongConfigurationId = await setId(c25);
    await c.record(c25, ids('SW-3', 'EE-3'), { validFrom: '2026-12-15' });
    const stale = { kind: 'id_correction', wrongConfigurationId, label: 'develop' };
    const res = await c.put(run, { ...OTHER, classId: c25.id, ...stale });
    expect([res.status, details(res)]).toEqual([
      422,
      expect.objectContaining({
        ask: ['kind'],
        recorded: expect.objectContaining({ swIndoor: 'SW-3' }),
      }),
    ]);
  });

  it('links and ignores the answer when the IDs became known meanwhile', async () => {
    const run = await c.makeRun(code());
    const answers = { kind: 'new_configuration', label: 'develop' } as const;
    await c.record(c25, OTHER, { validFrom: '2026-12-15' });
    expect(await c.read(run, c25, OTHER, answers)).toMatchObject({ state: 'known', set: OTHER });
    expect(await waiting()).toBe(0);
  });

  it('refuses a body without an ID, or a stale one', async () => {
    const run = await c.makeRun(code());
    const none = await c.put(run, { ...NOT_READ, classId: c25.id });
    expect([none.status, errorCode(none)]).toEqual([400, 'VALIDATION_ERROR']);
    const gone = await c.put(run, { ...NOW, classId: 2_000_000_000 });
    expect([gone.status, errorCode(gone)]).toEqual([404, 'CATALOG_CLASS_NOT_FOUND']);
    await c.read(run, c25, NOW);
    const url = await c.unitUrl(run);
    const late = await c.as.tester.put(url, { unit: { ...OLD, classId: c25.id }, updatedAt: null });
    expect([late.status, errorCode(late)]).toEqual([409, 'RUN_UNIT_CHANGED']);
    expect(details(late)).toEqual({ unit: await c.unit(run) });
    const lateDelete = await c.as.tester.delete(`${url}?updatedAt=2026-01-01T00:00:00.000Z`);
    expect(errorCode(lateDelete)).toBe('RUN_UNIT_CHANGED');
    expect(await c.unit(run)).toMatchObject({ set: NOW });
  });
});

describe('creating a run with its unit', () => {
  it('saves run, unit, environment and request together', async () => {
    const answers = { kind: 'new_configuration', label: 'develop' };
    const environment = { 'Unit model': '', 'SW ID': '', EEPROM: 'EE-9', Phone: 'Phone A' };
    const run = await c.makeRun(code(), {
      environment,
      unit: { ...OTHER, classId: c25.id, ...answers },
    });
    expect(await c.unit(run)).toMatchObject({ state: 'waiting', proposal: { origin: 'run' } });
    expect(await c.environment(run)).toEqual([
      { label: 'Unit model', value: 'ACU25X' },
      { label: 'SW ID', value: 'SW-2' },
      { label: 'EEPROM', value: 'EE-9' },
      { label: 'Phone', value: 'Phone A' },
    ]);
    const { notification } = c.t.prisma.db;
    expect(await notification.count({ where: { kind: 'catalog_proposal' } })).toBeGreaterThan(0);
  });

  it('makes no run when the unit is refused', async () => {
    const refused = code();
    const unit = { ...OTHER, classId: c25.id };
    const res = await c.createRun(refused, { unit });
    expect([res.status, errorCode(res)]).toEqual([422, 'RUN_UNIT_ANSWER_REQUIRED']);
    expect(await c.t.prisma.db.testRun.count({ where: { code: refused } })).toBe(0);
    const taken = await c.makeRun(code());
    const { code: same } = await c.t.prisma.db.testRun.findUniqueOrThrow({ where: { id: taken } });
    const answers = { kind: 'new_configuration', label: 'develop' };
    const twice = await c.createRun(same, { unit: { ...unit, ...answers } });
    expect(errorCode(twice)).toBe('RUN_CODE_TAKEN');
    expect(await waiting()).toBe(0);
  });
});

describe('Develop or Final', () => {
  it('is Final for a Final set, and asks when it was tested before that day', async () => {
    await makeFinal(c25);
    const later = await c.makeRun(code(), { testedDate: FINAL_DAY });
    expect(await c.read(later, c25, NOW)).toMatchObject({
      label: 'final',
      labelQuestion: false,
      reading: { labelAnswered: false },
    });
    const early = await c.makeRun(code(), { testedDate: '2026-12-09' });
    const res = await c.put(early, { ...NOW, classId: c25.id });
    expect([res.status, details(res)]).toEqual([422, expect.objectContaining({ ask: ['label'] })]);
    expect(await c.read(early, c25, NOW, { label: 'develop' })).toMatchObject({
      label: 'develop',
      finalSince: true,
      labelQuestion: false,
      reading: { label: 'develop', labelAnswered: true },
    });
  });

  it('asks in a run that has a result already', async () => {
    await makeFinal(c25);
    const run = await c.makeRun(code());
    await c.addResult(run);
    const res = await c.put(run, { ...NOW, classId: c25.id });
    expect(details(res)).toMatchObject({ ask: ['label'] });
    expect(await c.read(run, c25, NOW, { label: 'final' })).toMatchObject({ label: 'final' });
  });

  it('asks once after the test date was moved before that day', async () => {
    await makeFinal(c25);
    const run = await c.makeRun(code());
    await c.read(run, c25, NOW);
    await c.setTestDate(run, '2026-12-09');
    expect(await c.unit(run)).toMatchObject({ labelQuestion: true, label: 'final' });
    expect(errorCode(await c.put(run, { ...NOW, classId: c25.id }))).toBe(
      'RUN_UNIT_ANSWER_REQUIRED',
    );
    expect(await c.read(run, c25, NOW, { label: 'develop' })).toMatchObject({
      state: 'known',
      labelQuestion: false,
      label: 'develop',
      reading: { label: 'develop', labelAnswered: true },
    });
    await c.setTestDate(run, '2026-12-08');
    expect(await c.unit(run)).toMatchObject({ labelQuestion: false });
  });

  it('keeps the approval when only the label is answered', async () => {
    const run = await c.makeRun(code());
    const sent = await c.read(run, c25, OTHER, { kind: 'new_configuration', label: 'final' });
    await c.approve(sent.proposal!.id, { label: 'final' });
    expect(await c.unit(run)).toMatchObject({ state: 'approved', label: 'final' });
    expect(await c.read(run, c25, OTHER, { label: 'develop' })).toMatchObject({
      state: 'approved',
      label: 'develop',
      proposal: { id: sent.proposal!.id, status: 'approved' },
    });
  });

  it('keeps the approval when its set is chosen from the list and saved unchanged', async () => {
    const run = await c.makeRun(code());
    const sent = await c.read(run, c25, OTHER, { kind: 'new_configuration', label: 'final' });
    await c.approve(sent.proposal!.id, { label: 'final' });
    const approved = await c.unit(run);
    const again = await c.read(run, c25, NOT_READ, { configurationId: approved.set!.id });
    expect(again).toMatchObject({
      state: 'approved',
      label: 'final',
      proposal: { id: sent.proposal!.id },
      reading: { ids: OTHER, at: approved.reading!.at },
    });
  });

  it('answers an editor opened before Back to Develop with 409, also of a Develop run', async () => {
    const id = await makeFinal(c25);
    const run = await c.makeRun(code());
    const seen = await c.read(run, c25, NOW, { label: 'develop' });
    const set = await c.as.lead.get(`/catalog/configurations/${id}`);
    const { updatedAt } = expectBody<{ updatedAt: string }>(set, 200);
    const reopen = { reason: 'Not ready.', updatedAt };
    expectBody(await c.as.lead.post(`/catalog/configurations/${id}/back-to-develop`, reopen), 200);
    const late = await c.as.tester.put(await c.unitUrl(run), {
      unit: { ...NOW, classId: c25.id },
      updatedAt: seen.updatedAt,
    });
    expect(errorCode(late)).toBe('RUN_UNIT_CHANGED');
  });

  it('Back to Develop makes its Final runs Develop; Change to Final changes no run', async () => {
    const id = await makeFinal(c25);
    const run = await c.makeRun(code());
    const seen = await c.read(run, c25, NOW);
    const updatedAt = async () => {
      const set = await c.as.lead.get(`/catalog/configurations/${id}`);
      return expectBody<{ updatedAt: string }>(set, 200).updatedAt;
    };
    const reopen = { reason: 'Not ready.', updatedAt: await updatedAt() };
    const reopened = await c.as.lead.post(`/catalog/configurations/${id}/back-to-develop`, reopen);
    expect(expectBody(reopened, 200).runs).toMatchObject([
      { evidenceNo: `E-${run}`, label: 'develop' },
    ]);
    expect(await c.unit(run)).toMatchObject({
      label: 'develop',
      labelCorrected: true,
      reading: { label: 'final' },
    });
    const late = await c.as.tester.put(await c.unitUrl(run), {
      unit: { ...NOW, classId: c25.id },
      updatedAt: seen.updatedAt,
    });
    expect(errorCode(late)).toBe('RUN_UNIT_CHANGED');
    const final = { points: [], nothingChanged: true, classIds: [c25.id] };
    expectBody(
      await c.as.lead.post(`/catalog/configurations/${id}/finalise`, {
        ...final,
        updatedAt: await updatedAt(),
      }),
      200,
    );
    expect(await c.unit(run)).toMatchObject({ label: 'develop', finalSince: true });
  });
});

describe('the environment', () => {
  const rows = { 'Unit model': '', 'SW ID': '', 'SW OD': 'SW-TYPED', 'FW version': '', Phone: 'A' };
  const values = async (run: number) => (await c.environment(run)).map((e) => e.value);

  it('is filled where it is empty, and what TMT filled is replaced and emptied again', async () => {
    const run = await c.makeRun(code(), { environment: rows });
    const unit = await c.read(run, c25, NOW);
    expect(await values(run)).toEqual(['ACU25X', 'SW-2', 'SW-TYPED', '', 'A']);
    expect(unit.differences).toEqual([
      { label: 'SW OD', place: 'swOutdoor', environment: 'SW-TYPED', read: 'SW-3301' },
    ]);
    await c.read(run, c25, OLD);
    expect(await values(run)).toEqual(['ACU25X', 'SW-1', 'SW-TYPED', '', 'A']);
    const configurationId = (await c.unit(run)).set!.id;
    await c.read(run, c25, { ...OLD, swIndoor: '' }, { configurationId });
    expect(await values(run)).toEqual(['ACU25X', '', 'SW-TYPED', '', 'A']);
    expect(await c.remove(run)).toMatchObject({ state: 'not_recorded', updatedAt: null });
    expect(await values(run)).toEqual(['', '', 'SW-TYPED', '', 'A']);
  });

  it('keeps what a person typed, also when it is the same', async () => {
    const run = await c.makeRun(code(), { environment: { ...rows, 'SW ID': 'sw-2' } });
    await c.read(run, c25, NOW);
    expect(await values(run)).toEqual(['ACU25X', 'sw-2', 'SW-TYPED', '', 'A']);
    await c.remove(run);
    expect(await values(run)).toEqual(['', 'sw-2', 'SW-TYPED', '', 'A']);
  });

  it.each(['SW-9', 'sw-2'])('keeps %s typed in a second row with the same label', async (typed) => {
    const run = await c.makeRun(code());
    const environment = [
      { label: 'SW ID', value: '' },
      { label: 'SW ID', value: typed },
    ];
    await c.t.prisma.db.testRun.update({ where: { id: run }, data: { environment } });
    await c.read(run, c25, NOW);
    expect(await values(run)).toEqual(['SW-2', typed]);
    await c.remove(run);
    expect(await values(run)).toEqual(['', typed]);
  });

  it('clears signatures only when a row changed', async () => {
    const { db } = c.t.prisma;
    const plan = await c.addPlan();
    const sign = () =>
      db.reportReview.upsert({
        where: { planId_topicKey: { planId: plan.id, topicKey: '@plan' } },
        create: {
          projectId: c.projectId,
          planId: plan.id,
          topic: '@plan',
          topicKey: '@plan',
          status: 'submitted',
          madeById: c.userId.lead,
          madeAt: new Date(),
        },
        update: { status: 'submitted', madeById: c.userId.lead, madeAt: new Date() },
      });
    const status = async () =>
      (await db.reportReview.findFirstOrThrow({ where: { planId: plan.id } })).status;
    const plain = await c.makeRun(code(), { plan, environment: { Phone: 'A' } });
    const empty = await c.makeRun(code(), { plan, environment: { 'SW ID': '' } });
    await sign();
    const before = await db.testRun.findUniqueOrThrow({ where: { id: plain } });
    await c.read(plain, c25, NOW);
    await c.remove(plain);
    expect(await status()).toBe('submitted');
    expect(await db.testRun.findUniqueOrThrow({ where: { id: plain } })).toEqual(before);
    await c.read(empty, c25, NOW);
    expect(await status()).toBe('draft');
  });

  it('takes the spelling of the device library and does not follow a rename', async () => {
    const run = await c.makeRun(code(), { environment: { 'Unit model': '' } });
    const url = `/projects/${c.projectId}/device-library`;
    const now = expectBody<{ revision?: number }>(await c.as.lead.get(url), 200);
    const library = {
      revision: now.revision ?? 0,
      types: [{ id: 'unit', label: 'Unit model', order: 1 }],
      items: [{ id: 'm1', typeId: 'unit', value: 'acu25x', order: 1 }],
    };
    const saved = await c.as.lead.put(url, library);
    if (saved.status !== 200) throw new Error(saved.text);
    await c.read(run, c25, NOW);
    expect(await values(run)).toEqual(['acu25x']);
    const rename = { kind: 'value', list: 'Unit model', from: 'acu25x', to: 'Unit of class 25' };
    expectBody(await c.as.lead.post(`${url}/rename`, rename), 200);
    expect(await values(run)).toEqual(['Unit of class 25']);
    expect(await c.unit(run)).toMatchObject({
      state: 'known',
      reading: { classCode: 'ACU25X' },
      differences: [{ environment: 'Unit of class 25', read: 'ACU25X' }],
    });
  });
});

describe('a retired class', () => {
  const retire = async (cls: ServerClass) => {
    const { updatedAt } = await c.cls(cls);
    expectBody(await c.as.lead.post(`/catalog/classes/${cls.id}/retire`, { updatedAt }), 200);
  };
  it('cannot be chosen; a run that has it takes only its known sets', async () => {
    const run = await c.makeRun(code());
    const fresh = await c.makeRun(code());
    await c.read(run, c25, NOW);
    await retire(c25);
    const refuse = (runId: number, wanted: CatalogIds, more = {}) =>
      expectRefused(
        c.t,
        () => c.put(runId, { ...wanted, classId: c25.id, ...more }),
        422,
        'CATALOG_CLASS_RETIRED',
      );
    await refuse(fresh, NOW);
    await refuse(run, OTHER);
    await refuse(run, OTHER, { kind: 'new_configuration', label: 'develop' });
    expect(await c.read(run, c25, OLD)).toMatchObject({ state: 'known', class: { retired: true } });
  });
});

describe('a completed plan', () => {
  it('refuses every change and still shows the unit', async () => {
    const plan = await c.addPlan();
    const run = await c.makeRun(code(), { plan });
    await c.read(run, c25, NOW);
    await c.complete(plan);
    const unit = await c.unit(run);
    expect(unit).toMatchObject({ state: 'known', planCompleted: true });
    const body = { unit: { ...OLD, classId: c25.id }, updatedAt: unit.updatedAt };
    const url = await c.unitUrl(run);
    await expectRefused(c.t, () => c.as.tester.put(url, body), 409, 'PLAN_LOCKED');
    await expectRefused(
      c.t,
      () => c.as.tester.delete(`${url}?updatedAt=${unit.updatedAt}`),
      409,
      'PLAN_LOCKED',
    );
  });
});

describe('the check before a plan is completed', () => {
  const check = async (planId: number) =>
    expectBody<RunUnitCheckDTO>(
      await c.as.viewer.get(`/projects/${c.projectId}/plans/${planId}/unit-check`),
      200,
    ).runs.map((r) => [r.runId, r.reason]);

  it('names nothing in a plan without units', async () => {
    const plan = await c.addPlan();
    await c.makeRun(code(), { plan });
    expect(await check(plan.id)).toEqual([]);
  });

  it('names each run that cannot be put right afterwards, and does not stop anybody', async () => {
    await makeFinal(c25);
    const plan = await c.addPlan();
    const known = await c.makeRun(code(), { plan });
    const open = await c.makeRun(code(), { plan });
    const none = await c.makeRun(code(), { plan });
    const waits = await c.makeRun(code(), { plan });
    const rejected = await c.makeRun(code(), { plan });
    const withdrawn = await c.makeRun(code(), { plan });
    await c.read(known, c25, NOW);
    await c.read(open, c25, NOW);
    await c.setTestDate(open, '2026-12-01');
    const isNew = { kind: 'new_configuration', label: 'develop' } as const;
    await c.read(waits, c25, ids('SW-W', 'EE-W'), isNew);
    const no = await c.read(rejected, c25, ids('SW-R', 'EE-R'), isNew);
    await c.reject(no.proposal!.id);
    const own = await c.read(withdrawn, c25, ids('SW-X', 'EE-X'), isNew);
    expectBody(await c.as.tester.post(`${PROPOSALS}/${own.proposal!.id}/withdraw`), 200);
    const copy = await c.as.tester.post(`${plan.P}/runs/${known}/duplicate`, { code: code() });
    const { id: copied } = expectBody<{ id: number }>(copy, 201);

    expect((await c.unit(rejected)).state).toBe('rejected');
    expect((await c.unit(withdrawn)).state).toBe('withdrawn');
    expect(await check(plan.id)).toEqual([
      [open, 'label'],
      [none, 'not_recorded'],
      [waits, 'waiting'],
      [rejected, 'rejected'],
      [withdrawn, 'withdrawn'],
      [copied, 'unconfirmed'],
    ]);
    await c.complete(plan);
    expect((await c.unit(open)).labelQuestion).toBe(false);
  });
});
