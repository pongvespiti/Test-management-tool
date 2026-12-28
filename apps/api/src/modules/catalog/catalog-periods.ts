import type { CatalogClassConfiguration } from '@tmt/database';
import {
  catalogPeriodWrites,
  type CatalogPeriodSpan,
  type CatalogPeriodWrite,
  type CatalogStoredPeriod,
} from '@tmt/shared';
import { dateOnly, parseDateOnly } from '../../common/users/user-refs.js';
import type { Tx } from '../../prisma/prisma.service.js';
import type { CatalogOrigin } from './catalog-change-rows.js';
import type { ClassRow } from './catalog.queries.js';

/** The periods of a class as the shared rules take them. */
export function storedPeriods({
  periods,
}: {
  periods: readonly CatalogClassConfiguration[];
}): CatalogStoredPeriod[] {
  return periods.map((p) => ({
    id: p.id,
    configurationId: p.configurationId,
    validFrom: dateOnly(p.validFrom),
    validTo: dateOnly(p.validTo),
  }));
}

/**
 * Gives a locked class the periods in `wanted`; a set that did not exist yet when they were
 * planned (null) is `newSetId`. `origin` is that of the periods this makes.
 */
export async function savePeriods(
  tx: Tx,
  userId: number,
  cls: Pick<ClassRow, 'id' | 'periods'>,
  wanted: readonly CatalogPeriodSpan[],
  newSetId: number,
  origin: CatalogOrigin,
): Promise<void> {
  // One after the other: in this order no two periods overlap, not even for a moment.
  for (const write of catalogPeriodWrites(storedPeriods(cls), wanted)) {
    await savePeriod(tx, userId, cls.id, write, newSetId, origin);
  }
}

/** A request names the run in which the IDs were read, so its period says `run`. */
const periodOrigin = ({ source, ...from }: CatalogOrigin) => ({
  ...from,
  source: source === 'proposal' ? ('run' as const) : source,
});

async function savePeriod(
  tx: Tx,
  userId: number,
  classId: number,
  write: CatalogPeriodWrite,
  newSetId: number,
  origin: CatalogOrigin,
): Promise<void> {
  switch (write.kind) {
    case 'remove':
      await tx.catalogClassConfiguration.delete({ where: { id: write.id } });
      return;
    case 'end':
      await tx.catalogClassConfiguration.update({
        where: { id: write.id },
        data: { validTo: parseDateOnly(write.validTo), updatedById: userId },
      });
      return;
    case 'create':
      await tx.catalogClassConfiguration.create({
        data: {
          classId,
          configurationId: write.configurationId ?? newSetId,
          validFrom: parseDateOnly(write.validFrom),
          validTo: parseDateOnly(write.validTo),
          ...periodOrigin(origin),
          createdById: userId,
          updatedById: userId,
        },
      });
  }
}
