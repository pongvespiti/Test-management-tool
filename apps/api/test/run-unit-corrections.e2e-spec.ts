/** Corrections move the runs that are linked to the wrong set, and touch nothing else of them. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import type { CatalogRunRefDTO, CatalogSetDetailDTO, CatalogSetLabel } from '@tmt/shared';
import ExcelJS from 'exceljs';
import { answerAll, importsAs, workbook } from './catalog-import-helpers.js';
import { ids } from './catalog-proposal-helpers.js';
import type { ServerClass } from './catalog-server-helpers.js';
import { expectBody } from './helpers.js';
import { setupRunUnits, type RunUnits, type UnitPlan } from './run-unit-helpers.js';

const WRONG = ids('SW-4120', 'EE-2261');
const RIGHT = ids('SW-4120', 'EE-2216');

let c: RunUnits;
let c25: ServerClass;
let c50: ServerClass;
let serial = 0;
const code = () => `K-${++serial}`;

beforeAll(async () => {
  c = await setupRunUnits();
});
afterAll(() => c.t.close());
beforeEach(async () => {
  await c.reset();
  [c25, c50] = (await c.addClasses('ACU**X', [25, 50])).classes as [ServerClass, ServerClass];
  for (const cls of [c25, c50]) await c.record(cls, WRONG, { validFrom: '2026-12-01' });
});

const setId = async (cls: ServerClass) => (await c.cls(cls)).currentSet!.id;
const correct = async (
  wrongId: number,
  right: typeof RIGHT,
  classes: ServerClass[],
  label?: CatalogSetLabel,
) =>
  expectBody<CatalogSetDetailDTO>(
    await c.as.lead.post(`/catalog/configurations/${wrongId}/correct`, {
      ...right,
      classIds: classes.map((x) => x.id),
      reason: 'Two digits were swapped.',
      ...(label && { label }),
    }),
    200,
  );
const runsOf = (set: { runs: CatalogRunRefDTO[] }) =>
  set.runs.map((r) => Number(r.evidenceNo.slice(2)));
const linked = async (runId: number, cls: ServerClass, set = WRONG) => {
  await c.read(runId, cls, set);
  return runId;
};

/** Every row of the run and its plan that a report is made from, and the cells of the report. */
async function printed(runId: number, plan: UnitPlan) {
  const { db } = c.t.prisma;
  const [run] = await db.$queryRaw<object[]>`SELECT * FROM test_runs WHERE id = ${runId}`;
  const url = `/projects/${plan.projectId}/runs/${runId}/report.xlsx`;
  const file = await c.as.tester
    .get(url)
    .buffer()
    .parse((res, done) => {
      const parts: Buffer[] = [];
      res.on('data', (part: Buffer) => parts.push(part));
      res.on('end', () => done(null, Buffer.concat(parts)));
    });
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(file.body as ArrayBuffer);
  const cells = book.worksheets.map((sheet) => {
    const found: unknown[] = [];
    sheet.eachRow((row) =>
      row.eachCell((cell) => found.push([cell.address, cell.value, cell.style])),
    );
    return [sheet.name, found];
  });
  expect(JSON.stringify(cells)).toContain('ACU50X');
  return {
    run,
    cells,
    plan: await db.testPlan.findUniqueOrThrow({ where: { id: plan.id } }),
    cases: await db.runCase.findMany({ where: { runId }, orderBy: { id: 'asc' } }),
    reviews: await db.reportReview.findMany({ where: { planId: plan.id } }),
  };
}

async function signedRun() {
  const plan = await c.addPlan();
  const run = await c.makeRun(code(), { plan, environment: { 'Unit model': '', EEPROM: '' } });
  await linked(run, c50);
  await c.addResult(run);
  await c.t.prisma.db.reportReview.create({
    data: {
      projectId: plan.projectId,
      planId: plan.id,
      topic: '@plan',
      topicKey: '@plan',
      status: 'approved',
      madeById: c.userId.tester,
      madeAt: new Date(),
      checkedById: c.userId.lead,
      checkedAt: new Date(),
      approvedById: c.userId.manager,
      approvedAt: new Date(),
    },
  });
  await c.complete(plan);
  return { plan, run };
}

/** The three ways to correct EE-2261 to EE-2216 on ACU50X. */
const WAYS = {
  'a direct correction': async () => {
    await correct(await setId(c50), RIGHT, [c50]);
  },
  'an approval': async () => {
    const named = await c.makeRun(code());
    const { id } = await c.send(c50, named, { kind: 'id_correction', ids: RIGHT });
    await c.approve(id);
  },
  'an approval of the run that has it': async () => {
    const [ref] = expectBody<CatalogSetDetailDTO>(
      await c.as.lead.get(`/catalog/configurations/${await setId(c50)}`),
      200,
    ).runs;
    const named = Number(ref!.evidenceNo.slice(2));
    const { id } = await c.send(c50, named, { kind: 'id_correction', ids: RIGHT });
    const detail = await c.proposal(id);
    expect(detail.wrongSetRuns.map((r) => r.evidenceNo)).toEqual([ref!.evidenceNo]);
    expect(detail.runs).toEqual([]);
    await c.approve(id);
  },
  'an Excel import': async () => {
    const imports = importsAs(c.t, c.as.lead);
    // The workbook has only indoor IDs; the person says of which size.
    const file = await workbook([
      { code: 'ACU**X', sw: RIGHT.swIndoor, eeprom: RIGHT.eepromIndoor, gen: 'G1', market: 'TH' },
    ]);
    const answer = {
      code: 'ACU**X',
      size: 50,
      action: 'correct',
      reason: 'Two digits were swapped.',
    } as const;
    await imports.run(file, answerAll([answer]));
  },
} as const;

describe('a run in a completed and signed plan', () => {
  it.each(Object.entries(WAYS))('after %s', async (_, makeCorrection) => {
    const { plan, run } = await signedRun();
    const before = await printed(run, plan);
    await makeCorrection();
    expect(await printed(run, plan)).toEqual(before);
    expect(await c.unit(run)).toMatchObject({
      state: 'corrected_later',
      planCompleted: true,
      reading: { ids: WRONG },
      set: { ...RIGHT, id: await setId(c50) },
      correction: { by: { username: 'lead' }, at: expect.any(String) },
    });
  });
});

describe('which runs move', () => {
  it('only those of the chosen class', async () => {
    const [small, big] = [await c.makeRun(code()), await c.makeRun(code())];
    await linked(small, c25);
    await linked(big, c50);
    const wrongId = await setId(c50);
    const right = await correct(wrongId, RIGHT, [c50]);
    expect(runsOf(right)).toEqual([big]);
    expect(right.runs[0]).toMatchObject({ classId: c50.id, setId: right.id, label: 'develop' });
    expect(await c.unit(small)).toMatchObject({ state: 'known', set: { id: wrongId } });
    const db = c.t.prisma.db.catalogConfiguration;
    expect((await db.findUniqueOrThrow({ where: { id: wrongId } })).correctedToId).toBeNull();
  });

  it('a set that only a run of another class still has is not corrected away', async () => {
    await linked(await c.makeRun(code()), c25);
    const wrongId = await setId(c25);
    await c.record(c25, ids('SW-5000', 'EE-2300'), { validFrom: '2026-12-01' });
    const goesTo = async () =>
      (await c.t.prisma.db.catalogConfiguration.findUniqueOrThrow({ where: { id: wrongId } }))
        .correctedToId;
    const right = await correct(wrongId, RIGHT, [c50]);
    expect(await goesTo()).toBeNull();
    await correct(wrongId, RIGHT, [c25]);
    expect(await goesTo()).toBe(right.id);
  });

  it('correcting back clears the line, and a label that became Develop stays', async () => {
    const run = await c.makeRun(code());
    const wrongId = await setId(c50);
    await c.t.prisma.db.catalogConfiguration.update({
      where: { id: wrongId },
      data: { label: 'final', finalisedAt: new Date('2026-12-02T00:00:00Z') },
    });
    expect((await c.read(run, c50, WRONG)).label).toBe('final');
    // The right IDs exist already, as Develop.
    await c.record(c25, RIGHT, { validFrom: '2026-12-03' });
    const right = await correct(wrongId, RIGHT, [c50], 'develop');
    expect(right.label).toBe('develop');
    expect(await c.unit(run)).toMatchObject({ state: 'corrected_later', label: 'develop' });
    await correct(right.id, WRONG, [c50], 'final');
    expect(await c.unit(run)).toMatchObject({
      state: 'known',
      correction: null,
      label: 'develop',
      labelCorrected: true,
      set: WRONG,
    });
  });

  it('none when only the start changes', async () => {
    const run = await c.makeRun(code());
    const { updatedAt } = await c.read(run, c50, WRONG);
    const wrongId = await setId(c50);
    const [period] = (await c.cls(c50)).periods;
    const url = `/catalog/configurations/${wrongId}/correct`;
    const body = {
      ...WRONG,
      classIds: [c50.id],
      reason: 'Started earlier.',
      period: { id: period!.id, validFrom: '2026-11-20' },
    };
    expectBody(await c.as.lead.post(url, body), 200);
    expect(await c.unit(run)).toMatchObject({ state: 'known', updatedAt, correction: null });
  });
});

describe('a set that was replaced on the same day, which only a run has', () => {
  const NEXT = ids('SW-5000', 'EE-2300');
  let run: number;
  let wrongId: number;
  beforeEach(async () => {
    run = await c.makeRun(code());
    await linked(run, c50);
    wrongId = await setId(c50);
    await c.record(c50, NEXT, { validFrom: '2026-12-01' });
  });

  it('is known when it is read again', async () => {
    expect((await c.cls(c50)).periods.map((p) => p.set.id)).not.toContain(wrongId);
    expect((await c.cls(c50)).linkedSets.map((s) => s.id)).toEqual([wrongId]);
    const again = await c.makeRun(code());
    expect(await c.read(again, c50, WRONG)).toMatchObject({ state: 'known', set: { id: wrongId } });
  });

  it('is corrected by the lead without a period', async () => {
    const before = (await c.cls(c50)).periods;
    const right = await correct(wrongId, RIGHT, [c50]);
    expect(runsOf(right)).toEqual([run]);
    expect((await c.cls(c50)).periods).toEqual(before);
    const change = await c.t.prisma.db.catalogChange.findFirstOrThrow({
      where: { classId: c50.id, action: 'corrected' },
      orderBy: { id: 'desc' },
    });
    expect(JSON.stringify(change.after)).toContain('EE-2216');
    expect(await c.unit(run)).toMatchObject({ state: 'corrected_later', set: RIGHT });
  });

  it('is corrected with a request of the tester', async () => {
    const { id } = await c.send(c50, run, { kind: 'id_correction', ids: RIGHT, wrongId });
    expect((await c.proposal(id)).linkedSets.map((s) => s.id)).toEqual([wrongId]);
    await c.approve(id);
    expect((await c.cls(c50)).currentSet).toMatchObject(NEXT);
    expect(await c.unit(run)).toMatchObject({ state: 'corrected_later', set: RIGHT });
  });
});

describe('approved with other IDs', () => {
  it('shows both, and no correction', async () => {
    const run = await c.makeRun(code());
    const read = ids('SW-9', 'EE-3301');
    const isNew = { kind: 'new_configuration', label: 'develop' } as const;
    const { proposal } = await c.read(run, c50, read, isNew);
    await c.approve(proposal!.id, { eepromIndoor: 'EE-3310', validFrom: '2026-12-20' });
    expect(await c.unit(run)).toMatchObject({
      state: 'approved_other',
      reading: { ids: read },
      set: { eepromIndoor: 'EE-3310' },
      correction: null,
      proposal: { decision: { by: { username: 'lead' } } },
    });
  });
});

describe('two runs that differ only in the Wi-Fi adapter', () => {
  it('are linked to one set and close no period', async () => {
    const before = (await c.cls(c50)).periods;
    const made = [];
    for (const adapter of ['Adapter A', 'Adapter B'])
      made.push(
        await linked(await c.makeRun(code(), { environment: { 'Wi-Fi adapter': adapter } }), c50),
      );
    const set = expectBody<CatalogSetDetailDTO>(
      await c.as.lead.get(`/catalog/configurations/${await setId(c50)}`),
      200,
    );
    expect(runsOf(set).toSorted((a, b) => a - b)).toEqual(made);
    expect((await c.cls(c50)).periods).toEqual(before);
  });
});
