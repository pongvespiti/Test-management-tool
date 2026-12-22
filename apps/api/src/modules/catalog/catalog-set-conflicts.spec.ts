import { describe, expect, it } from '@jest/globals';
import { Prisma } from '@tmt/database';
import { catalogClassRow } from '../../../test/unit/catalog-fixtures.js';
import { createPrismaMock } from '../../../test/unit/prisma-mock.js';
import {
  labelRefused,
  planRefused,
  setsChanged,
  withSetConflicts,
} from './catalog-set-conflicts.js';

const error = (code: string, meta: Record<string, unknown>) =>
  new Prisma.PrismaClientKnownRequestError('refused', { code, clientVersion: 'test', meta });
const unique = (target: string) => error('P2002', { target });
/** As PostgreSQL errors reach us; `catalog-sets-db.e2e-spec.ts` checks this shape for real. */
const rule = (state: string, name: string) =>
  error('P2039', {
    driverAdapterError: { cause: { code: state, message: `violates constraint "${name}"` } },
  });

describe('refused set changes', () => {
  const cls = catalogClassRow(25);

  it.each([
    unique('catalog_configurations_ids_key'),
    unique('catalog_class_configurations_current_key'),
    rule('23P01', 'catalog_class_configurations_no_overlap'),
    rule('23514', 'catalog_class_configurations_days_check'),
  ])('answers what only the database refuses with 409 (%#)', async (e) => {
    await expect(withSetConflicts(() => Promise.reject(e))).rejects.toMatchObject({
      status: 409,
      code: 'CATALOG_CHANGED',
      details: { changedBy: null, changedAt: expect.any(String) },
    });
  });

  it('passes results and other errors on', async () => {
    await expect(withSetConflicts(() => Promise.resolve(5))).resolves.toBe(5);
    const other = unique('catalog_sizes_size_key');
    await expect(withSetConflicts(() => Promise.reject(other))).rejects.toBe(other);
  });

  it('names who changed the sets last, else who changed the class', async () => {
    const { db } = createPrismaMock();
    const at = new Date('2026-12-01T09:00:00.000Z');
    const user = { id: 3, username: 'demo.lead', displayName: 'Demo Lead' };
    db.catalogChange.findFirst.mockResolvedValueOnce({ at, user } as never);
    expect((await setsChanged(db, cls)).details).toEqual({
      changedBy: user,
      changedAt: at.toISOString(),
    });
    db.catalogChange.findFirst.mockResolvedValueOnce(null);
    expect((await setsChanged(db, cls)).details).toEqual({
      changedBy: cls.updatedBy,
      changedAt: cls.updatedAt.toISOString(),
    });
  });

  it('gives each problem of the period rules its code', async () => {
    const { db } = createPrismaMock();
    db.catalogChange.findFirst.mockResolvedValue(null);
    const codeOf = async (problem: 'same_set' | 'start_required' | 'not_used') =>
      (await planRefused(db, cls, { ok: false, problem })).code;
    expect(await codeOf('same_set')).toBe('CATALOG_SAME_SET');
    expect(await codeOf('start_required')).toBe('CATALOG_START_REQUIRED');
    expect(await codeOf('not_used')).toBe('CATALOG_CHANGED');
    const starts = { earliestStart: null, latestStart: '2026-12-22' };
    const overlap = await planRefused(db, cls, { ok: false, problem: 'overlap', ...starts });
    expect(overlap).toMatchObject({ code: 'CATALOG_PERIOD_OVERLAP', details: starts });
  });

  it('names no classes for a set that would be new', async () => {
    const { db } = createPrismaMock();
    expect((await labelRefused(db, 'develop', null)).details).toEqual({
      label: 'develop',
      classCodes: [],
      classCount: 0,
    });
    expect(db.catalogClass.findMany).not.toHaveBeenCalled();
  });
});
