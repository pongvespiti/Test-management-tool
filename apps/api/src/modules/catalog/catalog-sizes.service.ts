import { Injectable } from '@nestjs/common';
import type { CatalogSizeDTO, CreateCatalogSizeInput } from '@tmt/shared';
import { isUniqueViolation } from '../../common/errors/prisma-errors.js';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { createdRow, deletedRow, retiredRow, sizeSubject } from './catalog-change-rows.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { assertSizeUnused } from './catalog-usage.js';
import { sizeTaken } from './catalog.errors.js';
import { toCatalogSizeDTO } from './catalog.mapper.js';
import { loadSize, lockSize, SIZE_INCLUDE, SIZE_ORDER } from './catalog.queries.js';

/** The shared list of sizes that classes are made of. */
@Injectable()
export class CatalogSizesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
  ) {}

  /** All sizes, retired ones included. */
  async list(): Promise<CatalogSizeDTO[]> {
    const rows = await this.prisma.db.catalogSize.findMany({
      include: SIZE_INCLUDE,
      orderBy: SIZE_ORDER,
    });
    return rows.map(toCatalogSizeDTO);
  }

  async create(me: AuthUser, { size }: CreateCatalogSizeInput): Promise<CatalogSizeDTO> {
    try {
      return await this.prisma.db.$transaction(async (tx) => {
        const row = await tx.catalogSize.create({
          data: { size, createdById: me.id, updatedById: me.id },
          include: SIZE_INCLUDE,
        });
        await this.history.recordChange(tx, me.id, `Added size ${size}`, [
          createdRow(sizeSubject(row), { size }),
        ]);
        return toCatalogSizeDTO(row);
      });
    } catch (e) {
      if (isUniqueViolation(e, 'catalog_sizes_size_key')) throw sizeTaken(size);
      throw e;
    }
  }

  /** A retired size cannot be chosen for a new class; classes that have it keep it. */
  async setRetired(me: AuthUser, id: number, retired: boolean): Promise<CatalogSizeDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      const row = await lockSize(tx, id);
      if ((row.retiredAt !== null) === retired) return toCatalogSizeDTO(row);
      await tx.catalogSize.update({
        where: { id },
        data: { retiredAt: retired ? new Date() : null, updatedById: me.id },
      });
      const summary = `${retired ? 'Retired' : 'Restored'} size ${row.size}`;
      await this.history.recordChange(tx, me.id, summary, [retiredRow(sizeSubject(row), retired)]);
      return toCatalogSizeDTO(await loadSize(tx, id));
    });
  }

  /** Deletes a size that no class uses, retired classes included; its history stays. */
  async remove(me: AuthUser, id: number): Promise<void> {
    await this.prisma.db.$transaction(async (tx) => {
      const row = await lockSize(tx, id);
      assertSizeUnused(row);
      await this.history.recordChange(tx, me.id, `Deleted size ${row.size}`, [
        deletedRow(sizeSubject(row), { size: row.size }),
      ]);
      await tx.catalogSize.delete({ where: { id } });
    });
  }
}
