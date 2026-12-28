/** Sending and withdrawing requests to change model data, the lists, and what the database refuses. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import type { CatalogIds, CatalogProposalWaitingDetails } from '@tmt/shared';
import { lockSets } from '../src/modules/catalog/catalog.queries.js';
import { isConstraintViolation, isUniqueViolation } from '../src/common/errors/prisma-errors.js';
import { NO_ID } from './catalog-app-helpers.js';
import { details, expectRefused, queued, statuses } from './catalog-helpers.js';
import {
  codes,
  HIDDEN,
  ids,
  PROPOSALS,
  setupProposals,
  type ProposalCatalog,
} from './catalog-proposal-helpers.js';
import type { ServerClass } from './catalog-server-helpers.js';
import { errorCode } from './helpers.js';

const OLD = ids('SW-4119', 'EE-2213');
const NOW = ids('SW-4120', 'EE-2214');
const RIGHT = ids('SW-4120', 'EE-2241');

let c: ProposalCatalog;
let runId: number;
/** With OLD and NOW recorded, and without a set. */
let cls: ServerClass;
let empty: ServerClass;

beforeAll(async () => {
  c = await setupProposals();
  runId = await c.addRun('RUN-5');
});
afterAll(() => c.t.close());

beforeEach(async () => {
  await c.reset();
  [cls, empty] = (await c.addClasses('ACU**X', [25, 35])).classes as [ServerClass, ServerClass];
  await c.record(cls, OLD, { validFrom: '2026-01-10' });
  await c.record(cls, NOW, { validFrom: '2026-03-10', label: 'final' });
});

const post = (body: object) => () => c.as.tester.post(PROPOSALS, body);
const withdraw = (id: number, body = {}) => c.as.tester.post(`${PROPOSALS}/${id}/withdraw`, body);

describe('sending', () => {
  it('a correction: nothing changes but the request, and the class shows it', async () => {
    const before = await c.cls(cls);
    const run = await c.t.prisma.db.testRun.findUniqueOrThrow({ where: { id: runId } });
    const sent = await c.send(cls, runId, { kind: 'id_correction', ids: RIGHT, label: 'final' });
    expect(sent).toMatchObject({
      kind: 'id_correction',
      origin: 'classes',
      status: 'waiting',
      class: { id: cls.id, code: cls.code, size: 25, retired: false },
      recorded: { ...NOW, label: 'final' },
      ids: RIGHT,
      notRead: [],
      label: 'final',
      validFrom: null,
      own: true,
      note: HIDDEN.note,
      createdBy: { username: 'tester' },
      decision: null,
      evidence: {
        evidenceNo: `E-${runId}`,
        runCode: 'RUN-5',
        testedOn: '2026-05-20',
        // Released on June 1.
        appVersion: { name: '1.18', testBuild: true },
        runDeleted: false,
        place: {
          projectId: c.projectId,
          projectKey: HIDDEN.projectKey,
          planDocNo: HIDDEN.docNo,
          runId,
          environment: [{ label: 'Wi-Fi adapter', value: HIDDEN.wifi }],
        },
      },
    });
    const after = await c.cls(cls);
    expect(after).toEqual({ ...before, waiting: [{ ...sent, own: false }] });
    expect(await c.t.prisma.db.testRun.findUniqueOrThrow({ where: { id: runId } })).toEqual(run);
  });

  it('a first set: nothing recorded, with places that were not read', async () => {
    const read = { ...RIGHT, swOutdoor: '', eepromOutdoor: '' };
    const sent = await c.send(empty, runId, { kind: 'new_configuration', ids: read });
    expect(sent).toMatchObject({
      recorded: null,
      ids: read,
      notRead: ['swOutdoor', 'eepromOutdoor'],
      validFrom: '2026-05-20',
    });
    expect((await c.cls(empty)).currentSet).toBeNull();
  });

  it('fills what was not read in a correction from the wrong set, and remembers the places', async () => {
    const read = { ...RIGHT, swOutdoor: '', eepromOutdoor: '' };
    const sent = await c.send(cls, runId, { kind: 'id_correction', ids: read });
    expect(sent).toMatchObject({ ids: RIGHT, notRead: ['swOutdoor', 'eepromOutdoor'] });
    // The same reading in full is the same request.
    const again = await post(await c.sendBody(cls, runId, { kind: 'id_correction', ids: RIGHT }))();
    expect([again.status, details(again)]).toEqual([409, { proposalId: sent.id }]);
  });

  it('proposes the test date as the start and follows it while the request waits', async () => {
    const { db } = c.t.prisma;
    const run = await c.addRun('RUN-DATES', null);
    const { id, createdAt } = await c.send(cls, run, { kind: 'new_configuration', ids: RIGHT });
    const start = async () => (await c.proposal(id)).validFrom;
    // Bangkok is 7 hours ahead of UTC.
    const sentOn = new Date(Date.parse(createdAt) + 7 * 3_600_000).toISOString().slice(0, 10);
    expect(await start()).toBe(sentOn);
    const testedOn = (day: string) =>
      db.testRun.update({ where: { id: run }, data: { testedDate: new Date(day) } });
    await testedOn('2026-04-01');
    expect(await start()).toBe('2026-04-01');
    await testedOn('2099-04-01');
    expect(await start()).toBe(sentOn);
    await testedOn('2026-04-02');
    await c.reject(id);
    await testedOn('2026-04-03');
    expect(await start()).toBe('2026-04-02');
  });

  it('takes several requests with other IDs for one class', async () => {
    await c.send(cls, runId, { kind: 'id_correction', ids: RIGHT });
    await c.send(cls, runId, { kind: 'new_configuration', ids: ids('SW-9', 'EE-9') });
    expect((await c.cls(cls)).waiting.map((p) => p.kind)).toEqual([
      'id_correction',
      'new_configuration',
    ]);
  });

  it('refuses IDs that the class knows, that wait, or that correct nothing', async () => {
    const refused = async (body: object, status: number, code: string) =>
      expectRefused(c.t, post(body), status, code);
    const isNew = (values: CatalogIds) =>
      c.sendBody(cls, runId, { kind: 'new_configuration', ids: values });
    await refused(await isNew(NOW), 422, 'CATALOG_SET_KNOWN');
    await refused(await isNew(OLD), 422, 'CATALOG_SET_KNOWN');
    const partial = { ...NOW, eepromOutdoor: '' };
    const same = await c.sendBody(cls, runId, { kind: 'id_correction', ids: partial });
    await refused(same, 422, 'CATALOG_NOTHING_TO_CORRECT');

    const { id: proposalId } = await c.send(cls, runId, { kind: 'id_correction', ids: RIGHT });
    const res = await refused(await isNew(RIGHT), 409, 'CATALOG_PROPOSAL_WAITING');
    expect(details(res)).toEqual({ proposalId } satisfies CatalogProposalWaitingDetails);
  });

  it('refuses what does not fit the class', async () => {
    const correction = await c.sendBody(cls, runId, { kind: 'id_correction', ids: RIGHT });
    const { currentSet } = await c.cls(cls);
    const isNew = await c.sendBody(cls, runId, { kind: 'new_configuration', ids: RIGHT });
    const refused = (body: object, status: number, code: string) =>
      expectRefused(c.t, post(body), status, code);
    const none = { ...correction, classId: empty.id, currentPeriodId: null };
    await refused(none, 422, 'CATALOG_NO_SET');
    await refused({ ...correction, currentPeriodId: null }, 409, 'CATALOG_CHANGED');
    await refused({ ...correction, wrongConfigurationId: NO_ID }, 409, 'CATALOG_CHANGED');
    await refused({ ...correction, classId: NO_ID }, 404, 'CATALOG_CLASS_NOT_FOUND');
    await refused({ ...correction, runId: NO_ID }, 404, 'RUN_NOT_FOUND');
    await refused({ ...correction, wrongConfigurationId: null }, 400, 'VALIDATION_ERROR');
    const named = { ...isNew, wrongConfigurationId: currentSet!.id };
    await refused(named, 400, 'VALIDATION_ERROR');
    await refused({ ...correction, note: ' ' }, 400, 'VALIDATION_ERROR');
  });

  it('takes only a correction for a retired class', async () => {
    await c.as.lead.post(`/catalog/classes/${cls.id}/retire`);
    const isNew = await c.sendBody(cls, runId, { kind: 'new_configuration', ids: RIGHT });
    await expectRefused(c.t, post(isNew), 422, 'CATALOG_CLASS_RETIRED');
    const sent = await c.send(cls, runId, { kind: 'id_correction', ids: RIGHT });
    expect(sent.class.retired).toBe(true);
  });

  it('two people who send the same IDs at once get one request and one 409', async () => {
    const body = await c.sendBody(cls, runId, { kind: 'id_correction', ids: RIGHT });
    const replies = await queued(c.t, lockSets, [
      post(body),
      () => c.as.lead.post(PROPOSALS, body),
    ]);
    expect(codes(...replies)).toEqual([201, 'CATALOG_PROPOSAL_WAITING']);
    expect(details(replies[1]!)).toEqual({ proposalId: (replies[0]!.body as { id: number }).id });
    expect(await c.t.prisma.db.catalogProposal.count()).toBe(1);
  });
});

describe('withdrawing', () => {
  it('ends the request with an optional reason and changes nothing in the catalog', async () => {
    const before = await c.cls(cls);
    const sent = await c.send(cls, runId, { kind: 'new_configuration', ids: RIGHT });
    const done = await withdraw(sent.id, { note: HIDDEN.reason });
    expect(done.body).toMatchObject({
      status: 'withdrawn',
      validFrom: '2026-05-20',
      decision: { by: { username: 'tester' }, note: HIDDEN.reason, approved: null },
    });
    expect(await c.cls(cls)).toEqual({ ...before, canDelete: false });
    // The same IDs can be sent again.
    const next = await c.send(cls, runId, { kind: 'new_configuration', ids: RIGHT });
    expect((await withdraw(next.id)).body).toMatchObject({ decision: { note: null } });
  });

  it('is refused for a request that ended, and for another person', async () => {
    const { id } = await c.send(cls, runId, { kind: 'new_configuration', ids: RIGHT });
    const url = `${PROPOSALS}/${id}/withdraw`;
    await expectRefused(c.t, () => c.other.othertester.post(url), 403, 'FORBIDDEN');
    await expectRefused(c.t, () => c.as.admin.post(url), 403, 'FORBIDDEN');
    await c.reject(id);
    const res = await expectRefused(c.t, () => withdraw(id), 409, 'CATALOG_CHANGED');
    expect(details(res)).toMatchObject({ changedBy: { username: 'lead' } });
    const gone = `${PROPOSALS}/${NO_ID}/withdraw`;
    await expectRefused(c.t, () => c.as.tester.post(gone), 404, 'CATALOG_PROPOSAL_NOT_FOUND');
  });

  it('crosses an approval: the first one wins', async () => {
    const { id } = await c.send(cls, runId, { kind: 'id_correction', ids: RIGHT });
    const body = await c.approveBody(id);
    const replies = await queued(c.t, lockSets, [
      () => withdraw(id),
      () => c.as.lead.post(`${PROPOSALS}/${id}/approve`, body),
    ]);
    expect(codes(...replies)).toEqual([200, 'CATALOG_CHANGED']);
    expect((await c.cls(cls)).currentSet).toMatchObject(NOW);
  });
});

describe('the lists', () => {
  it('waits oldest first, decides newest first, and counts under the search and type', async () => {
    const correction = await c.send(cls, runId, { kind: 'id_correction', ids: RIGHT });
    const isNew = await c.send(empty, runId, { kind: 'new_configuration', ids: RIGHT }, c.as.lead);
    const third = await c.send(empty, runId, { kind: 'new_configuration', ids: NOW });
    const fourth = await c.send(empty, runId, { kind: 'new_configuration', ids: OLD });
    await c.reject(third.id);
    await withdraw(fourth.id);
    const idsOf = async (query: string, who = c.as.tester) =>
      (await c.list(query, who)).items.map((p) => p.id);

    expect(await idsOf('status=waiting')).toEqual([correction.id, isNew.id]);
    expect(await idsOf('status=decided')).toEqual([fourth.id, third.id]);
    expect(await idsOf('mine=true')).toEqual([fourth.id, third.id, correction.id]);
    expect(await idsOf('mine=true', c.as.lead)).toEqual([isNew.id]);
    expect(await idsOf(`q=${cls.code.toLowerCase()}`)).toEqual([correction.id]);
    expect(await idsOf(`q=${encodeURIComponent('ACU**X')}`)).toHaveLength(4);
    expect(await idsOf('q=%25')).toEqual([]);

    const all = await c.list('status=waiting&pageSize=1&page=2', c.as.tester);
    expect(all).toMatchObject({
      total: 2,
      page: 2,
      pageSize: 1,
      counts: { waiting: 2, decided: 2, mine: 3 },
    });
    expect(all.items.map((p) => p.id)).toEqual([isNew.id]);
    const { counts } = await c.list('status=waiting&kind=id_correction', c.as.tester);
    expect(counts).toEqual({ waiting: 1, decided: 0, mine: 1 });
    expect((await c.as.lead.get(`${PROPOSALS}/count`)).body).toEqual({ waiting: 2 });
    await c.reject(correction.id);
    expect((await c.as.lead.get(`${PROPOSALS}/count`)).body).toEqual({ waiting: 1 });
  });

  it('gives one request with what is recorded now', async () => {
    const other = (await c.addClasses('ACK**D', [25])).classes[0]!;
    await c.record(other, NOW, { label: 'final' });
    const { id } = await c.send(cls, runId, { kind: 'id_correction', ids: RIGHT });
    const now = await c.cls(cls);
    expect(await c.proposal(id)).toMatchObject({
      currentPeriodId: now.periods[0]!.id,
      periods: [
        { set: NOW, validFrom: '2026-03-10', validTo: null },
        { set: OLD, validFrom: '2026-01-10', validTo: '2026-03-10' },
      ],
      wrongSet: { ...NOW, label: 'final' },
      otherClasses: [{ id: other.id, code: other.code }],
      existingSet: null,
    });
    const query = new URLSearchParams({ ...OLD }).toString();
    const typed = await c.as.lead.get(`${PROPOSALS}/${id}?${query}`);
    expect(typed.body).toMatchObject({ existingSet: { ...OLD, label: 'develop' } });
    const missing = await c.as.lead.get(`${PROPOSALS}/${NO_ID}`);
    expect([missing.status, errorCode(missing)]).toEqual([404, 'CATALOG_PROPOSAL_NOT_FOUND']);
  });
});

describe('a class or model with a request', () => {
  it('cannot be deleted, whatever became of the request', async () => {
    const { modelId } = await c.t.prisma.db.catalogClass.findUniqueOrThrow({
      where: { id: empty.id },
    });
    const lone = await c.addClasses('ACN**Q', [25]);
    expect((await c.cls(empty)).canDelete).toBe(true);
    for (const target of [empty, lone.classes[0]!]) {
      const { id } = await c.send(target, runId, { kind: 'new_configuration', ids: RIGHT });
      expect((await c.cls(target)).canDelete).toBe(false);
      await withdraw(id);
      expect((await c.cls(target)).canDelete).toBe(false);
      const url = `/catalog/classes/${target.id}`;
      await expectRefused(c.t, () => c.as.lead.delete(url), 409, 'CATALOG_IN_USE');
    }
    for (const id of [modelId, lone.id]) {
      const url = `/catalog/models/${id}`;
      await expectRefused(c.t, () => c.as.lead.delete(url), 409, 'CATALOG_IN_USE');
    }
  });

  it('crosses the deletion of the class: one of the two is refused, never a 500', async () => {
    const body = await c.sendBody(empty, runId, { kind: 'new_configuration', ids: RIGHT });
    const replies = await Promise.all([
      post(body)(),
      c.as.lead.delete(`/catalog/classes/${empty.id}`),
    ]);
    expect([[201, 409], [204, 404].toReversed()]).toContainEqual(replies.map((r) => r.status));
    expect(statuses(...replies).at(-1)).toBeLessThan(500);
  });
});

describe('the database', () => {
  const row = (more: object = {}) =>
    c.t.prisma.db.catalogProposal.create({
      data: {
        kind: 'new_configuration',
        origin: 'classes',
        classId: cls.id,
        ...RIGHT,
        label: 'develop',
        evidenceNo: `E-${runId}`,
        runCode: 'RUN-5',
        runPlanDocNo: HIDDEN.docNo,
        runProjectKey: HIDDEN.projectKey,
        ...more,
      },
    });
  const refusedBy = async (write: Promise<unknown>, name: string) => {
    const error = await write.then(
      () => null,
      (e: unknown) => e,
    );
    expect(isConstraintViolation(error, `catalog_proposals_${name}_check`)).toBe(true);
  };
  const decidedAt = new Date('2026-06-01');

  it('refuses a second waiting request with the same class and IDs', async () => {
    await row({ status: 'withdrawn', decidedAt });
    await row();
    const second = await row().then(
      () => null,
      (e: unknown) => e,
    );
    expect(isUniqueViolation(second, 'catalog_proposals_waiting_key')).toBe(true);
    await row({ classId: empty.id });
  });

  it('refuses a request that does not say what its state needs', async () => {
    const { id: setId } = await c.t.prisma.db.catalogConfiguration.findFirstOrThrow();
    await refusedBy(row({ kind: 'id_correction' }), 'kind');
    await refusedBy(row({ configurationId: setId }), 'kind');
    await refusedBy(row({ status: 'rejected', decidedAt }), 'rejected');
    await refusedBy(row({ status: 'rejected', decidedAt, decisionNote: ' ' }), 'rejected');
    await refusedBy(row({ decidedAt }), 'waiting');
    await refusedBy(row({ status: 'withdrawn' }), 'waiting');
    await refusedBy(row({ status: 'approved', decidedAt }), 'approved');
    const approved = { status: 'approved', decidedAt, decidedConfigurationId: setId };
    await refusedBy(row({ ...approved, decidedKind: 'id_correction' }), 'approved');
    await row({ ...approved, decidedKind: 'new_configuration' });
  });

  it('refuses a copied unit with IDs or a set, and a label without a set', async () => {
    const { db } = c.t.prisma;
    const { id: configurationId } = await db.catalogConfiguration.findFirstOrThrow();
    const unit = (more: object) =>
      db.runConfiguration
        .create({
          data: {
            runId,
            classId: cls.id,
            source: 'copied',
            modelCode: 'ACU**X',
            classCode: cls.code,
            ...more,
          },
        })
        .then(
          () => null,
          (e: unknown) => e,
        );
    const copied = 'run_configurations_copied_check';
    const label = 'run_configurations_label_check';
    expect(isConstraintViolation(await unit({ swIndoor: 'SW-1' }), copied)).toBe(true);
    const linked = { configurationId, label: 'develop' };
    expect(isConstraintViolation(await unit(linked), copied)).toBe(true);
    const read = { source: 'at_test', swIndoor: 'SW-1' };
    expect(isConstraintViolation(await unit({ ...read, configurationId }), label)).toBe(true);
    expect(isConstraintViolation(await unit({ ...read, label: 'final' }), label)).toBe(true);
    expect(await unit({ ...read, ...linked })).toBeNull();
    expect((await c.cls(cls)).canDelete).toBe(false);
    await db.runConfiguration.deleteMany();
  });
});
