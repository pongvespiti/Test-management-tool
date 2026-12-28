/**
 * Who sees what of the run behind a request: on the list, the request, the model page and the
 * history, in every state, and after the run, its plan or its project is gone. And who is told.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import {
  renderMessage,
  type CatalogHistoryEntryDTO,
  type CatalogProposalDTO,
  type NotificationListDTO,
} from '@tmt/shared';
import { loadCatalogRevision } from '../src/modules/catalog/catalog-import.queries.js';
import {
  HIDDEN,
  ids,
  PROPOSALS,
  setupProposals,
  shownOf,
  type ProposalCatalog,
} from './catalog-proposal-helpers.js';
import type { ServerClass } from './catalog-server-helpers.js';
import { expectBody, type Client } from './helpers.js';

const NOW = ids('SW-4120', 'EE-2214');
const RIGHT = ids('SW-4120', 'EE-2241');
const OTHER = ids('SW-4121', 'EE-2215');

let c: ProposalCatalog;
let cls: ServerClass;
let modelId: number;

beforeAll(async () => {
  c = await setupProposals();
});
afterAll(() => c.t.close());

beforeEach(async () => {
  await c.reset();
  const model = await c.addClasses('ACU**X', [25]);
  modelId = model.id;
  cls = model.classes[0]!;
  await c.record(cls, NOW, { validFrom: '2026-01-10' });
});

const correction = { kind: 'id_correction', ids: RIGHT } as const;
const ALL = ['sender', 'note', 'reason', 'projectKey', 'docNo', 'wifi'];
const SENT = ['sender', 'note', 'reason'];

let serial = 0;
/** One request in every state, all with the hidden texts. */
async function everyState(): Promise<{ runId: number; ids: number[] }> {
  const runId = await c.addRun(`RUN-${++serial}`);
  const send = (n: number) =>
    c.send(cls, runId, { kind: 'new_configuration', ids: ids(`SW-${n}`, 'EE-5') });
  const [approved, rejected, withdrawn, waiting] = [
    await send(1),
    await send(2),
    await send(3),
    await send(4),
  ];
  await c.approve(approved.id, { note: HIDDEN.reason });
  await c.reject(rejected.id);
  await c.as.tester.post(`${PROPOSALS}/${withdrawn.id}/withdraw`, { note: HIDDEN.reason });
  return { runId, ids: [approved, rejected, withdrawn, waiting].map((p) => p.id) };
}

/** Every answer that holds evidence. */
async function answers(who: Client, proposalIds: number[]): Promise<Record<string, unknown>> {
  const read = async (url: string) => expectBody<unknown>(await who.get(url), 200);
  const out: Record<string, unknown> = {
    list: await read(PROPOSALS),
    models: await read('/catalog/models'),
    model: await read(`/catalog/models/${modelId}`),
    set: await read(`/catalog/configurations/${(await c.cls(cls)).currentSet!.id}`),
    history: await read(`/catalog/history?modelId=${modelId}`),
  };
  for (const id of proposalIds) out[`request ${id}`] = await read(`${PROPOSALS}/${id}`);
  return out;
}

/** The hidden texts that any of the answers holds; `keys` in the order of `HIDDEN`. */
const leaks = async (who: Client, proposalIds: number[]) =>
  shownOf(await answers(who, proposalIds)).toSorted();

describe('what the answers hold', () => {
  it('for members, people who decide, and everybody else', async () => {
    const { ids: all } = await everyState();
    for (const who of ['admin', 'lead', 'manager', 'developer', 'tester', 'viewer'] as const)
      expect([who, await leaks(c.as[who], all)]).toEqual([who, ALL.toSorted()]);
    for (const who of [c.as.otherlead, c.as.archlead, c.other.othermanager])
      expect(await leaks(who, all)).toEqual(SENT.toSorted());
    for (const who of [c.other.othertester, c.as.outsider, c.as.serverteam])
      expect(await leaks(who, all)).toEqual([]);
  });

  it('is not stored in the history or the activity log, and no search finds it', async () => {
    const { ids: all } = await everyState();
    const { db } = c.t.prisma;
    const catalog = { entityType: { startsWith: 'catalog' } };
    const lines = await db.activityLog.findMany({ where: catalog });
    expect(lines.length).toBeGreaterThan(all.length);
    expect(shownOf([await db.catalogChange.findMany(), lines])).toEqual([]);
    for (const hidden of Object.values(HIDDEN)) {
      const found = await c.list(`q=${encodeURIComponent(hidden)}`, c.other.othertester);
      expect(found).toMatchObject({ total: 0, counts: { waiting: 0, decided: 0 } });
    }
  });

  it('is not in a refusal: a stale request names who changed the set, not who asked', async () => {
    await everyState();
    const oth = await c.t.prisma.db.project.findFirstOrThrow({ where: { key: 'OTH' } });
    const runId = await c.addRun('RUN-STALE', '2026-05-20', oth.id);
    const body = await c.sendBody(cls, runId, { kind: 'new_configuration', ids: OTHER });
    const stale = await c.other.othertester.post(PROPOSALS, { ...body, currentPeriodId: null });
    expect(stale.status).toBe(409);
    expect(stale.body).toMatchObject({
      error: { details: { changedBy: { username: 'lead' } } },
    });
    expect(shownOf(stale.body)).toEqual([]);
  });

  it('says that the sender is hidden, who approved or rejected, and not who withdrew', async () => {
    const { ids: all } = await everyState();
    const [approved, rejected, withdrawn, waiting] = await Promise.all(
      all.map((id) => c.proposal(id, c.other.othertester)),
    );
    for (const p of [approved!, rejected!, withdrawn!, waiting!]) {
      expect(p).toMatchObject({
        senderHidden: true,
        createdBy: null,
        note: null,
        own: false,
        evidence: {
          runCode: `RUN-${serial}`,
          testedOn: '2026-05-20',
          appVersion: { name: '1.18', testBuild: true },
          runDeleted: false,
          place: null,
        },
      });
    }
    expect(approved!.decision).toMatchObject({ by: { username: 'lead' }, note: null });
    expect(rejected!.decision).toMatchObject({ by: { username: 'lead' }, note: null });
    expect(withdrawn!.decision).toMatchObject({ by: null, note: null });
    expect(await c.proposal(all[2]!, c.as.otherlead)).toMatchObject({
      senderHidden: false,
      decision: { by: { displayName: HIDDEN.sender }, note: HIDDEN.reason },
    });
  });

  it('hides the person of the rows that the sender made in the history, and no other', async () => {
    await everyState();
    const rowsFor = async (who: Client) =>
      expectBody<CatalogHistoryEntryDTO[]>(
        await who.get(`/catalog/history?modelId=${modelId}`),
        200,
      )
        .filter((r) => r.proposal)
        .map((r) => [r.action, r.user?.username ?? null, r.proposal!.senderHidden]);
    expect(await rowsFor(c.other.othertester)).toEqual([
      ['withdrawn', null, true],
      ['rejected', 'lead', true],
      ['recorded', 'lead', true],
      ...Array.from({ length: 4 }, () => ['proposed', null, true]),
    ]);
    expect((await rowsFor(c.as.viewer)).at(-1)).toEqual(['proposed', 'tester', false]);
  });

  it('shows a sender of another project the own request only', async () => {
    const oth = await c.t.prisma.db.project.findFirstOrThrow({ where: { key: 'OTH' } });
    const runId = await c.addRun('RUN-OTH', '2026-05-20', oth.id);
    const own = await c.send(cls, runId, { ...correction, ids: OTHER }, c.other.othertester);
    expect(own).toMatchObject({ own: true, senderHidden: false, note: HIDDEN.note });
    expect(own.evidence.place).toMatchObject({ projectKey: 'OTH', runId });
    // Its members are not those of the first project.
    expect(await c.proposal(own.id, c.as.viewer)).toMatchObject({
      senderHidden: true,
      evidence: { place: null },
    });
  });

  it('shows a sender who left the project the own note, but not the project', async () => {
    const { db } = c.t.prisma;
    const runId = await c.addRun('RUN-LEFT');
    const { id } = await c.send(cls, runId, correction);
    const where = { projectId_userId: { projectId: c.projectId, userId: c.userId.tester } };
    await db.projectMember.delete({ where });
    try {
      expect(await leaks(c.as.tester, [id])).toEqual(['note', 'sender']);
      expect(await c.proposal(id, c.as.tester)).toMatchObject({ own: true, senderHidden: false });
    } finally {
      const data = { projectId: c.projectId, userId: c.userId.tester, role: 'tester' as const };
      await db.projectMember.create({ data });
    }
  });
});

describe('after a delete', () => {
  it('of the run: the evidence stays with its latest values, without a link', async () => {
    const { db } = c.t.prisma;
    const { runId, ids: all } = await everyState();
    await db.testRun.update({
      where: { id: runId },
      data: { code: 'RUN-NEW', testedDate: new Date('2026-06-02') },
    });
    const removed = await c.as.lead.delete(`/projects/${c.projectId}/runs/${runId}`);
    expect(removed.status).toBe(204);
    for (const id of all) {
      expect((await c.proposal(id, c.as.viewer)).evidence).toEqual({
        evidenceNo: `E-${runId}`,
        runCode: 'RUN-NEW',
        testedOn: '2026-06-02',
        appVersion: { name: '1.18', testBuild: false },
        runDeleted: true,
        place: {
          projectId: c.projectId,
          projectKey: HIDDEN.projectKey,
          planId: null,
          planDocNo: HIDDEN.docNo,
          runId: null,
          environment: [],
        },
      });
    }
    expect(await leaks(c.other.othertester, all)).toEqual([]);
    expect(await leaks(c.as.otherlead, all)).toEqual(SENT.toSorted());
    // It can still be decided.
    expect((await c.reject(all[3]!)).status).toBe('rejected');
  });

  it('of the plan: its runs leave their evidence too', async () => {
    const { db } = c.t.prisma;
    const old = await db.testPlan.findFirstOrThrow({ where: { projectId: c.projectId } });
    const { suiteId } = await db.testRun.findFirstOrThrow({ where: { planId: old.id } });
    const plan = await db.testPlan.create({
      data: { projectId: c.projectId, docNo: '26TR-SECOND', title: 'Second' },
    });
    const run = await db.testRun.create({ data: { planId: plan.id, suiteId, code: 'RUN-P' } });
    const { id } = await c.send(cls, run.id, correction);
    await db.testRun.update({ where: { id: run.id }, data: { code: 'RUN-Q' } });
    const res = await c.as.lead.delete(`/projects/${c.projectId}/plans/${plan.id}`);
    expect(res.status).toBe(204);
    expect((await c.proposal(id)).evidence).toMatchObject({
      runCode: 'RUN-Q',
      testedOn: null,
      appVersion: null,
      runDeleted: true,
      place: { planDocNo: '26TR-SECOND', planId: null },
    });
  });

  it('of the project (only in the database): nobody but admins is a member of it', async () => {
    const { db } = c.t.prisma;
    const project = await db.project.create({
      data: {
        key: 'GONE',
        name: 'Gone',
        docNoPattern: '{SEQ}',
        members: { create: [{ userId: c.userId.tester, role: 'tester' }] },
      },
    });
    const runId = await c.addRun('RUN-GONE', '2026-05-20', project.id);
    const { id } = await c.send(cls, runId, correction);
    await db.catalogProposal.update({ where: { id }, data: { runProjectKey: HIDDEN.projectKey } });
    await db.testPlan.deleteMany({ where: { projectId: project.id } });
    await db.project.delete({ where: { id: project.id } });

    expect(await leaks(c.as.admin, [id])).toEqual(['docNo', 'note', 'projectKey', 'sender']);
    expect(await leaks(c.as.tester, [id])).toEqual(['note', 'sender']);
    expect(await leaks(c.as.lead, [id])).toEqual(['note', 'sender']);
    expect(await leaks(c.as.viewer, [id])).toEqual([]);
    expect((await c.proposal(id, c.as.admin)).evidence.place).toMatchObject({ projectId: null });
    expect((await c.reject(id)).status).toBe('rejected');
  });
});

describe('notifications', () => {
  /** As the bell of the project shows it. */
  const inbox = async (who: Client) =>
    expectBody<NotificationListDTO>(await who.get(`/projects/${c.projectId}/notifications`), 200)
      .items;
  /** Everybody who was told, of all accounts. */
  const told = async () => {
    const rows = await c.t.prisma.db.notification.findMany({
      select: { user: { select: { username: true } } },
    });
    return rows.map((r) => r.user.username).toSorted();
  };

  const sendAsTester = async (): Promise<CatalogProposalDTO> =>
    c.send(cls, await c.addRun(`RUN-N${++serial}`), correction);

  it('tell the leads and managers of the project, then the sender with the reason', async () => {
    const { id } = await sendAsTester();
    expect(await told()).toEqual(['lead', 'manager']);
    const [asked] = await inbox(c.as.manager);
    expect(asked).toMatchObject({
      kind: 'catalog_proposal',
      title: `${HIDDEN.sender} asks for approval: ACU25X, correct an ID`,
      body: null,
      link: `/catalog/approvals?proposal=${id}`,
      message: {
        title: { key: 'catalog_proposal', vars: { kind: { key: 'catalog_kind_correction' } } },
      },
    });
    await c.reject(id);
    expect(await told()).toEqual(['lead', 'manager', 'tester']);
    expect(await inbox(c.as.tester)).toMatchObject([
      {
        kind: 'catalog_proposal_decided',
        title: 'Lead rejected the request for ACU25X: correct an ID',
        body: HIDDEN.reason,
        link: `/catalog/approvals?proposal=${id}`,
      },
    ]);
    expect(await inbox(c.as.lead)).toHaveLength(1);
  });

  it('do not tell the person who acted, and nobody of a withdrawal', async () => {
    const runId = await c.addRun('RUN-OWN');
    const { id } = await c.send(cls, runId, correction, c.as.lead);
    expect(await told()).toEqual(['manager']);
    await c.approve(id);
    expect(await told()).toEqual(['manager']);
    await c.t.prisma.db.notification.deleteMany();
    const next = await c.send(cls, runId, { ...correction, ids: OTHER }, c.as.lead);
    await c.t.prisma.db.notification.deleteMany();
    await c.as.lead.post(`${PROPOSALS}/${next.id}/withdraw`);
    expect(await told()).toEqual([]);
  });

  it('are in both languages', async () => {
    const { id } = await sendAsTester();
    await c.reject(id);
    const thai = async (who: Client) => renderMessage((await inbox(who))[0]!.message!.title, 'th');
    expect(await thai(c.as.lead)).toBe(`${HIDDEN.sender} ส่งขออนุมัติ: ACU25X แก้เลขที่ผิด`);
    expect(await thai(c.as.tester)).toBe('Lead ปฏิเสธคำขอของ ACU25X: แก้เลขที่ผิด');
  });

  it('reach a sender who left the project, without naming it', async () => {
    const { db } = c.t.prisma;
    const { id } = await sendAsTester();
    await db.notification.deleteMany();
    const where = { projectId_userId: { projectId: c.projectId, userId: c.userId.tester } };
    await db.projectMember.delete({ where });
    try {
      await c.reject(id);
      const rows = await db.notification.findMany();
      expect(rows).toMatchObject([
        { userId: c.userId.tester, projectId: null, kind: 'catalog_proposal_decided' },
      ]);
      expect(shownOf(rows)).toEqual(['reason']);
    } finally {
      const data = { projectId: c.projectId, userId: c.userId.tester, role: 'tester' as const };
      await db.projectMember.create({ data });
    }
  });

  it('do not reach an account that was switched off', async () => {
    const { db } = c.t.prisma;
    const { id } = await sendAsTester();
    await db.notification.deleteMany();
    const active = (isActive: boolean) =>
      db.user.update({ where: { id: c.userId.tester }, data: { isActive } });
    await active(false);
    try {
      await c.approve(id);
      expect(await db.notification.count()).toBe(0);
    } finally {
      await active(true);
    }
  });
});

describe('an open import preview', () => {
  it('survives a request and its rejection, but not an approval that changed a set', async () => {
    const revision = () => loadCatalogRevision(c.t.prisma.db);
    const start = await revision();
    const runId = await c.addRun('RUN-IMP');
    const first = await c.send(cls, runId, correction);
    await c.reject(first.id);
    expect(await revision()).toEqual(start);
    const second = await c.send(cls, runId, correction);
    await c.approve(second.id);
    expect(await revision()).not.toEqual(start);
  });
});
