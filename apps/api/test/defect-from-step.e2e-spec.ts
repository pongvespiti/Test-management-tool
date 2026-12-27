/**
 * Defect logged from an NG step: the step is remembered, chosen files are copied into the defect
 * with their own stored file and a role (expected / actual screen).
 */
import fs from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from '@jest/globals';
import type {
  AttachmentDTO,
  DefectDTO,
  PlanDTO,
  ReleaseDTO,
  RunCaseDTO,
  RunDTO,
  SuiteDTO,
} from '@tmt/shared';
import {
  addAttachment,
  attachmentPath,
  createProject,
  createTestApp,
  createUser,
  errorCode,
  expectBody,
  login,
  upload,
  type Client,
  type TestApp,
} from './helpers.js';

let t: TestApp;
let lead: Client;
let tester: Client;
let viewer: Client;
let P: string;
let projectId: number;
let otherId: number;
let rc: RunCaseDTO;
let caseId: number;
let reference: AttachmentDTO;
let shot: AttachmentDTO;
let log: AttachmentDTO;

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

const send = (
  client: Client,
  path: string,
  fields: Record<string, string>,
  name: string,
  contentType: string,
  content: Buffer | string = PNG,
) =>
  upload(t, client, `${path}/attachments`, {
    fields,
    file: { name, content, contentType },
  });

beforeAll(async () => {
  t = await createTestApp();
  const l = await createUser(t.prisma, 'lead');
  const te = await createUser(t.prisma, 'tester');
  const v = await createUser(t.prisma, 'viewer');
  const project = await createProject(t.prisma, 'STP', [
    { userId: l.id, role: 'lead' },
    { userId: te.id, role: 'tester' },
    { userId: v.id, role: 'viewer' },
  ]);
  const other = await createProject(t.prisma, 'OTH', [{ userId: te.id, role: 'tester' }]);
  P = `/projects/${project.id}`;
  projectId = project.id;
  otherId = other.id;
  lead = await login(t, 'lead');
  tester = await login(t, 'tester');
  viewer = await login(t, 'viewer');

  const release = expectBody<ReleaseDTO>(
    await lead.post(`${P}/releases`, { name: 'R1', status: 'active' }),
    201,
  );
  const suite = expectBody<SuiteDTO>(
    await lead.post(`${P}/suites`, { name: 'Ops', prefix: 'OPS' }),
    201,
  );
  expectBody(
    await lead.post(`${P}/suites/${suite.id}/cases`, {
      title: 'Power ON',
      procedure: 'Do it',
      expected: 'Works',
    }),
    201,
  );
  const plan = expectBody<PlanDTO>(
    await tester.post(`${P}/plans`, { docNo: 'S-1', title: 'Plan', releaseId: release.id }),
    201,
  );
  const run = expectBody<RunDTO>(
    await tester.post(`${P}/plans/${plan.id}/runs`, { suiteId: suite.id, code: 'KR_01' }),
    201,
  );
  rc = expectBody<RunCaseDTO[]>(await viewer.get(`${P}/runs/${run.id}/cases`), 200)[0]!;
  const row = await t.prisma.db.runCase.update({
    where: { id: rc.id },
    data: {
      steps: [
        { action: 'Press', expected: 'Beep', sharedStepName: null },
        { action: 'Look', expected: 'Light', sharedStepName: null },
      ],
    },
  });
  caseId = row.testCaseId!;
  reference = expectBody<AttachmentDTO>(
    await send(
      lead,
      P,
      { entityType: 'test_case', entityId: String(caseId) },
      'ref.png',
      'image/png',
    ),
    201,
  );
  shot = expectBody<AttachmentDTO>(
    await send(
      tester,
      P,
      { entityType: 'run_case', entityId: String(rc.id), stepIndex: '1' },
      'ng.png',
      'image/png',
    ),
    201,
  );
  log = expectBody<AttachmentDTO>(
    await send(
      tester,
      P,
      { entityType: 'run_case', entityId: String(rc.id) },
      'dump.txt',
      'text/plain',
      'log',
    ),
    201,
  );
});
afterAll(() => t.close());

const create = (extra: object) =>
  tester.post(`${P}/defects`, { title: 'Light stays off', runCaseId: rc.id, ...extra });

describe('defect from a step', () => {
  it('remembers the step and copies files with roles and their own stored files', async () => {
    const d = expectBody<DefectDTO>(
      await create({ stepIndex: 1, copyAttachmentIds: [reference.id, shot.id, log.id] }),
      201,
    );
    expect(d.sourceStepIndex).toBe(1);
    expect(d.links[0]).toMatchObject({ runCaseId: rc.id, sourceStepIndex: 1 });
    expect(d.attachments.map((a) => [a.fileName, a.role, a.entityType, a.entityId])).toEqual([
      ['ref.png', 'expected_screen', 'defect', d.id],
      ['ng.png', 'actual_screen', 'defect', d.id],
      ['dump.txt', null, 'defect', d.id],
    ]);
    expect(d.attachments[1]).toMatchObject({ mimeType: 'image/png', sizeBytes: PNG.length });
    // The reporter made the copies; the reference picture was attached by the lead.
    expect(d.attachments.every((a) => a.createdBy?.username === 'tester')).toBe(true);
    expect(d.attachments.map((a) => a.originalBy?.username)).toEqual(['lead', 'tester', 'tester']);
    const listed = expectBody<AttachmentDTO[]>(
      await viewer.get(`${P}/attachments?entityType=defect&entityId=${d.id}`),
      200,
    );
    expect(listed[0]!.originalBy?.username).toBe('lead');
    expect(reference.originalBy).toBeNull();
    // The copy is the same picture, stored separately from the original.
    const copyPath = await attachmentPath(t, d.attachments[1]!.id);
    const originalPath = await attachmentPath(t, shot.id);
    expect(copyPath).not.toBe(originalPath);
    expect(fs.readFileSync(copyPath).equals(PNG)).toBe(true);
    const copyRow = await t.prisma.db.attachment.findUniqueOrThrow({
      where: { id: d.attachments[1]!.id },
    });
    const originalRow = await t.prisma.db.attachment.findUniqueOrThrow({ where: { id: shot.id } });
    expect(copyRow.sha256).toBe(originalRow.sha256);
    expect(
      await t.prisma.db.attachment.findUniqueOrThrow({ where: { id: shot.id } }),
    ).toMatchObject({ entityType: 'run_case', role: null });

    // Deleting the copy leaves the original file intact.
    expect((await tester.delete(`${P}/attachments/${d.attachments[1]!.id}`)).status).toBe(204);
    expect(fs.existsSync(copyPath)).toBe(false);
    expect(fs.existsSync(originalPath)).toBe(true);
    expect(fs.existsSync(await attachmentPath(t, reference.id))).toBe(true);
  });

  it('keeps the name of the original when the original is deleted, and the rights with the copier', async () => {
    const spare = expectBody<AttachmentDTO>(
      await send(
        lead,
        P,
        { entityType: 'test_case', entityId: String(caseId) },
        'spare.png',
        'image/png',
        'spare',
      ),
      201,
    );
    const d = expectBody<DefectDTO>(await create({ copyAttachmentIds: [spare.id] }), 201);
    expect((await lead.delete(`${P}/attachments/${spare.id}`)).status).toBe(204);
    const [copy] = expectBody<DefectDTO>(await viewer.get(`${P}/defects/${d.id}`), 200).attachments;
    expect(copy).toMatchObject({
      createdBy: { username: 'tester' },
      originalBy: { username: 'lead' },
    });
    expect((await tester.delete(`${P}/attachments/${copy!.id}`)).status).toBe(204);
  });

  it('fills the name for files copied before the migration, but not for the own files of a defect', async () => {
    const d = expectBody<DefectDTO>(
      await create({ stepIndex: 1, copyAttachmentIds: [reference.id, log.id] }),
      201,
    );
    const own = expectBody<AttachmentDTO>(
      await send(
        tester,
        P,
        { entityType: 'defect', entityId: String(d.id) },
        'own.txt',
        'text/plain',
        'own',
      ),
      201,
    );
    await t.prisma.db.attachment.updateMany({
      where: { entityType: 'defect' },
      data: { originalById: null },
    });
    const sql = fs.readFileSync(
      new URL(
        '../../../packages/database/prisma/migrations/20261228000000_attachment_original_by/migration.sql',
        import.meta.url,
      ),
      'utf8',
    );
    await t.prisma.db.$executeRawUnsafe(sql.slice(sql.indexOf('WITH ')));
    const files = expectBody<DefectDTO>(await viewer.get(`${P}/defects/${d.id}`), 200).attachments;
    expect(files.map((a) => [a.id === own.id, a.fileName, a.originalBy?.username])).toEqual([
      [false, 'ref.png', 'lead'],
      [false, 'dump.txt', 'tester'],
      [true, 'own.txt', undefined],
    ]);
  });

  it('works without a step or files (the + Defect button on the case)', async () => {
    const d = expectBody<DefectDTO>(await create({}), 201);
    expect(d.sourceStepIndex).toBeNull();
    expect(d.attachments).toEqual([]);
  });

  it('refuses a step the run case does not have', async () => {
    const res = await create({ stepIndex: 2 });
    expect(res.status).toBe(422);
    expect(errorCode(res)).toBe('BAD_STEP');
  });

  it('refuses a step or files without a run case', async () => {
    expect((await tester.post(`${P}/defects`, { title: 'x', stepIndex: 0 })).status).toBe(400);
    expect(
      (await tester.post(`${P}/defects`, { title: 'x', copyAttachmentIds: [shot.id] })).status,
    ).toBe(400);
  });

  it('refuses files of another project or another run case, creating nothing', async () => {
    const foreign = await addAttachment(t, otherId, 'plan', 1, 'x.txt', 'x');
    const samePlan = await addAttachment(t, projectId, 'plan', 1, 'y.txt', 'y');
    const before = await t.prisma.db.defect.count();
    const res = await create({ stepIndex: 0, copyAttachmentIds: [shot.id, foreign.row.id] });
    expect(res.status).toBe(422);
    expect(errorCode(res)).toBe('BAD_ATTACHMENT');
    const wrongOwner = await create({ copyAttachmentIds: [samePlan.row.id] });
    expect(errorCode(wrongOwner)).toBe('BAD_ATTACHMENT');
    const unknown = await create({ copyAttachmentIds: ['00000000-0000-4000-8000-000000000009'] });
    expect(errorCode(unknown)).toBe('BAD_ATTACHMENT');
    expect(await t.prisma.db.defect.count()).toBe(before);
  });

  it('keeps the permission of creating a defect (viewers are refused)', async () => {
    const res = await viewer.post(`${P}/defects`, {
      title: 'x',
      runCaseId: rc.id,
      stepIndex: 0,
      copyAttachmentIds: [shot.id],
    });
    expect(res.status).toBe(403);
  });
});
