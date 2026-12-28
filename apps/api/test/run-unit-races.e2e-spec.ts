/** A unit is saved, or its run or plan is deleted, while the catalog or the device library changes. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import type { RunUnitDTO } from '@tmt/shared';
import type { Response } from 'supertest';
import { answerAll, importsAs, workbook } from './catalog-import-helpers.js';
import { codes, ids, PROPOSALS } from './catalog-proposal-helpers.js';
import type { ServerClass } from './catalog-server-helpers.js';
import { expectBody } from './helpers.js';
import { setupRunUnits, type RunUnits, type UnitPlan } from './run-unit-helpers.js';

const NOW = ids('SW-1', 'EE-1');
const NEXT = ids('SW-2', 'EE-2');
const RIGHT = ids('SW-1', 'EE-7');
const isNew = { kind: 'new_configuration', label: 'develop' } as const;
const ROUNDS = 3;

let c: RunUnits;
let c25: ServerClass;
let plan: UnitPlan;
/** Its reading waits. */
let run: number;
let seen: RunUnitDTO;
let serial = 0;
const code = () => `X-${++serial}`;

beforeAll(async () => {
  c = await setupRunUnits();
  const url = `/projects/${c.projectId}/device-library`;
  const { revision } = expectBody<{ revision: number }>(await c.as.lead.get(url), 200);
  const types = [{ id: 'unit', label: 'Unit model', order: 1 }];
  const items = [{ id: 'm1', typeId: 'unit', value: 'ACU25X', order: 1 }];
  expectBody(await c.as.lead.put(url, { revision, types, items }), 200);
});
afterAll(() => c.t.close());
beforeEach(async () => {
  await c.reset();
});

async function start() {
  await c.reset();
  c25 = (await c.addClasses('ACU**X', [25])).classes[0]!;
  await c.record(c25, NOW, { validFrom: '2026-12-01' });
  plan = await c.addPlan();
  run = await c.makeRun(code(), { plan, environment: { 'Unit model': '', 'SW ID': '' } });
  seen = await c.read(run, c25, NEXT, isNew);
}

type Act = () => Promise<() => PromiseLike<Response>>;

/** What a tester or lead does with the run; each prepares its request first. */
const RUN_ACTS: Record<string, Act> = {
  'saving a known set': async () => {
    const url = await c.unitUrl(run);
    const unit = { ...NOW, classId: c25.id };
    return () => c.as.tester.put(url, { unit, updatedAt: seen.updatedAt });
  },
  'removing the unit': async () => {
    const url = await c.unitUrl(run);
    return () => c.as.tester.delete(`${url}?updatedAt=${seen.updatedAt}`);
  },
  'copying the run': async () => () =>
    c.as.tester.post(`${plan.P}/runs/${run}/duplicate`, { code: code() }),
  'creating a run with the same IDs': async () => () =>
    c.createRun(code(), { plan, unit: { ...NEXT, classId: c25.id, ...isNew } }),
  'deleting the run': async () => () => c.as.lead.delete(`${plan.P}/runs/${run}`),
  'deleting the plan': async () => () => c.as.lead.delete(`${plan.P}/plans/${plan.id}`),
};

const CATALOG_ACTS: Record<string, Act> = {
  approving: async () => {
    const { id } = seen.proposal!;
    const body = await c.approveBody(id);
    return () => c.as.lead.post(`${PROPOSALS}/${id}/approve`, body);
  },
  correcting: async () => {
    const { id } = (await c.cls(c25)).currentSet!;
    const body = { ...RIGHT, classIds: [c25.id], reason: 'Digits swapped.' };
    return () => c.as.lead.post(`/catalog/configurations/${id}/correct`, body);
  },
  importing: async () => {
    const imports = importsAs(c.t, c.as.lead);
    const file = await workbook([
      { code: 'ACU**X', sw: 'SW-1', eeprom: 'EE-7', gen: 'G1', market: 'TH' },
    ]);
    const preview = await imports.preview(file);
    const answer = {
      code: 'ACU**X',
      size: 25,
      action: 'correct',
      reason: 'Digits swapped.',
    } as const;
    const decisions = answerAll([answer])(preview);
    return () => imports.confirmRequest(file, preview.fingerprint, decisions);
  },
  retiring: async () => {
    const { updatedAt } = await c.cls(c25);
    return () => c.as.manager.post(`/catalog/classes/${c25.id}/retire`, { updatedAt });
  },
  'naming the run in a request': async () => {
    const body = await c.sendBody(c25, run, {
      kind: 'new_configuration',
      ids: ids('SW-3', 'EE-3'),
    });
    return () => c.as.manager.post(PROPOSALS, body);
  },
  'renaming in the device library': async () => {
    const url = `/projects/${c.projectId}/device-library`;
    const { items } = expectBody<{ items: { value: string }[] }>(await c.as.lead.get(url), 200);
    const from = items[0]!.value;
    const to = from === 'ACU25X' ? 'acu25x' : 'ACU25X';
    return () => c.as.lead.post(`${url}/rename`, { kind: 'value', list: 'Unit model', from, to });
  },
};

/** Clean answers of somebody who was too late. */
const LATE = [
  // The IDs were corrected away meanwhile: it asks what happened.
  'RUN_UNIT_ANSWER_REQUIRED',
  'RUN_UNIT_CHANGED',
  'CATALOG_CHANGED',
  'CATALOG_CLASS_RETIRED',
  'CATALOG_IMPORT_CHANGED',
  'CATALOG_RUN_NOT_FOUND',
  'RUN_NOT_FOUND',
  'PLAN_NOT_FOUND',
];

describe.each(Object.keys(RUN_ACTS))('%s', (runAct) => {
  it.each(Object.keys(CATALOG_ACTS))('while somebody is %s', async (catalogAct) => {
    for (let i = 0; i < ROUNDS; i++) {
      await start();
      const sends = [await RUN_ACTS[runAct]!(), await CATALOG_ACTS[catalogAct]!()];
      const replies = await Promise.all((i % 2 ? sends.toReversed() : sends).map((send) => send()));
      for (const res of replies) if (res.status >= 300) expect(LATE).toContain(codes(res)[0]);
      expect(replies.some((res) => res.status < 300)).toBe(true);
      await expectConsistent();
    }
  });
});

/** Every link says what it is, and the page of every run can be opened. */
async function expectConsistent() {
  const { db } = c.t.prisma;
  const units = await db.runConfiguration.findMany({ include: { proposal: true } });
  for (const u of units) {
    const { state } = await c.unit(u.runId);
    if (u.source === 'copied') expect(state).toBe('unconfirmed');
    else if (u.configurationId) expect(state).not.toBe('waiting');
    else expect(['waiting', 'rejected', 'withdrawn']).toContain(state);
    if (u.proposal?.status === 'approved') expect(u.configurationId).not.toBeNull();
  }
  // No request waits that was sent by a reading and lost it, unless its run was deleted.
  const lost = await db.catalogProposal.count({
    where: { status: 'waiting', origin: 'run', runs: { none: {} }, runId: { not: null } },
  });
  expect(lost).toBe(0);
}

describe('without an order of the locks that waits for itself', () => {
  it('many people at once get an answer', async () => {
    await start();
    const sends = [
      ...(await Promise.all(Object.values(CATALOG_ACTS).map((act) => act()))),
      ...(await Promise.all(Object.values(RUN_ACTS).map((act) => act()))),
    ];
    const replies = await Promise.all(sends.map((send) => send()));
    expect(replies.map((res) => res.status).filter((status) => status >= 500)).toEqual([]);
    expect(replies.some((res) => res.status < 300)).toBe(true);
    await expectConsistent();
  });
});
