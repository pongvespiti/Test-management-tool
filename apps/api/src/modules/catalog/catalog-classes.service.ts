import { Injectable } from '@nestjs/common';
import {
  catalogClassCode,
  type CatalogClassDTO,
  type CreateCatalogClassInput,
  type UpdateCatalogClassInput,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  classSubject,
  classValues,
  createdRow,
  deletedRow,
  retiredRow,
  updatedRows,
} from './catalog-change-rows.js';
import {
  assertClassCodesFree,
  codeFields,
  lockSizesForClasses,
  withCodeConflicts,
} from './catalog-codes.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { assertClassUnused } from './catalog-usage.js';
import { badSize, recordChanged } from './catalog.errors.js';
import { toCatalogClassDTO } from './catalog.mapper.js';
import { loadClass, lockClass, lockCodes, lockModel } from './catalog.queries.js';

/** The classes of a model: one per size. */
@Injectable()
export class CatalogClassesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
  ) {}

  async create(
    me: AuthUser,
    modelId: number,
    { sizeId, marketStatus }: CreateCatalogClassInput,
  ): Promise<CatalogClassDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockCodes(tx);
      const model = await lockModel(tx, modelId);
      const [size] = await lockSizesForClasses(tx, [sizeId]);
      if (!size) throw badSize();
      await assertClassCodesFree(tx, model.code, [size.size]);
      const code = catalogClassCode(model.code, size.size);
      const { id } = await withCodeConflicts(code, () =>
        tx.catalogClass.create({
          data: {
            modelId,
            sizeId,
            ...codeFields(code),
            marketStatus,
            createdById: me.id,
            updatedById: me.id,
          },
        }),
      );
      const cls = await loadClass(tx, id);
      await this.history.recordChange(tx, me.id, `Added class ${code}`, [
        createdRow(classSubject(cls, model.code), classValues(cls)),
      ]);
      return toCatalogClassDTO(cls);
    });
  }

  /** `marketStatus` null = as the model; not sent = no change. */
  async update(
    me: AuthUser,
    id: number,
    { updatedAt, marketStatus }: UpdateCatalogClassInput,
  ): Promise<CatalogClassDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      const cls = await lockClass(tx, id);
      if (cls.updatedAt.getTime() !== Date.parse(updatedAt)) {
        throw recordChanged(cls.updatedBy, cls.updatedAt);
      }
      const [change] = updatedRows(classSubject(cls, cls.model.code), classValues(cls), {
        marketStatus,
      });
      if (!change) return toCatalogClassDTO(cls);
      await tx.catalogClass.update({
        where: { id },
        data: { marketStatus, updatedById: me.id },
      });
      await this.history.recordChange(tx, me.id, `Changed class ${cls.code}`, [change]);
      return toCatalogClassDTO(await loadClass(tx, id));
    });
  }

  /** Retired classes leave the pick lists; they stay readable and can come back. */
  async setRetired(me: AuthUser, id: number, retired: boolean): Promise<CatalogClassDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      const cls = await lockClass(tx, id);
      if ((cls.retiredAt !== null) === retired) return toCatalogClassDTO(cls);
      await tx.catalogClass.update({
        where: { id },
        data: { retiredAt: retired ? new Date() : null, updatedById: me.id },
      });
      const summary = `${retired ? 'Retired' : 'Restored'} class ${cls.code}`;
      await this.history.recordChange(tx, me.id, summary, [
        retiredRow(classSubject(cls, cls.model.code), retired),
      ]);
      return toCatalogClassDTO(await loadClass(tx, id));
    });
  }

  /** Deletes a class that never had a set; its history stays. */
  async remove(me: AuthUser, id: number): Promise<void> {
    await this.prisma.db.$transaction(async (tx) => {
      const cls = await lockClass(tx, id);
      assertClassUnused(cls);
      await this.history.recordChange(tx, me.id, `Deleted class ${cls.code}`, [
        deletedRow(classSubject(cls, cls.model.code), classValues(cls)),
      ]);
      await tx.catalogClass.delete({ where: { id } });
    });
  }
}
