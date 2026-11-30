import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import { Prisma } from '@tmt/database';
import type {
  DeviceLibraryDTO,
  PlanDTO,
  RenameLibraryResultDTO,
  RunDTO,
  UnlistedValuesDTO,
  UpdatedRunsDTO,
} from '@tmt/shared';
import {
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
let tester: Client;
let viewer: Client;
let projectId: number;
let P: string;
let plan: PlanDTO;
let suiteId: number;

/** The old environment lists of the project, before the library existed. */
const OLD_LISTS = [
  {
    label: 'Adapter type',
    parent: null,
    values: [
      { value: 'Gen 2', parent: null },
      { value: 'Gen 3', parent: null },
    ],
  },
  {
    label: 'Adapter FW',
    parent: 'Adapter type',
    values: [
      { value: '3.4.3', parent: 'Gen 2' },
      { value: '1.16.0', parent: 'Gen 3' },
    ],
  },
];

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'lead');
  const te = await createUser(t.prisma, 'tester');
  const v = await createUser(t.prisma, 'viewer');
  projectId = (
    await createProject(t.prisma, 'ENV', [
      { userId: l.id, role: 'lead' },
      { userId: te.id, role: 'tester' },
      { userId: v.id, role: 'viewer' },
    ])
  ).id;
  P = `/projects/${projectId}`;
  lead = await login(t, 'lead');
  tester = await login(t, 'tester');
  viewer = await login(t, 'viewer');
  const suite = await createSuite(t, projectId, { name: 'Adapter', prefix: 'AD' });
  suiteId = suite.id;
  const section = await createSection(t, suite.id, 'All');
  await createCase(t, suite, l.id, { title: 'Pair', sectionId: section.id });
  plan = expectBody<PlanDTO>(await lead.post(`${P}/plans`, { docNo: 'D-1', title: 'T' }), 201);
});
afterAll(() => t.close());

const run = (code: string, environment: { label: string; value: string }[]) =>
  lead.post(`${P}/plans/${plan.id}/runs`, { suiteId, code, environment });

const itemId = (lib: DeviceLibraryDTO, value: string) =>
  lib.items.find((i) => i.value === value)!.id;

describe('device library', () => {
  it('is empty for a project without lists, and saving runs still works', async () => {
    expect(expectBody<DeviceLibraryDTO>(await viewer.get(`${P}/device-library`), 200)).toEqual({
      types: [],
      items: [],
    });
    const r = expectBody<RunDTO>(await run('R0', [{ label: 'SSID', value: ' Home ' }]), 201);
    expect(r.environment).toEqual([{ label: 'SSID', value: ' Home ' }]);
    expect(errorCode(await viewer.get(`/projects/999999/device-library`))).toBe(
      'PROJECT_NOT_FOUND',
    );
  });

  it('is built once from the old environment lists', async () => {
    await t.prisma.db.project.update({
      where: { id: projectId },
      data: { envDimensions: OLD_LISTS, deviceLibrary: Prisma.DbNull },
    });
    const first = expectBody<DeviceLibraryDTO>(await viewer.get(`${P}/device-library`), 200);
    expect(first.types.map((x) => x.label)).toEqual(['Adapter type', 'Adapter FW']);
    const fw = first.items.find((i) => i.value === '3.4.3')!;
    expect(fw.parentId).toBe(itemId(first, 'Gen 2'));
    const second = expectBody<DeviceLibraryDTO>(await viewer.get(`${P}/device-library`), 200);
    expect(second).toEqual(first);
  });

  it('only leads change it, and it must be valid', async () => {
    const lib = expectBody<DeviceLibraryDTO>(await lead.get(`${P}/device-library`), 200);
    expect((await tester.put(`${P}/device-library`, lib)).status).toBe(403);
    const cyclic = {
      ...lib,
      items: lib.items.map((i) =>
        i.value === 'Gen 2' ? { ...i, parentId: itemId(lib, '3.4.3') } : i,
      ),
    };
    const bad = await lead.put(`${P}/device-library`, cyclic);
    expect(bad.status).toBe(400);
    expect(JSON.stringify(bad.body)).toContain('CYCLE');
    const gen4 = { id: 'g4', typeId: lib.types[0]!.id, value: 'Gen 4', parentId: null, note: '' };
    const saved = expectBody<DeviceLibraryDTO>(
      await lead.put(`${P}/device-library`, { ...lib, items: [...lib.items, gen4] }),
      200,
    );
    expect(saved.items.map((i) => i.value)).toContain('Gen 4');
  });

  it('keeps the group name, header colour and value colours, and refuses bad colours', async () => {
    const lib = expectBody<DeviceLibraryDTO>(await lead.get(`${P}/device-library`), 200);
    const typeId = lib.types[0]!.id;
    const coloured = {
      ...lib,
      types: lib.types.map((x) =>
        x.id === typeId ? { ...x, group: 'UNIT', headerColor: '#1B365D' } : x,
      ),
      items: lib.items.map((i) => (i.value === 'Gen 2' ? { ...i, color: '#2B8A3E' } : i)),
    };
    const bad = await lead.put(`${P}/device-library`, {
      ...coloured,
      types: coloured.types.map((x) => ({ ...x, headerColor: 'blue' })),
    });
    expect(bad.status).toBe(400);
    const saved = expectBody<DeviceLibraryDTO>(
      await lead.put(`${P}/device-library`, coloured),
      200,
    );
    const again = expectBody<DeviceLibraryDTO>(await viewer.get(`${P}/device-library`), 200);
    expect(again).toEqual(saved);
    expect(again.types.find((x) => x.id === typeId)).toMatchObject({
      group: 'UNIT',
      headerColor: '#1B365D',
    });
    expect(again.items.find((i) => i.value === 'Gen 2')!.color).toBe('#2B8A3E');
  });

  it('keeps retired values retired and leaves the flag off the others', async () => {
    const lib = expectBody<DeviceLibraryDTO>(await lead.get(`${P}/device-library`), 200);
    const retired = {
      ...lib,
      items: lib.items.map((i) => (i.value === 'Gen 2' ? { ...i, retired: true } : i)),
    };
    const saved = expectBody<DeviceLibraryDTO>(await lead.put(`${P}/device-library`, retired), 200);
    const again = expectBody<DeviceLibraryDTO>(await viewer.get(`${P}/device-library`), 200);
    expect(again).toEqual(saved);
    expect(again.items.find((i) => i.value === 'Gen 2')!.retired).toBe(true);
    expect(again.items.filter((i) => i.retired)).toHaveLength(1);
    const restored = {
      ...again,
      items: again.items.map((i) => (i.value === 'Gen 2' ? { ...i, retired: undefined } : i)),
    };
    const back = expectBody<DeviceLibraryDTO>(await lead.put(`${P}/device-library`, restored), 200);
    expect(back.items.some((i) => i.retired)).toBe(false);
  });

  it('refuses a save based on an older version of the library', async () => {
    const lib = expectBody<DeviceLibraryDTO>(await lead.get(`${P}/device-library`), 200);
    const add = (value: string) => ({
      ...lib,
      items: [
        ...lib.items,
        { id: `x-${value}`, typeId: lib.types[0]!.id, value, parentId: null, note: '' },
      ],
    });
    const first = expectBody<DeviceLibraryDTO>(
      await lead.put(`${P}/device-library`, add('Gen 5')),
      200,
    );
    expect(first.revision).toBe((lib.revision ?? 0) + 1);
    expect(errorCode(await lead.put(`${P}/device-library`, add('Gen 6')))).toBe('LIBRARY_CHANGED');
    const renamed = expectBody<RenameLibraryResultDTO>(
      await lead.post(`${P}/device-library/rename`, {
        kind: 'value',
        list: 'Adapter type',
        from: 'Gen 5',
        to: 'Gen 5A',
      }),
      200,
    );
    expect(renamed.library.revision).toBe(first.revision! + 1);
    expect(errorCode(await lead.put(`${P}/device-library`, first))).toBe('LIBRARY_CHANGED');
    const now = expectBody<DeviceLibraryDTO>(await lead.get(`${P}/device-library`), 200);
    expectBody<DeviceLibraryDTO>(
      await lead.put(`${P}/device-library`, {
        ...now,
        items: now.items.filter((i) => i.value !== 'Gen 5A'),
      }),
      200,
    );
  });

  it('respells runs to the library but never adds typed values', async () => {
    const r = expectBody<RunDTO>(
      await run('R1', [
        { label: 'adapter type', value: ' gen 2 ' },
        { label: 'Adapter FW', value: '9.9.9' },
      ]),
      201,
    );
    expect(r.environment).toEqual([
      { label: 'Adapter type', value: 'Gen 2' },
      { label: 'Adapter FW', value: '9.9.9' },
    ]);
    const lib = expectBody<DeviceLibraryDTO>(await viewer.get(`${P}/device-library`), 200);
    expect(lib.items.map((i) => i.value)).not.toContain('9.9.9');
    const updated = expectBody<RunDTO>(
      await lead.patch(`${P}/runs/${r.id}`, {
        environment: [{ label: 'ADAPTER TYPE', value: 'GEN 3' }],
      }),
      200,
    );
    expect(updated.environment).toEqual([{ label: 'Adapter type', value: 'Gen 3' }]);
  });

  it('lists values not in the library and maps one onto a listed value', async () => {
    expectBody<RunDTO>(await run('R2', [{ label: 'Adapter type', value: 'Gen 9' }]), 201);
    const unlisted = expectBody<UnlistedValuesDTO>(
      await viewer.get(`${P}/device-library/unlisted`),
      200,
    );
    expect(unlisted.values).toContainEqual({ label: 'Adapter type', value: 'Gen 9', runs: 1 });
    expect(unlisted.values).toContainEqual({ label: 'SSID', value: 'Home', runs: 1 });
    expect(
      (
        await tester.post(`${P}/device-library/map`, {
          label: 'Adapter type',
          from: 'Gen 9',
          to: 'Gen 2',
        })
      ).status,
    ).toBe(403);
    const mapped = expectBody<UpdatedRunsDTO>(
      await lead.post(`${P}/device-library/map`, {
        label: 'adapter type',
        from: 'gen 9',
        to: 'Gen 2',
      }),
      200,
    );
    expect(mapped.updatedRuns).toBe(1);
    const after = expectBody<UnlistedValuesDTO>(
      await viewer.get(`${P}/device-library/unlisted`),
      200,
    );
    expect(after.values.map((v) => v.value)).not.toContain('Gen 9');
  });

  it('tidies existing runs without adding values', async () => {
    const r = expectBody<RunDTO>(await run('R3', []), 201);
    await t.prisma.db.testRun.update({
      where: { id: r.id },
      data: {
        environment: [
          { label: 'adapter type', value: 'GEN 3' },
          { label: 'x', value: 'y' },
        ],
      },
    });
    const out = expectBody<UpdatedRunsDTO>(
      await lead.post(`${P}/device-library/normalize-runs`),
      200,
    );
    expect(out.updatedRuns).toBe(1);
    const after = expectBody<RunDTO>(await lead.get(`${P}/runs/${r.id}`), 200);
    expect(after.environment).toEqual([
      { label: 'Adapter type', value: 'Gen 3' },
      { label: 'x', value: 'y' },
    ]);
  });

  it('renames a type and a value in the library, runs, suite templates and saved views', async () => {
    await t.prisma.db.suite.update({
      where: { id: suiteId },
      data: { envTemplate: ['Adapter type', 'Adapter FW'] },
    });
    const r = expectBody<RunDTO>(await run('R4', [{ label: 'Adapter type', value: 'Gen 3' }]), 201);
    const view = await t.prisma.db.savedView.create({
      data: {
        projectId,
        name: 'By adapter',
        shared: true,
        config: { rows: 'Adapter type', cols: null, filters: { 'Adapter type': ['Gen 3'] } },
      },
    });
    expect(
      errorCode(
        await tester.post(`${P}/device-library/rename`, {
          kind: 'list',
          from: 'Adapter type',
          to: 'X',
        }),
      ),
    ).toBe('FORBIDDEN');
    expect(
      errorCode(
        await lead.post(`${P}/device-library/rename`, { kind: 'list', from: 'Theme', to: 'X' }),
      ),
    ).toBe('ENV_LIST_NOT_FOUND');
    expect(
      errorCode(
        await lead.post(`${P}/device-library/rename`, {
          kind: 'list',
          from: 'Adapter type',
          to: 'adapter fw',
        }),
      ),
    ).toBe('ENV_NAME_TAKEN');
    // Before renaming, a lead sees how many runs would change.
    expect(
      (await tester.get(`${P}/device-library/rename-preview?kind=list&from=Adapter%20type`)).status,
    ).toBe(403);
    const preview = expectBody<{ runs: number }>(
      await lead.get(
        `${P}/device-library/rename-preview?kind=value&list=adapter%20type&from=gen%203`,
      ),
      200,
    );
    expect(preview.runs).toBeGreaterThanOrEqual(1);
    expect(
      expectBody<{ runs: number }>(
        await lead.get(
          `${P}/device-library/rename-preview?kind=value&list=Adapter%20type&from=Nope`,
        ),
        200,
      ).runs,
    ).toBe(0);
    expect(
      (await lead.get(`${P}/device-library/rename-preview?kind=value&from=Gen%203`)).status,
    ).toBe(400);
    const list = expectBody<RenameLibraryResultDTO>(
      await lead.post(`${P}/device-library/rename`, {
        kind: 'list',
        from: 'Adapter type',
        to: 'Adapter',
      }),
      200,
    );
    expect(list.library.types.map((x) => x.label)).toEqual(['Adapter', 'Adapter FW']);
    expect(list.updatedRuns).toBeGreaterThanOrEqual(1);
    expect(list).toMatchObject({ updatedSuites: 1, updatedViews: 1 });
    const value = expectBody<RenameLibraryResultDTO>(
      await lead.post(`${P}/device-library/rename`, {
        kind: 'value',
        list: 'Adapter',
        from: 'Gen 3',
        to: 'Gen 3A',
      }),
      200,
    );
    expect(value.library.items.map((i) => i.value)).toContain('Gen 3A');
    expect(
      errorCode(
        await lead.post(`${P}/device-library/rename`, {
          kind: 'value',
          list: 'Adapter',
          from: 'Gen 7',
          to: 'X',
        }),
      ),
    ).toBe('ENV_VALUE_NOT_FOUND');
    const after = expectBody<RunDTO>(await lead.get(`${P}/runs/${r.id}`), 200);
    expect(after.environment).toEqual([{ label: 'Adapter', value: 'Gen 3A' }]);
    const suite = await t.prisma.db.suite.findUniqueOrThrow({ where: { id: suiteId } });
    expect(suite.envTemplate).toEqual(['Adapter', 'Adapter FW']);
    const saved = await t.prisma.db.savedView.findUniqueOrThrow({ where: { id: view.id } });
    expect(saved.config).toEqual({ rows: ['Adapter'], cols: [], filters: { Adapter: ['Gen 3A'] } });
  });

  it('leaves runs of completed plans as signed when the library changes', async () => {
    const done = expectBody<PlanDTO>(
      await lead.post(`${P}/plans`, { docNo: 'D-2', title: 'Signed' }),
      201,
    );
    const signed = expectBody<RunDTO>(
      await lead.post(`${P}/plans/${done.id}/runs`, {
        suiteId,
        code: 'SIGNED',
        environment: [
          { label: 'Adapter', value: 'Gen 2' },
          { label: 'Router', value: 'Typed only' },
        ],
      }),
      201,
    );
    const open = expectBody<RunDTO>(await run('OPEN', [{ label: 'Adapter', value: 'Gen 2' }]), 201);
    await t.prisma.db.testPlan.update({ where: { id: done.id }, data: { status: 'completed' } });

    const query = 'kind=value&list=Adapter&from=Gen%202';
    expect(
      expectBody<{ runs: number; skippedRuns: number }>(
        await lead.get(`${P}/device-library/rename-preview?${query}`),
        200,
      ),
    ).toEqual({ runs: expect.any(Number), skippedRuns: 1 });

    // A value typed only in a signed plan is not offered as "not in the library".
    const unlisted = expectBody<{ values: { value: string }[] }>(
      await lead.get(`${P}/device-library/unlisted`),
      200,
    );
    expect(unlisted.values.map((v) => v.value)).not.toContain('Typed only');

    expectBody(
      await lead.post(`${P}/device-library/rename`, {
        kind: 'value',
        list: 'Adapter',
        from: 'Gen 2',
        to: 'Gen 2B',
      }),
      200,
    );
    const env = async (id: number) =>
      expectBody<RunDTO>(await lead.get(`${P}/runs/${id}`), 200).environment;
    expect(await env(open.id)).toEqual([{ label: 'Adapter', value: 'Gen 2B' }]);
    expect(await env(signed.id)).toEqual(
      expect.arrayContaining([{ label: 'Adapter', value: 'Gen 2' }]),
    );

    expectBody(await lead.post(`${P}/device-library/normalize-runs`), 200);
    expect(await env(signed.id)).toEqual(
      expect.arrayContaining([{ label: 'Adapter', value: 'Gen 2' }]),
    );
  });
});
