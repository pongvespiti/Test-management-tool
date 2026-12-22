import { createHash } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import { catalogWorkbook } from '@tmt/excel/testing';
import type { CatalogImportConfirmInput, CatalogImportDecisions } from '@tmt/shared';
import { catalogHistoryMock } from '../../../test/unit/catalog-fixtures.js';
import { authUser } from '../../../test/unit/fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import type { MultipartFile } from '../storage/upload.service.js';
import { CatalogImportsService } from './catalog-imports.service.js';

const NO_ANSWERS: CatalogImportDecisions = {
  headers: [],
  missing: [],
  ids: [],
  clearCells: [],
  useFileFields: [],
};

/** What is written and that is in the database: the e2e tests. */
describe('CatalogImportsService', () => {
  const me = authUser();
  let file: MultipartFile;
  let sha256: string;
  let mock: PrismaMock;
  let service: CatalogImportsService;
  let changes: ReturnType<typeof catalogHistoryMock>;

  beforeAll(async () => {
    const buffer = await catalogWorkbook();
    file = { originalname: 'models.xlsx', size: buffer.length, buffer } as MultipartFile;
    sha256 = createHash('sha256').update(buffer).digest('hex');
  });

  /** An empty catalog whose last change has id 9. */
  beforeEach(() => {
    mock = createPrismaMock();
    changes = catalogHistoryMock();
    service = new CatalogImportsService(mock.prisma, changes.history);
    const { db } = mock;
    db.catalogChange.aggregate.mockResolvedValue({ _max: { id: 9 }, _count: 9 } as never);
    db.catalogImport.aggregate.mockResolvedValue({ _max: { id: null } } as never);
    db.catalogSize.findMany.mockResolvedValue([]);
    db.catalogFunction.findMany.mockResolvedValue([]);
    db.catalogFunctionHeader.findMany.mockResolvedValue([]);
    db.catalogConfiguration.findMany.mockResolvedValue([]);
    db.catalogModel.findMany.mockResolvedValue([]);
  });

  const confirm = (fingerprint: string, decisions = NO_ANSWERS) =>
    service.confirm(me, file, { fingerprint, decisions } as CatalogImportConfirmInput);

  const nothingWritten = () => {
    expect(mock.db.catalogImport.create).not.toHaveBeenCalled();
    expect(changes.recordImport).not.toHaveBeenCalled();
  };

  it('previews one state of the catalog, without a lock and without what would be written', async () => {
    const preview = await service.preview(file, NO_ANSWERS);
    expect(preview).toMatchObject({
      fileName: 'models.xlsx',
      sheet: 'Models',
      fingerprint: `${sha256}:9:9:none`,
      stats: { models: 3, added: 3 },
    });
    expect(preview).not.toHaveProperty('writes');
    expect(mock.db.$transaction.mock.calls[0]![1]).toMatchObject({
      isolationLevel: 'RepeatableRead',
    });
    expect(mock.db.$executeRaw).not.toHaveBeenCalled();
    nothingWritten();
  });

  it('compares the fingerprint after the lock, and names who changed the catalog', async () => {
    const at = new Date('2026-12-01T08:00:00.000Z');
    const user = { id: 2, username: 'bob', displayName: 'Bob' };
    mock.db.catalogChange.findFirst.mockResolvedValue({ at, user } as never);
    mock.db.catalogImport.findFirst.mockResolvedValue(null);
    await expect(confirm(`${sha256}:8:8:none`)).rejects.toMatchObject({
      status: 409,
      code: 'CATALOG_IMPORT_CHANGED',
      details: { changedBy: { username: 'bob' }, changedAt: at.toISOString() },
    });
    expect(mock.db.$executeRaw.mock.invocationCallOrder[0]!).toBeLessThan(
      mock.db.catalogChange.aggregate.mock.invocationCallOrder[0]!,
    );
    expect(mock.db.$transaction.mock.calls[0]![1]).toMatchObject({ timeout: 120_000 });
    nothingWritten();
  });

  it('names nobody when it is another file', async () => {
    await expect(confirm('other:9:9:none')).rejects.toMatchObject({
      code: 'CATALOG_IMPORT_CHANGED',
      details: { changedBy: null },
    });
    expect(mock.db.catalogChange.findFirst).not.toHaveBeenCalled();
  });

  it('refuses open questions with the list of them', async () => {
    const { problems, fingerprint } = await service.preview(file, NO_ANSWERS);
    expect(problems.length).toBeGreaterThan(0);
    await expect(confirm(fingerprint)).rejects.toMatchObject({
      status: 422,
      code: 'CATALOG_IMPORT_DECISIONS',
      details: { problems },
    });
    nothingWritten();
  });

  it('refuses a file without models before it asks the database', async () => {
    const buffer = await catalogWorkbook({ models: [] });
    const empty = { ...file, buffer, size: buffer.length } as MultipartFile;
    await expect(service.preview(empty, NO_ANSWERS)).rejects.toMatchObject({
      status: 422,
      code: 'CATALOG_IMPORT_EMPTY',
    });
    expect(mock.db.$transaction).not.toHaveBeenCalled();
  });
});
