/**
 * SW/EEPROM sets of the classes: recording and correcting them, what the reads show, races, and
 * the history. Who may do it is checked with the other catalog routes in `catalog.e2e-spec.ts`.
 */
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import {
  latestCalendarDate,
  matchCatalogIds,
  shiftCalendarDate,
  type CatalogClassDTO,
  type CatalogHistoryEntryDTO,
  type CatalogIds,
  type CatalogModelDetailDTO,
  type CatalogModelDTO,
  type CatalogSetDetailDTO,
  type CatalogSetLabel,
} from '@tmt/shared';
import type { Response } from 'supertest';
import { ActivityService } from '../src/modules/activity/activity.service.js';
import {
  catalogSnapshot,
  details,
  expectRefused,
  statuses,
  waitForBlocked,
} from './catalog-helpers.js';
import {
  createProject,
  createTestApp,
  createUser,
  errorCode,
  expectBody,
  login,
  type Client,
  type TestApp,
} from './helpers.js';

const NO_ID = 2_000_000_000;
const FIRST = '2025-03-10';
const SECOND = '2025-05-20';
const THIRD = '2025-07-01';

let t: TestApp;
let lead: Client;
let manager: Client;

beforeAll(async () => {
  t = await createTestApp();
  const leadId = (await createUser(t.prisma, 'lead')).id;
  const managerId = (await createUser(t.prisma, 'manager')).id;
  await createProject(t.prisma, 'CAT', [
    { userId: leadId, role: 'lead' },
    { userId: managerId, role: 'manager' },
  ]);
  lead = await login(t, 'lead');
  manager = await login(t, 'manager');
});
afterAll(() => t.close());

// ---------------------------------------------------------------- helpers

let unique = 0;

/** Four IDs no other test uses. */
function newIds(changes: Partial<CatalogIds> = {}): CatalogIds {
  const n = 4000 + unique++;
  return {
    swIndoor: `SW-${n}`,
    swOutdoor: `SW-${n}-O`,
    eepromIndoor: `EE-${n}`,
    eepromOutdoor: `EE-${n}-O`,
    ...changes,
  };
}

/** A model with a class of each size. */
async function addModel(...sizes: number[]): Promise<CatalogModelDetailDTO> {
  const sizeIds: number[] = [];
  for (const size of sizes) {
    const row = await t.prisma.db.catalogSize.upsert({
      where: { size },
      create: { size },
      update: {},
    });
    sizeIds.push(row.id);
  }
  const body = { markets: ['TH'], marketStatus: 'current', gen: 'G1', sizeIds };
  const code = `ACU${String.fromCharCode(65 + (unique % 26))}${unique++}**X`;
  return expectBody(await lead.post('/catalog/models', { ...body, code }), 201);
}

const addClass = async () => (await addModel(25)).classes[0]!;

const getClass = async ({ id, modelId }: CatalogClassDTO) => {
  const url = `/catalog/models/${modelId}`;
  const model = expectBody<CatalogModelDetailDTO>(await lead.get(url), 200);
  return model.classes.find((c) => c.id === id)!;
};

interface Recording {
  label?: CatalogSetLabel;
  validFrom?: string | null;
  /** Default: what the class has now. */
  currentPeriodId?: number | null;
}

/** Sends a set for the class as `client`. */
async function sendSet(
  cls: CatalogClassDTO,
  ids: CatalogIds,
  { label = 'final', validFrom = null, currentPeriodId }: Recording = {},
  client = lead,
): Promise<Response> {
  const current = (await getClass(cls)).periods.find((p) => p.validTo === null);
  return client.post(`/catalog/classes/${cls.id}/configurations`, {
    ...ids,
    label,
    validFrom,
    currentPeriodId: currentPeriodId === undefined ? (current?.id ?? null) : currentPeriodId,
  });
}

const record = async (cls: CatalogClassDTO, ids: CatalogIds, options?: Recording) =>
  expectBody<CatalogClassDTO>(await sendSet(cls, ids, options), 201);

const setOf = (cls: CatalogClassDTO) => cls.currentSet!.id;

const sendCorrection = (setId: number, body: object, client = lead) =>
  client.post(`/catalog/configurations/${setId}/correct`, { reason: 'Read again', ...body });

const correct = async (setId: number, body: object) =>
  expectBody<CatalogSetDetailDTO>(await sendCorrection(setId, body), 200);

/** The periods of a class, newest first: indoor SW, start, end. */
const periodsOf = async (cls: CatalogClassDTO) =>
  (await getClass(cls)).periods.map((p) => [p.set.swIndoor, p.validFrom, p.validTo]);

const historyOf = async ({ id }: CatalogClassDTO) => {
  const url = `/catalog/history?entityType=class&entityId=${id}`;
  const rows = expectBody<CatalogHistoryEntryDTO[]>(await lead.get(url), 200);
  return rows.filter((r) => r.action === 'recorded' || r.action === 'corrected');
};

const storedSet = (id: number) =>
  t.prisma.db.catalogConfiguration.findUniqueOrThrow({ where: { id } });
const countSets = (ids: CatalogIds) => t.prisma.db.catalogConfiguration.count({ where: ids });

const refused = (write: () => PromiseLike<Response>, status: number, code: string) =>
  expectRefused(t, write, status, code);

type Send = () => PromiseLike<Response>;
type Locker = Parameters<Parameters<TestApp['prisma']['db']['$transaction']>[0]>[0];

/** Sends the requests while `hold` keeps a lock they all need; they get it in this order. */
async function queued(hold: (tx: Locker) => Promise<unknown>, sends: Send[]): Promise<Response[]> {
  const replies: Promise<Response>[] = [];
  await t.prisma.db.$transaction(async (tx) => {
    await hold(tx);
    for (const send of sends) {
      replies.push(Promise.resolve(send()));
      await waitForBlocked(t, replies.length);
    }
  });
  return Promise.all(replies);
}

/** Set writes that overlap in time: all wait for the lock of the sets before the first goes on. */
const together = (...sends: Send[]) =>
  queued((tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_sets'))`, sends);

/** Requests that meet at the row of a model. */
const togetherAt = (modelId: number, ...sends: Send[]) =>
  queued(
    (tx) => tx.$queryRaw`SELECT id FROM catalog_models WHERE id = ${modelId} FOR UPDATE`,
    sends,
  );

// ---------------------------------------------------------------- tests

describe('recording a set', () => {
  it('ends the current period on the start of the new one and leaves the other classes alone', async () => {
    const [c25, c35] = (await addModel(25, 35)).classes as [CatalogClassDTO, CatalogClassDTO];
    const [a, b] = [newIds(), newIds()];
    const first = await record(c35, a, { label: 'develop', validFrom: FIRST });
    await record(c25, a, { label: 'develop' });
    const before = await getClass(c25);
    const second = await record(c35, b, { validFrom: SECOND });

    expect(second.currentSet).toEqual({ id: setOf(second), ...b, label: 'final' });
    expect(second.periods).toEqual([
      {
        id: expect.any(Number),
        set: second.currentSet,
        validFrom: SECOND,
        validTo: null,
        source: 'manual',
        import: null,
        recordedBy: { id: expect.any(Number), username: 'lead', displayName: 'Lead' },
        recordedAt: expect.any(String),
      },
      { ...first.periods[0], validTo: SECOND },
    ]);
    expect(await getClass(c35)).toEqual(second);
    expect(await getClass(c25)).toEqual(before);
    // PATCH of the class uses its time as a token; a set must not change it.
    expect(second.updatedAt).toBe(c35.updatedAt);
  });

  it('shows the current set in the list, so a filter finds it by each of its four IDs', async () => {
    const model = await addModel(25, 35);
    const cls = model.classes[0]!;
    const [old, now] = [newIds(), newIds()];
    await record(cls, old, { validFrom: FIRST });
    await record(cls, now, { validFrom: SECOND });
    const list = expectBody<CatalogModelDTO[]>(await lead.get('/catalog/models'), 200);
    const found = (text: string) =>
      list.flatMap((m) => matchCatalogIds(m, text)).map((match) => [match.cls.id, match.places]);
    expect(found(now.swOutdoor)).toEqual([[cls.id, ['swOutdoor']]]);
    expect(found(now.eepromOutdoor)).toEqual([[cls.id, ['eepromOutdoor']]]);
    expect(found(now.swIndoor)).toEqual([[cls.id, ['swIndoor', 'swOutdoor']]]);
    expect(found(now.eepromIndoor)).toEqual([[cls.id, ['eepromIndoor', 'eepromOutdoor']]]);
    for (const id of Object.values(old)) expect(found(id)).toEqual([]);
    const other = list.find((m) => m.id === model.id)!.classes[1]!;
    expect(other.currentSet).toBeNull();
  });

  it('writes the IDs in one form and takes missing ones', async () => {
    const cls = await addClass();
    const ids = newIds({ swOutdoor: '', eepromOutdoor: '  ' });
    const typed = { ...ids, swIndoor: `  ${ids.swIndoor.toLowerCase()} ` };
    const saved = await record(cls, typed);
    expect(saved.currentSet).toMatchObject({ ...ids, eepromOutdoor: '' });
    await refused(() => sendSet(cls, typed, { validFrom: SECOND }), 422, 'CATALOG_SAME_SET');
  });

  it('replaces the set when it starts on the same day', async () => {
    const cls = await addClass();
    const [a, b, c] = [newIds(), newIds(), newIds()];
    await record(cls, a, { validFrom: FIRST });
    const second = await record(cls, b, { validFrom: SECOND });
    const third = await record(cls, c, { validFrom: SECOND });
    expect(await periodsOf(cls)).toEqual([
      [c.swIndoor, SECOND, null],
      [a.swIndoor, FIRST, SECOND],
    ]);
    // Someone who still sees the replaced set must notice.
    const { id } = second.periods[0]!;
    expect(third.periods[0]!.id).not.toBe(id);
    await refused(
      () => sendSet(cls, newIds(), { validFrom: SECOND, currentPeriodId: id }),
      409,
      'CATALOG_CHANGED',
    );
    // Back to the first set on that day: one period again, as if nothing had been in between.
    await record(cls, a, { validFrom: SECOND });
    expect(await periodsOf(cls)).toEqual([[a.swIndoor, FIRST, null]]);
    expect((await historyOf(cls)).map((r) => [r.before?.swIndoor, r.after?.swIndoor])).toEqual([
      [c.swIndoor, a.swIndoor],
      [b.swIndoor, c.swIndoor],
      [a.swIndoor, b.swIndoor],
      [undefined, a.swIndoor],
    ]);
  });

  it('needs a date for a later set, not before the current one and not in the future', async () => {
    const cls = await addClass();
    await record(cls, newIds());
    await refused(() => sendSet(cls, newIds()), 422, 'CATALOG_START_REQUIRED');
    // After a start that is not known, every date is possible.
    await record(cls, newIds(), { validFrom: SECOND });
    const early = await refused(
      () => sendSet(cls, newIds(), { validFrom: FIRST }),
      409,
      'CATALOG_PERIOD_OVERLAP',
    );
    expect(details(early)).toEqual({
      earliestStart: SECOND,
      latestStart: latestCalendarDate(new Date()),
    });
    const tomorrow = shiftCalendarDate(latestCalendarDate(new Date()), 1);
    await refused(() => sendSet(cls, newIds(), { validFrom: tomorrow }), 400, 'VALIDATION_ERROR');
    await record(cls, newIds(), { validFrom: latestCalendarDate(new Date()) });
  });

  it('refuses the current IDs, with another label too', async () => {
    const cls = await addClass();
    const ids = newIds();
    await record(cls, ids, { label: 'develop' });
    for (const label of ['develop', 'final'] as const) {
      const send = () => sendSet(cls, ids, { label, validFrom: SECOND });
      await refused(send, 422, 'CATALOG_SAME_SET');
    }
  });

  it('asks before it takes a set with another label, then shares it', async () => {
    const { classes } = await addModel(12, 18, 25, 35, 45, 60);
    const ids = newIds();
    for (const cls of classes) await record(cls, ids, { label: 'develop' });
    const other = await addClass();
    const res = await refused(
      () => sendSet(other, ids, { label: 'final' }),
      409,
      'CATALOG_SET_LABEL',
    );
    const codes = classes.map((c) => c.code).toSorted();
    expect(details(res)).toEqual({
      label: 'develop',
      classCodes: codes.slice(0, 5),
      classCount: 6,
    });
    const saved = await record(other, ids, { label: 'develop' });
    expect(setOf(saved)).toBe(setOf(await getClass(classes[0]!)));
    expect(await countSets(ids)).toBe(1);
  });

  it('refuses a retired class and a class of a retired model', async () => {
    const model = await addModel(25, 35);
    const [c25, c35] = model.classes as [CatalogClassDTO, CatalogClassDTO];
    expectBody(await lead.post(`/catalog/classes/${c25.id}/retire`), 200);
    await refused(() => sendSet(c25, newIds()), 422, 'CATALOG_CLASS_RETIRED');
    await record(c35, newIds());
    expectBody(await lead.post(`/catalog/models/${model.id}/retire`), 200);
    await refused(
      () => sendSet(c35, newIds(), { validFrom: SECOND }),
      422,
      'CATALOG_CLASS_RETIRED',
    );
  });

  it('refuses an old currentPeriodId with who changed it and when', async () => {
    const cls = await addClass();
    expectBody(await sendSet(cls, newIds(), {}, manager), 201);
    const [saved] = await historyOf(cls);
    for (const currentPeriodId of [null, NO_ID]) {
      const res = await refused(
        () => sendSet(cls, newIds(), { validFrom: SECOND, currentPeriodId }),
        409,
        'CATALOG_CHANGED',
      );
      expect(details(res)).toEqual({ changedBy: saved!.user, changedAt: saved!.at });
    }
    expect(saved!.user!.username).toBe('manager');
    // A class that never had a set answers with its own last change.
    const fresh = await addClass();
    const res = await refused(
      () => sendSet(fresh, newIds(), { currentPeriodId: NO_ID }),
      409,
      'CATALOG_CHANGED',
    );
    expect(details(res)).toMatchObject({ changedAt: fresh.updatedAt });
  });

  it('refuses bad input and a class that is not there', async () => {
    const cls = await addClass();
    const none = { swIndoor: '', swOutdoor: '', eepromIndoor: '', eepromOutdoor: '' };
    for (const ids of [none, newIds({ swIndoor: '-' }), newIds({ swIndoor: 'SW#1' })]) {
      await refused(() => sendSet(cls, ids), 400, 'VALIDATION_ERROR');
    }
    const url = `/catalog/classes/${NO_ID}/configurations`;
    const body = { ...newIds(), label: 'final', validFrom: null, currentPeriodId: null };
    await refused(() => lead.post(url, body), 404, 'CATALOG_CLASS_NOT_FOUND');
  });
});

describe('one set', () => {
  it('names the classes that use it now and, apart, those that used it', async () => {
    const [a35, a25] = (await addModel(35, 25)).classes.toReversed() as [
      CatalogClassDTO,
      CatalogClassDTO,
    ];
    const other = await addClass();
    const ids = newIds();
    const setId = setOf(await record(a35, ids, { validFrom: FIRST }));
    await record(a35, newIds(), { validFrom: SECOND });
    await record(other, ids, { validFrom: FIRST });
    // Used it before and uses it again: only among the current ones.
    await record(a25, ids, { validFrom: FIRST });
    await record(a25, newIds(), { validFrom: SECOND });
    await record(a25, ids, { validFrom: THIRD });
    expectBody(await lead.post(`/catalog/models/${other.modelId}/retire`), 200);

    const url = `/catalog/configurations/${setId}`;
    const set = expectBody<CatalogSetDetailDTO>(await lead.get(url), 200);
    expect(set).toMatchObject({ id: setId, ...ids, label: 'final' });
    expect(set.currentClasses.map((c) => [c.id, c.retired])).toEqual(
      [a25, other]
        .toSorted((x, y) => x.code.localeCompare(y.code))
        .map((c) => [c.id, c.id === other.id]),
    );
    const { code } = expectBody<CatalogModelDetailDTO>(
      await lead.get(`/catalog/models/${a35.modelId}`),
      200,
    );
    expect(set.pastClasses).toEqual([
      {
        id: a35.id,
        code: a35.code,
        size: a35.size,
        modelId: a35.modelId,
        modelCode: code,
        retired: false,
      },
    ]);
  });

  it('answers 404 when it is not there', async () => {
    const missing = `/catalog/configurations/${NO_ID}`;
    await refused(() => lead.get(missing), 404, 'CATALOG_SET_NOT_FOUND');
    await refused(
      () => sendCorrection(NO_ID, { ...newIds(), classIds: [1] }),
      404,
      'CATALOG_SET_NOT_FOUND',
    );
  });
});

describe('correcting a set', () => {
  it('changes only the chosen classes and keeps the label', async () => {
    const [c25, c35] = (await addModel(25, 35)).classes as [CatalogClassDTO, CatalogClassDTO];
    const wrong = newIds({ eepromOutdoor: '' });
    const setId = setOf(await record(c25, wrong, { label: 'develop', validFrom: FIRST }));
    await record(c35, wrong, { label: 'develop', validFrom: FIRST });
    const untouched = await getClass(c35);

    // Filling in a missing ID is a correction too.
    const right = { ...wrong, eepromOutdoor: 'EE-2216' };
    const answer = await correct(setId, { ...right, classIds: [c25.id] });
    expect(answer).toMatchObject({
      ...right,
      label: 'develop',
      currentClasses: [{ id: c25.id }],
      pastClasses: [],
    });
    expect((await getClass(c25)).currentSet!.id).toBe(answer.id);
    expect(await getClass(c35)).toEqual(untouched);
    expect((await storedSet(setId)).correctedToId).toBeNull();

    // The last class goes too: the record points at the right one, which exists already.
    await correct(setId, { ...right, classIds: [c35.id] });
    expect((await storedSet(setId)).correctedToId).toBe(answer.id);
    expect(await countSets(right)).toBe(1);
    expect(await countSets(wrong)).toBe(1);
  });

  it('puts every period with the wrong set right, each class with one history row', async () => {
    const [c25, c35] = (await addModel(25, 35)).classes as [CatalogClassDTO, CatalogClassDTO];
    const [wrong, between, right] = [newIds(), newIds(), newIds()];
    const setId = setOf(await record(c25, wrong, { validFrom: FIRST }));
    await record(c25, between, { validFrom: SECOND });
    await record(c25, wrong, { validFrom: THIRD });
    await record(c35, wrong);
    // Retired classes can be corrected.
    expectBody(await lead.post(`/catalog/classes/${c35.id}/retire`), 200);
    const { updatedAt } = await getClass(c35);
    await correct(setId, { ...right, classIds: [c35.id, c25.id], reason: ' Label misread ' });
    expect(await periodsOf(c25)).toEqual([
      [right.swIndoor, THIRD, null],
      [between.swIndoor, SECOND, THIRD],
      [right.swIndoor, FIRST, SECOND],
    ]);
    expect(await periodsOf(c35)).toEqual([[right.swIndoor, null, null]]);
    expect((await getClass(c35)).updatedAt).toBe(updatedAt);

    const [of25] = await historyOf(c25);
    const [of35] = await historyOf(c35);
    expect(of25).toMatchObject({
      action: 'corrected',
      modelId: c25.modelId,
      modelCode: expect.stringContaining('**'),
      classId: c25.id,
      size: 25,
      before: { ...wrong, label: 'final', validFrom: THIRD },
      after: { ...right, label: 'final', validFrom: THIRD },
      reason: 'Label misread',
      user: { username: 'lead' },
    });
    expect(of35).toMatchObject({ after: { ...right, validFrom: null }, reason: 'Label misread' });
    expect(of35!.operationId).toBe(of25!.operationId);
    expect(await historyOf(c25)).toHaveLength(4);
    const lines = await t.prisma.db.activityLog.findMany({
      where: { action: 'corrected', entityType: 'catalog_class', entityId: c25.id },
    });
    expect(lines.map((l) => l.summary)).toEqual(['Corrected SW/EEPROM IDs of 2 classes']);
  });

  it('joins periods that have the same set afterwards', async () => {
    const cls = await addClass();
    const [a, wrong] = [newIds(), newIds()];
    await record(cls, a, { validFrom: FIRST });
    const setId = setOf(await record(cls, wrong, { validFrom: SECOND }));
    await record(cls, a, { validFrom: THIRD });
    await correct(setId, { ...a, classIds: [cls.id] });
    expect(await periodsOf(cls)).toEqual([[a.swIndoor, FIRST, null]]);
    expect((await historyOf(cls))[0]).toMatchObject({
      before: { ...wrong, validFrom: SECOND },
      after: { ...a, validFrom: SECOND },
    });
  });

  it('may go from A to B and back to A without a loop', async () => {
    const cls = await addClass();
    const [a, b, c] = [newIds(), newIds(), newIds()];
    const idA = setOf(await record(cls, a));
    const { id: idB } = await correct(idA, { ...b, classIds: [cls.id] });
    expect((await storedSet(idA)).correctedToId).toBe(idB);
    expect((await correct(idB, { ...a, classIds: [cls.id] })).id).toBe(idA);
    expect((await storedSet(idA)).correctedToId).toBeNull();
    expect((await storedSet(idB)).correctedToId).toBe(idA);
    // A new record takes the mark away as well.
    await record(cls, c, { validFrom: FIRST });
    await record(cls, b, { validFrom: SECOND });
    expect((await storedSet(idB)).correctedToId).toBeNull();
  });

  it('asks before the label becomes another one', async () => {
    const [c25, c35] = (await addModel(25, 35)).classes as [CatalogClassDTO, CatalogClassDTO];
    const [wrong, right] = [newIds(), newIds()];
    const setId = setOf(await record(c25, wrong, { label: 'develop' }));
    const rightId = setOf(await record(c35, right, { label: 'final' }));
    const body = { ...right, classIds: [c25.id] };
    for (const label of [undefined, 'develop']) {
      const res = await refused(
        () => sendCorrection(setId, { ...body, label }),
        409,
        'CATALOG_SET_LABEL',
      );
      expect(details(res)).toEqual({ label: 'final', classCodes: [c35.code], classCount: 1 });
    }
    // A set that would be new gets the label of the wrong one and no other.
    const res = await refused(
      () => sendCorrection(setId, { ...newIds(), classIds: [c25.id], label: 'final' }),
      409,
      'CATALOG_SET_LABEL',
    );
    expect(details(res)).toEqual({ label: 'develop', classCodes: [], classCount: 0 });
    expect((await correct(setId, { ...body, label: 'final' })).id).toBe(rightId);
    expect((await historyOf(c25))[0]).toMatchObject({
      before: { label: 'develop' },
      after: { label: 'final' },
    });
  });

  it('puts only a start right, of a previous period too', async () => {
    const [cls, sister] = (await addModel(25, 35)).classes as [CatalogClassDTO, CatalogClassDTO];
    const [a, b] = [newIds(), newIds()];
    const first = await record(cls, a, { validFrom: FIRST });
    await record(sister, a, { validFrom: FIRST });
    const second = await record(cls, b, { validFrom: THIRD });
    const move = (setId: number, period: object, ids: CatalogIds) => ({
      ...ids,
      classIds: [cls.id],
      period,
    });
    const idB = setOf(second);
    const current = { id: second.periods[0]!.id, validFrom: SECOND };
    await correct(idB, move(idB, current, b));
    expect(await periodsOf(cls)).toEqual([
      [b.swIndoor, SECOND, null],
      [a.swIndoor, FIRST, SECOND],
    ]);
    expect((await storedSet(idB)).correctedToId).toBeNull();
    expect((await historyOf(cls))[0]).toMatchObject({
      before: { ...b, validFrom: THIRD },
      after: { ...b, validFrom: SECOND },
    });

    // The first period may start at an unknown time; a class that was only ticked has no row.
    const idA = setOf(first);
    const before = await historyOf(sister);
    await correct(idA, {
      ...a,
      classIds: [sister.id, cls.id],
      period: { id: first.periods[0]!.id, validFrom: null },
    });
    expect(await periodsOf(cls)).toEqual([
      [b.swIndoor, SECOND, null],
      [a.swIndoor, null, SECOND],
    ]);
    expect(await historyOf(sister)).toEqual(before);
  });

  it('puts an ID and the start right together, in the class of that period only', async () => {
    const [c25, c35] = (await addModel(25, 35)).classes as [CatalogClassDTO, CatalogClassDTO];
    const [wrong, right] = [newIds(), newIds()];
    const saved = await record(c25, wrong, { validFrom: SECOND });
    await record(c35, wrong, { validFrom: SECOND });
    await correct(setOf(saved), {
      ...right,
      classIds: [c35.id, c25.id],
      period: { id: saved.periods[0]!.id, validFrom: FIRST },
    });
    expect(await periodsOf(c25)).toEqual([[right.swIndoor, FIRST, null]]);
    expect(await periodsOf(c35)).toEqual([[right.swIndoor, SECOND, null]]);
  });

  it('refuses a start that does not fit between the other periods', async () => {
    const cls = await addClass();
    const [a, b, c] = [newIds(), newIds(), newIds()];
    await record(cls, a, { validFrom: FIRST });
    const second = await record(cls, b, { validFrom: SECOND });
    const third = await record(cls, c, { validFrom: THIRD });
    const latest = latestCalendarDate(new Date());
    const send = (saved: CatalogClassDTO, ids: CatalogIds, validFrom: string | null) => () =>
      sendCorrection(setOf(saved), {
        ...ids,
        classIds: [cls.id],
        period: { id: saved.periods[0]!.id, validFrom },
      });
    const between = {
      earliestStart: shiftCalendarDate(FIRST, 1),
      latestStart: shiftCalendarDate(THIRD, -1),
    };
    for (const start of [FIRST, THIRD, null]) {
      const res = await refused(send(second, b, start), 409, 'CATALOG_PERIOD_OVERLAP');
      expect(details(res)).toEqual(between);
    }
    const future = shiftCalendarDate(latest, 1);
    const res = await refused(send(third, c, future), 409, 'CATALOG_PERIOD_OVERLAP');
    expect(details(res)).toMatchObject({ latestStart: latest });
    for (const start of [between.earliestStart, between.latestStart]) {
      const { id } = (await getClass(cls)).periods[1]!;
      await correct(setOf(second), {
        ...b,
        classIds: [cls.id],
        period: { id, validFrom: start },
      });
      expect((await periodsOf(cls))[1]).toEqual([b.swIndoor, start, THIRD]);
    }
  });

  it('refuses a correction without a reason or without a change', async () => {
    const cls = await addClass();
    const ids = newIds();
    const saved = await record(cls, ids, { validFrom: FIRST });
    const setId = setOf(saved);
    const body = { ...ids, classIds: [cls.id] };
    const period = { id: saved.periods[0]!.id, validFrom: FIRST };
    await refused(() => sendCorrection(setId, body), 422, 'CATALOG_NOTHING_TO_CORRECT');
    await refused(
      () => sendCorrection(setId, { ...body, period, label: 'develop' }),
      422,
      'CATALOG_NOTHING_TO_CORRECT',
    );
    const other = { ...newIds(), classIds: [cls.id] };
    // More ids than PostgreSQL takes parameters.
    const tooMany = Array.from({ length: 70_000 }, (_, i) => i + 1);
    const bads = [{ reason: ' ' }, { reason: undefined }, { classIds: [] }, { classIds: tooMany }];
    for (const bad of bads) {
      await refused(() => sendCorrection(setId, { ...other, ...bad }), 400, 'VALIDATION_ERROR');
    }
  });

  it('refuses a class or period that no longer has the set, for all chosen ones', async () => {
    const [c25, c35] = (await addModel(25, 35)).classes as [CatalogClassDTO, CatalogClassDTO];
    const wrong = newIds();
    const saved = await record(c25, wrong);
    const setId = setOf(saved);
    expectBody(await sendSet(c35, newIds(), {}, manager), 201);
    const send = (classIds: number[], period?: object) => () =>
      sendCorrection(setId, { ...newIds(), classIds, period });
    const res = await refused(send([c25.id, c35.id]), 409, 'CATALOG_CHANGED');
    expect(details(res)).toMatchObject({ changedBy: { username: 'manager' } });
    const otherPeriod = { id: (await getClass(c35)).periods[0]!.id, validFrom: FIRST };
    await refused(send([c25.id], otherPeriod), 409, 'CATALOG_CHANGED');
    await refused(send([c25.id, NO_ID]), 409, 'CATALOG_CHANGED');

    const gone = await addClass();
    expect((await manager.delete(`/catalog/classes/${gone.id}`)).status).toBe(204);
    const deleted = await refused(send([gone.id, c25.id]), 409, 'CATALOG_CHANGED');
    expect(details(deleted)).toMatchObject({ changedBy: { username: 'manager' } });
  });

  it('names who moved the period of the request, not who last changed another chosen class', async () => {
    const [c25, c35] = (await addModel(25, 35)).classes as [CatalogClassDTO, CatalogClassDTO];
    expect(c25.id).toBeLessThan(c35.id);
    const ids = newIds();
    const setId = setOf(await record(c25, ids, { validFrom: FIRST }));
    const seen = (await record(c35, ids, { validFrom: FIRST })).periods[0]!;
    const send = (period: object, client = lead) =>
      sendCorrection(setId, { ...ids, classIds: [c35.id], period, reason: 'Typing' }, client);
    expectBody(await send({ id: seen.id, validFrom: SECOND }, manager), 200);
    const [moved] = await historyOf(c35);

    const res = await expectRefused(
      t,
      () =>
        sendCorrection(setId, {
          ...ids,
          classIds: [c25.id, c35.id],
          period: { id: seen.id, validFrom: THIRD },
        }),
      409,
      'CATALOG_CHANGED',
    );
    expect(details(res)).toEqual({ changedBy: moved!.user, changedAt: moved!.at });
    expect(moved!.user).toMatchObject({ username: 'manager' });
  });
});

describe('deleting', () => {
  it('is refused for a class that ever had a set and for its model; both can be retired', async () => {
    const model = await addModel(25, 35, 60);
    const [c25, c35, c60] = model.classes as [CatalogClassDTO, CatalogClassDTO, CatalogClassDTO];
    await record(c25, newIds(), { validFrom: FIRST });
    await record(c25, newIds(), { validFrom: SECOND });
    await record(c35, newIds());
    const ofClass = await refused(
      () => lead.delete(`/catalog/classes/${c25.id}`),
      409,
      'CATALOG_IN_USE',
    );
    expect(details(ofClass)).toEqual({ count: 2 });
    expect(ofClass.text).toContain(`Class ${c25.code} has SW/EEPROM IDs recorded`);
    const ofModel = await refused(
      () => lead.delete(`/catalog/models/${model.id}`),
      409,
      'CATALOG_IN_USE',
    );
    expect(details(ofModel)).toEqual({ count: 2 });
    expect(ofModel.text).toContain(`Model ${model.code} has 2 class(es)`);
    expect((await lead.delete(`/catalog/classes/${c60.id}`)).status).toBe(204);
    expectBody(await lead.post(`/catalog/classes/${c25.id}/retire`), 200);
    expectBody(await lead.post(`/catalog/models/${model.id}/retire`), 200);
  });
});

describe('history', () => {
  it('has one row per recorded set, with the old and the new values', async () => {
    const cls = await addClass();
    const [a, b] = [newIds(), newIds({ swOutdoor: '' })];
    await record(cls, a, { label: 'develop' });
    await record(cls, b, { validFrom: SECOND });
    const ofA = { ...a, label: 'develop', validFrom: null };
    const rows = await historyOf(cls);
    expect(rows).toMatchObject([
      { action: 'recorded', before: ofA, after: { ...b, label: 'final', validFrom: SECOND } },
      { action: 'recorded', before: null, after: ofA, reason: null, classId: cls.id, size: 25 },
    ]);
    expect(rows[0]!.operationId).not.toBe(rows[1]!.operationId);
  });

  it('is not written when the change fails after it, and the change is undone', async () => {
    const cls = await addClass();
    const setId = setOf(await record(cls, newIds()));
    const writes = [
      () => sendSet(cls, newIds(), { validFrom: SECOND }),
      () => sendCorrection(setId, { ...newIds(), classIds: [cls.id] }),
    ];
    const log = jest.spyOn(t.app.get(ActivityService), 'log');
    try {
      for (const write of writes) {
        log.mockRejectedValueOnce(new Error('log failed'));
        await refused(write, 500, 'INTERNAL_ERROR');
      }
      expect(log).toHaveBeenCalledTimes(writes.length);
    } finally {
      log.mockRestore();
    }
  });
});

describe('at the same time', () => {
  it('lets one of two people record a set for a class, first, later or on the same day', async () => {
    const cls = await addClass();
    for (const validFrom of [null, FIRST, FIRST]) {
      const [current] = (await getClass(cls)).periods;
      const options = { validFrom, currentPeriodId: current?.id ?? null };
      const [a, b] = (await together(
        () => sendSet(cls, newIds(), options),
        () => sendSet(cls, newIds(), options, manager),
      )) as [Response, Response];
      expect(statuses(a, b)).toEqual([201, 409]);
      const [lost, winner] = a.status === 409 ? [a, 'manager'] : [b, 'lead'];
      expect(errorCode(lost)).toBe('CATALOG_CHANGED');
      expect(details(lost)).toMatchObject({ changedBy: { username: winner } });
    }
    expect(await historyOf(cls)).toHaveLength(3);
  });

  it('gives two classes one shared set when their new IDs are the same', async () => {
    const [c25] = (await addModel(25)).classes as [CatalogClassDTO];
    const other = await addClass();
    const ids = newIds();
    const replies = await together(
      () => sendSet(c25, ids),
      () => sendSet(other, ids, {}, manager),
    );
    const saved = replies.map((r) => expectBody<CatalogClassDTO>(r, 201));
    expect(setOf(saved[0]!)).toBe(setOf(saved[1]!));
    expect(await countSets(ids)).toBe(1);
  });

  it('takes a correction and a new set of one class one after the other', async () => {
    const start = async () => {
      const cls = await addClass();
      const [wrong, right, next] = [newIds(), newIds(), newIds()];
      const saved = await record(cls, wrong, { validFrom: FIRST });
      const options = { validFrom: SECOND, currentPeriodId: saved.periods[0]!.id };
      return {
        cls,
        right: right.swIndoor,
        next: next.swIndoor,
        correction: () => sendCorrection(setOf(saved), { ...right, classIds: [cls.id] }),
        recording: () => sendSet(cls, next, options, manager),
      };
    };
    // Recorded first: the correction finds the wrong set in the period that has just ended.
    const a = await start();
    const both = await together(a.recording, a.correction);
    expect(both.map((r) => r.status)).toEqual([201, 200]);
    expect(await periodsOf(a.cls)).toEqual([
      [a.next, SECOND, null],
      [a.right, FIRST, SECOND],
    ]);
    // Corrected first: the other person saw a set that is no longer there.
    const b = await start();
    const [corrected, recorded] = (await together(b.correction, b.recording)) as [
      Response,
      Response,
    ];
    expect(corrected.status).toBe(200);
    expect([recorded.status, errorCode(recorded)]).toEqual([409, 'CATALOG_CHANGED']);
    expect(await periodsOf(b.cls)).toEqual([[b.right, FIRST, null]]);
  });

  it('never points a set in use at another one', async () => {
    const cls = await addClass();
    const other = await addClass();
    const [wrong, right] = [newIds(), newIds()];
    const setId = setOf(await record(cls, wrong));
    const [corrected, recorded] = (await together(
      () => sendCorrection(setId, { ...right, classIds: [cls.id] }),
      () => sendSet(other, wrong, {}, manager),
    )) as [Response, Response];
    expect([corrected.status, recorded.status]).toEqual([200, 201]);
    expect((await storedSet(setId)).correctedToId).toBeNull();
    expect((await getClass(other)).currentSet!.id).toBe(setId);
  });

  it('deletes or retires a class either before or after it gets a set', async () => {
    const outcomes = [];
    for (const action of ['delete', 'retire'] as const) {
      for (const recordFirst of [true, false]) {
        const cls = await addClass();
        const url = `/catalog/classes/${cls.id}`;
        const body = { ...newIds(), label: 'final', validFrom: null, currentPeriodId: null };
        const recording = () => lead.post(`${url}/configurations`, body);
        const taking = () =>
          action === 'delete' ? manager.delete(url) : manager.post(`${url}/retire`);
        const replies = await togetherAt(
          cls.modelId,
          ...(recordFirst ? [recording, taking] : [taking, recording]),
        );
        outcomes.push([action, ...replies.map((r) => errorCode(r) ?? r.status)]);
      }
    }
    expect(outcomes).toEqual([
      ['delete', 201, 'CATALOG_IN_USE'],
      ['delete', 204, 'CATALOG_CLASS_NOT_FOUND'],
      ['retire', 201, 200],
      ['retire', 200, 'CATALOG_CLASS_RETIRED'],
    ]);
  });

  it('gets no deadlock with renames and corrections of the same models', async () => {
    const one = await addModel(25, 35);
    const two = await addModel(25, 35);
    const classes = [...one.classes, ...two.classes];
    const wrong = newIds();
    for (const cls of classes) await record(cls, wrong);
    const setId = setOf(await getClass(classes[0]!));
    const ids = classes.map((c) => c.id);
    const rename = (m: CatalogModelDetailDTO) => () =>
      manager.patch(`/catalog/models/${m.id}`, {
        updatedAt: m.updatedAt,
        code: m.code.replace('X', 'Y'),
      });
    // The first correction holds model one and waits for model two.
    const replies = await togetherAt(
      two.id,
      () => sendCorrection(setId, { ...newIds(), classIds: ids.toReversed() }),
      rename(one),
      rename(two),
      () => sendCorrection(setId, { ...newIds(), classIds: ids }, manager),
    );
    expect(replies.map((r) => r.status)).toEqual([200, 200, 200, 409]);
  });

  it('answers 409 when only the database sees the other set', async () => {
    const cls = await addClass();
    const ids = newIds();
    let reply: Promise<Response>;
    const before = await catalogSnapshot(t);
    // A writer that does not take the lock has the same IDs uncommitted.
    await t.prisma.db.$transaction(async (tx) => {
      await tx.catalogConfiguration.create({ data: { ...ids, label: 'final' } });
      reply = Promise.resolve(sendSet(cls, ids));
      await waitForBlocked(t);
    });
    const res = await reply!;
    expect([res.status, errorCode(res)]).toEqual([409, 'CATALOG_CHANGED']);
    expect(await catalogSnapshot(t)).toEqual({ ...before, sets: expect.any(Array) });
    await record(cls, ids);
    expect(await countSets(ids)).toBe(1);
  });
});
