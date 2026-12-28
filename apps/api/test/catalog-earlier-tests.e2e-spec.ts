/** What was already tested on a unit: Compare, the page of a model, and who sees what of the runs. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type {
  CatalogCompareDTO,
  CatalogCompareUnitDTO,
  CatalogEarlierTestDTO,
  CatalogModelDetailDTO,
  CatalogModelDTO,
  CatalogModelRunDTO,
  CatalogProposalCountDTO,
  Paged,
  ResultStatus,
} from '@tmt/shared';
import pg from 'pg';
import { details } from './catalog-helpers.js';
import { HIDDEN, ids, PROPOSALS, shownOf } from './catalog-proposal-helpers.js';
import { tokenClient, type ServerClass, type ServerModel } from './catalog-server-helpers.js';
import { anon, API, errorCode, expectBody, type Client } from './helpers.js';
import { NOT_READ, setupRunUnits, type RunOptions, type RunUnits } from './run-unit-helpers.js';

const NOW = ids('SW-1', 'EE-1');
const NEXT = ids('SW-2', 'EE-2');
const isNew = { kind: 'new_configuration', label: 'develop' } as const;

type Reader = Pick<Client, 'get'>;

let c: RunUnits;
let model: ServerModel;
let c25: ServerClass;
let c35: ServerClass;
let serial = 0;

beforeAll(async () => {
  c = await setupRunUnits();
});
afterAll(() => c.t.close());
beforeEach(async () => {
  await c.reset();
  model = await c.addClasses('ACU**X', [25, 35]);
  [c25, c35] = model.classes as [ServerClass, ServerClass];
  await c.record(c25, NOW, { validFrom: '2026-12-01' });
  await c.record(c35, NOW, { validFrom: '2026-12-01' });
});

const db = () => c.t.prisma.db;
/** Gives the two cases of a run these results. */
const results = async (runId: number, ...statuses: ResultStatus[]) => {
  const cases = await db().runCase.findMany({ where: { runId }, orderBy: { id: 'asc' } });
  for (const [i, status] of statuses.entries())
    await db().runCase.update({ where: { id: cases[i]!.id }, data: { status } });
};
interface Tested extends RunOptions {
  cls?: ServerClass;
  read?: typeof NOW;
  results?: ResultStatus[];
}
/** A run that read the IDs of the class and has results. */
const tested = async (
  code = `T-${++serial}`,
  { cls = c25, read = NOW, results: cases = ['ok', 'ok'], ...run }: Tested = {},
) => {
  const id = await c.makeRun(code, run);
  await c.read(id, cls, read, read === NOW ? { label: 'develop' } : isNew);
  await results(id, ...cases);
  return id;
};
const compare = async (who: Reader = c.as.tester) =>
  expectBody<CatalogCompareDTO>(await who.get('/catalog/compare'), 200);
const unitOf = async (cls: ServerClass, who?: Reader): Promise<CatalogCompareUnitDTO> =>
  (await compare(who)).units.find((u) => u.classId === cls.id)!;
const runIds = (tests: readonly CatalogEarlierTestDTO[]) =>
  tests.map((t) => Number(t.evidenceNo.slice(2)));
const page = async (who: Reader = c.as.tester) =>
  expectBody<CatalogModelDetailDTO>(await who.get(`/catalog/models/${model.id}`), 200);
const runsOf = async (query = '', who: Reader = c.as.tester) =>
  expectBody<Paged<CatalogModelRunDTO>>(
    await who.get(`/catalog/models/${model.id}/runs?${query}`),
    200,
  );

describe('what counts as an earlier test', () => {
  it('needs a set and a case that is OK, OK with condition or NG', async () => {
    const good = [
      await tested('OK', { results: ['ok', 'untested'] }),
      await tested('COND', { results: ['ok_cond', 'na'] }),
      await tested('NG', { results: ['ng', 'untested'] }),
    ];
    await tested('NONE', { results: [] });
    await tested('BLOCKED', { results: ['blocked', 'blocked'] });
    await tested('SKIPPED', { results: ['nt', 'na'] });
    // No unit at all.
    await results(await c.makeRun('PLAIN'), 'ok');
    // Waiting, and only copied.
    await tested('WAITS', { read: NEXT });
    const copy = expectBody<{ id: number }>(
      await c.as.tester.post(`${c.units.P}/runs/${good[0]}/duplicate`, { code: 'COPY' }),
      201,
    );
    await results(copy.id, 'ok', 'ok');

    const unit = await unitOf(c25);
    expect(runIds(unit.tests).toSorted((a, b) => a - b)).toEqual(good);
    expect(unit.previous).toBeNull();
    // The same four IDs in another class are not a test of it.
    expect((await unitOf(c35)).tests).toEqual([]);
  });

  it('a rejected or withdrawn reading is no test, an approved one is', async () => {
    const run = await tested(undefined, { read: NEXT });
    const [waits] = (await c.list('status=waiting')).items;
    await c.reject(waits!.id);
    expect((await unitOf(c25)).tests).toEqual([]);

    const other = await tested(undefined, { read: NEXT });
    const [again] = (await c.list('status=waiting')).items;
    await c.approve(again!.id);
    const unit = await unitOf(c25);
    expect(runIds(unit.tests)).toEqual([other]);
    expect(runIds(unit.tests)).not.toContain(run);
  });

  it('says what the cases say, and follows the plan', async () => {
    const plan = await c.addPlan();
    await tested('A', { plan, results: ['ok', 'untested'], testedDate: '2026-12-22' });
    await tested('B', { plan, results: ['ng', 'untested'], testedDate: '2026-12-21' });
    await tested('C', { plan, results: ['ok', 'nt'], testedDate: '2026-12-20' });
    await tested('D', { plan, results: ['ok', 'ok_cond'], testedDate: '2026-12-19' });
    await tested('E', { plan, results: ['ok', 'na'], testedDate: '2026-12-18' });
    const states = async () =>
      (await unitOf(c25)).tests.map((t) => [t.runCode, t.state, t.cases, t.suite]);
    const rest = [
      ['B', 'ng', 1, 'Unit tests'],
      ['C', 'nt', 1, 'Unit tests'],
      ['D', 'ok_cond', 1, 'Unit tests'],
      ['E', 'done', 0, 'Unit tests'],
    ];
    expect(await states()).toEqual([['A', 'in_progress', 0, 'Unit tests'], ...rest]);
    await db().testPlan.update({ where: { id: plan.id }, data: { status: 'completed' } });
    expect(await states()).toEqual([['A', 'no_result', 1, 'Unit tests'], ...rest]);
  });

  it('goes by test date; without one by the day the unit was recorded', async () => {
    const old = await tested(undefined, { testedDate: '2026-12-02' });
    const none = await tested(undefined, { testedDate: null });
    const recent = await tested(undefined, { testedDate: '2026-12-15' });
    const linked = (day: string) =>
      db().runConfiguration.update({
        where: { runId: none },
        // 23:30 in Bangkok, the day before in UTC terms of the next one.
        data: { linkedAt: new Date(`${day}T16:30:00.000Z`) },
      });
    await linked('2026-12-15');
    expect(runIds((await unitOf(c25)).tests)).toEqual([recent, none, old]);
    await linked('2026-12-16');
    expect(runIds((await unitOf(c25)).tests)).toEqual([none, recent, old]);
    // The list of the model has the same order.
    expect((await runsOf()).items.map((r) => r.evidenceNo)).toEqual(
      [none, recent, old].map((id) => `E-${id}`),
    );
  });

  it('names the app version of the release, or says that it was a test build', async () => {
    const release = async (name: string, releasedOn?: string) => {
      const version = await c.addVersion(name, { releasedOn });
      const made = await db().release.create({
        data: { projectId: c.units.projectId, name, appVersionId: version.id },
      });
      const plan = await c.addPlan();
      await db().testPlan.update({ where: { id: plan.id }, data: { releaseId: made.id } });
      return plan;
    };
    const known = await release('9.1.0', '2026-12-10');
    const open = await release('9.2.0');
    await tested('BEFORE', { plan: known, testedDate: '2026-12-09' });
    await tested('ON', { plan: known, testedDate: '2026-12-10' });
    await tested('AFTER', { plan: known, testedDate: '2026-12-11' });
    await tested('UNRELEASED', { plan: open, testedDate: '2026-12-12' });
    await tested('NO-RELEASE', { testedDate: '2026-12-13' });
    expect((await unitOf(c25)).tests.map((t) => [t.runCode, t.appVersion])).toEqual([
      ['NO-RELEASE', null],
      ['UNRELEASED', { name: '9.2.0', testBuild: true }],
      ['AFTER', { name: '9.1.0', testBuild: false }],
      ['ON', { name: '9.1.0', testBuild: false }],
      ['BEFORE', { name: '9.1.0', testBuild: true }],
    ]);
  });

  it('a Develop reading still counts when the set is Final, and says so', async () => {
    const run = await tested();
    expect((await unitOf(c25)).tests[0]!.asDevelop).toBe(false);
    const { setId } = await unitOf(c25);
    await db().catalogConfiguration.update({ where: { id: setId! }, data: { label: 'final' } });
    const [test] = (await unitOf(c25)).tests;
    expect([runIds([test!]), test!.asDevelop]).toEqual([[run], true]);
  });

  it('a unit whose current set has no test names the newest test of a previous set', async () => {
    await tested(undefined, { testedDate: '2026-12-02' });
    const last = await tested(undefined, { testedDate: '2026-12-05' });
    await c.record(c25, NEXT, { validFrom: '2026-12-20' });
    const unit = await unitOf(c25);
    expect(unit.tests).toEqual([]);
    expect(runIds([unit.previous!])).toEqual([last]);
    const now = await tested(undefined, { read: NEXT });
    expect(await unitOf(c25)).toMatchObject({
      previous: null,
      tests: [{ runCode: 'T-' + serial }],
    });
    // The page of the model names the runs of every period, and of the current set the same ones.
    const { periods } = (await page()).classes[0]!;
    expect(periods.map((p) => runIds(p.tests))).toEqual([[now], [last, last - 1]]);
  });
});

describe('sets that have no period, or two', () => {
  it('a set replaced on the same day: its run stands in the list and as a previous set', async () => {
    const run = await tested();
    const { setId: replaced } = await unitOf(c25);
    await c.record(c25, NEXT, { validFrom: '2026-12-01' });
    const unit = await unitOf(c25);
    expect([unit.tests, runIds([unit.previous!])]).toEqual([[], [run]]);
    const { periods } = (await page()).classes[0]!;
    expect(periods.map((p) => p.set.id)).not.toContain(replaced);
    expect(periods.flatMap((p) => p.tests)).toEqual([]);
    expect((await runsOf(`configurationId=${replaced}`)).items.map((r) => r.evidenceNo)).toEqual([
      `E-${run}`,
    ]);
  });

  it('a class back on an earlier set names the same runs there and on Compare', async () => {
    const run = await tested();
    await c.record(c25, NEXT, { validFrom: '2026-12-10' });
    await c.record(c25, NOW, { validFrom: '2026-12-20' });
    expect(runIds((await unitOf(c25)).tests)).toEqual([run]);
    const { periods } = (await page()).classes[0]!;
    const current = periods.find((p) => p.validTo === null)!;
    expect(runIds(current.tests)).toEqual([run]);
  });
});

describe('GET /catalog/compare', () => {
  it('has every class in use, and what waits without who sent it', async () => {
    const run = await tested(undefined, { read: { ...NOW, eepromIndoor: 'EE-9' } });
    const { setId, waiting } = await unitOf(c25, c.as.lead);
    expect(waiting).toEqual([
      {
        id: expect.any(Number),
        kind: 'new_configuration',
        runCode: 'T-' + serial,
        ids: { ...NOW, eepromIndoor: 'EE-9' },
        wrongSetId: null,
      },
    ]);
    // A correction names the set; places that were not read hold the recorded ID.
    await c.as.tester.post(`${PROPOSALS}/${waiting[0]!.id}/withdraw`);
    await c.read(
      run,
      c25,
      { ...NOT_READ, eepromIndoor: 'EE-9' },
      { label: 'develop', kind: 'id_correction', wrongConfigurationId: setId, note: HIDDEN.note },
    );
    const answer = await compare(c.as.lead);
    expect(answer.units.find((u) => u.classId === c25.id)!.waiting).toMatchObject([
      { kind: 'id_correction', ids: { ...NOW, eepromIndoor: 'EE-9' }, wrongSetId: setId },
    ]);
    // Not to those who decide either.
    expect(shownOf(answer)).toEqual([]);

    expectBody(await c.as.lead.post(`/catalog/classes/${c35.id}/retire`), 200);
    expect((await compare()).units.map((u) => u.classId)).toEqual([c25.id]);
    expectBody(await c.as.lead.post(`/catalog/models/${model.id}/retire`), 200);
    expect(await compare()).toEqual({ units: [] });
  });

  it('shows where a run is only to members of its project and admins', async () => {
    await tested('RUN-11', { testedDate: '2026-12-18' });
    const elsewhere = await tested('RUN-11', { plan: c.otherPlan, testedDate: '2026-12-19' });
    const places = async (who: Reader) =>
      (await unitOf(c25, who)).tests.map((t) => [t.runCode, t.place?.projectId ?? null]);
    const [cat, oth] = [c.units.projectId, c.otherPlan.projectId];
    const mine = [
      ['RUN-11', null],
      ['RUN-11', cat],
    ];
    const theirs = [
      ['RUN-11', oth],
      ['RUN-11', null],
    ];
    expect(await places(c.as.tester)).toEqual(mine);
    expect(await places(await tokenClient(c, c.as.tester))).toEqual(mine);
    expect(await places(c.other.othertester)).toEqual(theirs);
    expect(await places(c.as.admin)).toEqual([
      ['RUN-11', oth],
      ['RUN-11', cat],
    ]);
    // What an outsider gets: the suite and what the cases say, never the project or the plan.
    const answer = await unitOf(c25, c.as.tester);
    expect(answer.tests[0]).toEqual({
      evidenceNo: `E-${elsewhere}`,
      runCode: 'RUN-11',
      testedOn: '2026-12-19',
      suite: 'Unit tests',
      state: 'done',
      cases: 0,
      appVersion: null,
      asDevelop: false,
      place: null,
    });
    const docNo = async (planId: number) =>
      (await db().testPlan.findUniqueOrThrow({ where: { id: planId } })).docNo;
    for (const url of [
      '/catalog/compare',
      `/catalog/models/${model.id}`,
      `/catalog/models/${model.id}/runs`,
    ]) {
      const text = JSON.stringify((await c.other.othermanager.get(url)).body);
      expect(shownOf(text)).toEqual([]);
      expect(text).not.toContain(await docNo(c.units.id));
      expect(text).toContain(await docNo(c.otherPlan.id));
    }
  });

  it('needs a login', async () => {
    expect((await anon(c.t).get(`${API}/catalog/compare`)).status).toBe(401);
    expect((await anon(c.t).get(`${API}/catalog/models/${model.id}/runs`)).status).toBe(401);
  });

  it('asks the database the same number of questions whatever there is', async () => {
    const questions = async (url: string) => {
      const spy = jest.spyOn(pg.Client.prototype, 'query');
      expectBody(await c.as.tester.get(url), 200);
      const asked = spy.mock.calls.length;
      spy.mockRestore();
      return asked;
    };
    const urls = ['/catalog/compare', '/catalog/models', `/catalog/models/${model.id}`];
    await tested();
    const few: number[] = [];
    for (const url of urls) few.push(await questions(url));
    expect(few.every((n) => n > 0)).toBe(true);
    for (const size of ['ACK**D', 'ACL**C', 'ACR**J']) {
      const { classes } = await c.addClasses(size, [25, 35, 50]);
      for (const cls of classes) await c.record(cls, NOW);
      await tested(undefined, { cls: classes[0]! });
      await tested(undefined, { cls: classes[1]!, read: NEXT });
    }
    await tested();
    await tested(undefined, { cls: c35 });
    const many: number[] = [];
    for (const url of urls) many.push(await questions(url));
    expect(many).toEqual(few);
  });
});

describe('the runs of a model', () => {
  it('counts every run that names one of its classes, like the refusal of a delete', async () => {
    await tested();
    await tested(undefined, { cls: c35, read: NEXT });
    const rejected = await tested(undefined, { read: NEXT });
    const waiting = (await c.list('status=waiting')).items.find((p) => p.class.id === c25.id)!;
    await c.reject(waiting.id);
    const copy = expectBody<{ id: number }>(
      await c.as.tester.post(`${c.units.P}/runs/${rejected}/duplicate`, { code: 'COPY-2' }),
      201,
    );
    await tested(undefined, { plan: c.otherPlan, results: [] });
    // A run of a retired class counts too.
    expectBody(await c.as.lead.post(`/catalog/classes/${c35.id}/retire`), 200);

    const { runCount } = await page();
    const { items, total } = await runsOf();
    expect([runCount, total, items.length]).toEqual([5, 5, 5]);
    expect(items.find((r) => r.evidenceNo === `E-${copy.id}`)!.state).toBe('unconfirmed');
    expect(items.find((r) => r.evidenceNo === `E-${rejected}`)!.state).toBe('rejected');
    const refused = await c.as.lead.delete(`/catalog/models/${model.id}`);
    expect(errorCode(refused)).toBe('CATALOG_IN_USE');
    expect(details(refused)).toMatchObject({ runs: runCount });
  });

  it('filters, searches and pages; every filter also alone', async () => {
    const first = await tested('ALPHA', { testedDate: '2026-12-03' });
    await tested('BETA', { cls: c35, testedDate: '2026-12-02' });
    await tested('GAMMA', { read: NEXT, testedDate: '2026-12-01' });
    const codes = async (query: string, who?: Reader) =>
      (await runsOf(query, who)).items.map((r) => r.runCode);
    const { setId } = await unitOf(c25);
    expect(await codes('')).toEqual(['ALPHA', 'BETA', 'GAMMA']);
    expect(await codes(`classId=${c25.id}`)).toEqual(['ALPHA', 'GAMMA']);
    expect(await codes(`configurationId=${setId}`)).toEqual(['ALPHA', 'BETA']);
    expect(await codes('q=alp')).toEqual(['ALPHA']);
    expect(await codes('q=acu35')).toEqual(['BETA']);
    expect(await codes(`q=E-${first}`)).toEqual(['ALPHA']);
    expect(await codes('q=%25')).toEqual([]);
    expect(await codes('q=99999999999')).toEqual([]);
    const second = await runsOf('page=2&pageSize=2');
    expect([second.items.map((r) => r.runCode), second.total]).toEqual([['GAMMA'], 3]);
    expect((await runsOf('page=9')).items).toEqual([]);
    // The doc no. of a plan is found only by those who may see it.
    const { docNo } = await db().testPlan.findUniqueOrThrow({ where: { id: c.units.id } });
    expect(await codes(`q=${docNo}`)).toHaveLength(3);
    for (const who of [c.other.othertester, c.other.othermanager])
      expect((await runsOf(`q=${docNo}`, who)).total).toBe(0);
  });

  it('answers 404 for a model that is not there', async () => {
    const res = await c.as.tester.get('/catalog/models/999999/runs');
    expect([res.status, errorCode(res)]).toEqual([404, 'CATALOG_MODEL_NOT_FOUND']);
    expect((await c.as.tester.get(`/catalog/models/${model.id}/runs?classId=x`)).status).toBe(400);
  });
});

it('the requests of the models add up to the number of the menu, retired ones too', async () => {
  const other = await c.addClasses('ACK**D', [25]);
  await tested(undefined, { read: NEXT });
  await tested(undefined, { cls: c35, read: NEXT });
  await tested(undefined, { cls: other.classes[0]!, read: NEXT });
  expectBody(await c.as.lead.post(`/catalog/models/${other.id}/retire`), 200);
  expectBody(await c.as.lead.post(`/catalog/classes/${c35.id}/retire`), 200);
  const models = expectBody<CatalogModelDTO[]>(await c.as.tester.get('/catalog/models'), 200);
  expect(models.map((m) => [m.code, m.waiting]).toSorted()).toEqual([
    ['ACK**D', 1],
    ['ACU**X', 2],
  ]);
  expect((await page()).waiting).toBe(2);
  const { waiting } = expectBody<CatalogProposalCountDTO>(
    await c.as.lead.get(`${PROPOSALS}/count`),
    200,
  );
  expect(waiting).toBe(3);
});
