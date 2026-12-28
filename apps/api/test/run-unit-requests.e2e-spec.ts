/** Requests that a reading sends, joins and leaves, copies of runs, and who sees what of them. */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import type { CatalogCompareDTO, CatalogRunRefDTO, RunDTO } from '@tmt/shared';
import { details, queued } from './catalog-helpers.js';
import { HIDDEN, ids, PROPOSALS, shownOf } from './catalog-proposal-helpers.js';
import { tokenClient, type ServerClass } from './catalog-server-helpers.js';
import { anon, API, errorCode, expectBody } from './helpers.js';
import { NOT_READ, setupRunUnits, type RunOptions, type RunUnits } from './run-unit-helpers.js';

const NOW = ids('SW-1', 'EE-1');
const NEXT = ids('SW-2', 'EE-2');
const isNew = { kind: 'new_configuration', label: 'develop' } as const;

let c: RunUnits;
let c25: ServerClass;
let serial = 0;
const code = () => `Q-${++serial}`;
const run = (options?: RunOptions) => c.makeRun(code(), options);

beforeAll(async () => {
  c = await setupRunUnits();
});
afterAll(() => c.t.close());
beforeEach(async () => {
  await c.reset();
  c25 = (await c.addClasses('ACU**X', [25])).classes[0]!;
  await c.record(c25, NOW, { validFrom: '2026-12-01' });
});

const numbers = (runs: CatalogRunRefDTO[]) => runs.map((r) => Number(r.evidenceNo.slice(2)));
const withdraw = (id: number, who = c.as.tester) => who.post(`${PROPOSALS}/${id}/withdraw`);
const copyOf = async (runId: number, body: object = {}) => {
  const url = `${c.units.P}/runs/${runId}`;
  const res = await c.as.tester.post(`${url}/duplicate`, { code: code(), ...body });
  return expectBody<RunDTO>(res, 201).id;
};
const rerunOf = async (runId: number, body: object = {}) => {
  const url = `${c.units.P}/runs/${runId}/rerun`;
  const res = await c.as.tester.post(url, { code: code(), statuses: ['untested'], ...body });
  return expectBody<RunDTO>(res, 201).id;
};
const deleteRun = async (runId: number) =>
  expectBody(await c.as.lead.delete(`${c.units.P}/runs/${runId}`), 204);
/** An approval as the page has it open now. */
const openDecision = async (id: number) => {
  const body = await c.approveBody(id);
  return () => c.as.lead.post(`${PROPOSALS}/${id}/approve`, body);
};

describe('approving a reading made before the current set started', () => {
  it('links the run to the earlier set; its snapshot and what Compare groups by stay', async () => {
    const unit = { ...NEXT, classId: c25.id, ...isNew };
    const runId = await run({ testedDate: '2026-11-20', unit });
    const [request] = (await c.list('status=waiting')).items;
    const groups = async () => {
      const answer = expectBody<CatalogCompareDTO>(await c.as.lead.get('/catalog/compare'), 200);
      return answer.units.map((u) => [u.classId, u.setId]);
    };
    const link = () => c.t.prisma.db.runConfiguration.findUniqueOrThrow({ where: { runId } });
    const [current, before, read] = [(await c.cls(c25)).currentSet, await groups(), await link()];
    await c.approve(request!.id);
    const now = await c.cls(c25);
    expect(now.currentSet).toEqual(current);
    expect(await groups()).toEqual(before);
    expect(now.periods.map((p) => [p.set.eepromIndoor, p.validFrom, p.validTo])).toEqual([
      ['EE-1', '2026-12-01', null],
      ['EE-2', '2026-11-20', '2026-12-01'],
    ]);
    const after = await link();
    expect(after.configurationId).toBe(now.periods[1]!.set.id);
    // What was read stays as it was recorded.
    const { modelCode, classCode, swIndoor, swOutdoor, eepromIndoor, eepromOutdoor } = read;
    expect(after).toMatchObject({ modelCode, classCode, swIndoor, swOutdoor, eepromIndoor });
    expect(after.eepromOutdoor).toBe(eepromOutdoor);
    expect(read.configurationId).toBeNull();
    expect((await c.unit(runId)).state).not.toBe('waiting');
  });
});

describe('joining a request', () => {
  it('two new runs with the same IDs at the same moment send one', async () => {
    const [first, second] = [code(), code()];
    const other = await c.addPlan();
    const unit = { ...NEXT, classId: c25.id, ...isNew };
    const replies = await queued(
      c.t,
      (tx) => tx.$queryRaw`SELECT id FROM catalog_classes WHERE id = ${c25.id} FOR UPDATE`,
      [() => c.createRun(first, { unit }), () => c.createRun(second, { unit, plan: other })],
    );
    const [a, b] = replies.map((res) => expectBody<RunDTO>(res, 201).id) as [number, number];
    const { items } = await c.list('status=waiting');
    expect(items).toHaveLength(1);
    expect(numbers(items[0]!.runs).toSorted((x, y) => x - y)).toEqual([a, b]);
    const units = [await c.unit(a), await c.unit(b)];
    expect(units.map((u) => [u.state, u.joined])).toEqual([
      ['waiting', false],
      ['waiting', true],
    ]);
  });

  it('two equal partial readings join, and approval shows no false difference', async () => {
    const partial = { ...NOW, swIndoor: '', eepromIndoor: 'EE-9' };
    const { id: wrongConfigurationId } = (await c.cls(c25)).currentSet!;
    const answers = { kind: 'id_correction', label: 'develop', wrongConfigurationId } as const;
    const [a, b] = [await run(), await run()];
    const sent = await c.read(a, c25, partial, { ...answers, note: 'Read again.' });
    // Asked for nothing: the request with these IDs waits.
    const joined = await c.read(b, c25, partial, { label: 'develop' });
    expect(joined).toMatchObject({ state: 'waiting', joined: true });
    expect(joined.proposal!.id).toBe(sent.proposal!.id);
    await c.approve(sent.proposal!.id);
    for (const id of [a, b])
      expect(await c.unit(id)).toMatchObject({
        state: 'approved',
        reading: { ids: partial, notRead: ['swIndoor'] },
        set: { ...NOW, eepromIndoor: 'EE-9' },
      });
  });

  it('a request from the Classes tab is joined; its named run stays only evidence', async () => {
    const [named, reads] = [await run(), await run()];
    const sent = await c.send(c25, named, { kind: 'new_configuration', ids: NEXT });
    expect(await c.unit(named)).toMatchObject({ state: 'not_recorded' });
    const unit = await c.read(reads, c25, NEXT, { label: 'develop' });
    expect(unit).toMatchObject({ joined: true, proposal: { id: sent.id, origin: 'classes' } });
    await c.approve(sent.id);
    expect((await c.unit(named)).state).toBe('not_recorded');
    expect((await c.unit(reads)).state).toBe('approved');
    const again = await c.send(c25, named, { kind: 'new_configuration', ids: ids('SW-3', 'EE-3') });
    await c.read(reads, c25, ids('SW-3', 'EE-3'), { label: 'develop' });
    await c.read(reads, c25, NOW);
    // Its sender withdraws it, not the run that left.
    expect(await c.proposal(again.id)).toMatchObject({ status: 'waiting', runs: [] });
  });

  it('IDs of other requests wait beside it', async () => {
    const [a, b] = [await run(), await run()];
    await c.read(a, c25, NEXT, isNew);
    await c.read(b, c25, { ...NEXT, swIndoor: 'SW-9' }, isNew);
    expect((await c.list('status=waiting')).items).toHaveLength(2);
  });

  it('gives each run its own label', async () => {
    const [develop, final] = [await run(), await run()];
    const { proposal } = await c.read(develop, c25, NEXT, isNew);
    await c.read(final, c25, NEXT, { label: 'final' });
    await c.approve(proposal!.id, { label: 'final' });
    expect((await c.unit(develop)).label).toBe('develop');
    expect((await c.unit(final)).label).toBe('final');
    expect(await c.unit(develop)).toMatchObject({ finalSince: true, labelQuestion: false });
  });
});

describe('leaving a request', () => {
  it('withdraws it with the last run, never a decided one', async () => {
    const a = await run();
    const first = (await c.read(a, c25, NEXT, isNew)).proposal!;
    expect(await c.read(a, c25, NOW)).toMatchObject({ state: 'known', proposal: null });
    expect(await c.proposal(first.id)).toMatchObject({ status: 'withdrawn', runs: [] });

    const second = (await c.read(a, c25, NEXT, isNew)).proposal!;
    await c.approve(second.id);
    await c.read(a, c25, NOW);
    expect(await c.proposal(second.id)).toMatchObject({ status: 'approved', runs: [] });

    const third = (await c.read(a, c25, ids('SW-3', 'EE-3'), isNew)).proposal!;
    await c.remove(a);
    expect((await c.proposal(third.id)).status).toBe('withdrawn');
    const fourth = (await c.read(a, c25, ids('SW-3', 'EE-3'), isNew)).proposal!;
    await c.reject(fourth.id);
    await c.remove(a);
    expect((await c.proposal(fourth.id)).status).toBe('rejected');
  });

  it('keeps it for another run, says so, and stops an open decision', async () => {
    const [a, b] = [
      await run({ testedDate: '2026-12-15' }),
      await run({ testedDate: '2026-12-18' }),
    ];
    const { id } = (await c.read(a, c25, NEXT, isNew)).proposal!;
    let open = await openDecision(id);
    await c.read(b, c25, NEXT, { label: 'develop' });
    expect(errorCode(await open())).toBe('CATALOG_CHANGED');
    expect(await c.proposal(id)).toMatchObject({ validFrom: '2026-12-15', runLeftAt: null });

    open = await openDecision(id);
    await c.read(a, c25, NOW);
    expect(errorCode(await open())).toBe('CATALOG_CHANGED');
    const now = await c.proposal(id);
    expect(now).toMatchObject({ status: 'waiting', validFrom: '2026-12-18' });
    expect(now.runLeftAt).toEqual(expect.any(String));
    expect(now.evidence.runCode).toBe(
      (await c.t.prisma.db.testRun.findUniqueOrThrow({ where: { id: a } })).code,
    );
    expect(numbers(now.runs)).toEqual([b]);

    await c.setTestDate(b, '2026-12-19');
    expect((await c.proposal(id)).validFrom).toBe('2026-12-19');
    open = await openDecision(id);
    await deleteRun(b);
    expect(errorCode(await open())).toBe('CATALOG_CHANGED');
    expect(await c.proposal(id)).toMatchObject({ status: 'waiting', runs: [] });
    await c.approve(id);
    expect((await c.cls(c25)).currentSet).toMatchObject(NEXT);
  });

  it('back on it, the run is named again', async () => {
    const [a, b] = [await run(), await run()];
    const { id } = (await c.read(a, c25, NEXT, isNew)).proposal!;
    await c.read(b, c25, NEXT, { label: 'develop' });
    await c.read(a, c25, NOW);
    await c.read(a, c25, NEXT, { label: 'develop' });
    expect(await c.proposal(id)).toMatchObject({ runLeftAt: null });
    expect(numbers((await c.proposal(id)).runs).toSorted((x, y) => x - y)).toEqual([a, b]);
  });

  it('is not possible for the sender while a reading of another person is on it', async () => {
    const [a, b] = [await run(), await run()];
    const { id } = (await c.read(a, c25, NEXT, isNew)).proposal!;
    await c.read(b, c25, NEXT, { label: 'develop' }, c.as.lead);
    expect((await c.proposal(id, c.as.tester)).shared).toBe(true);
    const res = await withdraw(id);
    expect([res.status, errorCode(res)]).toEqual([409, 'CATALOG_PROPOSAL_SHARED']);
    await c.read(b, c25, NOW, {}, c.as.lead);
    expect(expectBody<{ status: string }>(await withdraw(id), 200).status).toBe('withdrawn');
    expect((await c.unit(a)).state).toBe('withdrawn');
  });

  it('survives its deleted run and plan and can be decided', async () => {
    const plan = await c.addPlan();
    const a = await run({ plan, testedDate: '2026-12-16' });
    const { id } = (await c.read(a, c25, NEXT, isNew)).proposal!;
    const open = await openDecision(id);
    expectBody(await c.as.lead.delete(`${plan.P}/plans/${plan.id}`), 204);
    expect(errorCode(await open())).toBe('CATALOG_CHANGED');
    expect(await c.proposal(id)).toMatchObject({
      status: 'waiting',
      validFrom: '2026-12-16',
      evidence: { runDeleted: true },
    });
    await c.reject(id);
  });

  it('a rejected reading is read again, and an open editor answers 409', async () => {
    const a = await run();
    const { id } = (await c.read(a, c25, NEXT, isNew)).proposal!;
    const seen = await c.unit(a);
    const late = async () =>
      errorCode(
        await c.as.tester.put(await c.unitUrl(a), {
          unit: { ...NOW, classId: c25.id },
          updatedAt: seen.updatedAt,
        }),
      );
    await c.reject(id);
    expect(await late()).toBe('RUN_UNIT_CHANGED');
    const { state, proposal } = await c.unit(a);
    expect([state, proposal!.decision!.note]).toEqual(['rejected', HIDDEN.reason]);
    const again = await c.read(a, c25, NEXT, isNew);
    expect(again.state).toBe('waiting');
    expect(again.proposal!.id).not.toBe(id);
  });
});

describe('an editor that was open', () => {
  it.each(['approval', 'withdrawal', 'correction'] as const)(
    'before an %s answers 409 with the new state',
    async (change) => {
      const a = await run();
      const seen =
        change === 'correction' ? await c.read(a, c25, NOW) : await c.read(a, c25, NEXT, isNew);
      if (change === 'approval') await c.approve(seen.proposal!.id);
      if (change === 'withdrawal') expectBody(await withdraw(seen.proposal!.id), 200);
      if (change === 'correction') {
        const body = { ...NEXT, classIds: [c25.id], reason: 'Digits swapped.' };
        const url = `/catalog/configurations/${seen.set!.id}/correct`;
        expectBody(await c.as.lead.post(url, body), 200);
      }
      const unit = { ...NOW, classId: c25.id };
      const res = await c.as.tester.put(await c.unitUrl(a), { unit, updatedAt: seen.updatedAt });
      expect([res.status, errorCode(res)]).toEqual([409, 'RUN_UNIT_CHANGED']);
      const state = {
        approval: 'approved',
        withdrawal: 'withdrawn',
        correction: 'corrected_later',
      };
      expect(details(res)).toMatchObject({ unit: { state: state[change] } });
    },
  );
});

describe('a copied run', () => {
  it('has the class, no IDs, and offers those of its source', async () => {
    const source = await run({ environment: { 'SW ID': '', Phone: 'A' } });
    await c.read(source, c25, NOW);
    await c.addResult(source);
    const { id: setId } = (await c.cls(c25)).currentSet!;
    const copies = [await copyOf(source), await rerunOf(source)];
    copies.push(await copyOf(copies[0]!));
    for (const id of copies) {
      expect(await c.unit(id)).toMatchObject({
        state: 'unconfirmed',
        class: { id: c25.id },
        reading: null,
        set: null,
        label: null,
        proposal: null,
        offer: { runId: source, ids: NOW, configurationId: setId },
      });
      expect(await c.environment(id)).toEqual(await c.environment(source));
    }
    const set = expectBody<{ runs: CatalogRunRefDTO[] }>(
      await c.as.lead.get(`/catalog/configurations/${setId}`),
      200,
    );
    expect(numbers(set.runs)).toEqual([source]);
    // "Same IDs".
    const same = await c.read(copies[2]!, c25, NOW, { configurationId: setId });
    expect(same).toMatchObject({ state: 'known', offer: null, reading: { ids: NOW } });
  });

  it('is left without a unit by a re-run that does not copy the environment', async () => {
    const source = await run();
    await c.read(source, c25, NOW);
    await c.addResult(source);
    const copy = await rerunOf(source, { copyEnvironment: false });
    expect((await c.unit(copy)).state).toBe('not_recorded');
    const plain = await copyOf(await run());
    expect((await c.unit(plain)).state).toBe('not_recorded');
  });

  it('replaces the copied old IDs, also when the source is gone or was read again', async () => {
    const environment = { 'Unit model': '', 'SW ID': '', EEPROM: '' };
    const source = await run({ environment });
    await c.read(source, c25, NOW);
    const [a, b] = [await copyOf(source), await copyOf(source)];
    const values = async (id: number) => (await c.environment(id)).map((e) => e.value);
    await c.record(c25, NEXT, { validFrom: '2026-12-10' });
    await c.read(source, c25, NEXT);
    expect((await c.unit(a)).offer).toMatchObject({ ids: NEXT });
    await c.read(a, c25, NEXT);
    expect(await values(a)).toEqual(['ACU25X', 'SW-2', 'EE-2']);
    await deleteRun(source);
    expect(await c.unit(b)).toMatchObject({ state: 'unconfirmed', offer: null });
    await c.read(b, c25, NEXT);
    expect(await values(b)).toEqual(['ACU25X', 'SW-2', 'EE-2']);
    await c.remove(b);
    expect(await values(b)).toEqual(['', '', '']);
  });

  it('never offers a wrong ID, and joins the request of a waiting source', async () => {
    const source = await run();
    const { id } = (await c.read(source, c25, NEXT, isNew)).proposal!;
    const copy = await copyOf(source);
    expect((await c.list('status=waiting')).items[0]!.runs).toHaveLength(1);
    expect((await c.unit(copy)).offer).toMatchObject({ ids: NEXT, configurationId: null });
    const unit = await c.read(copy, c25, NEXT, { label: 'develop' });
    expect(unit).toMatchObject({ joined: true, proposal: { id } });
    const second = await copyOf(source);
    await c.reject(id);
    expect((await c.unit(second)).offer).toBeNull();

    const typo = await run();
    await c.read(typo, c25, NOW);
    const late = await copyOf(typo);
    const { id: wrongId } = (await c.cls(c25)).currentSet!;
    const right = { ...NOW, eepromIndoor: 'EE-7' };
    const body = { ...right, classIds: [c25.id], reason: 'Digits swapped.' };
    expectBody(await c.as.lead.post(`/catalog/configurations/${wrongId}/correct`, body), 200);
    expect((await c.unit(late)).offer).toMatchObject({ ids: right });
  });

  it('of a retired class can confirm its known IDs', async () => {
    const source = await run();
    await c.read(source, c25, NOW);
    const { updatedAt } = await c.cls(c25);
    expectBody(await c.as.lead.post(`/catalog/classes/${c25.id}/retire`, { updatedAt }), 200);
    const copy = await copyOf(source);
    expect(await c.unit(copy)).toMatchObject({ class: { retired: true }, offer: { ids: NOW } });
    expect((await c.read(copy, c25, NOW)).state).toBe('known');
  });
});

describe('rights and what others see', () => {
  const hide = (runId: number) =>
    c.t.prisma.db.testRun.update({
      where: { id: runId },
      data: { environment: [{ label: 'Wi-Fi adapter', value: HIDDEN.wifi }] },
    });

  it.each(['session', 'token'] as const)('with a %s', async (kind) => {
    const a = await run();
    const url = await c.unitUrl(a);
    const check = `${c.units.P}/plans/${c.units.id}/unit-check`;
    const body = { unit: { ...NOW, classId: c25.id }, updatedAt: null };
    const as = (who: Parameters<typeof tokenClient>[1]) =>
      kind === 'session' ? Promise.resolve(who) : tokenClient(c, who);
    for (const who of [c.as.viewer, c.as.developer]) {
      const me = await as(who);
      expect((await me.get(url)).status).toBe(200);
      expect((await me.get(check)).status).toBe(200);
      for (const res of [
        await me.put(url, body),
        await me.delete(`${url}?updatedAt=2026-01-01T00:00:00.000Z`),
      ])
        expect([res.status, errorCode(res)]).toEqual([403, 'FORBIDDEN']);
    }
    const outside = await as(c.other.othertester);
    for (const res of [
      await outside.get(url),
      await outside.get(check),
      await outside.put(url, body),
      await outside.delete(`${url}?updatedAt=2026-01-01T00:00:00.000Z`),
    ])
      expect([403, 404]).toContain(res.status);
    expect((await anon(c.t).get(`${API}${url}`)).status).toBe(401);
    // A run of another project under the own project is no run.
    const foreign = await run({ plan: c.otherPlan });
    const crossed = `${c.units.P}/runs/${foreign}/configuration`;
    const tester = await as(c.as.tester);
    for (const res of [await tester.get(crossed), await tester.put(crossed, body)])
      expect([res.status, errorCode(res)]).toEqual([404, 'RUN_NOT_FOUND']);
    expectBody(await tester.put(url, body), 200);
  });

  it('shows no sender, note, plan or environment of a run in another project', async () => {
    const plan = await c.addPlan();
    await c.t.prisma.db.testPlan.update({ where: { id: plan.id }, data: { docNo: HIDDEN.docNo } });
    const mine = await run({ plan });
    await hide(mine);
    const { id } = (await c.read(mine, c25, NEXT, { ...isNew, note: HIDDEN.note })).proposal!;
    const theirs = await run({ plan: c.otherPlan });
    const joined = await c.read(theirs, c25, NEXT, { label: 'develop' });
    expect(joined).toMatchObject({ joined: true, proposal: { id } });
    const url = await c.unitUrl(theirs);
    const setUrl = async () => `/catalog/configurations/${(await c.cls(c25)).currentSet!.id}`;
    const seen = async (extra: string[] = []) => {
      for (const path of [url, `${PROPOSALS}/${id}`, PROPOSALS, ...extra])
        expect(shownOf((await c.other.othertester.get(path)).body)).toEqual([]);
    };
    await seen();
    const [ref] = (await c.proposal(id, c.other.othertester)).runs.filter((r) => !r.place);
    expect(ref).toMatchObject({ evidenceNo: `E-${mine}`, classCode: 'ACU25X', place: null });
    await c.reject(id);
    await seen();
    const rows = await c.t.prisma.db.notification.findMany({
      where: {
        userId: (await c.t.prisma.db.user.findUniqueOrThrow({ where: { username: 'othertester' } }))
          .id,
      },
    });
    // The other project hears that its reading was rejected, not why.
    expect(rows.length).toBe(1);
    expect(shownOf(rows)).toEqual([]);
    expect(rows[0]!.link).toContain(`/runs/${theirs}`);

    await c.read(mine, c25, NEXT, { ...isNew, note: HIDDEN.note });
    await c.read(theirs, c25, NEXT, { label: 'develop' });
    await c.approve((await c.unit(mine)).proposal!.id);
    const model = (await c.cls(c25)).modelId;
    await seen([await setUrl(), `/catalog/models/${model}`]);
    const set = expectBody<{ runs: CatalogRunRefDTO[] }>(
      await c.other.othertester.get(await setUrl()),
      200,
    );
    const places = set.runs.map((r) => [Number(r.evidenceNo.slice(2)), r.place !== null]);
    expect(places).toEqual(
      expect.arrayContaining([
        [mine, false],
        [theirs, true],
      ]),
    );
  });

  it('refuses to delete a class that a run has, with the number', async () => {
    const a = await run();
    await c.read(a, c25, NOW);
    const res = await c.as.lead.delete(`/catalog/classes/${c25.id}`);
    expect([res.status, errorCode(res)]).toEqual([409, 'CATALOG_IN_USE']);
    expect((await c.unit(a)).state).toBe('known');
    expect(
      await c.read(a, c25, NOT_READ, { configurationId: (await c.cls(c25)).currentSet!.id }),
    ).toMatchObject({ state: 'known' });
  });
});
