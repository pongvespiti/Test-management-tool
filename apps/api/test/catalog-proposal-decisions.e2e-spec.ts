/** Approving and rejecting requests to change model data: what is saved, refused and kept. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import type { CatalogHistoryEntryDTO, CatalogSetDetailDTO } from '@tmt/shared';
import { lockSets } from '../src/modules/catalog/catalog.queries.js';
import { details, expectRefused, queued, type Send } from './catalog-helpers.js';
import {
  codes,
  HIDDEN,
  ids,
  PROPOSALS,
  setupProposals,
  type ProposalCatalog,
} from './catalog-proposal-helpers.js';
import type { ServerClass } from './catalog-server-helpers.js';
import { expectBody } from './helpers.js';

const OLD = ids('SW-4119', 'EE-2213');
const NOW = ids('SW-4120', 'EE-2214');
const RIGHT = ids('SW-4120', 'EE-2241');
const NEXT = ids('SW-4121', 'EE-2215');

let c: ProposalCatalog;
let runId: number;
/** OLD (Develop, from January) and NOW (Final, from March 10). */
let cls: ServerClass;
/** NOW since its unknown start. */
let sibling: ServerClass;
let empty: ServerClass;

beforeAll(async () => {
  c = await setupProposals();
  runId = await c.addRun('RUN-5');
});
afterAll(() => c.t.close());

beforeEach(async () => {
  await c.reset();
  const [a, b, last] = (await c.addClasses('ACU**X', [25, 35, 50])).classes;
  cls = a!;
  sibling = b!;
  empty = last!;
  await c.record(cls, OLD, { validFrom: '2026-01-10' });
  await c.record(cls, NOW, { validFrom: '2026-03-10', label: 'final' });
  await c.record(sibling, NOW, { label: 'final' });
});

const correction = { kind: 'id_correction', ids: RIGHT, label: 'final' } as const;
const newSet = { kind: 'new_configuration', ids: NEXT } as const;
const setsOf = async (target: ServerClass) =>
  (await c.cls(target)).periods.map((p) => [p.set.eepromIndoor, p.validFrom, p.validTo]);
/** Rows of the class since the request was sent, newest first. */
const historyOf = async (target: ServerClass): Promise<CatalogHistoryEntryDTO[]> =>
  (await c.history('')).filter((row) => row.classId === target.id && row.proposal !== null);
const approving = async (id: number, edits?: object): Promise<Send> => {
  const body = await c.approveBody(id, edits);
  return () => c.as.lead.post(`${PROPOSALS}/${id}/approve`, body);
};

describe('approving what was asked for', () => {
  it('a new set starts on the test date, says where it was read, and links the request', async () => {
    const run = await c.t.prisma.db.testRun.findUniqueOrThrow({ where: { id: runId } });
    const { id } = await c.send(cls, runId, newSet);
    const done = await c.approve(id);
    const now = await c.cls(cls);
    expect(done).toMatchObject({
      status: 'approved',
      ids: NEXT,
      validFrom: '2026-05-20',
      decision: {
        by: { username: 'lead' },
        note: null,
        approved: { kind: 'new_configuration', set: now.currentSet, wrongSet: null },
      },
    });
    expect(await setsOf(cls)).toEqual([
      ['EE-2215', '2026-05-20', null],
      ['EE-2214', '2026-03-10', '2026-05-20'],
      ['EE-2213', '2026-01-10', '2026-03-10'],
    ]);
    expect(now.periods[0]).toMatchObject({
      source: 'run',
      import: null,
      recordedBy: { username: 'lead' },
      proposal: { id, origin: 'classes', evidence: { evidenceNo: `E-${runId}` } },
    });
    expect(now.waiting).toEqual([]);
    expect(await c.t.prisma.db.testRun.findUniqueOrThrow({ where: { id: runId } })).toEqual(run);
    expect(await c.t.prisma.db.runConfiguration.count()).toBe(0);
  });

  it('a first set, also with a start that is not known', async () => {
    const { id } = await c.send(empty, runId, newSet);
    await c.approve(id, { validFrom: null });
    expect(await setsOf(empty)).toEqual([['EE-2215', null, null]]);
  });

  it('a correction puts the ID right in every period and leaves the class not ticked', async () => {
    const { id } = await c.send(cls, runId, correction);
    const done = await c.approve(id);
    expect(done.decision!.approved).toMatchObject({
      kind: 'id_correction',
      set: { ...RIGHT, label: 'final' },
      wrongSet: NOW,
    });
    expect(await setsOf(cls)).toEqual([
      ['EE-2241', '2026-03-10', null],
      ['EE-2213', '2026-01-10', '2026-03-10'],
    ]);
    expect(await setsOf(sibling)).toEqual([['EE-2214', null, null]]);
  });
});

describe('editing before approving', () => {
  it('changes the IDs, label and start; the request keeps what was sent', async () => {
    const { id } = await c.send(cls, runId, newSet);
    const edited = ids('SW-4122', 'EE-2216');
    const done = await c.approve(id, { ...edited, label: 'final', validFrom: '2026-04-01' });
    expect(done).toMatchObject({
      ids: NEXT,
      label: 'develop',
      validFrom: '2026-05-20',
      decision: { approved: { set: { ...edited, label: 'final' } } },
    });
    expect((await setsOf(cls))[0]).toEqual(['EE-2216', '2026-04-01', null]);
    const [recorded, proposed] = await historyOf(cls);
    expect(proposed).toMatchObject({
      entityType: 'proposal',
      entityId: id,
      action: 'proposed',
      before: { ...NOW, label: 'final', validFrom: '2026-03-10' },
      after: { ...NEXT, label: 'develop', validFrom: '2026-05-20' },
      user: { username: 'tester' },
      reason: null,
      source: 'proposal',
    });
    expect(recorded).toMatchObject({
      entityType: 'class',
      action: 'recorded',
      before: { ...NOW, validFrom: '2026-03-10' },
      after: { ...edited, label: 'final', validFrom: '2026-04-01' },
      user: { username: 'lead' },
      reason: null,
      source: 'proposal',
      proposal: { id, status: 'approved', evidence: { runCode: 'RUN-5' } },
    });
  });

  it('corrects a ticked class too, a retired one as well', async () => {
    await c.as.lead.post(`/catalog/classes/${sibling.id}/retire`);
    const { id } = await c.send(cls, runId, correction);
    await c.approve(id, { classIds: [sibling.id, cls.id] });
    expect(await setsOf(sibling)).toEqual([['EE-2241', null, null]]);
    const rows = [...(await historyOf(cls)), ...(await historyOf(sibling))];
    expect(rows.map((r) => [r.classId, r.action])).toEqual([
      [cls.id, 'corrected'],
      [cls.id, 'proposed'],
      [sibling.id, 'corrected'],
    ]);
    // The old set lost its last class, so it is marked as corrected away.
    const old = await c.t.prisma.db.catalogConfiguration.findFirstOrThrow({ where: NOW });
    expect(old.correctedToId).toBe((await c.cls(cls)).currentSet!.id);
  });

  it('turns a new set into a correction and the other way round', async () => {
    const first = await c.send(cls, runId, { kind: 'new_configuration', ids: RIGHT });
    const { wrongSet } = await c.proposal(first.id);
    const done = await c.approve(first.id, {
      kind: 'id_correction',
      wrongConfigurationId: wrongSet!.id,
    });
    expect(done).toMatchObject({
      kind: 'new_configuration',
      decision: { approved: { kind: 'id_correction', wrongSet: NOW } },
    });
    expect((await setsOf(cls))[0]).toEqual(['EE-2241', '2026-03-10', null]);

    const second = await c.send(sibling, runId, { kind: 'id_correction', ids: NEXT });
    await c.approve(second.id, {
      kind: 'new_configuration',
      wrongConfigurationId: null,
      validFrom: '2026-05-20',
    });
    expect(await setsOf(sibling)).toEqual([
      ['EE-2215', '2026-05-20', null],
      ['EE-2214', null, '2026-05-20'],
    ]);
  });

  it('refuses a correction without a note and a typed reason', async () => {
    const { id } = await c.send(cls, runId, correction);
    await c.t.prisma.db.catalogProposal.update({ where: { id }, data: { note: null } });
    await expectRefused(c.t, await approving(id), 422, 'CATALOG_REASON_REQUIRED');
    const done = await c.approve(id, { note: 'Read again on the unit.' });
    expect(done.decision!.note).toBe('Read again on the unit.');
  });
});

describe('the label', () => {
  it('of a Develop set that exists stays, whatever the request says, and refuses nothing', async () => {
    await c.record(empty, NEXT);
    const { id } = await c.send(cls, runId, { ...newSet, label: 'final' });
    expect((await c.proposal(id)).existingSet).toMatchObject({ label: 'develop' });
    const done = await c.approve(id);
    expect(done).toMatchObject({
      label: 'final',
      decision: { approved: { set: { label: 'develop' } } },
    });
    const set = expectBody<CatalogSetDetailDTO>(
      await c.as.lead.get(`/catalog/configurations/${done.decision!.approved!.set.id}`),
      200,
    );
    expect(set.label).toBe('develop');
  });

  it('of a Final set stays Final when the request says Develop', async () => {
    await c.record(empty, NEXT, { label: 'final' });
    const { id } = await c.send(cls, runId, newSet);
    expect((await c.approve(id)).decision!.approved!.set.label).toBe('final');
  });

  it('of a corrected set is that of the wrong one, or its own', async () => {
    const first = await c.send(cls, runId, { ...correction, label: 'develop' });
    expect((await c.approve(first.id)).decision!.approved!.set.label).toBe('final');
    await c.record(empty, NEXT);
    const second = await c.send(sibling, runId, { ...correction, ids: NEXT });
    expect((await c.approve(second.id)).decision!.approved!.set.label).toBe('develop');
  });
});

describe('when the record changed meanwhile', () => {
  it('writes no period when the class got the set in another way, but one history row', async () => {
    const { id } = await c.send(cls, runId, newSet);
    await c.record(cls, NEXT, { validFrom: '2026-04-02' });
    const before = await c.cls(cls);
    const done = await c.approve(id);
    expect(done.decision!.approved!.set).toEqual({
      id: before.currentSet!.id,
      ...NEXT,
      label: 'develop',
    });
    expect((await c.cls(cls)).periods).toEqual(before.periods);
    expect((await historyOf(cls)).map((r) => [r.entityType, r.action, r.before])).toEqual([
      ['proposal', 'approved', null],
      ['proposal', 'proposed', expect.anything()],
    ]);
  });

  it('changes nothing when the correction was made already', async () => {
    const { id } = await c.send(cls, runId, correction);
    const wrongConfigurationId = (await c.cls(cls)).currentSet!.id;
    const direct = { ...RIGHT, classIds: [cls.id], label: 'final', reason: 'Typing mistake' };
    const url = `/catalog/configurations/${wrongConfigurationId}/correct`;
    expect((await c.as.lead.post(url, direct)).status).toBe(200);
    const periods = await setsOf(cls);
    expect((await c.approve(id, { wrongConfigurationId })).status).toBe('approved');
    expect(await setsOf(cls)).toEqual(periods);
  });

  it('corrects what the wrong set was corrected to, after a reload', async () => {
    await c.as.lead.post(`/catalog/classes/${sibling.id}/configurations`, {
      ...OLD,
      label: 'develop',
      validFrom: '2026-04-01',
      currentPeriodId: (await c.cls(sibling)).periods[0]!.id,
    });
    const { id } = await c.send(cls, runId, correction);
    const wrongId = (await c.cls(cls)).currentSet!.id;
    const other = ids('SW-4120', 'EE-2299');
    const direct = { ...other, classIds: [cls.id, sibling.id], label: 'final', reason: 'Mistake' };
    await c.as.lead.post(`/catalog/configurations/${wrongId}/correct`, direct);
    const stale = await approving(id, { wrongConfigurationId: wrongId });
    await expectRefused(c.t, stale, 409, 'CATALOG_CHANGED');
    expect((await c.proposal(id)).wrongSet).toMatchObject(other);
    await c.approve(id);
    expect((await setsOf(cls))[0]).toEqual(['EE-2241', '2026-03-10', null]);
  });

  it('does correct to the IDs of a previous set', async () => {
    const { id } = await c.send(cls, runId, { ...correction, ids: OLD });
    await c.approve(id);
    expect(await setsOf(cls)).toEqual([['EE-2213', '2026-01-10', null]]);
  });

  it('is a 409 with who changed the set, and then approves or rejects', async () => {
    const { id } = await c.send(cls, runId, correction);
    const stale = await approving(id);
    await c.record(cls, NEXT, { validFrom: '2026-04-02' });
    const res = await expectRefused(c.t, stale, 409, 'CATALOG_CHANGED');
    expect(details(res)).toMatchObject({ changedBy: { username: 'lead' } });
    await c.approve(id);
    expect((await setsOf(cls)).map(([eeprom]) => eeprom)).toEqual([
      'EE-2215',
      'EE-2241',
      'EE-2213',
    ]);
  });

  it('is a 409 when the run was deleted since the person looked', async () => {
    const run = await c.addRun('RUN-GONE');
    const { id } = await c.send(cls, run, correction);
    const stale = await approving(id);
    await c.as.lead.delete(`/projects/${c.projectId}/runs/${run}`);
    await expectRefused(c.t, stale, 409, 'CATALOG_CHANGED');
    expect((await c.approve(id)).evidence.runDeleted).toBe(true);
  });

  it('crosses the deletion of the run and of its plan with a clear answer, never a 500', async () => {
    const remove = (path: string) => c.as.lead.delete(`/projects/${c.projectId}/${path}`);
    for (const what of ['run', 'plan'] as const) {
      for (const n of [1, 2, 3, 4]) {
        const run = await c.addRun(`RUN-X-${what}-${n}`);
        // A plan of its own: the runs of the other tests stay.
        const { id: planId } = await c.t.prisma.db.testPlan.create({
          data: { projectId: c.projectId, docNo: `26TR-X-${what}-${n}`, title: 'Plan' },
        });
        await c.t.prisma.db.testRun.update({ where: { id: run }, data: { planId } });
        const { id } = await c.send(cls, run, { ...correction, ids: ids(`SW-X${n}`, 'EE-1') });
        const send = await c.sendBody(cls, run, {
          kind: 'id_correction',
          ids: ids(`SW-Y${n}`, 'EE-1'),
        });
        const body = await c.approveBody(id);
        const [approved, sent, removed] = await Promise.all([
          c.as.lead.post(`${PROPOSALS}/${id}/approve`, body),
          c.as.tester.post(PROPOSALS, send),
          remove(what === 'run' ? `runs/${run}` : `plans/${planId}`),
        ]);
        expect([200, 409]).toContain(approved.status);
        // 404: the run was gone first. 409: the approval changed the set first.
        expect([201, 404, 409]).toContain(sent.status);
        expect(removed.status).toBe(204);
      }
    }
  });
});

describe('a set that was read before the current one started', () => {
  it('is saved as an earlier, closed period; the current set stays and the run is linked', async () => {
    const early = await c.addRun('RUN-EARLY', '2026-02-01');
    const { id } = await c.send(cls, early, newSet);
    const before = await c.cls(cls);
    const done = await c.approve(id);
    const now = await c.cls(cls);
    expect(await setsOf(cls)).toEqual([
      ['EE-2214', '2026-03-10', null],
      ['EE-2215', '2026-02-01', '2026-03-10'],
      ['EE-2213', '2026-01-10', '2026-02-01'],
    ]);
    expect(now.periods[0]!.id).toBe(before.periods[0]!.id);
    expect(now.currentSet).toEqual(before.currentSet);
    expect(done.decision?.approved?.set.eepromIndoor).toBe('EE-2215');
    const [row] = await historyOf(cls).then((rows) => rows.filter((r) => r.action === 'recorded'));
    expect(row).toMatchObject({
      before: null,
      after: { eepromIndoor: 'EE-2215', validFrom: '2026-02-01', validTo: '2026-03-10' },
    });
  });

  it('can be before the first period', async () => {
    const early = await c.addRun('RUN-FIRST', '2025-12-01');
    const { id } = await c.send(cls, early, newSet);
    await c.approve(id);
    expect((await setsOf(cls)).at(-1)).toEqual(['EE-2215', '2025-12-01', '2026-01-10']);
    expect((await setsOf(cls))[1]).toEqual(['EE-2213', '2026-01-10', '2026-03-10']);
  });
});

describe('what is refused', () => {
  it('a start before the current one when the unit was read after it; another day passes', async () => {
    const { id } = await c.send(cls, runId, newSet);
    const early = await approving(id, { validFrom: '2026-02-01' });
    const res = await expectRefused(c.t, early, 409, 'CATALOG_PERIOD_OVERLAP');
    expect(details(res)).toMatchObject({ earliestStart: '2026-03-10' });
    await c.approve(id, { validFrom: '2026-03-11' });
    expect((await setsOf(cls))[0]).toEqual(['EE-2215', '2026-03-11', null]);
  });

  it('an earlier set that starts on the day another one starts', async () => {
    const early = await c.addRun('RUN-SAME', '2026-01-10');
    const { id } = await c.send(cls, early, newSet);
    await expectRefused(c.t, await approving(id), 409, 'CATALOG_PERIOD_OVERLAP');
    expect(await setsOf(cls)).toHaveLength(2);
  });

  it('a typed set that starts before the current one, as before', async () => {
    const before = await c.cls(cls);
    const res = await c.as.lead.post(`/catalog/classes/${cls.id}/configurations`, {
      ...NEXT,
      label: 'develop',
      validFrom: '2026-02-01',
      currentPeriodId: before.periods[0]!.id,
    });
    expect(res.body).toMatchObject({ error: { code: 'CATALOG_PERIOD_OVERLAP' } });
  });

  it('a new set of a class that was retired meanwhile, which can be rejected', async () => {
    const { id } = await c.send(cls, runId, newSet);
    await c.as.lead.post(`/catalog/classes/${cls.id}/retire`);
    await expectRefused(c.t, await approving(id), 422, 'CATALOG_CLASS_RETIRED');
    expect((await c.reject(id)).status).toBe('rejected');
  });

  it('a new set of a class whose model was retired meanwhile; a correction still passes', async () => {
    const next = await c.send(cls, runId, newSet);
    const wrong = await c.send(cls, runId, correction);
    const { modelId } = await c.t.prisma.db.catalogClass.findUniqueOrThrow({
      where: { id: cls.id },
    });
    await c.as.lead.post(`/catalog/models/${modelId}/retire`);
    await expectRefused(c.t, await approving(next.id), 422, 'CATALOG_CLASS_RETIRED');
    expect((await c.approve(wrong.id)).status).toBe('approved');
  });

  it('a correction of a class without a set', async () => {
    const { id } = await c.send(empty, runId, newSet);
    const { id: wrongConfigurationId } = (await c.cls(cls)).currentSet!;
    const edits = { kind: 'id_correction', wrongConfigurationId };
    await expectRefused(c.t, await approving(id, edits), 422, 'CATALOG_NO_SET');
  });

  it('a rejection without a reason; one with a reason changes nothing in the catalog', async () => {
    const before = await c.cls(cls);
    const { id, updatedAt } = await c.send(cls, runId, correction);
    const reject = (note: string) => () =>
      c.as.lead.post(`${PROPOSALS}/${id}/reject`, { updatedAt, note });
    await expectRefused(c.t, reject(' '), 400, 'VALIDATION_ERROR');
    expect(expectBody(await reject(HIDDEN.reason)(), 200)).toMatchObject({
      status: 'rejected',
      decision: { by: { username: 'lead' }, note: HIDDEN.reason, approved: null },
    });
    expect(await c.cls(cls)).toEqual({ ...before, canDelete: false });
    expect((await historyOf(cls))[0]).toMatchObject({
      action: 'rejected',
      before: null,
      after: { ...RIGHT, label: 'final' },
      reason: null,
      proposal: { decisionNote: HIDDEN.reason },
    });
  });
});

it('two sets with the same start: the second takes the place of the first', async () => {
  const first = await c.send(cls, runId, newSet);
  const second = await c.send(cls, runId, { kind: 'new_configuration', ids: RIGHT });
  await c.approve(first.id);
  await c.approve(second.id);
  expect((await setsOf(cls)).slice(0, 2)).toEqual([
    ['EE-2241', '2026-05-20', null],
    ['EE-2214', '2026-03-10', '2026-05-20'],
  ]);
});

describe('two people decide at once', () => {
  it.each(['approve', 'reject'] as const)('the first wins against an %s', async (what) => {
    const { id } = await c.send(cls, runId, correction);
    const approve = await approving(id);
    const { updatedAt } = await c.proposal(id);
    const second = {
      approve: await c.approveBody(id),
      reject: { updatedAt, note: 'No' },
    }[what];
    const replies = await queued(c.t, lockSets, [
      approve,
      () => c.as.manager.post(`${PROPOSALS}/${id}/${what}`, second),
    ]);
    expect(codes(...replies)).toEqual([200, 'CATALOG_CHANGED']);
    expect(details(replies[1]!)).toMatchObject({ changedBy: { username: 'lead' } });
    expect((await historyOf(cls)).map((r) => r.action)).toEqual(['corrected', 'proposed']);
  });
});
