/**
 * A SW/EEPROM set that was corrected away (a typing mistake) and is recorded again counts as a new
 * set: by hand and by the Excel import. Correcting to it is the other path and stays as it was.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import type {
  CatalogClassDTO,
  CatalogFunctionDTO,
  CatalogHistoryEntryDTO,
  CatalogIds,
  CatalogImportPreviewDTO,
  CatalogModelDetailDTO,
  CatalogSetDetailDTO,
  CatalogSetLabel,
} from '@tmt/shared';
import type { Response } from 'supertest';
import { details, expectRefused } from './catalog-helpers.js';
import {
  answerAll,
  emptyCatalog,
  importsAs,
  newsOf,
  NOTHING,
  workbook,
  type Decisions,
  type Imports,
  type SheetModel,
} from './catalog-import-helpers.js';
import {
  createProject,
  createTestApp,
  createUser,
  expectBody,
  login,
  type Client,
  type TestApp,
} from './helpers.js';

const DAY = '2025-05-20';

let t: TestApp;
let lead: Client;
let imports: Imports;

beforeAll(async () => {
  t = await createTestApp();
  const userId = (await createUser(t.prisma, 'lead')).id;
  await createProject(t.prisma, 'AGN', [{ userId, role: 'lead' }]);
  lead = await login(t, 'lead');
  imports = importsAs(t, lead);
});
afterAll(() => t.close());
beforeEach(() => emptyCatalog(t));

// ---------------------------------------------------------------- what people do

let no = 0;

/** Indoor IDs only, as a file gives them for a class that is new. */
const newIds = (): CatalogIds => {
  no += 1;
  return {
    swIndoor: `SW-${7000 + no}`,
    swOutdoor: '',
    eepromIndoor: `EE-${7000 + no}`,
    eepromOutdoor: '',
  };
};

/** A model with a class 25. */
async function addModel(code: string, marketStatus = 'current'): Promise<CatalogModelDetailDTO> {
  const size = await t.prisma.db.catalogSize.upsert({
    where: { size: 25 },
    create: { size: 25 },
    update: {},
  });
  const body = { code, markets: ['TH'], marketStatus, gen: 'G1', sizeIds: [size.id] };
  return expectBody(await lead.post('/catalog/models', body), 201);
}

const addClass = async (code: string) => (await addModel(code)).classes[0]!;

const getClass = async ({ id, modelId }: CatalogClassDTO) =>
  expectBody<CatalogModelDetailDTO>(await lead.get(`/catalog/models/${modelId}`), 200).classes.find(
    (c) => c.id === id,
  )!;

async function sendSet(
  cls: CatalogClassDTO,
  ids: CatalogIds,
  label: CatalogSetLabel,
): Promise<Response> {
  const current = (await getClass(cls)).periods.find((p) => p.validTo === null);
  return lead.post(`/catalog/classes/${cls.id}/configurations`, {
    ...ids,
    label,
    validFrom: current ? DAY : null,
    currentPeriodId: current?.id ?? null,
  });
}

/** The id of the set the class has now. */
const record = async (cls: CatalogClassDTO, ids: CatalogIds, label: CatalogSetLabel = 'develop') =>
  expectBody<CatalogClassDTO>(await sendSet(cls, ids, label), 201).currentSet!.id;

const url = (setId: number) => `/catalog/configurations/${setId}`;
const getSet = async (setId: number) =>
  expectBody<CatalogSetDetailDTO>(await lead.get(url(setId)), 200);

const correct = async (wrongId: number, ids: CatalogIds, classIds: number[], label?: string) =>
  expectBody<CatalogSetDetailDTO>(
    await lead.post(`${url(wrongId)}/correct`, { ...ids, classIds, label, reason: 'Read again' }),
    200,
  );

async function finalise(setId: number, text: string): Promise<CatalogSetDetailDTO> {
  const { updatedAt, currentClasses } = await getSet(setId);
  const fn = expectBody<CatalogFunctionDTO>(
    await lead.post('/catalog/functions', { groupName: 'Points', name: `F ${no++}` }),
    201,
  );
  const functions = [{ functionId: fn.id, controlPaths: ['app'] }];
  const points = [{ text, decision: 'test_again', reason: `Why ${text}`, functions }];
  const classIds = currentClasses.map((c) => c.id);
  return expectBody(
    await lead.post(`${url(setId)}/finalise`, { points, updatedAt, classIds }),
    200,
  );
}

type Before = 'develop' | 'final' | 'reviewed';

/**
 * Records `ids` for a class of `code` and then corrects them to others, so that the set of `ids` is
 * a record that was corrected away. `before` = what it is at that time.
 */
async function correctedAway(ids: CatalogIds, before: Before, code = 'ACA**A') {
  const cls = await addClass(code);
  const setId = await record(cls, ids, before === 'final' ? 'final' : 'develop');
  if (before === 'reviewed') await finalise(setId, 'Fan speed');
  const right = await correct(setId, newIds(), [cls.id]);
  return { setId, right };
}

const stored = (setId: number) =>
  t.prisma.db.catalogConfiguration.findUniqueOrThrow({ where: { id: setId } });
const storedPoints = (setId: number) =>
  t.prisma.db.catalogChangePoint.findMany({ where: { configurationId: setId } });

const history = async (modelId: number) =>
  expectBody<CatalogHistoryEntryDTO[]>(await lead.get(`/catalog/history?modelId=${modelId}`), 200);

/** The rows that tell what a set lost when it was recorded again. */
const drops = (rows: CatalogHistoryEntryDTO[]) =>
  rows.filter((r) => r.entityType === 'configuration' && r.action === 'recorded');

/** The rows that tell what a set lost when a correction gave it a class again. */
const correctionDrops = (rows: CatalogHistoryEntryDTO[]) =>
  rows.filter((r) => r.entityType === 'configuration' && r.action === 'corrected');

// ---------------------------------------------------------------- by hand

describe('recorded again by hand', () => {
  it.each([
    ['reviewed', 'develop'],
    ['reviewed', 'final'],
    ['final', 'develop'],
    ['develop', 'final'],
  ] as const)(
    'a %s set recorded as %s takes that label and nothing else',
    async (before, label) => {
      const ids = newIds();
      const { setId, right } = await correctedAway(ids, before);
      const cls = await addClass('ACB**B');

      expect(await record(cls, ids, label)).toBe(setId);
      expect(await getSet(setId)).toMatchObject({
        label,
        finalisedAt: null,
        finalisedBy: null,
        changePoints: [],
      });
      expect(await stored(setId)).toMatchObject({ correctedToId: null, finalisedById: null });
      expect((await getClass(cls)).periods[0]!.set).toMatchObject({
        label,
        finalisedAt: null,
        changePointCounts: { test_again: 0, no_new_test: 0 },
      });
      // The points stay in the database, withdrawn; the right set keeps its own copies.
      const points = before === 'reviewed' ? 1 : 0;
      const old = await storedPoints(setId);
      expect(old).toHaveLength(points);
      expect(old.every((p) => p.withdrawnAt !== null)).toBe(true);
      expect((await getSet(right.id)).changePoints).toHaveLength(points);

      const rows = await history(cls.modelId);
      const [dropped] = drops(rows);
      expect(drops(rows)).toHaveLength(1);
      expect(dropped).toMatchObject({
        entityId: setId,
        classId: cls.id,
        modelId: cls.modelId,
        size: 25,
        user: { username: 'lead' },
        before: { ...ids, label: before === 'develop' ? 'develop' : 'final' },
        after: { ...ids, label },
      });
      expect(dropped!.before!.points?.map((p) => p.text)).toEqual(
        before === 'reviewed' ? ['Fan speed'] : undefined,
      );
      expect(dropped!.after).not.toHaveProperty('points');
      const recorded = rows.find((r) => r.entityType === 'class' && r.action === 'recorded')!;
      expect(dropped!.operationId).toBe(recorded.operationId);
      expect(recorded.after).toMatchObject({ ...ids, label });
    },
  );

  it('tells of no drop when there is nothing to lose', async () => {
    const ids = newIds();
    await correctedAway(ids, 'develop');
    const cls = await addClass('ACB**B');
    await record(cls, ids, 'develop');
    expect(drops(await history(cls.modelId))).toEqual([]);
  });

  it('is like any set afterwards: another label is refused, and it can be changed to Final', async () => {
    const ids = newIds();
    const { setId } = await correctedAway(ids, 'reviewed');
    await record(await addClass('ACB**B'), ids, 'develop');
    const other = await addClass('ACC**C');
    const res = await expectRefused(
      t,
      () => sendSet(other, ids, 'final'),
      409,
      'CATALOG_SET_LABEL',
    );
    expect(details(res)).toMatchObject({ label: 'develop' });
    const set = await finalise(setId, 'Colour');
    expect(set.changePoints.map((p) => p.text)).toEqual(['Colour']);
  });

  it('leaves undoing a typing mistake as it was: the wrong set gives label and points', async () => {
    const ids = newIds();
    const cls = await addClass('ACA**A');
    const setId = await record(cls, ids);
    await finalise(setId, 'Old');
    const typo = await correct(setId, newIds(), [cls.id]);
    const { updatedAt } = await getSet(typo.id);
    expectBody(
      await lead.post(`${url(typo.id)}/back-to-develop`, { reason: 'Not yet', updatedAt }),
      200,
    );

    const back = await correct(typo.id, ids, [cls.id]);
    expect(back).toMatchObject({ id: setId, label: 'develop', finalisedAt: null });
    expect(back.changePoints).toEqual([]);
    const rows = await history(cls.modelId);
    expect(drops(rows)).toEqual([]);
    // Its own label and points were not those of the wrong set any more.
    expect(correctionDrops(rows)).toMatchObject([
      {
        entityId: setId,
        reason: 'Read again',
        before: { label: 'final', points: [{ text: 'Old' }] },
        after: { label: 'develop' },
      },
    ]);
  });
});

describe('given to a class again by a correction', () => {
  it.each([
    ['reviewed', 'develop'],
    ['reviewed', 'reviewed'],
    ['final', 'develop'],
    ['develop', 'reviewed'],
  ] as const)('a %s set tells what it lost to a %s one', async (before, wrong) => {
    const ids = newIds();
    const { setId } = await correctedAway(ids, before);
    const classes = [await addClass('ACB**B'), await addClass('ACC**C')];
    const wrongIds = newIds();
    const wrongId = await record(classes[0]!, wrongIds);
    await record(classes[1]!, wrongIds);
    if (wrong === 'reviewed') await finalise(wrongId, 'Colour');

    const right = await correct(
      wrongId,
      ids,
      classes.map((c) => c.id),
    );
    const now = wrong === 'reviewed' ? 'final' : 'develop';
    const points = wrong === 'reviewed' ? ['Colour'] : [];
    expect(right).toMatchObject({ id: setId, label: now });
    expect(right.changePoints.map((p) => p.text)).toEqual(points);

    // One row for each class, so that the history of both tells it.
    for (const cls of classes) {
      const rows = await history(cls.modelId);
      const [dropped, ...others] = correctionDrops(rows);
      expect(others).toEqual([]);
      expect(dropped).toMatchObject({
        entityId: setId,
        classId: cls.id,
        reason: 'Read again',
        before: { ...ids, label: before === 'develop' ? 'develop' : 'final' },
        after: { ...ids, label: now },
      });
      expect(dropped!.before!.points?.map((p) => p.text)).toEqual(
        before === 'reviewed' ? ['Fan speed'] : undefined,
      );
      expect(dropped!.after!.points?.map((p) => p.text) ?? []).toEqual(points);
      const corrected = rows.find((r) => r.entityType === 'class' && r.action === 'corrected')!;
      expect(dropped!.operationId).toBe(corrected.operationId);
    }
  });

  it.each(['reviewed', 'final', 'develop'] as const)(
    'tells of no drop when a mistake in a %s set is undone at once',
    async (before) => {
      const ids = newIds();
      const { setId, right } = await correctedAway(ids, before);
      const { id, modelId } = right.currentClasses[0]!;
      const back = await correct(right.id, ids, [id]);
      expect(back.id).toBe(setId);
      expect(back.changePoints).toHaveLength(before === 'reviewed' ? 1 : 0);
      expect(correctionDrops(await history(modelId))).toEqual([]);
    },
  );
});

/** Two new classes record the same corrected-away set at once. */
const sendBoth = async (labels: readonly CatalogSetLabel[]) => {
  const ids = newIds();
  const { setId } = await correctedAway(ids, 'reviewed');
  const classes = [await addClass('ACB**B'), await addClass('ACC**C')];
  const results = await Promise.all(classes.map((cls, i) => sendSet(cls, ids, labels[i]!)));
  const dropRows = await t.prisma.db.catalogChange.count({
    where: { entityType: 'configuration', action: 'recorded' },
  });
  return { setId, results, dropRows };
};

describe('recorded again at the same time, or around an undo', () => {
  it('tells of the drop once when two classes send the same label', async () => {
    const { setId, results, dropRows } = await sendBoth(['develop', 'develop']);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(dropRows).toBe(1);
    expect(await getSet(setId)).toMatchObject({ label: 'develop', changePoints: [] });
  });

  it('lets the first of two labels stand and refuses the second', async () => {
    const { setId, results, dropRows } = await sendBoth(['develop', 'final']);
    expect(results.map((r) => r.status).toSorted()).toEqual([201, 409]);
    const refused = results.find((r) => r.status === 409)!;
    expect(refused.body).toMatchObject({ error: { code: 'CATALOG_SET_LABEL' } });
    const won = results[0]!.status === 201 ? 'develop' : 'final';
    expect((await getSet(setId)).label).toBe(won);
    expect(dropRows).toBe(1);
  });

  it('keeps the new label when a correction is undone after another class recorded it', async () => {
    const ids = newIds();
    const first = await addClass('ACA**A');
    const setId = await record(first, ids);
    await finalise(setId, 'Fan speed');
    const typo = await correct(setId, newIds(), [first.id]);
    await record(await addClass('ACB**B'), ids, 'develop');

    const body = { ...ids, classIds: [first.id], reason: 'Undo' };
    const res = await expectRefused(
      t,
      () => lead.post(`${url(typo.id)}/correct`, { ...body, label: 'final' }),
      409,
      'CATALOG_SET_LABEL',
    );
    expect(details(res)).toMatchObject({ label: 'develop' });
    const back = await correct(typo.id, ids, [first.id], 'develop');
    expect(back).toMatchObject({ id: setId, label: 'develop', finalisedAt: null });
    expect(back.changePoints).toEqual([]);
    expect(back.currentClasses).toHaveLength(2);
    expect((await stored(typo.id)).correctedToId).toBe(setId);
  });
});

describe('recorded again by the class that was corrected', () => {
  it('ends the right set on that day and starts the old one as new', async () => {
    const ids = newIds();
    const { setId, right } = await correctedAway(ids, 'reviewed');
    const { id, modelId } = (await getSet(right.id)).currentClasses[0]!;
    const own = await getClass({ id, modelId } as CatalogClassDTO);

    expect(await record(own, ids, 'develop')).toBe(setId);
    const periods = (await getClass(own)).periods;
    expect(periods.find((p) => p.set.id === right.id)!.validTo).toBe(DAY);
    expect(periods.find((p) => p.validTo === null)!.set).toMatchObject({
      id: setId,
      label: 'develop',
      finalisedAt: null,
    });
    expect((await getSet(setId)).changePoints).toEqual([]);
    expect(drops(await history(modelId))).toHaveLength(1);
  });
});

// ---------------------------------------------------------------- by import

/** A row of a file with the indoor IDs of `ids`. */
const sheet = (code: string, ids: CatalogIds, status = 'CUR'): SheetModel => ({
  code,
  sw: ids.swIndoor,
  eeprom: ids.eepromIndoor,
  gen: 'G1',
  market: 'TH',
  status,
});

const fill = (code: string) => ({ code, action: 'fill', size: 25, addSize: true }) as const;

const idChanges = <T extends { changes: CatalogImportPreviewDTO['changes'] }>({ changes }: T) =>
  changes.filter((c) => c.kind === 'ids');

/** Preview with these answers, confirm, and read the stored summary again. */
async function importFile(models: SheetModel[], answers: NonNullable<Decisions['ids']>) {
  const file = await workbook(models);
  const asked = await imports.preview(file);
  const decisions = answerAll(answers)(asked);
  const planned = await imports.preview(file, decisions);
  const res = await imports.confirmRequest(file, planned.fingerprint, decisions);
  const { id } = expectBody<{ id: number }>(res, 201);
  const done = expectBody<CatalogImportPreviewDTO>(await lead.get(`/catalog/imports/${id}`), 200);
  expect(idChanges(done).map((c) => c.after)).toEqual(idChanges(planned).map((c) => c.after));
  return { file, asked, planned, done, id };
}

describe('recorded again by the Excel import', () => {
  it.each([
    ['reviewed', 'NEW', 'develop'],
    ['final', 'NEW', 'develop'],
    ['develop', 'CUR', 'final'],
  ] as const)(
    'a %s set for a model that is %s is previewed and stored as %s',
    async (before, status, label) => {
      const ids = newIds();
      const { setId } = await correctedAway(ids, before);

      const { file, asked, planned, done, id } = await importFile(
        [sheet('ACB**B', ids, status)],
        [fill('ACB**B')],
      );
      expect(asked.ids[0]!.newClass).toEqual({ ids, label, labelFixed: false });
      expect(planned.problems).toEqual([]);
      expect(idChanges(planned)).toMatchObject([{ after: { ...ids, label } }]);
      expect(idChanges(done)).toMatchObject([{ after: { ...ids, label } }]);

      expect(await getSet(setId)).toMatchObject({ label, finalisedAt: null, changePoints: [] });
      expect((await storedPoints(setId)).every((p) => p.withdrawnAt !== null)).toBe(true);
      const { modelId } = (await getSet(setId)).currentClasses[0]!;
      const rows = await history(modelId);
      expect(drops(rows)).toMatchObject([
        {
          entityId: setId,
          import: { id },
          before: { label: before === 'develop' ? 'develop' : 'final' },
          after: { label },
        },
      ]);
      expect(newsOf(await imports.preview(file))).toEqual(NOTHING);
    },
  );

  it('takes the label that was chosen, and one row tells of the drop for two models', async () => {
    const ids = newIds();
    const { setId } = await correctedAway(ids, 'reviewed');
    const { planned, done } = await importFile(
      [sheet('ACB**B', ids, 'NEW'), sheet('ACC**C', ids, 'NEW')],
      [
        { ...fill('ACB**B'), label: 'final' },
        { ...fill('ACC**C'), label: 'final' },
      ],
    );
    expect(planned.problems).toEqual([]);
    expect(idChanges(done).map((c) => c.after.label)).toEqual(['final', 'final']);
    const set = await getSet(setId);
    expect(set).toMatchObject({ label: 'final', finalisedAt: null, changePoints: [] });
    expect(set.currentClasses).toHaveLength(2);
    const all = await t.prisma.db.catalogChange.findMany({
      where: { entityType: 'configuration', action: 'recorded' },
    });
    expect(all).toHaveLength(1);
  });

  it('keeps the review of a set that a correction of the same file takes a class from', async () => {
    const [typed, right] = [newIds(), newIds()];
    const cls = await addClass('ACA**A');
    const setId = await record(cls, typed);
    await finalise(setId, 'Fan speed');

    // One row says the class was wrong about `typed`; the other one that its unit has `typed`.
    const { planned, done } = await importFile(
      [sheet('ACA**A', right), sheet('ACB**B', typed)],
      [{ code: 'ACA**A', action: 'correct', size: 25, reason: 'Typing mistake' }, fill('ACB**B')],
    );
    expect(planned.problems).toEqual([]);
    expect(idChanges(done).map((c) => c.after.label)).toEqual(['final', 'final']);
    const set = await getSet(setId);
    expect(set).toMatchObject({ label: 'final', finalisedAt: expect.any(String) });
    expect(set.changePoints.map((p) => p.text)).toEqual(['Fan speed']);
    expect(set.currentClasses).toHaveLength(1);
    const corrected = (await getClass(cls)).currentSet!.id;
    expect((await getSet(corrected)).changePoints.map((p) => p.text)).toEqual(['Fan speed']);
    expect(drops(await history(set.currentClasses[0]!.modelId))).toEqual([]);
  });

  // In the middle of these files a set has no class for a moment. That is no typing mistake.
  it.each(['swap', 'chain'] as const)(
    'stores what it previewed when the corrections of one file are a %s',
    async (shape) => {
      const [a, b, c] = [newIds(), newIds(), newIds()];
      const [first, second] = [await addClass('ACA**A'), await addClass('ACB**B')];
      const setA = await record(first, a);
      await finalise(setA, 'Fan speed');
      // The swap: A to B and B to A. The chain: A to B and C to A.
      const [other, otherIds] = shape === 'swap' ? [b, b] : [c, c];
      const setOther = await record(second, otherIds);

      const { planned, done } = await importFile(
        [sheet('ACA**A', shape === 'swap' ? other : b), sheet('ACB**B', a)],
        ['ACA**A', 'ACB**B'].map((code) => ({
          code,
          action: 'correct' as const,
          size: 25,
          reason: 'Typing mistake',
        })),
      );
      expect(planned.problems).toEqual([]);
      const labels = idChanges(done).map((change) => [change.after.swIndoor, change.after.label]);
      expect(labels).toEqual([
        [b.swIndoor, shape === 'swap' ? 'develop' : 'final'],
        [a.swIndoor, 'final'],
      ]);

      const set = await getSet(setA);
      expect(set).toMatchObject({ label: 'final', finalisedAt: expect.any(String) });
      expect(set.changePoints.map((p) => p.text)).toEqual(['Fan speed']);
      expect((await getClass(second)).currentSet).toMatchObject({ id: setA, label: 'final' });
      const rightId = (await getClass(first)).currentSet!.id;
      expect((await getSet(rightId)).label).toBe(shape === 'swap' ? 'develop' : 'final');
      expect((await stored(setA)).correctedToId).toBeNull();
      // Only a set that no class has at the end is marked.
      expect((await stored(setOther)).correctedToId).toBe(shape === 'swap' ? null : setA);
    },
  );

  it('gives each right set the review when two classes of a file correct one set', async () => {
    const ids = newIds();
    const classes = [await addClass('ACA**A'), await addClass('ACB**B')];
    const setId = await record(classes[0]!, ids);
    await record(classes[1]!, ids);
    await finalise(setId, 'Fan speed');

    const { planned } = await importFile(
      [sheet('ACA**A', newIds()), sheet('ACB**B', newIds())],
      ['ACA**A', 'ACB**B'].map((code) => ({
        code,
        action: 'correct' as const,
        size: 25,
        reason: 'Typing mistake',
      })),
    );
    expect(planned.problems).toEqual([]);
    for (const cls of classes) {
      const right = await getSet((await getClass(cls)).currentSet!.id);
      expect(right.changePoints.map((p) => p.text)).toEqual(['Fan speed']);
    }
    expect((await stored(setId)).correctedToId).not.toBeNull();
  });

  it('gives it the review of a set corrected to it, also when the same file records it', async () => {
    const ids = newIds();
    const { setId } = await correctedAway(ids, 'reviewed', 'ACC**C');
    const first = await addClass('ACA**A');
    const wrongId = await record(first, newIds());
    await finalise(wrongId, 'Colour');

    const { planned, done, id } = await importFile(
      [sheet('ACA**A', ids), sheet('ACB**B', ids)],
      [{ code: 'ACA**A', action: 'correct', size: 25, reason: 'Typing mistake' }, fill('ACB**B')],
    );
    expect(planned.problems).toEqual([]);
    expect(idChanges(done).map((c) => c.after.label)).toEqual(['final', 'final']);
    const set = await getSet(setId);
    expect(set).toMatchObject({ label: 'final', finalisedAt: expect.any(String) });
    expect(set.changePoints.map((p) => p.text)).toEqual(['Colour']);
    expect(set.currentClasses).toHaveLength(2);
    expect(correctionDrops(await history(first.modelId))).toMatchObject([
      {
        entityId: setId,
        import: { id },
        reason: 'Typing mistake',
        before: { label: 'final', points: [{ text: 'Fan speed' }] },
        after: { label: 'final', points: [{ text: 'Colour' }] },
      },
    ]);
  });

  it('previews a correction to such a set with the label of the wrong one', async () => {
    const ids = newIds();
    const { setId } = await correctedAway(ids, 'final');
    const wrong = newIds();
    const cls = await addClass('ACB**B');
    await record(cls, wrong, 'develop');

    const { planned, done } = await importFile(
      [sheet('ACB**B', ids)],
      [{ code: 'ACB**B', action: 'correct', size: 25, reason: 'Typing mistake' }],
    );
    expect(planned.ids[0]!.classes[0]!.correction).toMatchObject({ ids, label: 'develop' });
    expect(idChanges(planned)).toMatchObject([{ action: 'correct', after: { label: 'develop' } }]);
    expect(idChanges(done)).toMatchObject([{ after: { label: 'develop' } }]);
    expect(await getSet(setId)).toMatchObject({ label: 'develop', changePoints: [] });
    expect((await getClass(cls)).currentSet).toMatchObject({ id: setId, label: 'develop' });
  });

  it('refuses the confirm when the set was corrected away, or used again, after the preview', async () => {
    const ids = newIds();
    const cls = await addClass('ACA**A');
    const setId = await record(cls, ids);
    await finalise(setId, 'Fan speed');
    const file = await workbook([sheet('ACB**B', ids)]);
    const previewNow = async () => {
      const decisions = answerAll([fill('ACB**B')])(await imports.preview(file));
      return { decisions, ...(await imports.preview(file, decisions)) };
    };
    const refused = async (planned: Awaited<ReturnType<typeof previewNow>>) => {
      const res = await imports.confirmRequest(file, planned.fingerprint, planned.decisions);
      expect(res.body).toMatchObject({ error: { code: 'CATALOG_IMPORT_CHANGED' } });
    };

    const whileInUse = await previewNow();
    await correct(setId, newIds(), [cls.id]);
    await refused(whileInUse);

    const whileAway = await previewNow();
    await record(await addClass('ACC**C'), ids, 'develop');
    await refused(whileAway);
    expect(await getSet(setId)).toMatchObject({ label: 'develop', changePoints: [] });
  });
});
