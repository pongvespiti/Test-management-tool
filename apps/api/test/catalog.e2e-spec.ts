/**
 * Product catalog: who may read and change it, code rules under collisions and at the same time,
 * renames, retiring and deleting, and the history of every change.
 */
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import type {
  CatalogClassDTO,
  CatalogFunctionDTO,
  CatalogHistoryEntryDTO,
  CatalogModelDetailDTO,
  CatalogModelDTO,
  CatalogSetDetailDTO,
  CatalogSizeDTO,
  MeDTO,
} from '@tmt/shared';
import type { Response } from 'supertest';
import { ActivityService } from '../src/modules/activity/activity.service.js';
import {
  catalogSnapshot,
  details,
  expectRefused,
  statuses,
  waitForBlocked,
} from './catalog-helpers.js';
import {
  anon,
  API,
  createProject,
  createTestApp,
  createUser,
  errorCode,
  expectBody,
  login,
  type Client,
  type TestApp,
} from './helpers.js';

const EDITORS = ['admin', 'lead', 'manager', 'archlead'] as const;
const READERS = ['developer', 'tester', 'viewer', 'outsider', 'serverteam'] as const;
const TECHNICIANS = ['tech', 'techlead'] as const;
type Account = (typeof EDITORS | typeof READERS | typeof TECHNICIANS)[number];

const NO_ID = 2_000_000_000;
/** More than an id column of the database can hold. */
const TOO_BIG_ID = 99_999_999_999;

let t: TestApp;
let as: Record<Account, Client>;
let lead: Client;
let projectId: number;
let leadId: number;

beforeAll(async () => {
  t = await createTestApp();
  const id = async (name: Account, opts = {}) => (await createUser(t.prisma, name, opts)).id;
  await id('admin', { isAdmin: true });
  await id('outsider');
  await id('serverteam', { isServerTeam: true });
  await id('tech', { isTechnician: true });
  leadId = await id('lead');
  projectId = (
    await createProject(t.prisma, 'CAT', [
      { userId: leadId, role: 'lead' },
      { userId: await id('manager'), role: 'manager' },
      { userId: await id('developer'), role: 'developer' },
      { userId: await id('tester'), role: 'tester' },
      { userId: await id('viewer'), role: 'viewer' },
      { userId: await id('techlead', { isTechnician: true }), role: 'lead' },
    ])
  ).id;
  const old = await createProject(t.prisma, 'OLD', [
    { userId: await id('archlead'), role: 'lead' },
  ]);
  await t.prisma.db.project.update({ where: { id: old.id }, data: { isArchived: true } });
  as = {} as Record<Account, Client>;
  for (const name of [...EDITORS, ...READERS, ...TECHNICIANS]) as[name] = await login(t, name);
  lead = as.lead;
});
afterAll(() => t.close());

// ---------------------------------------------------------------- helpers

/** Letters no other test uses, so that codes of different tests never meet. */
let prefixNo = 0;
function prefix(): string {
  const n = prefixNo++;
  return `Q${String.fromCharCode(...[676, 26, 1].map((place) => 65 + (Math.floor(n / place) % 26)))}`;
}

/** A size no other test uses (tests with sizes of their own stay below 200). */
let sizeNo = 200;
const addSize = async (size = sizeNo++) =>
  expectBody<CatalogSizeDTO>(await lead.post('/catalog/sizes', { size }), 201);

/** Id of a size, added when it is not in the list yet. */
async function sizeId(size: number): Promise<number> {
  const found = await t.prisma.db.catalogSize.findUnique({ where: { size } });
  return found?.id ?? (await addSize(size)).id;
}

const modelBody = (code: string, sizeIds: number[] = []) => ({
  code,
  markets: ['TH'],
  marketStatus: 'current',
  gen: 'G1',
  sizeIds,
});

/** Two IDs that can be a set; `correct` takes them without the other fields. */
const setIds = (swIndoor: string) => ({
  swIndoor,
  swOutdoor: '',
  eepromIndoor: 'EE-2214',
  eepromOutdoor: '',
});
/** The first set of a class. */
const setBody = (swIndoor: string) => ({
  ...setIds(swIndoor),
  label: 'develop',
  validFrom: null,
  currentPeriodId: null,
});

async function addModel(code: string, ...sizes: number[]): Promise<CatalogModelDetailDTO> {
  const ids: number[] = [];
  for (const size of sizes) ids.push(await sizeId(size));
  return expectBody(await lead.post('/catalog/models', modelBody(code, ids)), 201);
}

const getModel = async (id: number) =>
  expectBody<CatalogModelDetailDTO>(await lead.get(`/catalog/models/${id}`), 200);

const history = async (query: string) =>
  expectBody<CatalogHistoryEntryDTO[]>(await lead.get(`/catalog/history?${query}`), 200);

const snapshot = () => catalogSnapshot(t);
const refused = (write: () => PromiseLike<Response>, status: number, code: string) =>
  expectRefused(t, write, status, code);

// ---------------------------------------------------------------- tests

describe('an empty database', () => {
  it('takes the first size and the first model', async () => {
    expect(expectBody(await lead.get('/catalog/models'), 200)).toEqual([]);
    expect(expectBody(await lead.get('/catalog/sizes'), 200)).toEqual([]);
    expect(await history('')).toEqual([]);

    const size = expectBody<CatalogSizeDTO>(await lead.post('/catalog/sizes', { size: 18 }), 201);
    expect(size).toEqual({ id: size.id, size: 18, retiredAt: null, modelCount: 0 });

    const model = expectBody<CatalogModelDetailDTO>(
      await lead.post('/catalog/models', {
        code: ' ack**a ',
        markets: ['vn', 'TH'],
        marketStatus: 'new',
        gen: 'G1',
        remark: 'First',
        sizeIds: [size.id],
      }),
      201,
    );
    expect(model).toMatchObject({
      refNo: expect.stringMatching(/^FAM-\d{2,}$/),
      code: 'ACK**A',
      markets: ['TH', 'VN'],
      marketStatus: 'new',
      gen: 'G1',
      remark: 'First',
      retiredAt: null,
      createdBy: { id: leadId, username: 'lead' },
      updatedBy: { id: leadId },
      classes: [
        { size: 18, sizeId: size.id, code: 'ACK18A', marketStatus: null, modelId: model.id },
      ],
    });
    expect(await getModel(model.id)).toEqual(model);
    const [row] = expectBody<CatalogModelDTO[]>(await lead.get('/catalog/models'), 200);
    expect(row).toMatchObject({ id: model.id, classes: [{ code: 'ACK18A' }] });
    const [listed] = expectBody<CatalogSizeDTO[]>(await lead.get('/catalog/sizes'), 200);
    expect(listed!.modelCount).toBe(1);
  });
});

describe('rights', () => {
  interface TargetSet {
    classId: number;
    setId: number;
    updatedAt: string;
  }

  interface Target {
    model: CatalogModelDetailDTO;
    classId: number;
    usedSizeId: number;
    freeSizeId: number;
    /** A class with a Develop set, of a model of its own: neither can be deleted. */
    withSet: TargetSet;
    /** The same with a set that was changed to Final. */
    finalSet: TargetSet;
    /** Two functions that nothing uses. */
    fn: CatalogFunctionDTO;
    duplicate: CatalogFunctionDTO;
  }

  const addFunction = async () =>
    expectBody<CatalogFunctionDTO>(
      await lead.post('/catalog/functions', { groupName: 'Rights', name: `F ${prefix()}` }),
      201,
    );

  /** A Develop set of a class of a new model. */
  async function addSet(size: number): Promise<TargetSet> {
    const { classes } = await addModel(`${prefix()}**X`, size);
    const url = `/catalog/classes/${classes[0]!.id}/configurations`;
    const cls = expectBody<CatalogClassDTO>(await lead.post(url, setBody(`SW-${prefix()}`)), 201);
    return readSet(cls.id, cls.currentSet!.id);
  }

  async function readSet(classId: number, setId: number): Promise<TargetSet> {
    const res = await lead.get(`/catalog/configurations/${setId}`);
    const { updatedAt } = expectBody<CatalogSetDetailDTO>(res, 200);
    return { classId, setId, updatedAt };
  }

  async function addFinalSet(size: number): Promise<TargetSet> {
    const { classId, setId, updatedAt } = await addSet(size);
    const body = { nothingChanged: true, classIds: [classId], updatedAt };
    expectBody(await lead.post(`/catalog/configurations/${setId}/finalise`, body), 200);
    return readSet(classId, setId);
  }

  async function newTarget(): Promise<Target> {
    const used = await addSize();
    const free = await addSize();
    const model = await addModel(`${prefix()}**X`, used.size);
    return {
      model,
      classId: model.classes[0]!.id,
      usedSizeId: used.id,
      freeSizeId: free.id,
      withSet: await addSet(used.size),
      finalSet: await addFinalSet(used.size),
      fn: await addFunction(),
      duplicate: await addFunction(),
    };
  }

  /** Every write route with a request that succeeds for an editor. */
  const WRITES: [string, number, (c: Client, x: Target) => PromiseLike<Response>][] = [
    [
      'add model',
      201,
      (c, x) => c.post('/catalog/models', modelBody(`${prefix()}**Y`, [x.freeSizeId])),
    ],
    [
      'change model',
      200,
      (c, { model }) =>
        c.patch(`/catalog/models/${model.id}`, { updatedAt: model.updatedAt, gen: 'G2' }),
    ],
    ['delete model', 204, (c, { model }) => c.delete(`/catalog/models/${model.id}`)],
    ['retire model', 200, (c, { model }) => c.post(`/catalog/models/${model.id}/retire`)],
    ['restore model', 200, (c, { model }) => c.post(`/catalog/models/${model.id}/restore`)],
    [
      'set the app support',
      200,
      (c, { model }) =>
        c.put('/catalog/app-support', {
          models: [{ modelId: model.id, updatedAt: null }],
          status: 'not_planned',
          versionId: null,
        }),
    ],
    [
      'add class',
      201,
      (c, x) => c.post(`/catalog/models/${x.model.id}/classes`, { sizeId: x.freeSizeId }),
    ],
    [
      'change class',
      200,
      (c, { model, classId }) =>
        c.patch(`/catalog/classes/${classId}`, {
          updatedAt: model.classes[0]!.updatedAt,
          marketStatus: 'new',
        }),
    ],
    ['delete class', 204, (c, x) => c.delete(`/catalog/classes/${x.classId}`)],
    ['retire class', 200, (c, x) => c.post(`/catalog/classes/${x.classId}/retire`)],
    ['restore class', 200, (c, x) => c.post(`/catalog/classes/${x.classId}/restore`)],
    [
      'record a set',
      201,
      (c, x) => c.post(`/catalog/classes/${x.classId}/configurations`, setBody('SW-4120')),
    ],
    [
      'correct a set',
      200,
      (c, { withSet: { classId, setId } }) =>
        c.post(`/catalog/configurations/${setId}/correct`, {
          ...setIds(`SW-${prefix()}`),
          classIds: [classId],
          reason: 'Read again',
        }),
    ],
    [
      'change a set to Final',
      200,
      (c, { withSet: { classId, setId, updatedAt } }) =>
        c.post(`/catalog/configurations/${setId}/finalise`, {
          nothingChanged: true,
          classIds: [classId],
          updatedAt,
        }),
    ],
    [
      'edit change points',
      200,
      (c, { finalSet: { setId, updatedAt } }) =>
        c.put(`/catalog/configurations/${setId}/change-points`, {
          points: [{ text: 'Fan', decision: 'no_new_test', reason: 'Same air', functions: [] }],
          reason: 'Forgotten',
          updatedAt,
        }),
    ],
    [
      'change a set back to Develop',
      200,
      (c, { finalSet: { setId, updatedAt } }) =>
        c.post(`/catalog/configurations/${setId}/back-to-develop`, {
          reason: 'Not yet',
          updatedAt,
        }),
    ],
    ['add size', 201, (c) => c.post('/catalog/sizes', { size: sizeNo++ })],
    ['delete size', 204, (c, x) => c.delete(`/catalog/sizes/${x.freeSizeId}`)],
    ['retire size', 200, (c, x) => c.post(`/catalog/sizes/${x.usedSizeId}/retire`)],
    ['restore size', 200, (c, x) => c.post(`/catalog/sizes/${x.usedSizeId}/restore`)],
    [
      'add function',
      201,
      (c) => c.post('/catalog/functions', { groupName: 'Rights', name: `F ${prefix()}` }),
    ],
    [
      'change function',
      200,
      (c, { fn }) =>
        c.patch(`/catalog/functions/${fn.id}`, { updatedAt: fn.updatedAt, nameTh: 'thai' }),
    ],
    ['delete function', 204, (c, { fn }) => c.delete(`/catalog/functions/${fn.id}`)],
    ['retire function', 200, (c, { fn }) => c.post(`/catalog/functions/${fn.id}/retire`)],
    ['restore function', 200, (c, { fn }) => c.post(`/catalog/functions/${fn.id}/restore`)],
    [
      'merge functions',
      200,
      (c, { fn, duplicate }) =>
        c.post(`/catalog/functions/${fn.id}/merge`, { fromId: duplicate.id }),
    ],
    [
      'save specs',
      200,
      (c, { model, fn }) =>
        c.put(`/catalog/models/${model.id}/specs`, {
          changes: [{ functionId: fn.id, controlPath: 'app', value: 'read_only', seen: 'unknown' }],
        }),
    ],
    [
      'save specs of several models',
      200,
      (c, { model, fn }) =>
        c.put('/catalog/specs', {
          changes: [
            {
              modelId: model.id,
              functionId: fn.id,
              controlPath: 'remote',
              value: 'read_only',
              seen: 'unknown',
            },
          ],
        }),
    ],
  ];
  let target: Target;
  const readUrls = () => [
    '/catalog/models',
    `/catalog/models/${target.model.id}`,
    `/catalog/configurations/${target.withSet.setId}`,
    '/catalog/sizes',
    `/catalog/history?modelId=${target.model.id}`,
    '/catalog/functions',
    `/catalog/models/${target.model.id}/specs`,
    '/catalog/function-matrix',
    '/catalog/function-matrix/export.xlsx',
  ];
  /** Writes nothing, but belongs to a merge: editors only. */
  const previewUrl = () =>
    `/catalog/functions/${target.fn.id}/merge-preview?from=${target.duplicate.id}`;

  beforeAll(async () => {
    target = await newTarget();
  });

  it('covers every write route of the catalog', async () => {
    const doc = expectBody<{ paths: Record<string, object> }>(
      await as.admin.get('/openapi.json'),
      200,
    );
    const writes = Object.entries(doc.paths)
      // The import sends a file: its rights are in catalog-imports.e2e-spec.ts. Server features
      // have a right of their own: catalog-server.e2e-spec.ts, and so have requests to change model
      // data: catalog-proposal-rights.e2e-spec.ts.
      .filter(([url]) => /\/catalog\/(?!imports|server-|proposals)/.test(url))
      .flatMap(([, methods]) => Object.keys(methods).filter((m) => m !== 'get'));
    expect(writes).toHaveLength(WRITES.length);
  });

  it.each(EDITORS)('%s reads and changes everything', async (name) => {
    const { catalog } = expectBody<MeDTO>(await as[name].get('/auth/me'), 200);
    expect(catalog).toEqual({ read: true, edit: true, editServerFeatures: true, propose: true });
    for (const url of readUrls())
      expect([url, (await as[name].get(url)).status]).toEqual([url, 200]);
    expect((await as[name].get(previewUrl())).status).toBe(200);
    for (const [what, status, write] of WRITES) {
      const res = await write(as[name], await newTarget());
      expect([what, res.status]).toEqual([what, status]);
    }
  });

  it.each(READERS)('%s reads and gets 403 on every write', async (name) => {
    const { catalog } = expectBody<MeDTO>(await as[name].get('/auth/me'), 200);
    expect(catalog).toEqual({
      read: true,
      edit: false,
      // The one thing the server team may edit: catalog-server.e2e-spec.ts.
      editServerFeatures: name === 'serverteam',
      propose: name === 'tester',
    });
    for (const url of readUrls())
      expect([url, (await as[name].get(url)).status]).toEqual([url, 200]);
    expect((await as[name].get(previewUrl())).status).toBe(403);
    const before = await snapshot();
    for (const [what, , write] of WRITES) {
      const res = await write(as[name], target);
      expect([what, res.status, errorCode(res)]).toEqual([what, 403, 'FORBIDDEN']);
    }
    expect(await snapshot()).toEqual(before);
  });

  it.each(TECHNICIANS)('%s, a technician account, gets 403 everywhere', async (name) => {
    const { catalog } = expectBody<MeDTO>(await as[name].get('/auth/me'), 200);
    expect(catalog).toEqual({
      read: false,
      edit: false,
      editServerFeatures: false,
      propose: false,
    });
    const before = await snapshot();
    const replies = [];
    for (const url of [...readUrls(), previewUrl()]) replies.push(await as[name].get(url));
    for (const [, , write] of WRITES) replies.push(await write(as[name], target));
    for (const res of replies) {
      expect([res.status, errorCode(res)]).toEqual([403, 'TECHNICIAN_NOT_ALLOWED']);
    }
    expect(await snapshot()).toEqual(before);
  });

  it('needs a session', async () => {
    for (const url of [...readUrls(), previewUrl()]) {
      expect((await anon(t).get(`${API}${url}`)).status).toBe(401);
    }
  });

  it('gives a manager nothing outside the catalog: still 403 on creating a plan', async () => {
    const res = await as.manager.post(`/projects/${projectId}/plans`, { docNo: 'X-1', title: 'x' });
    expect([res.status, errorCode(res)]).toEqual([403, 'FORBIDDEN']);
  });
});

describe('models', () => {
  it('changes what is sent and keeps the rest', async () => {
    const p = prefix();
    const model = expectBody<CatalogModelDetailDTO>(
      await lead.post('/catalog/models', { ...modelBody(`${p}**X`), remark: 'Keep me' }),
      201,
    );
    const url = `/catalog/models/${model.id}`;
    const second = expectBody<CatalogModelDetailDTO>(
      await as.manager.patch(url, { updatedAt: model.updatedAt, markets: ['VN', 'TW'], gen: 'G2' }),
      200,
    );
    expect(second).toMatchObject({
      code: `${p}**X`,
      markets: ['TW', 'VN'],
      gen: 'G2',
      marketStatus: 'current',
      remark: 'Keep me',
      refNo: model.refNo,
      updatedBy: { username: 'manager' },
      createdBy: { username: 'lead' },
    });
    const third = expectBody<CatalogModelDetailDTO>(
      await lead.patch(url, { updatedAt: second.updatedAt, remark: null }),
      200,
    );
    expect(third.remark).toBeNull();

    const rows = await history(`modelId=${model.id}`);
    expect(rows.map((r) => [r.action, r.before, r.after, r.user?.username])).toEqual([
      ['updated', { remark: 'Keep me' }, { remark: null }, 'lead'],
      ['updated', { gen: 'G1' }, { gen: 'G2' }, 'manager'],
      ['updated', { markets: ['TH'] }, { markets: ['TW', 'VN'] }, 'manager'],
      [
        'created',
        null,
        {
          code: `${p}**X`,
          markets: ['TH'],
          marketStatus: 'current',
          gen: 'G1',
          remark: 'Keep me',
          fitment: 'unknown',
          remoteCode: null,
          manualUrl: null,
        },
        'lead',
      ],
    ]);
    expect(rows[1]!.operationId).toBe(rows[2]!.operationId);
    expect(new Set(rows.map((r) => r.operationId)).size).toBe(3);
  });

  it('keeps fitment, remote code and manual link', async () => {
    const extra = {
      fitment: 'option',
      remoteCode: 'RC-12',
      manualUrl: 'https://manuals.example.test/rc-12.pdf',
    };
    const model = await addModel(`${prefix()}**X`);
    expect(model).toMatchObject({ fitment: 'unknown', remoteCode: null, manualUrl: null });
    const url = `/catalog/models/${model.id}`;
    const changed = expectBody<CatalogModelDetailDTO>(
      await lead.patch(url, { updatedAt: model.updatedAt, ...extra }),
      200,
    );
    expect(changed).toMatchObject({ ...extra, missingSince: null, workbookSwId: null });
    const rows = (await history(`modelId=${model.id}`)).filter((r) => r.action === 'updated');
    expect(Object.assign({}, ...rows.map((r) => r.after))).toEqual(extra);
    expect(rows.map((r) => r.import)).toEqual([null, null, null]);
    const script = { updatedAt: changed.updatedAt, manualUrl: 'javascript:alert(1)' };
    await refused(() => lead.patch(url, script), 400, 'VALIDATION_ERROR');
  });

  it('writes nothing when the values are the same', async () => {
    const model = await addModel(`${prefix()}**X`);
    const before = await snapshot();
    const same = await lead.patch(`/catalog/models/${model.id}`, {
      updatedAt: model.updatedAt,
      code: model.code.toLowerCase(),
      markets: ['th'],
      gen: 'G1',
      remark: null,
    });
    expect(expectBody(same, 200)).toEqual(model);
    expect(await snapshot()).toEqual(before);
  });

  it('refuses an old updatedAt with who changed it and when', async () => {
    const model = await addModel(`${prefix()}**X`);
    const url = `/catalog/models/${model.id}`;
    const changed = expectBody<CatalogModelDetailDTO>(
      await as.manager.patch(url, { updatedAt: model.updatedAt, gen: 'G2' }),
      200,
    );
    const res = await refused(
      () => lead.patch(url, { updatedAt: model.updatedAt, gen: 'G3' }),
      409,
      'CATALOG_CHANGED',
    );
    expect(details(res)).toMatchObject({
      changedBy: { username: 'manager', displayName: 'Manager' },
      changedAt: changed.updatedAt,
    });
  });

  it('refuses bad input and unknown records', async () => {
    const model = await addModel(`${prefix()}**X`);
    const url = `/catalog/models/${model.id}`;
    const { updatedAt } = model;
    const invalid = [
      () => lead.post('/catalog/models', modelBody('NOSIZE')),
      () => lead.post('/catalog/models', { ...modelBody(`${prefix()}**X`), markets: [] }),
      () => lead.post('/catalog/models', { ...modelBody(`${prefix()}**X`), marketStatus: 'old' }),
      () => lead.patch(url, { updatedAt }),
      () => lead.patch(url, { gen: 'G2' }),
      () => lead.post('/catalog/sizes', { size: 0 }),
      () => lead.post('/catalog/models', modelBody(`${prefix()}**X`, [TOO_BIG_ID])),
      () => lead.post(`${url}/classes`, { sizeId: TOO_BIG_ID }),
      () => lead.get(`/catalog/history?modelId=${TOO_BIG_ID}`),
      () => lead.get(`/catalog/history?entityId=${TOO_BIG_ID}`),
    ];
    for (const send of invalid) await refused(send, 400, 'VALIDATION_ERROR');
    const missing: [() => PromiseLike<Response>, string][] = [
      [() => lead.get(`/catalog/models/${NO_ID}`), 'CATALOG_MODEL_NOT_FOUND'],
      [
        () => lead.patch(`/catalog/models/${NO_ID}`, { updatedAt, gen: 'G2' }),
        'CATALOG_MODEL_NOT_FOUND',
      ],
      [() => lead.delete(`/catalog/models/${NO_ID}`), 'CATALOG_MODEL_NOT_FOUND'],
      [() => lead.post(`/catalog/models/${NO_ID}/retire`), 'CATALOG_MODEL_NOT_FOUND'],
      [() => lead.post(`/catalog/classes/${NO_ID}/retire`), 'CATALOG_CLASS_NOT_FOUND'],
      [() => lead.delete(`/catalog/classes/${NO_ID}`), 'CATALOG_CLASS_NOT_FOUND'],
      [() => lead.post(`/catalog/sizes/${NO_ID}/retire`), 'CATALOG_SIZE_NOT_FOUND'],
      [() => lead.delete(`/catalog/sizes/${NO_ID}`), 'CATALOG_SIZE_NOT_FOUND'],
    ];
    for (const [send, code] of missing) await refused(send, 404, code);
    const addTo = await sizeId(18);
    await refused(
      () => lead.post(`/catalog/models/${NO_ID}/classes`, { sizeId: addTo }),
      404,
      'CATALOG_MODEL_NOT_FOUND',
    );
    await refused(
      () => lead.post('/catalog/models', modelBody(`${prefix()}**X`, [addTo, NO_ID])),
      422,
      'BAD_CATALOG_SIZE',
    );
    await refused(() => lead.post(`${url}/classes`, { sizeId: NO_ID }), 422, 'BAD_CATALOG_SIZE');
    expect(await history(`modelId=${NO_ID}`)).toEqual([]);
  });

  it('retires and restores, each once', async () => {
    const model = await addModel(`${prefix()}**X`, 25);
    const url = `/catalog/models/${model.id}`;
    const retired = expectBody<CatalogModelDetailDTO>(await lead.post(`${url}/retire`), 200);
    expect(retired.retiredAt).toEqual(expect.any(String));
    // The classes keep their own state.
    expect(retired.classes[0]!.retiredAt).toBeNull();
    expect(expectBody(await as.admin.post(`${url}/retire`), 200)).toEqual(retired);
    const all = expectBody<CatalogModelDTO[]>(await as.viewer.get('/catalog/models'), 200);
    expect(all.find((m) => m.id === model.id)?.retiredAt).toBe(retired.retiredAt);
    expect(expectBody(await lead.post(`${url}/restore`), 200)).toMatchObject({ retiredAt: null });
    const rows = await history(`entityType=model&entityId=${model.id}`);
    expect(rows.map((r) => [r.action, r.before, r.after])).toEqual([
      ['restored', { retired: true }, { retired: false }],
      ['retired', { retired: false }, { retired: true }],
      ['created', null, expect.any(Object)],
    ]);
  });

  it('deletes a model with its classes, retired ones too; the history stays', async () => {
    const p = prefix();
    const model = await addModel(`${p}**X`, 25, 60);
    const [c25, c60] = model.classes as [CatalogClassDTO, CatalogClassDTO];
    expectBody(await lead.post(`/catalog/classes/${c60.id}/retire`), 200);
    expect((await lead.delete(`/catalog/models/${model.id}`)).status).toBe(204);

    expect((await lead.get(`/catalog/models/${model.id}`)).status).toBe(404);
    expect(await t.prisma.db.catalogClass.count({ where: { modelId: model.id } })).toBe(0);
    expect(await history(`modelId=${model.id}`)).toEqual([]);
    const [gone] = await history(`entityType=model&entityId=${model.id}`);
    expect(gone).toMatchObject({
      action: 'deleted',
      modelId: null,
      modelCode: `${p}**X`,
      before: { code: `${p}**X`, markets: ['TH'] },
      after: null,
      user: { username: 'lead' },
    });
    const ofClass = await history(`entityType=class&entityId=${c60.id}`);
    expect(ofClass.map((r) => [r.action, r.size, r.modelCode, r.classId])).toEqual([
      ['deleted', 60, `${p}**X`, null],
      ['retired', 60, `${p}**X`, null],
      ['created', 60, `${p}**X`, null],
    ]);
    const [of25] = await history(`entityType=class&entityId=${c25.id}`);
    expect(of25!.operationId).toBe(gone!.operationId);

    // The code is free again, the reference number is not.
    const again = await addModel(`${p}**X`, 25);
    expect(again.refNo).not.toBe(model.refNo);
  });
});

describe('codes that meet', () => {
  it('refuses the same model code in other letter case or with other separators', async () => {
    const p = prefix();
    await addModel(`${p}**X`);
    const other = await addModel(`${prefix()}**X`);
    for (const code of [`${p.toLowerCase()}**x`, `${p}-**/X`]) {
      const res = await refused(
        () => lead.post('/catalog/models', modelBody(code)),
        409,
        'CATALOG_CODE_TAKEN',
      );
      expect(details(res)).toEqual({ code: `${p}**X` });
      await refused(
        () => lead.patch(`/catalog/models/${other.id}`, { updatedAt: other.updatedAt, code }),
        409,
        'CATALOG_CODE_TAKEN',
      );
    }
  });

  it('refuses a class code of another model: add model, add class and rename', async () => {
    const p = prefix();
    await addModel(`${p}**X`, 125);
    const s25 = await sizeId(25);
    const taken = { code: `${p}125X` };

    const add = () => lead.post('/catalog/models', modelBody(`${p}1**X`, [s25]));
    expect(details(await refused(add, 409, 'CATALOG_CODE_TAKEN'))).toEqual(taken);

    const empty = await addModel(`${p}1**X`);
    const addClass = () => lead.post(`/catalog/models/${empty.id}/classes`, { sizeId: s25 });
    expect(details(await refused(addClass, 409, 'CATALOG_CODE_TAKEN'))).toEqual(taken);

    // A retired class still owns its code, on both sides.
    const other = await addModel(`${prefix()}**X`, 25);
    expectBody(await lead.post(`/catalog/classes/${other.classes[0]!.id}/retire`), 200);
    const { updatedAt } = await getModel(other.id);
    expectBody(await lead.delete(`/catalog/models/${empty.id}`), 204);
    const rename = () =>
      lead.patch(`/catalog/models/${other.id}`, { updatedAt, code: `${p}1**X`, gen: 'G9' });
    expect(details(await refused(rename, 409, 'CATALOG_CODE_TAKEN'))).toEqual(taken);
  });

  it('refuses a size the model has already, also when that class is retired', async () => {
    const p = prefix();
    const model = await addModel(`${p}**X`, 25);
    const add = async () =>
      lead.post(`/catalog/models/${model.id}/classes`, { sizeId: await sizeId(25) });
    expect(details(await refused(add, 409, 'CATALOG_CODE_TAKEN'))).toEqual({ code: `${p}25X` });
    expectBody(await lead.post(`/catalog/classes/${model.classes[0]!.id}/retire`), 200);
    await refused(add, 409, 'CATALOG_CODE_TAKEN');
  });

  it('refuses a size that is in the list', async () => {
    const { size } = await addSize();
    const res = await refused(
      () => lead.post('/catalog/sizes', { size }),
      409,
      'CATALOG_SIZE_TAKEN',
    );
    expect(details(res)).toEqual({ size });
  });
});

describe('a new model code', () => {
  it('renames every class, retired ones too, in one operation', async () => {
    const p = prefix();
    const q = prefix();
    const model = await addModel(`${p}**X`, 25, 60);
    expectBody(await lead.post(`/catalog/classes/${model.classes[1]!.id}/retire`), 200);
    const renamed = expectBody<CatalogModelDetailDTO>(
      await as.manager.patch(`/catalog/models/${model.id}`, {
        updatedAt: model.updatedAt,
        code: `${q}**X`,
        gen: 'G2',
      }),
      200,
    );
    expect(renamed).toMatchObject({
      code: `${q}**X`,
      gen: 'G2',
      classes: [
        { code: `${q}25X`, retiredAt: null, updatedBy: { username: 'manager' } },
        { code: `${q}60X`, retiredAt: expect.any(String), updatedBy: { username: 'manager' } },
      ],
    });
    const rows = await history(`modelId=${model.id}`);
    const operation = rows.filter((r) => r.operationId === rows[0]!.operationId);
    expect(operation.map((r) => [r.entityType, r.size, r.modelCode, r.before, r.after])).toEqual([
      ['class', 60, `${q}**X`, { code: `${p}60X` }, { code: `${q}60X` }],
      ['class', 25, `${q}**X`, { code: `${p}25X` }, { code: `${q}25X` }],
      ['model', null, `${q}**X`, { gen: 'G1' }, { gen: 'G2' }],
      ['model', null, `${q}**X`, { code: `${p}**X` }, { code: `${q}**X` }],
    ]);
    // Both old codes are free again.
    await addModel(`${p}**X`, 25, 60);
  });

  it('may meet its own classes halfway', async () => {
    const p = prefix();
    const model = await addModel(`${p}**X`, 25, 125);
    const there = expectBody<CatalogModelDetailDTO>(
      await lead.patch(`/catalog/models/${model.id}`, {
        updatedAt: model.updatedAt,
        code: `${p}1**X`,
      }),
      200,
    );
    expect(there.classes.map((c) => c.code)).toEqual([`${p}125X`, `${p}1125X`]);
    const back = expectBody<CatalogModelDetailDTO>(
      await lead.patch(`/catalog/models/${model.id}`, {
        updatedAt: there.updatedAt,
        code: `${p}**X`,
      }),
      200,
    );
    expect(back.classes.map((c) => c.code)).toEqual([`${p}25X`, `${p}125X`]);
    const keys = await t.prisma.db.catalogClass.findMany({
      where: { modelId: model.id },
      select: { codeKey: true },
      orderBy: { size: { size: 'asc' } },
    });
    expect(keys.map((k) => k.codeKey)).toEqual([`${p}25X`, `${p}125X`]);
  });

  it('may differ only in its separators', async () => {
    const p = prefix();
    const model = await addModel(`${p}**X`, 25);
    const renamed = expectBody<CatalogModelDetailDTO>(
      await lead.patch(`/catalog/models/${model.id}`, {
        updatedAt: model.updatedAt,
        code: `${p}-**X`,
      }),
      200,
    );
    expect(renamed).toMatchObject({ code: `${p}-**X`, classes: [{ code: `${p}-25X` }] });
  });
});

describe('classes', () => {
  it('has a market status of its own or that of the model', async () => {
    const p = prefix();
    const model = await addModel(`${p}**X`);
    const created = expectBody<CatalogClassDTO>(
      await lead.post(`/catalog/models/${model.id}/classes`, {
        sizeId: await sizeId(60),
        marketStatus: 'new',
      }),
      201,
    );
    expect(created).toMatchObject({ code: `${p}60X`, size: 60, marketStatus: 'new' });
    const url = `/catalog/classes/${created.id}`;
    const own = expectBody<CatalogClassDTO>(
      await as.manager.patch(url, { updatedAt: created.updatedAt, marketStatus: null }),
      200,
    );
    expect(own).toMatchObject({ marketStatus: null, updatedBy: { username: 'manager' } });
    // A field that is not sent does not change; with nothing else to change the request is refused.
    await refused(() => lead.patch(url, { updatedAt: own.updatedAt }), 400, 'VALIDATION_ERROR');
    const before = await snapshot();
    const same = await lead.patch(url, { updatedAt: own.updatedAt, marketStatus: null });
    expect(expectBody(same, 200)).toEqual(own);
    expect(await snapshot()).toEqual(before);

    const stale = await refused(
      () => lead.patch(url, { updatedAt: created.updatedAt, marketStatus: 'discontinued' }),
      409,
      'CATALOG_CHANGED',
    );
    expect(details(stale)).toMatchObject({
      changedBy: { username: 'manager' },
      changedAt: own.updatedAt,
    });
    const rows = await history(`entityType=class&entityId=${created.id}`);
    expect(rows).toMatchObject([
      {
        action: 'updated',
        size: 60,
        modelId: model.id,
        classId: created.id,
        before: { marketStatus: 'new' },
        after: { marketStatus: null },
      },
      { action: 'created', after: { code: `${p}60X`, size: 60, marketStatus: 'new' } },
    ]);
  });

  it('can be retired, restored and deleted; the history stays with the model', async () => {
    const p = prefix();
    const model = await addModel(`${p}**X`, 25);
    const { id } = model.classes[0]!;
    const url = `/catalog/classes/${id}`;
    const retired = expectBody<CatalogClassDTO>(await lead.post(`${url}/retire`), 200);
    expect(retired.retiredAt).toEqual(expect.any(String));
    expect(expectBody(await lead.post(`${url}/retire`), 200)).toEqual(retired);
    expect(expectBody(await lead.post(`${url}/restore`), 200)).toMatchObject({ retiredAt: null });
    expect((await lead.delete(url)).status).toBe(204);
    expect((await getModel(model.id)).classes).toEqual([]);
    const rows = await history(`modelId=${model.id}&entityType=class`);
    expect(rows.map((r) => [r.action, r.entityId, r.classId, r.size, r.modelCode])).toEqual([
      ['deleted', id, null, 25, `${p}**X`],
      ['restored', id, null, 25, `${p}**X`],
      ['retired', id, null, 25, `${p}**X`],
      ['created', id, null, 25, `${p}**X`],
    ]);
    expect(rows[0]!.before).toEqual({ code: `${p}25X`, size: 25, marketStatus: null });
  });
});

describe('sizes', () => {
  it('cannot be deleted while a class uses them, retired classes included', async () => {
    const size = await addSize();
    const a = await addModel(`${prefix()}**X`, size.size);
    await addModel(`${prefix()}**X`, size.size);
    const remove = () => lead.delete(`/catalog/sizes/${size.id}`);
    expect(details(await refused(remove, 409, 'CATALOG_IN_USE'))).toEqual({ count: 2 });
    expect((await lead.delete(`/catalog/classes/${a.classes[0]!.id}`)).status).toBe(204);
    const [last] = await t.prisma.db.catalogClass.findMany({ where: { sizeId: size.id } });
    expectBody(await lead.post(`/catalog/classes/${last!.id}/retire`), 200);
    expect(details(await refused(remove, 409, 'CATALOG_IN_USE'))).toEqual({ count: 1 });
    expect((await lead.delete(`/catalog/classes/${last!.id}`)).status).toBe(204);
    expect((await remove()).status).toBe(204);
    const rows = await history(`entityType=size&entityId=${size.id}`);
    expect(rows).toMatchObject([
      { action: 'deleted', size: size.size, modelId: null, before: { size: size.size } },
      { action: 'created', size: size.size, modelCode: null, after: { size: size.size } },
    ]);
  });

  it('cannot be chosen for a new class when retired; classes keep it', async () => {
    const size = await addSize();
    const model = await addModel(`${prefix()}**X`, size.size);
    const empty = await addModel(`${prefix()}**X`);
    const url = `/catalog/sizes/${size.id}`;
    const retired = expectBody<CatalogSizeDTO>(await lead.post(`${url}/retire`), 200);
    expect(retired).toMatchObject({ retiredAt: expect.any(String), modelCount: 1 });
    expect(expectBody(await lead.post(`${url}/retire`), 200)).toEqual(retired);
    const addClass = () => lead.post(`/catalog/models/${empty.id}/classes`, { sizeId: size.id });
    await refused(addClass, 422, 'CATALOG_SIZE_RETIRED');
    const add = () => lead.post('/catalog/models', modelBody(`${prefix()}**X`, [size.id]));
    await refused(add, 422, 'CATALOG_SIZE_RETIRED');
    expect((await getModel(model.id)).classes[0]).toMatchObject({ size: size.size });
    expectBody(await lead.post(`${url}/restore`), 200);
    expectBody(await addClass(), 201);
    const rows = await history(`entityType=size&entityId=${size.id}`);
    expect(rows.map((r) => [r.action, r.size])).toEqual([
      ['restored', size.size],
      ['retired', size.size],
      ['created', size.size],
    ]);
  });
});

describe('history', () => {
  it('takes each filter alone and together, newest first', async () => {
    const model = await addModel(`${prefix()}**X`, 25);
    const classId = model.classes[0]!.id;
    const all = await history('');
    expect(all).toHaveLength(await t.prisma.db.catalogChange.count());
    const order = (r: CatalogHistoryEntryDTO) => [r.at, r.id] as const;
    const sorted = all.toSorted((a, b) => {
      const [atA, idA] = order(a);
      const [atB, idB] = order(b);
      return atB.localeCompare(atA) || idB - idA;
    });
    expect(all).toEqual(sorted);
    expect(await history(`modelId=${model.id}`)).toEqual(all.filter((r) => r.modelId === model.id));
    expect(await history('entityType=size')).toEqual(all.filter((r) => r.entityType === 'size'));
    expect(await history(`entityId=${classId}`)).toEqual(all.filter((r) => r.entityId === classId));
    const both = await history(`modelId=${model.id}&entityType=class&entityId=${classId}`);
    expect(both.map((r) => [r.action, r.classId])).toEqual([['created', classId]]);
    expect((await lead.get('/catalog/history?entityType=other')).status).toBe(400);
  });

  it('keeps one line of an operation in the activity log, without a project', async () => {
    const p = prefix();
    const model = await addModel(`${p}**X`, 25, 60);
    const [row] = await history(`modelId=${model.id}`);
    const lines = await t.prisma.db.activityLog.findMany({
      where: { entityType: 'catalog_model', entityId: model.id },
    });
    expect(lines).toMatchObject([
      {
        projectId: null,
        userId: leadId,
        action: 'created',
        summary: `Added model ${p}**X`,
        data: { operationId: row!.operationId },
      },
    ]);
  });

  it('is not written when the change fails after it, and the change is undone', async () => {
    const p = prefix();
    const model = await addModel(`${p}**X`, 25, 125);
    const { id, updatedAt } = model;
    const cls = model.classes[0]!;
    const size = await addSize();
    const writes = [
      () => lead.post('/catalog/models', modelBody(`${prefix()}**X`, [size.id])),
      () => lead.patch(`/catalog/models/${id}`, { updatedAt, code: `${p}1**X`, gen: 'G2' }),
      () => lead.post(`/catalog/models/${id}/retire`),
      () => lead.post(`/catalog/models/${id}/classes`, { sizeId: size.id }),
      () =>
        lead.patch(`/catalog/classes/${cls.id}`, { updatedAt: cls.updatedAt, marketStatus: 'new' }),
      () => lead.delete(`/catalog/classes/${cls.id}`),
      () => lead.delete(`/catalog/models/${id}`),
      () => lead.post('/catalog/sizes', { size: sizeNo++ }),
      () => lead.delete(`/catalog/sizes/${size.id}`),
    ];
    const log = jest.spyOn(t.app.get(ActivityService), 'log');
    try {
      for (const write of writes) {
        log.mockRejectedValueOnce(new Error('log failed'));
        await refused(write, 500, 'INTERNAL_ERROR');
      }
      expect(log).toHaveBeenCalledTimes(writes.length);
    } finally {
      log.mockRestore();
    }
  });
});

describe('at the same time', () => {
  it('lets one of two editors with the same updatedAt win', async () => {
    const model = await addModel(`${prefix()}**X`, 25);
    const cls = model.classes[0]!;
    const patches = (url: string, updatedAt: string, first: object, second: object) =>
      Promise.all([
        lead.patch(url, { updatedAt, ...first }),
        as.manager.patch(url, { updatedAt, ...second }),
      ]);
    const pairs = [
      await patches(`/catalog/models/${model.id}`, model.updatedAt, { gen: 'G2' }, { gen: 'G3' }),
      await patches(
        `/catalog/classes/${cls.id}`,
        cls.updatedAt,
        { marketStatus: 'new' },
        { marketStatus: 'discontinued' },
      ),
    ];
    for (const [a, b] of pairs) {
      expect(statuses(a, b)).toEqual([200, 409]);
      const [won, lost, winner] = a.status === 200 ? [a, b, 'lead'] : [b, a, 'manager'];
      expect(errorCode(lost)).toBe('CATALOG_CHANGED');
      expect(details(lost)).toMatchObject({
        changedBy: { username: winner },
        changedAt: (won.body as { updatedAt: string }).updatedAt,
      });
    }
    // One history row for each of the two changes that won.
    const updates = (await history(`modelId=${model.id}`)).filter((r) => r.action === 'updated');
    expect(updates).toHaveLength(2);
  });

  it('gives a code, a class code and a size out once', async () => {
    const [p, q, r] = [prefix(), prefix(), prefix()];
    const s25 = await sizeId(25);
    const s125 = await sizeId(125);
    const size = sizeNo++;
    const model = await addModel(`${r}**X`);
    const pairs: [Client, string, object, object, string][] = [
      [lead, '/catalog/models', modelBody(`${p}**X`), modelBody(`${p}-**X`), 'CATALOG_CODE_TAKEN'],
      [
        lead,
        '/catalog/models',
        modelBody(`${q}**X`, [s125]),
        modelBody(`${q}1**X`, [s25]),
        'CATALOG_CODE_TAKEN',
      ],
      [
        lead,
        `/catalog/models/${model.id}/classes`,
        { sizeId: s25 },
        { sizeId: s25 },
        'CATALOG_CODE_TAKEN',
      ],
      [lead, '/catalog/sizes', { size }, { size }, 'CATALOG_SIZE_TAKEN'],
    ];
    for (const [client, url, first, second, code] of pairs) {
      const [a, b] = await Promise.all([client.post(url, first), as.manager.post(url, second)]);
      expect([url, ...statuses(a, b)]).toEqual([url, 201, 409]);
      expect(errorCode(a.status === 409 ? a : b)).toBe(code);
    }
  });

  it('answers 409 when only the database sees the other code', async () => {
    const p = prefix();
    const s25 = await sizeId(25);
    const model = await addModel(`${p}**X`);
    const other = await addModel(`${prefix()}**X`);
    /** Sends a request while a writer that does not take the lock has `code` uncommitted. */
    const against = async (
      insert: (tx: typeof t.prisma.db) => Promise<unknown>,
      send: () => PromiseLike<Response>,
    ) => {
      let reply: Promise<Response>;
      await t.prisma.db.$transaction(async (tx) => {
        await insert(tx as typeof t.prisma.db);
        reply = Promise.resolve(send());
        await waitForBlocked(t);
      });
      const res = await reply!;
      expect([res.status, errorCode(res)]).toEqual([409, 'CATALOG_CODE_TAKEN']);
      return details(res);
    };
    const code = `${p}25X`;
    const insertClass = (tx: typeof t.prisma.db) =>
      tx.catalogClass.create({ data: { modelId: other.id, sizeId: s25, code, codeKey: code } });
    expect(
      await against(insertClass, () =>
        lead.post(`/catalog/models/${model.id}/classes`, { sizeId: s25 }),
      ),
    ).toEqual({ code });

    const q = prefix();
    const insertModel = (tx: typeof t.prisma.db) =>
      tx.catalogModel.create({
        data: {
          code: `${q}**X`,
          codeKey: `${q}**X`,
          markets: ['TH'],
          marketStatus: 'new',
          gen: 'G1',
        },
      });
    expect(
      await against(insertModel, () => lead.post('/catalog/models', modelBody(`${q}**X`))),
    ).toEqual({ code: `${q}**X` });
  });

  it('never uses a size that is being retired or deleted', async () => {
    for (const [action, refusal] of [
      ['retire', 'CATALOG_SIZE_RETIRED'],
      ['delete', 'BAD_CATALOG_SIZE'],
    ] as const) {
      const size = await addSize();
      const model = await addModel(`${prefix()}**X`);
      const url = `/catalog/sizes/${size.id}`;
      const [added, taken] = await Promise.all([
        lead.post(`/catalog/models/${model.id}/classes`, { sizeId: size.id }),
        action === 'retire' ? as.manager.post(`${url}/retire`) : as.manager.delete(url),
      ]);
      if (added.status === 201) {
        // The class came first: the size can still be retired, not deleted.
        expect(action === 'retire' ? taken.status : errorCode(taken)).toBe(
          action === 'retire' ? 200 : 'CATALOG_IN_USE',
        );
      } else {
        expect(errorCode(added)).toBe(refusal);
        expect(taken.status).toBe(action === 'retire' ? 200 : 204);
      }
    }
  });

  it('keeps a class code right when the model is renamed meanwhile', async () => {
    const [p, q] = [prefix(), prefix()];
    const model = await addModel(`${p}**X`, 18);
    const [renamed, added, gone] = await Promise.all([
      lead.patch(`/catalog/models/${model.id}`, { updatedAt: model.updatedAt, code: `${q}**X` }),
      as.manager.post(`/catalog/models/${model.id}/classes`, { sizeId: await sizeId(25) }),
      as.admin.delete(`/catalog/classes/${model.classes[0]!.id}`),
    ]);
    expect([renamed.status, added.status, gone.status]).toEqual([200, 201, 204]);
    expect((await getModel(model.id)).classes.map((c) => c.code)).toEqual([`${q}25X`]);
  });
});
