import { expect } from '@jest/globals';
import type { Response } from 'supertest';
import { errorCode, type TestApp } from './helpers.js';

export const statuses = (...res: Response[]) => res.map((r) => r.status).toSorted();

export const details = (res: Response) =>
  (res.body as { error: { details?: Record<string, unknown> } }).error.details;

/** Everything in the catalog that a refused or failed write must leave as it was. */
export async function catalogSnapshot({ prisma: { db } }: TestApp) {
  const byId = { orderBy: { id: 'asc' } } as const;
  return {
    models: await db.catalogModel.findMany(byId),
    classes: await db.catalogClass.findMany(byId),
    sizes: await db.catalogSize.findMany(byId),
    sets: await db.catalogConfiguration.findMany(byId),
    periods: await db.catalogClassConfiguration.findMany(byId),
    changePoints: await db.catalogChangePoint.findMany(byId),
    changePointFunctions: await db.catalogChangePointFunction.findMany({
      orderBy: [{ changePointId: 'asc' }, { functionId: 'asc' }, { controlPath: 'asc' }],
    }),
    functions: await db.catalogFunction.findMany(byId),
    headers: await db.catalogFunctionHeader.findMany({ orderBy: { headerKey: 'asc' } }),
    specs: await db.catalogSpec.findMany(byId),
    imports: await db.catalogImport.findMany(byId),
    appVersions: await db.appVersion.findMany(byId),
    appSupports: await db.catalogAppSupport.findMany(byId),
    serverFeatures: await db.catalogServerFeature.findMany(byId),
    serverValues: await db.catalogServerEnablement.findMany(byId),
    proposals: await db.catalogProposal.findMany(byId),
    runUnits: await db.runConfiguration.findMany({ orderBy: { runId: 'asc' } }),
    releases: await db.release.findMany(byId),
    changes: await db.catalogChange.count(),
    activity: await db.activityLog.count({ where: { entityType: { startsWith: 'catalog_' } } }),
  };
}

/** Sends `write`, which must be refused with `code`, and checks that it changed nothing. */
export async function expectRefused(
  t: TestApp,
  write: () => PromiseLike<Response>,
  status: number,
  code: string,
): Promise<Response> {
  const before = await catalogSnapshot(t);
  const res = await write();
  expect([res.status, errorCode(res)]).toEqual([status, code]);
  expect(await catalogSnapshot(t)).toEqual(before);
  return res;
}

/** Until `count` sessions wait for another one to finish. */
export async function waitForBlocked(t: TestApp, count = 1): Promise<void> {
  for (let i = 0; i < 100; i++) {
    const [row] = await t.prisma.db.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n >= count) return;
    await new Promise((done) => setTimeout(done, 20));
  }
  throw new Error(`fewer than ${count} requests are waiting`);
}

export type Send = () => PromiseLike<Response>;
type Locker = Parameters<Parameters<TestApp['prisma']['db']['$transaction']>[0]>[0];

/** Sends the requests while `hold` keeps a lock they all need; they get it in this order. */
export async function queued(
  t: TestApp,
  hold: (tx: Locker) => Promise<unknown>,
  sends: Send[],
): Promise<Response[]> {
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
