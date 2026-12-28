import type { jest } from '@jest/globals';
import type { PrismaClient } from '@tmt/database';
import { mockDeep, type DeepMockProxy } from 'jest-mock-extended';
import type { PrismaService } from '../../src/prisma/prisma.service.js';

export interface PrismaMock {
  /** Inject this where a `PrismaService` is expected. */
  prisma: PrismaService;
  /** The mocked client: stub queries with `db.user.findUnique.mockResolvedValue(…)`. */
  db: DeepMockProxy<PrismaClient>;
}

/**
 * Prisma mock for unit tests. Interactive transactions run the callback with the same mocked
 * client, so expectations on `db.<model>.<method>` cover code inside `$transaction` too.
 */
export function createPrismaMock(): PrismaMock {
  const db = mockDeep<PrismaClient>();
  db.$transaction.mockImplementation(((arg: unknown) =>
    typeof arg === 'function'
      ? (arg as (tx: unknown) => Promise<unknown>)(db)
      : Promise.all(arg as Promise<unknown>[])) as never);
  // No approved test reports unless a test says so (every plan change looks them up).
  db.reportReview.findMany.mockResolvedValue([]);
  db.testPlanRow.findMany.mockResolvedValue([]);
  db.testPlanTopic.findMany.mockResolvedValue([]);
  // No run has a unit unless a test says so (a correction looks them up).
  db.runConfiguration.findMany.mockResolvedValue([]);
  db.runConfiguration.count.mockResolvedValue(0);
  // No case has a result unless a test says so (earlier tests count them).
  (db.runCase.groupBy as unknown as jest.Mock<() => Promise<unknown>>).mockResolvedValue([]);
  // No project roles unless a test says so (the profile looks them up).
  db.projectMember.findMany.mockResolvedValue([]);
  // No time logged outside cases unless a test says so.
  (db.runTimeEntry.groupBy as unknown as jest.Mock<() => Promise<unknown>>).mockResolvedValue([]);
  return { prisma: { db } as unknown as PrismaService, db };
}
