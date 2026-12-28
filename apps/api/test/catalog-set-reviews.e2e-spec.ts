/**
 * Change to Final, change points and Back to Develop: what is stored and shown, what is refused,
 * corrections of a reviewed set, functions that points name, the history, and two people at once.
 */
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import type {
  CatalogClassDTO,
  CatalogFunctionDTO,
  CatalogHistoryEntryDTO,
  CatalogIds,
  CatalogModelDetailDTO,
  CatalogSetDetailDTO,
  CatalogSetLabel,
} from '@tmt/shared';
import type { Response } from 'supertest';
import { ActivityService } from '../src/modules/activity/activity.service.js';
import { catalogSnapshot, details, expectRefused, queued, type Send } from './catalog-helpers.js';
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
const DAY = '2025-05-20';

let t: TestApp;
let lead: Client;
let manager: Client;

beforeAll(async () => {
  t = await createTestApp();
  const leadId = (await createUser(t.prisma, 'lead')).id;
  const managerId = (await createUser(t.prisma, 'manager')).id;
  await createProject(t.prisma, 'REV', [
    { userId: leadId, role: 'lead' },
    { userId: managerId, role: 'manager' },
  ]);
  lead = await login(t, 'lead');
  manager = await login(t, 'manager');
});
afterAll(() => t.close());

// ---------------------------------------------------------------- helpers

let no = 0;

const newIds = (changes: Partial<CatalogIds> = {}): CatalogIds => {
  const n = 6000 + no++;
  return {
    swIndoor: `SW-${n}`,
    swOutdoor: '',
    eepromIndoor: `EE-${n}`,
    eepromOutdoor: '',
    ...changes,
  };
};

const addFunction = async (name = `F ${no++}`) =>
  expectBody<CatalogFunctionDTO>(
    await lead.post('/catalog/functions', { groupName: 'Points', name }),
    201,
  );
const functionById = async (id: number) =>
  expectBody<CatalogFunctionDTO[]>(await lead.get('/catalog/functions'), 200).find(
    (f) => f.id === id,
  );

/** A model with classes 25 and 35. */
async function addModel(): Promise<CatalogModelDetailDTO> {
  const sizeIds: number[] = [];
  for (const size of [25, 35]) {
    const row = await t.prisma.db.catalogSize.upsert({
      where: { size },
      create: { size },
      update: {},
    });
    sizeIds.push(row.id);
  }
  const n = no++;
  const code = `ACU${String.fromCharCode(65 + (n % 26))}${n}**X`;
  const body = { code, markets: ['TH'], marketStatus: 'new', gen: 'G1', sizeIds };
  return expectBody(await lead.post('/catalog/models', body), 201);
}

const getClass = async ({ id, modelId }: CatalogClassDTO) =>
  expectBody<CatalogModelDetailDTO>(await lead.get(`/catalog/models/${modelId}`), 200).classes.find(
    (c) => c.id === id,
  )!;

async function sendSet(
  cls: CatalogClassDTO,
  ids: CatalogIds,
  { label = 'develop', validFrom = null as string | null } = {},
  client = lead,
): Promise<Response> {
  const current = (await getClass(cls)).periods.find((p) => p.validTo === null);
  return client.post(`/catalog/classes/${cls.id}/configurations`, {
    ...ids,
    label,
    validFrom,
    currentPeriodId: current?.id ?? null,
  });
}

/** The id of the set the class has now. */
const record = async (
  cls: CatalogClassDTO,
  ids: CatalogIds,
  options: { label?: CatalogSetLabel; validFrom?: string } = {},
) => expectBody<CatalogClassDTO>(await sendSet(cls, ids, options), 201).currentSet!.id;

const url = (setId: number) => `/catalog/configurations/${setId}`;
const getSet = async (setId: number) =>
  expectBody<CatalogSetDetailDTO>(await lead.get(url(setId)), 200);

type Path = 'app' | 'remote';
const point = (
  text: string,
  decision: 'test_again' | 'no_new_test' = 'no_new_test',
  ...functions: [CatalogFunctionDTO, ...Path[]][]
) => ({
  text,
  decision,
  reason: `Why ${text}`,
  functions: functions.map(([f, ...controlPaths]) => ({ functionId: f.id, controlPaths })),
});

/** A request with what the set says now, unless `body` says otherwise. */
async function finaliseBody(setId: number, body: object = {}) {
  const { updatedAt, currentClasses } = await getSet(setId);
  return { points: [], updatedAt, classIds: currentClasses.map((c) => c.id), ...body };
}
const sendFinalise = async (setId: number, body: object, client = lead) =>
  client.post(`${url(setId)}/finalise`, await finaliseBody(setId, body));
const finalise = async (setId: number, ...points: ReturnType<typeof point>[]) =>
  expectBody<CatalogSetDetailDTO>(
    await sendFinalise(setId, points.length > 0 ? { points } : { nothingChanged: true }),
    200,
  );

const sendPoints = async (setId: number, body: object, client = lead) => {
  const { updatedAt } = await getSet(setId);
  const send = { reason: 'Looked again', updatedAt, ...body };
  return client.put(`${url(setId)}/change-points`, send);
};
const sendReopen = async (setId: number, body: object = {}, client = lead) => {
  const { updatedAt } = await getSet(setId);
  return client.post(`${url(setId)}/back-to-develop`, { reason: 'Not yet', updatedAt, ...body });
};

/** The class gets right IDs instead of the wrong ones; answers with the right set. */
const correct = async (wrongId: number, ids: CatalogIds, classIds: number[], label?: string) =>
  expectBody<CatalogSetDetailDTO>(
    await lead.post(`${url(wrongId)}/correct`, { ...ids, classIds, label, reason: 'Read again' }),
    200,
  );

const texts = (set: CatalogSetDetailDTO) => set.changePoints.map((p) => p.text);

/** The rows about sets that the history of a class shows, newest first. */
const reviewsOf = async ({ id, modelId }: CatalogClassDTO) =>
  expectBody<CatalogHistoryEntryDTO[]>(
    await lead.get(`/catalog/history?modelId=${modelId}`),
    200,
  ).filter((r) => r.classId === id && r.entityType === 'configuration');

const refused = (write: () => PromiseLike<Response>, status: number, code: string) =>
  expectRefused(t, write, status, code);

/** Writes that overlap in time: they get the lock of the sets in this order. */
const together = (...sends: Send[]) =>
  queued(t, (tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_sets'))`, sends);

/** One Develop set, used by a class of each of two models. */
async function sharedSet() {
  const [one, two] = [await addModel(), await addModel()];
  const classes = [one.classes[0]!, two.classes[0]!] as const;
  const ids = newIds();
  const setId = await record(classes[0], ids);
  await record(classes[1], ids);
  return { ids, setId, classes, spare: one.classes[1]! };
}

// ---------------------------------------------------------------- tests

describe('Change to Final', () => {
  it('is for every class of the set; IDs, periods and spec stay', async () => {
    const [eco, fan] = [await addFunction(), await addFunction()];
    const { ids, setId, classes } = await sharedSet();
    const before = await catalogSnapshot(t);
    const set = await finalise(
      setId,
      point('Eco via app', 'test_again', [fan, 'remote', 'app'], [eco, 'app']),
      point('Fan speed'),
    );

    expect(set).toMatchObject({
      ...ids,
      label: 'final',
      finalisedAt: expect.any(String),
      finalisedBy: { username: 'lead' },
    });
    expect(set.currentClasses.map((c) => c.id).toSorted()).toEqual(
      classes.map((c) => c.id).toSorted(),
    );
    expect(set.changePoints).toEqual([
      {
        id: expect.any(Number),
        text: 'Eco via app',
        decision: 'test_again',
        reason: 'Why Eco via app',
        // In the order of the function list, not as they were sent.
        functions: [
          { functionId: eco.id, controlPaths: ['app'], ...namesOf(eco) },
          { functionId: fan.id, controlPaths: ['app', 'remote'], ...namesOf(fan) },
        ],
        decidedBy: expect.objectContaining({ username: 'lead' }),
        decidedAt: expect.any(String),
      },
      expect.objectContaining({ text: 'Fan speed', decision: 'no_new_test', functions: [] }),
    ]);
    expect(await getSet(setId)).toEqual(set);

    for (const cls of classes) {
      const now = await getClass(cls);
      expect(now.currentSet).toMatchObject({ id: setId, label: 'final' });
      expect(now.periods[0]!.set).toEqual({
        id: setId,
        ...ids,
        label: 'final',
        finalisedAt: set.finalisedAt,
        finalisedOn: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
        changePointCounts: { test_again: 1, no_new_test: 1 },
      });
    }
    const after = await catalogSnapshot(t);
    const { periods, specs, classes: rows, models, functions } = before;
    expect(after).toMatchObject({ periods, specs, classes: rows, models, functions });
  });

  const namesOf = ({ name, nameTh, groupName }: CatalogFunctionDTO) => ({
    name,
    nameTh,
    groupName,
    retired: false,
  });

  it('writes a history row for each class, which stays when the class gets another set', async () => {
    const eco = await addFunction();
    const { ids, setId, classes } = await sharedSet();
    await record(classes[1], newIds(), { validFrom: DAY });
    await finalise(setId, point('Eco via app', 'test_again', [eco, 'app']));
    await record(classes[0], newIds(), { validFrom: DAY });

    const rows = [];
    for (const cls of classes) rows.push(...(await reviewsOf(cls)));
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((r) => r.operationId)).size).toBe(1);
    expect(rows[0]).toMatchObject({
      action: 'finalised',
      entityId: setId,
      size: 25,
      reason: null,
      user: { username: 'lead' },
      before: { ...ids, label: 'develop' },
      after: {
        ...ids,
        label: 'final',
        points: [
          {
            text: 'Eco via app',
            decision: 'test_again',
            reason: 'Why Eco via app',
            functions: [{ functionId: eco.id, name: eco.name, controlPaths: ['app'] }],
          },
        ],
      },
    });
    expect(rows[0]!.before).not.toHaveProperty('points');
  });

  it('takes "nothing changed", a previous set and one that no class ever used', async () => {
    const { setId, classes } = await sharedSet();
    for (const cls of classes) await record(cls, newIds(), { validFrom: DAY });
    const previous = await finalise(setId);
    expect(previous).toMatchObject({ label: 'final', changePoints: [], currentClasses: [] });
    expect(previous.finalisedAt).not.toBeNull();
    const [row] = await reviewsOf(classes[0]);
    expect(row!.after).toMatchObject({ points: [] });

    const { id } = await t.prisma.db.catalogConfiguration.create({
      data: { ...newIds(), label: 'develop' },
    });
    await finalise(id, point('Fan speed'));
    const history = expectBody<CatalogHistoryEntryDTO[]>(
      await lead.get(`/catalog/history?entityType=configuration&entityId=${id}`),
      200,
    );
    expect(history).toMatchObject([{ action: 'finalised', classId: null, modelId: null }]);
  });

  it('takes the longest list, each point with all functions', async () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({
      groupName: 'Many',
      groupOrder: 90,
      name: `Many ${i}`,
      nameKey: `many\tmany ${i}`,
      sortOrder: i + 1,
    }));
    const { count } = await t.prisma.db.catalogFunction.createMany({ data: rows });
    const all = expectBody<CatalogFunctionDTO[]>(await lead.get('/catalog/functions'), 200).filter(
      (f) => f.retiredAt === null,
    );
    expect(all.length).toBeGreaterThanOrEqual(count);
    const { setId } = await sharedSet();
    const named = all.map((f): [CatalogFunctionDTO, ...Path[]] => [f, 'app', 'remote']);
    const long = 'x'.repeat(500);
    const points = Array.from({ length: 50 }, () => ({
      ...point(long, 'test_again', ...named),
      reason: long,
    }));
    const set = await finalise(setId, ...points);
    expect(set.changePoints).toHaveLength(50);
    expect(set.changePoints[49]!.functions).toHaveLength(all.length);
  });

  it('is refused without a decision about what changed, and changes nothing', async () => {
    const eco = await addFunction();
    const { setId, classes } = await sharedSet();
    const fine = point('Fan speed');
    for (const body of [
      {},
      { points: [fine], nothingChanged: true },
      { points: [{ ...fine, reason: '  ' }] },
      { points: [{ ...fine, text: '' }] },
      { points: [{ ...fine, decision: null }] },
      { points: [point('Eco', 'test_again')] },
      { points: [point('Eco', 'test_again', [eco])] },
      { points: Array.from({ length: 51 }, () => fine) },
      { nothingChanged: true, classIds: undefined },
      { nothingChanged: true, updatedAt: undefined },
    ]) {
      await refused(() => sendFinalise(setId, body), 400, 'VALIDATION_ERROR');
    }
    // The decision would also cover the class that was not named.
    const res = await refused(
      () => sendFinalise(setId, { nothingChanged: true, classIds: [classes[0].id] }),
      409,
      'CATALOG_CHANGED',
    );
    expect(details(res)).toMatchObject({ changedBy: { username: 'lead' } });
    expect((await getSet(setId)).label).toBe('develop');
    // One that has another set by now does no harm.
    const classIds = [...classes.map((c) => c.id), NO_ID];
    expect((await sendFinalise(setId, { nothingChanged: true, classIds })).status).toBe(200);
    await refused(() => sendFinalise(setId, { nothingChanged: true }), 422, 'CATALOG_NOT_DEVELOP');
    expect(
      errorCode(
        await lead.post(`${url(NO_ID)}/finalise`, {
          nothingChanged: true,
          classIds: [],
          updatedAt: new Date().toISOString(),
        }),
      ),
    ).toBe('CATALOG_SET_NOT_FOUND');
  });

  it('answers 409 for a function that was deleted or merged, 422 for a retired one', async () => {
    const [deleted, duplicate, target, retired] = [
      await addFunction(),
      await addFunction(),
      await addFunction(),
      await addFunction(),
    ];
    const { setId } = await sharedSet();
    const send = (f: CatalogFunctionDTO) => () =>
      sendFinalise(setId, { points: [point('Eco', 'test_again', [target, 'app'], [f, 'app'])] });
    expect((await manager.delete(`/catalog/functions/${deleted.id}`)).status).toBe(204);
    const gone = await refused(send(deleted), 409, 'CATALOG_CHANGED');
    expect(details(gone)).toMatchObject({ changedBy: { username: 'manager' } });
    const merge = { fromId: duplicate.id };
    expectBody(await lead.post(`/catalog/functions/${target.id}/merge`, merge), 200);
    const merged = await refused(send(duplicate), 409, 'CATALOG_CHANGED');
    expect(details(merged)).toMatchObject({ changedBy: { username: 'lead' } });
    expectBody(await lead.post(`/catalog/functions/${retired.id}/retire`), 200);
    await refused(send(retired), 422, 'CATALOG_FUNCTION_RETIRED');
  });
});

describe('Edit change points', () => {
  it('saves the whole list; removed points are withdrawn, and Final since stays', async () => {
    const [eco, fan] = [await addFunction(), await addFunction()];
    const { setId, classes } = await sharedSet();
    const first = await finalise(
      setId,
      point('Eco', 'test_again', [eco, 'app']),
      point('Fan speed'),
      point('Colour'),
    );
    const [a, b, c] = first.changePoints.map((p) => p.id) as [number, number, number];
    const body = {
      points: [
        point('New sensor', 'test_again', [fan, 'app', 'remote']),
        { id: b, ...point('Fan speed') },
        { id: a, ...point('Eco', 'test_again', [eco, 'remote']) },
      ],
    };
    const edited = expectBody<CatalogSetDetailDTO>(await sendPoints(setId, body, manager), 200);
    expect(texts(edited)).toEqual(['New sensor', 'Fan speed', 'Eco']);
    expect(edited).toMatchObject({
      label: 'final',
      finalisedAt: first.finalisedAt,
      finalisedBy: { username: 'lead' },
    });
    expect(edited.updatedAt).not.toBe(first.updatedAt);
    // Only what is decided anew names who edited.
    expect(edited.changePoints.map((p) => p.decidedBy?.username)).toEqual([
      'manager',
      'lead',
      'manager',
    ]);
    expect(edited.changePoints[2]).toMatchObject({
      id: a,
      functions: [{ controlPaths: ['remote'] }],
    });
    const withdrawn = await t.prisma.db.catalogChangePoint.findUniqueOrThrow({
      where: { id: c },
    });
    expect(withdrawn.withdrawnAt).not.toBeNull();

    const [row] = await reviewsOf(classes[1]);
    const names = (values: CatalogHistoryEntryDTO['before']) => values?.points?.map((p) => p.text);
    expect(row).toMatchObject({ action: 'points_changed', reason: 'Looked again' });
    expect(names(row!.before)).toEqual(['Eco', 'Fan speed', 'Colour']);
    expect(names(row!.after)).toEqual(['New sensor', 'Fan speed', 'Eco']);

    // The withdrawn one is no point of the set any more.
    const again = { points: [{ id: c, ...point('Colour') }] };
    await refused(() => sendPoints(setId, again), 409, 'CATALOG_CHANGED');
    // From points to "nothing changed".
    const none = expectBody<CatalogSetDetailDTO>(
      await sendPoints(setId, { nothingChanged: true }),
      200,
    );
    expect(none).toMatchObject({ changePoints: [], finalisedAt: first.finalisedAt });
  });

  it('writes nothing when the list is the same', async () => {
    const { setId } = await sharedSet();
    const { changePoints } = await finalise(setId, point('Fan speed'));
    const before = await catalogSnapshot(t);
    const same = { points: [{ id: changePoints[0]!.id, ...point('Fan speed') }] };
    expect((await sendPoints(setId, same)).status).toBe(200);
    expect(await catalogSnapshot(t)).toEqual(before);
  });

  it('keeps a function that was retired since, but adds no retired one', async () => {
    const [eco, fan] = [await addFunction(), await addFunction()];
    const { setId } = await sharedSet();
    const { changePoints } = await finalise(setId, point('Eco', 'test_again', [eco, 'app']));
    const { id } = changePoints[0]!;
    for (const f of [eco, fan]) {
      expectBody(await lead.post(`/catalog/functions/${f.id}/retire`), 200);
    }
    const shown = await getSet(setId);
    expect(shown.changePoints[0]!.functions).toMatchObject([{ functionId: eco.id, retired: true }]);
    const kept = { points: [{ id, ...point('Eco mode', 'test_again', [eco, 'app']) }] };
    expect((await sendPoints(setId, kept)).status).toBe(200);
    for (const points of [
      [{ id, ...point('Eco mode', 'test_again', [eco, 'app', 'remote']) }],
      [{ id, ...point('Eco mode', 'test_again', [eco, 'app'], [fan, 'app']) }],
      [point('Eco mode', 'test_again', [eco, 'app'])],
    ]) {
      await refused(() => sendPoints(setId, { points }), 422, 'CATALOG_FUNCTION_RETIRED');
    }
  });

  it('needs a reason, a review and the updatedAt of now', async () => {
    const { setId, classes } = await sharedSet();
    const body = { points: [point('Fan speed')] };
    await refused(() => sendPoints(setId, body), 422, 'CATALOG_NOT_REVIEWED');
    const typed = await record(classes[0], newIds(), { label: 'final', validFrom: DAY });
    await refused(() => sendPoints(typed, body), 422, 'CATALOG_NOT_REVIEWED');
    const { updatedAt } = await getSet(setId);
    await finalise(setId);
    await refused(() => sendPoints(setId, { ...body, reason: ' ' }), 400, 'VALIDATION_ERROR');
    await refused(() => sendPoints(setId, { ...body, updatedAt }), 409, 'CATALOG_CHANGED');
  });
});

describe('Back to Develop', () => {
  it('withdraws the points, so the next change to Final starts with none', async () => {
    const { setId, classes } = await sharedSet();
    await finalise(setId, point('Fan speed'));
    await refused(() => sendReopen(setId, { reason: '' }), 400, 'VALIDATION_ERROR');
    const back = expectBody<CatalogSetDetailDTO>(await sendReopen(setId, {}, manager), 200);
    expect(back).toMatchObject({
      label: 'develop',
      finalisedAt: null,
      finalisedBy: null,
      changePoints: [],
    });
    const [row] = await reviewsOf(classes[0]);
    expect(row).toMatchObject({
      action: 'reopened',
      reason: 'Not yet',
      before: { label: 'final', points: [{ text: 'Fan speed' }] },
      after: { label: 'develop' },
    });
    expect(row!.after).not.toHaveProperty('points');
    await refused(() => sendReopen(setId), 422, 'CATALOG_NOT_FINAL');
    expect(texts(await finalise(setId))).toEqual([]);
  });

  it('is also there for a set that was recorded as Final', async () => {
    const [cls] = (await addModel()).classes;
    const setId = await record(cls!, newIds(), { label: 'final' });
    expect((await sendReopen(setId)).status).toBe(200);
    const [row] = await reviewsOf(cls!);
    expect(row).toMatchObject({ before: { label: 'final' }, after: { label: 'develop' } });
    expect(row!.before).not.toHaveProperty('points');
  });
});

describe('correcting a reviewed set', () => {
  it('gives a new set the review and copies of the points; the wrong one keeps its own', async () => {
    const eco = await addFunction();
    const { ids, setId, classes } = await sharedSet();
    const wrong = await finalise(
      setId,
      point('Eco', 'test_again', [eco, 'app']),
      point('Fan speed'),
    );
    const right = await correct(setId, { ...ids, swOutdoor: `${ids.swIndoor}-O` }, [classes[0].id]);
    const { label, finalisedAt, finalisedBy } = wrong;
    expect(right).toMatchObject({ label, finalisedAt, finalisedBy });
    const withoutId = (set: CatalogSetDetailDTO) => set.changePoints.map((p) => ({ ...p, id: 0 }));
    expect(withoutId(right)).toEqual(withoutId(wrong));
    // Copies: an edit of one set does not touch the other.
    expect((await sendPoints(right.id, { nothingChanged: true })).status).toBe(200);
    expect(texts(await getSet(setId))).toEqual(['Eco', 'Fan speed']);
  });

  it('merges nothing into a set that is there', async () => {
    const { setId, classes, spare } = await sharedSet();
    await finalise(setId, point('Fan speed'));
    const other = newIds();
    const otherId = await record(spare, other);
    await finalise(otherId, point('Colour'));
    const right = await correct(setId, other, [classes[0].id]);
    expect([right.id, ...texts(right)]).toEqual([otherId, 'Colour']);
  });

  it('that puts only a start right changes no point', async () => {
    const { ids, setId, classes } = await sharedSet();
    const wrong = await finalise(setId, point('Fan speed'));
    const period = { id: (await getClass(classes[0])).periods[0]!.id, validFrom: DAY };
    const body = { ...ids, classIds: [classes[0].id], reason: 'Read again', period };
    const right = expectBody<CatalogSetDetailDTO>(
      await lead.post(`${url(setId)}/correct`, body),
      200,
    );
    expect(right.changePoints).toEqual(wrong.changePoints);
  });

  it('and back brings the present label and points, not those of before', async () => {
    const { ids, setId, classes } = await sharedSet();
    const classIds = classes.map((c) => c.id);
    await finalise(setId, point('Old'));
    const typo = newIds();
    const { id: typoId } = await correct(setId, typo, classIds);
    const body = { points: [point('New')] };
    expect((await sendPoints(typoId, body)).status).toBe(200);
    const back = await correct(typoId, ids, classIds);
    expect([back.id, back.label, ...texts(back)]).toEqual([setId, 'final', 'New']);

    // Develop meanwhile: the set of before is still stored as Final.
    await correct(setId, typo, classIds);
    expect((await sendReopen(typoId)).status).toBe(200);
    const develop = await correct(typoId, ids, classIds);
    expect(develop).toMatchObject({ label: 'develop', finalisedAt: null, changePoints: [] });

    // Final meanwhile: the set of before is still stored as Develop.
    await correct(setId, typo, classIds);
    await finalise(typoId, point('Third'));
    const final = await correct(typoId, ids, classIds);
    expect([final.label, ...texts(final)]).toEqual(['final', 'Third']);
  });

  it('leaves nothing to change in a set that was corrected away', async () => {
    const { ids, setId, classes } = await sharedSet();
    await finalise(setId, point('Fan speed'));
    const right = await correct(
      setId,
      { ...ids, swOutdoor: `${ids.swIndoor}-O` },
      classes.map((c) => c.id),
    );
    // With the `updatedAt` of now: the change would reach no class and nobody would see it.
    for (const write of [
      () => sendPoints(setId, { points: [point('Colour')] }),
      () => sendReopen(setId),
      () => sendFinalise(setId, { nothingChanged: true }),
    ]) {
      const res = await refused(write, 409, 'CATALOG_CHANGED');
      expect(details(res)).toMatchObject({ changedBy: { username: 'lead' } });
    }
    expect(texts(await getSet(right.id))).toEqual(['Fan speed']);
  });

  it('is no back door: recording and correcting never give a set another label', async () => {
    const { ids, setId, spare, classes } = await sharedSet();
    const label = 'final';
    const res = await refused(() => sendSet(spare, ids, { label }), 409, 'CATALOG_SET_LABEL');
    expect(res.text).toContain('only Change to Final or Back to Develop changes it');
    const wrongId = await record(spare, newIds(), { label });
    await refused(
      () =>
        lead.post(`${url(wrongId)}/correct`, {
          ...ids,
          classIds: [spare.id],
          label,
          reason: 'Read again',
        }),
      409,
      'CATALOG_SET_LABEL',
    );
    await finalise(setId, point('Fan speed'));
    await refused(
      () => sendSet(classes[0], ids, { label: 'develop', validFrom: DAY }),
      422,
      'CATALOG_SAME_SET',
    );
    await refused(() => sendSet(spare, ids, { validFrom: DAY }), 409, 'CATALOG_SET_LABEL');
  });
});

describe('functions that change points name', () => {
  it('cannot be deleted, not even when the point is withdrawn', async () => {
    const eco = await addFunction();
    const { setId } = await sharedSet();
    await finalise(
      setId,
      point('Eco', 'test_again', [eco, 'app', 'remote']),
      point('Eco again', 'no_new_test', [eco, 'app']),
    );
    const remove = () => lead.delete(`/catalog/functions/${eco.id}`);
    const res = await refused(remove, 409, 'CATALOG_IN_USE');
    expect(details(res)).toEqual({ count: 2 });
    expect(await functionById(eco.id)).toMatchObject({ deletable: false, modelCount: 0 });
    expect((await sendReopen(setId)).status).toBe(200);
    await refused(remove, 409, 'CATALOG_IN_USE');
  });

  it('go to the target of a merge, doubles become one', async () => {
    const [target, duplicate] = [await addFunction(), await addFunction()];
    const { setId } = await sharedSet();
    const other = await sharedSet();
    await finalise(
      setId,
      point('Both', 'test_again', [target, 'app', 'remote'], [duplicate, 'app']),
      point('Duplicate', 'test_again', [duplicate, 'remote']),
    );
    await finalise(other.setId, point('Withdrawn', 'test_again', [duplicate, 'app']));
    expect((await sendReopen(other.setId)).status).toBe(200);
    const [open, untouched] = [await getSet(setId), await getSet(other.setId)];
    expectBody(
      await manager.post(`/catalog/functions/${target.id}/merge`, { fromId: duplicate.id }),
      200,
    );
    const set = await getSet(setId);
    expect(set.changePoints.map((p) => p.functions)).toMatchObject([
      [{ functionId: target.id, controlPaths: ['app', 'remote'] }],
      [{ functionId: target.id, controlPaths: ['remote'] }],
    ]);
    expect(set.changePoints.map((p) => p.functions.length)).toEqual([1, 1]);
    expect(await functionById(duplicate.id)).toBeUndefined();
    expect(await getSet(other.setId)).toEqual(untouched);
    // Who has the points open is told.
    const old = { nothingChanged: true, updatedAt: open.updatedAt };
    const res = await refused(() => sendPoints(setId, old), 409, 'CATALOG_CHANGED');
    expect(details(res)).toMatchObject({ changedBy: { username: 'manager' } });
  });
});

it('changes nothing when the save fails at the very end', async () => {
  const { ids, setId, classes } = await sharedSet();
  const draft = await sharedSet();
  await finalise(setId, point('Fan speed'));
  const writes = [
    () => sendFinalise(draft.setId, { points: [point('Colour')] }),
    () => sendPoints(setId, { points: [point('Colour')] }),
    () => sendReopen(setId),
    () =>
      lead.post(`${url(setId)}/correct`, {
        ...ids,
        swOutdoor: 'SW-LAST',
        classIds: [classes[0].id],
        reason: 'Read again',
      }),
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

describe('at the same time', () => {
  it('lets one of two people change a set to Final; the other learns who and when', async () => {
    const { setId } = await sharedSet();
    const mine = await finaliseBody(setId, { points: [point('Mine')] });
    const theirs = { ...mine, points: [point('Theirs')] };
    const [first, second] = (await together(
      () => lead.post(`${url(setId)}/finalise`, mine),
      () => manager.post(`${url(setId)}/finalise`, theirs),
    )) as [Response, Response];
    const saved = expectBody<CatalogSetDetailDTO>(first, 200);
    expect([second.status, errorCode(second)]).toEqual([409, 'CATALOG_CHANGED']);
    expect(details(second)).toEqual({
      changedBy: expect.objectContaining({ username: 'lead' }),
      changedAt: saved.updatedAt,
    });
    expect(texts(await getSet(setId))).toEqual(['Mine']);
  });

  it('lets one of an edit and Back to Develop win', async () => {
    const { setId } = await sharedSet();
    const { updatedAt } = await finalise(setId, point('Fan speed'));
    const edit = { points: [point('Colour')], reason: 'Looked again', updatedAt };
    const replies = await together(
      () => manager.post(`${url(setId)}/back-to-develop`, { reason: 'Not yet', updatedAt }),
      () => lead.put(`${url(setId)}/change-points`, edit),
    );
    expect(replies.map((r) => errorCode(r) ?? r.status)).toEqual([200, 'CATALOG_CHANGED']);
    expect(await getSet(setId)).toMatchObject({ label: 'develop', changePoints: [] });
  });

  it('never makes a set Final for a class that gets it meanwhile', async () => {
    const a = await sharedSet();
    const body = await finaliseBody(a.setId, { nothingChanged: true });
    const recording = {
      ...a.ids,
      label: 'develop',
      validFrom: null,
      currentPeriodId: null,
    };
    const [recorded, final] = (await together(
      () => manager.post(`/catalog/classes/${a.spare.id}/configurations`, recording),
      () => lead.post(`${url(a.setId)}/finalise`, body),
    )) as [Response, Response];
    expect(recorded.status).toBe(201);
    expect([final.status, errorCode(final)]).toEqual([409, 'CATALOG_CHANGED']);
    expect(details(final)).toMatchObject({ changedBy: { username: 'manager' } });
  });

  it('takes a merge or a delete of a function either before or after', async () => {
    const outcomes = [];
    const functionsFirst = (...sends: Send[]) =>
      queued(
        t,
        (tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('catalog_functions'))`,
        sends,
      );
    for (const action of ['merge', 'delete'] as const) {
      for (const finaliseFirst of [true, false]) {
        const [target, fn] = [await addFunction(), await addFunction()];
        const { setId } = await sharedSet();
        const body = await finaliseBody(setId, {
          points: [point('Eco', 'test_again', [fn, 'app'])],
        });
        const finalising = () => lead.post(`${url(setId)}/finalise`, body);
        const taking = () =>
          action === 'merge'
            ? manager.post(`/catalog/functions/${target.id}/merge`, { fromId: fn.id })
            : manager.delete(`/catalog/functions/${fn.id}`);
        const replies = await functionsFirst(
          ...(finaliseFirst ? [finalising, taking] : [taking, finalising]),
        );
        const { changePoints } = await getSet(setId);
        const names = changePoints.flatMap((p) => p.functions.map((f) => f.functionId));
        outcomes.push([
          action,
          ...replies.map((r) => errorCode(r) ?? r.status),
          names.map((id) => (id === target.id ? 'target' : 'own')),
        ]);
      }
    }
    expect(outcomes).toEqual([
      ['merge', 200, 200, ['target']],
      ['merge', 200, 'CATALOG_CHANGED', []],
      ['delete', 200, 'CATALOG_IN_USE', ['own']],
      ['delete', 204, 'CATALOG_CHANGED', []],
    ]);
  });

  it('gets no deadlock with a rename, a correction and a merge', async () => {
    const [target, duplicate] = [await addFunction(), await addFunction()];
    const { ids, setId, classes } = await sharedSet();
    const { updatedAt } = await finalise(setId, point('Eco', 'test_again', [duplicate, 'app']));
    const model = expectBody<CatalogModelDetailDTO>(
      await lead.get(`/catalog/models/${classes[1].modelId}`),
      200,
    );
    const replies = await queued(
      t,
      (tx) => tx.$queryRaw`SELECT id FROM catalog_models WHERE id = ${model.id} FOR UPDATE`,
      [
        // Holds the sets, the functions and the first model, and waits for the second one.
        () =>
          lead.put(`${url(setId)}/change-points`, {
            points: [point('Fan', 'test_again', [duplicate, 'app'])],
            reason: 'Looked again',
            updatedAt,
          }),
        () =>
          manager.patch(`/catalog/models/${model.id}`, {
            updatedAt: model.updatedAt,
            code: model.code.replace('X', 'Y'),
          }),
        () =>
          manager.post(`${url(setId)}/correct`, {
            ...ids,
            swOutdoor: `${ids.swIndoor}-O`,
            classIds: classes.map((c) => c.id),
            reason: 'Read again',
          }),
        () => manager.post(`/catalog/functions/${target.id}/merge`, { fromId: duplicate.id }),
      ],
    );
    expect(replies.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    const now = (await getClass(classes[0])).currentSet!;
    expect((await getSet(now.id)).changePoints).toMatchObject([
      { text: 'Fan', functions: [{ functionId: target.id }] },
    ]);
  });
});
