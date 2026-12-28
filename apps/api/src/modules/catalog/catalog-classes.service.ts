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
import { CatalogReaderService } from './catalog-reader.service.js';
import { clearReference, forgetWorkbookIds } from './catalog-reference.js';
import { assertClassUnused } from './catalog-usage.js';
import { badSize, classRetired, recordChanged } from './catalog.errors.js';
import { toCatalogClassDTO } from './catalog.mapper.js';
import { loadClass, lockClass, lockCodes, lockModel } from './catalog.queries.js';

/** The classes of a model: one per size. */
@Injectable()
export class CatalogClassesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
    private readonly readers: CatalogReaderService,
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
      return toCatalogClassDTO(cls, await this.readers.of(tx, me));
    });
  }

  /**
   * `marketStatus` null = as the model; not sent = no change. A change of the reference class also
   * forgets the workbook IDs of the model, so that the next file is compared anew.
   */
  async update(
    me: AuthUser,
    id: number,
    { updatedAt, ...next }: UpdateCatalogClassInput,
  ): Promise<CatalogClassDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      const cls = await lockClass(tx, id);
      if (cls.updatedAt.getTime() !== Date.parse(updatedAt)) {
        throw recordChanged(cls.updatedBy, cls.updatedAt);
      }
      const { isReference } = cls;
      const [first, ...others] = updatedRows(
        classSubject(cls, cls.model.code),
        { ...classValues(cls), isReference },
        next,
      );
      if (!first) return toCatalogClassDTO(cls, await this.readers.of(tx, me));
      if (next.isReference !== undefined && next.isReference !== isReference) {
        if (next.isReference && (cls.retiredAt !== null || cls.model.retiredAt !== null)) {
          throw classRetired(cls.code);
        }
        if (next.isReference) others.push(...(await clearReference(tx, me.id, cls.modelId)));
        await forgetWorkbookIds(tx, me.id, cls.modelId);
      }
      await tx.catalogClass.update({ where: { id }, data: { ...next, updatedById: me.id } });
      await this.history.recordChange(tx, me.id, `Changed class ${cls.code}`, [first, ...others]);
      return toCatalogClassDTO(await loadClass(tx, id), await this.readers.of(tx, me));
    });
  }

  /** Retired classes leave the pick lists; they stay readable and can come back. */
  async setRetired(me: AuthUser, id: number, retired: boolean): Promise<CatalogClassDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      const cls = await lockClass(tx, id);
      if ((cls.retiredAt !== null) === retired)
        return toCatalogClassDTO(cls, await this.readers.of(tx, me));
      await tx.catalogClass.update({
        where: { id },
        data: { retiredAt: retired ? new Date() : null, updatedById: me.id },
      });
      const summary = `${retired ? 'Retired' : 'Restored'} class ${cls.code}`;
      await this.history.recordChange(tx, me.id, summary, [
        retiredRow(classSubject(cls, cls.model.code), retired),
      ]);
      return toCatalogClassDTO(await loadClass(tx, id), await this.readers.of(tx, me));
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
      if (cls.isReference) await forgetWorkbookIds(tx, me.id, cls.modelId);
      await tx.catalogClass.delete({ where: { id } });
    });
  }
}
