import { beforeEach, describe, expect, it } from '@jest/globals';
import { Prisma } from '@tmt/database';
import { catalogSizeRow } from '../../../test/unit/catalog-fixtures.js';
import { createPrismaMock, type PrismaMock } from '../../../test/unit/prisma-mock.js';
import {
  assertClassCodesFree,
  assertModelCodeFree,
  codeFields,
  lockSizesForClasses,
  withCodeConflicts,
} from './catalog-codes.js';

describe('catalog codes', () => {
  let mock: PrismaMock;
  beforeEach(() => {
    mock = createPrismaMock();
  });

  it('writes the code with its key', () => {
    expect(codeFields('ACU-**/X')).toEqual({ code: 'ACU-**/X', codeKey: 'ACU**X' });
  });

  it('finds another model by the key and names the code it has', async () => {
    mock.db.catalogModel.findUnique.mockResolvedValue({ id: 2, code: 'ACU-**X' } as never);
    await expect(assertModelCodeFree(mock.db, 'ACU**X')).rejects.toMatchObject({
      status: 409,
      code: 'CATALOG_CODE_TAKEN',
      details: { code: 'ACU-**X' },
    });
    expect(mock.db.catalogModel.findUnique.mock.calls[0]![0].where).toEqual({ codeKey: 'ACU**X' });
    // Its own code in another writing is no collision.
    await expect(assertModelCodeFree(mock.db, 'ACU**X', 2)).resolves.toBeUndefined();
  });

  it('looks for the class codes a model code gives, leaving the own classes out', async () => {
    mock.db.catalogClass.findFirst.mockResolvedValueOnce({ code: 'ACU125X' } as never);
    await expect(assertClassCodesFree(mock.db, 'ACU1**X', [25, 60])).rejects.toMatchObject({
      code: 'CATALOG_CODE_TAKEN',
      details: { code: 'ACU125X' },
    });
    mock.db.catalogClass.findFirst.mockResolvedValueOnce(null);
    await assertClassCodesFree(mock.db, 'ACU1**X', [25], 7);
    expect(mock.db.catalogClass.findFirst.mock.calls.map((c) => c[0]!.where)).toEqual([
      { codeKey: { in: ['ACU125X', 'ACU160X'] } },
      { codeKey: { in: ['ACU125X'] }, modelId: { not: 7 } },
    ]);
  });

  it('asks nothing without sizes', async () => {
    await assertClassCodesFree(mock.db, 'ACU**X', []);
    await expect(lockSizesForClasses(mock.db, [])).resolves.toEqual([]);
    expect(mock.db.catalogClass.findFirst).not.toHaveBeenCalled();
    expect(mock.db.$queryRaw).not.toHaveBeenCalled();
  });

  it('refuses sizes that are gone or retired', async () => {
    const s25 = catalogSizeRow(25);
    mock.db.catalogSize.findMany.mockResolvedValueOnce([s25]);
    await expect(lockSizesForClasses(mock.db, [250, 600])).rejects.toMatchObject({
      status: 422,
      code: 'BAD_CATALOG_SIZE',
    });
    mock.db.catalogSize.findMany.mockResolvedValueOnce([
      s25,
      catalogSizeRow(60, { retiredAt: new Date() }),
    ]);
    await expect(lockSizesForClasses(mock.db, [250, 600])).rejects.toMatchObject({
      status: 422,
      code: 'CATALOG_SIZE_RETIRED',
    });
    mock.db.catalogSize.findMany.mockResolvedValueOnce([s25]);
    await expect(lockSizesForClasses(mock.db, [250])).resolves.toEqual([s25]);
  });

  const violation = (constraint: string) =>
    new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
      meta: { target: constraint },
    });

  it.each([
    'catalog_models_code_key_key',
    'catalog_classes_code_key_key',
    'catalog_classes_model_id_size_id_key',
  ])('answers a violation of %s with the code', async (constraint) => {
    await expect(
      withCodeConflicts('ACU25X', () => Promise.reject(violation(constraint))),
    ).rejects.toMatchObject({ code: 'CATALOG_CODE_TAKEN', details: { code: 'ACU25X' } });
  });

  it('passes results and other errors on', async () => {
    await expect(withCodeConflicts('ACU25X', () => Promise.resolve(5))).resolves.toBe(5);
    const other = violation('catalog_models_ref_no_key');
    await expect(withCodeConflicts('ACU25X', () => Promise.reject(other))).rejects.toBe(other);
  });
});
