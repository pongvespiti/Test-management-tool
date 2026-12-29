/**
 * Safe saving of results: a result recorded by somebody else is never overwritten unseen, and a
 * save repeated after a lost answer records nothing twice (real PostgreSQL, real row locks).
 */
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type {
  BulkResultDTO,
  PlanDTO,
  ResultConflictDetails,
  RunCaseDetailDTO,
  RunCaseDTO,
  RunDTO,
  SavedRunCaseDTO,
} from '@tmt/shared';
import {
  anon,
  API,
  createCase,
  createProject,
  createSection,
  createSuite,
  createTestApp,
  createUser,
  errorCode,
  expectBody,
  login,
  type Client,
  type TestApp,
} from './helpers.js';

let t: TestApp;
let lead: Client;
let anna: Client;
let bert: Client;
let annaId: number;
let P: string;
let plan: PlanDTO;
let run: RunDTO;
let cases: RunCaseDTO[];
let next = 0;

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'safelead');
  annaId = (await createUser(t.prisma, 'anna')).id;
  const bertId = (await createUser(t.prisma, 'bert')).id;
  const projectId = (
    await createProject(t.prisma, 'SAFE', [
      { userId: l.id, role: 'lead' },
      { userId: annaId, role: 'tester' },
      { userId: bertId, role: 'tester' },
    ])
  ).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'safelead');
  anna = await login(t, 'anna');
  bert = await login(t, 'bert');
  const suite = await createSuite(t, projectId, { name: 'Basic', prefix: 'BAS' });
  const section = await createSection(t, suite.id, 'A');
  for (let i = 0; i < 24; i++) {
    await createCase(t, suite, l.id, { title: `Case ${i}`, sectionId: section.id });
  }
  plan = expectBody<PlanDTO>(
    await lead.post(`${P}/plans`, { docNo: 'SAFE-1', title: 'Safe' }),
    201,
  );
  run = expectBody<RunDTO>(
    await lead.post(`${P}/plans/${plan.id}/runs`, { code: 'R1', suiteId: suite.id }),
    201,
  );
  cases = await runCases();
});

afterAll(async () => {
  await t.close();
});

const runCases = async () =>
  expectBody<RunCaseDTO[]>(await lead.get(`${P}/runs/${run.id}/cases`), 200);
/** A case no earlier test has touched. */
const freshCase = () => cases[next++]!;
const put = (who: Client, id: number, body: object) => who.put(`${P}/run-cases/${id}/result`, body);
const history = async (id: number) =>
  expectBody<RunCaseDetailDTO>(await lead.get(`${P}/run-cases/${id}`), 200).history;
const conflictOf = (res: { body: unknown }) =>
  (res.body as { error: { details: ResultConflictDetails } }).error.details.result;

describe('saving a result that another person may have changed', () => {
  it('gives the newest history id with each case and with the answer of a save', async () => {
    const rc = freshCase();
    expect(rc.lastResultId).toBeNull();
    const saved = expectBody<SavedRunCaseDTO>(
      await put(anna, rc.id, { status: 'ng', actualResult: 'Broken', lastResultId: null }),
      200,
    );
    expect(saved.savedResultId).toBe(saved.lastResultId);
    expect((await runCases()).find((c) => c.id === rc.id)!.lastResultId).toBe(saved.savedResultId);
  });

  it('refuses a result that was entered without seeing the newest one', async () => {
    const rc = freshCase();
    await put(anna, rc.id, { status: 'ng', actualResult: 'Stays off', lastResultId: null });
    const res = await put(bert, rc.id, { status: 'ok', lastResultId: null });
    expect(res.status).toBe(409);
    expect(errorCode(res)).toBe('RESULT_CHANGED');
    expect(conflictOf(res)).toMatchObject({
      status: 'ng',
      actualResult: 'Stays off',
      executedBy: { id: annaId },
    });
    expect(await history(rc.id)).toHaveLength(1);
    // Having seen it, the person may decide to use their own result: both stay in the history.
    const id = conflictOf(res)!.id;
    expectBody(await put(bert, rc.id, { status: 'ok', lastResultId: id }), 200);
    expect((await history(rc.id)).map((h) => h.status)).toEqual(['ok', 'ng']);
  });

  it('lets exactly one of two saves through that arrive at the same moment', async () => {
    for (let round = 0; round < 4; round++) {
      const rc = freshCase();
      const [a, b] = await Promise.all([
        put(anna, rc.id, { status: 'ok', lastResultId: null }),
        put(bert, rc.id, { status: 'ng', actualResult: 'Stays off', lastResultId: null }),
      ]);
      expect([a.status, b.status].sort()).toEqual([200, 409]);
      expect(await history(rc.id)).toHaveLength(1);
    }
  });

  it('answers the same key again without a second entry, also when it arrives twice at once', async () => {
    const rc = freshCase();
    const body = { status: 'ok', lastResultId: null, clientKey: 'key-twice-0001', savedBy: annaId };
    const [a, b] = await Promise.all([put(anna, rc.id, body), put(anna, rc.id, body)]);
    const first = expectBody<SavedRunCaseDTO>(a, 200);
    expect(expectBody<SavedRunCaseDTO>(b, 200).savedResultId).toBe(first.savedResultId);
    expect(await history(rc.id)).toHaveLength(1);

    // Somebody records after it: the retry still says "saved", and theirs stays the newest.
    await put(bert, rc.id, {
      status: 'ng',
      actualResult: 'Broken',
      lastResultId: first.savedResultId,
    });
    const retry = expectBody<SavedRunCaseDTO>(await put(anna, rc.id, body), 200);
    expect(retry).toMatchObject({ savedResultId: first.savedResultId, status: 'ng' });
    expect(await history(rc.id)).toHaveLength(2);
    // The key of one person for one case cannot be used for something else.
    expect(errorCode(await put(bert, rc.id, { status: 'ok', clientKey: body.clientKey }))).toBe(
      'CLIENT_KEY_REUSED',
    );
  });

  it('asks also when the colleague only added a note to the same result', async () => {
    const rc = freshCase();
    const first = expectBody<SavedRunCaseDTO>(await put(anna, rc.id, { status: 'ok' }), 200);
    await put(anna, rc.id, { status: 'ok', remark: 'Seen twice' });
    const res = await put(bert, rc.id, { status: 'ok', lastResultId: first.savedResultId });
    expect(errorCode(res)).toBe('RESULT_CHANGED');
    expect(conflictOf(res)).toMatchObject({ remark: 'Seen twice' });
  });

  it('takes an API token request without the new fields', async () => {
    const rc = freshCase();
    await put(anna, rc.id, { status: 'ng', actualResult: 'Broken' });
    const { token } = expectBody(await bert.post('/auth/tokens', { name: 'CI' }), 201);
    const res = await anon(t)
      .put(`${API}${P}/run-cases/${rc.id}/result`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'ok' });
    expectBody(res, 200);
    expect((await history(rc.id)).map((h) => h.source)).toEqual(['api', 'ui']);
  });

  it('does not check when the field is left out (API tokens, imports)', async () => {
    const rc = freshCase();
    await put(anna, rc.id, { status: 'ng', actualResult: 'Broken' });
    expectBody(await put(bert, rc.id, { status: 'ok' }), 200);
    expect(await history(rc.id)).toHaveLength(2);
  });

  it('refuses a result somebody else typed (another person signed in on the same computer)', async () => {
    const rc = freshCase();
    const res = await put(bert, rc.id, { status: 'ok', savedBy: annaId });
    expect(res.status).toBe(403);
    expect(errorCode(res)).toBe('SIGNED_IN_AS_OTHER');
    expect(await history(rc.id)).toHaveLength(0);
  });

  it('leaves cases alone in bulk that changed since they were seen, and counts a retry once', async () => {
    const [seen, changed] = [freshCase(), freshCase()];
    await put(anna, changed.id, { status: 'ng', actualResult: 'Broken' });
    const body = {
      runCaseIds: [seen.id, changed.id],
      status: 'ok',
      lastResults: [
        { runCaseId: seen.id, lastResultId: null },
        { runCaseId: changed.id, lastResultId: null },
      ],
      clientKey: 'key-bulk-0001',
    };
    const res = expectBody<BulkResultDTO>(
      await bert.post(`${P}/runs/${run.id}/results/bulk`, body),
      200,
    );
    expect(res.affected).toBe(1);
    expect(res.changed).toMatchObject([
      { runCaseId: changed.id, status: 'ng', executedBy: { id: annaId } },
    ]);
    const again = expectBody<BulkResultDTO>(
      await bert.post(`${P}/runs/${run.id}/results/bulk`, body),
      200,
    );
    expect(again).toMatchObject({ affected: 1, changed: [{ runCaseId: changed.id }] });
    expect(await history(seen.id)).toHaveLength(1);
    expect(await history(changed.id)).toHaveLength(1);
  });

  it('counts a retried bulk as done, also when a colleague recorded on top since', async () => {
    const rc = freshCase();
    const url = `${P}/runs/${run.id}/results/bulk`;
    const body = {
      runCaseIds: [rc.id],
      status: 'ok',
      lastResults: [{ runCaseId: rc.id, lastResultId: null }],
      clientKey: 'key-bulk-retry-0002',
    };
    expectBody(await bert.post(url, body), 200);
    await put(anna, rc.id, { status: 'ng', actualResult: 'Broken' });
    expect(expectBody<BulkResultDTO>(await bert.post(url, body), 200)).toEqual({
      affected: 1,
      changed: [],
      skipped: 0,
      resultIds: [expect.any(Number)],
    });
    // Without `lastResults` (an API client) the retry records nothing either.
    const { lastResults: _seen, ...plain } = body;
    expect(expectBody<BulkResultDTO>(await bert.post(url, plain), 200).affected).toBe(1);
    expect((await history(rc.id)).map((h) => h.status)).toEqual(['ng', 'ok']);
    expect(errorCode(await anna.post(url, plain))).toBe('CLIENT_KEY_REUSED');
  });

  it('does not take an assignment by somebody else for a new result', async () => {
    const rc = freshCase();
    expectBody(
      await lead.post(`${P}/runs/${run.id}/assign`, { runCaseIds: [rc.id], assigneeId: annaId }),
      200,
    );
    expectBody(await put(bert, rc.id, { status: 'ok', lastResultId: null }), 200);
  });

  it('still answers a retried save as saved after the plan was completed', async () => {
    const rc = freshCase();
    const body = { status: 'ok', lastResultId: null, clientKey: 'key-closed-0001' };
    const url = `${P}/runs/${run.id}/results/bulk`;
    const bulk = { runCaseIds: [freshCase().id], status: 'ok', clientKey: 'key-closed-bulk-01' };
    expectBody(await anna.post(url, bulk), 200);
    const first = expectBody<SavedRunCaseDTO>(await put(anna, rc.id, body), 200);
    expectBody(await lead.post(`${P}/plans/${plan.id}/complete`), 200);
    expect(expectBody<SavedRunCaseDTO>(await put(anna, rc.id, body), 200).savedResultId).toBe(
      first.savedResultId,
    );
    expect(expectBody<BulkResultDTO>(await anna.post(url, bulk), 200).affected).toBe(1);
    expect(errorCode(await put(anna, freshCase().id, { status: 'ok' }))).toBe('PLAN_LOCKED');
  });

  it('refuses a bulk result chosen by somebody else than the signed-in person', async () => {
    const body = { runCaseIds: [cases[0]!.id], status: 'ok', savedBy: annaId };
    const res = await bert.post(`${P}/runs/${run.id}/results/bulk`, body);
    expect(res.status).toBe(403);
    expect(errorCode(res)).toBe('SIGNED_IN_AS_OTHER');
  });
});
