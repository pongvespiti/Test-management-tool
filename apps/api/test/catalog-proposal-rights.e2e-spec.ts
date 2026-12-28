/** Who may read, send, withdraw and decide requests to change model data, by session and by token. */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type { CatalogProposalDTO } from '@tmt/shared';
import { EDITORS, READERS, TECHNICIANS, type Account } from './catalog-app-helpers.js';
import { expectRefused } from './catalog-helpers.js';
import {
  ids,
  PROPOSALS,
  setupProposals,
  shownOf,
  type ProposalCatalog,
} from './catalog-proposal-helpers.js';
import { tokenClient, type ServerClass } from './catalog-server-helpers.js';
import { anon, API, errorCode, expectBody, type Client } from './helpers.js';

type Who = Account | 'othertester' | 'othermanager';
type Caller = Omit<Client, 'cookie'>;

const EVERYBODY: Who[] = [
  ...EDITORS,
  ...READERS,
  ...TECHNICIANS,
  'otherlead',
  'othertester',
  'othermanager',
];
const isIn = (who: Who, list: readonly Who[]) => list.includes(who);
const isTechnician = (who: Who) => isIn(who, TECHNICIANS);
/** They decide. */
const DECIDERS: Who[] = [...EDITORS, 'otherlead', 'othermanager'];
/** They send and withdraw their own. */
const SENDERS: Who[] = [...DECIDERS, 'tester', 'othertester'];
/** They record results in the project of the run. */
const RECORDERS: Who[] = ['admin', 'lead', 'tester'];
const MEMBERS: Who[] = ['admin', 'lead', 'manager', 'developer', 'tester', 'viewer'];

const CASES = EVERYBODY.flatMap((who) =>
  (['session', 'token'] as const).map((kind) => [who, kind] as const),
);

let c: ProposalCatalog;
let cls: ServerClass;
let runId: number;
let serial = 0;

beforeAll(async () => {
  c = await setupProposals();
  cls = (await c.addClasses('ACU**X', [25])).classes[0]!;
  await c.record(cls, ids('SW-1', 'EE-1'));
  runId = await c.addRun('RUN-1');
});
afterAll(() => c.t.close());

const sessionOf = (who: Who) =>
  who === 'othertester' || who === 'othermanager' ? c.other[who] : c.as[who];

/** A technician account cannot make a token, so its flag is set after. */
async function callerOf(who: Who, kind: 'session' | 'token'): Promise<Caller> {
  if (kind === 'session') return sessionOf(who);
  if (!isTechnician(who)) return tokenClient(c, sessionOf(who));
  const where = { username: who };
  await c.t.prisma.db.user.update({ where, data: { isTechnician: false } });
  const token = await tokenClient(c, sessionOf(who));
  await c.t.prisma.db.user.update({ where, data: { isTechnician: true } });
  return token;
}

const newIds = () => ids(`SW-NEW-${++serial}`, 'EE-9');
const ask = () => ({ kind: 'new_configuration' as const, ids: newIds() });

describe.each(CASES)('%s with a %s', (who, kind) => {
  let me: Caller;
  beforeAll(async () => {
    me = await callerOf(who, kind);
  });
  const refusal = () => (isTechnician(who) ? 'TECHNICIAN_NOT_ALLOWED' : 'FORBIDDEN');

  it('reads requests, masked', async () => {
    const sent = await c.send(cls, runId, ask());
    for (const url of [PROPOSALS, `${PROPOSALS}/${sent.id}`]) {
      const res = await me.get(url);
      if (isTechnician(who)) {
        expect([res.status, errorCode(res)]).toEqual([403, refusal()]);
        continue;
      }
      expect(res.status).toBe(200);
      const place = isIn(who, MEMBERS) ? ['projectKey', 'docNo', 'wifi'] : [];
      const sender = isIn(who, [...MEMBERS, ...DECIDERS]) ? ['sender', 'note'] : [];
      expect(shownOf(res.body)).toEqual([...sender, ...place]);
    }
    const count = await me.get(`${PROPOSALS}/count`);
    if (isIn(who, DECIDERS))
      expect(expectBody(count, 200)).toEqual({ waiting: expect.any(Number) });
    else expect([count.status, errorCode(count)]).toEqual([403, refusal()]);
  });

  it('sends a request only with a run of a project where the person records results', async () => {
    const body = await c.sendBody(cls, runId, ask());
    const write = () => me.post(PROPOSALS, body);
    if (isIn(who, RECORDERS)) {
      expect(expectBody<CatalogProposalDTO>(await write(), 201)).toMatchObject({ own: true });
    } else if (isIn(who, SENDERS)) await expectRefused(c.t, write, 404, 'RUN_NOT_FOUND');
    else await expectRefused(c.t, write, 403, refusal());
  });

  it('withdraws only an own request', async () => {
    const foreign = await c.send(cls, runId, ask(), c.as.admin);
    const own = await c.send(cls, runId, ask());
    const sentBy = (createdById: number) =>
      c.t.prisma.db.catalogProposal.update({ where: { id: own.id }, data: { createdById } });
    const { id } = await c.t.prisma.db.user.findUniqueOrThrow({
      where: { username: who },
    });
    await sentBy(id);
    const withdraw = (id: number) => me.post(`${PROPOSALS}/${id}/withdraw`, {});
    if (who !== 'admin') await expectRefused(c.t, () => withdraw(foreign.id), 403, refusal());
    if (isIn(who, SENDERS)) expect((await withdraw(own.id)).status).toBe(200);
    else await expectRefused(c.t, () => withdraw(own.id), 403, refusal());
    // Or the list would show this person an own note in the next round.
    await sentBy(c.userId.tester);
  });

  it('approves and rejects with the right to edit', async () => {
    const [empty] = (await c.addClasses(`ACK**R${++serial}`, [25])).classes;
    const first = await c.send(empty!, runId, ask());
    const second = await c.send(empty!, runId, ask());
    const approve = await c.approveBody(first.id);
    const reject = { updatedAt: second.updatedAt, note: 'No' };
    const approves = () => me.post(`${PROPOSALS}/${first.id}/approve`, approve);
    const rejects = () => me.post(`${PROPOSALS}/${second.id}/reject`, reject);
    if (isIn(who, DECIDERS)) {
      expect((await rejects()).status).toBe(200);
      expect((await approves()).status).toBe(200);
    } else {
      await expectRefused(c.t, approves, 403, refusal());
      await expectRefused(c.t, rejects, 403, refusal());
    }
  });
});

it('refuses a request without a session', async () => {
  expect((await anon(c.t).get(`${API}${PROPOSALS}`)).status).toBe(401);
});
