import { Injectable } from '@nestjs/common';
import {
  catalogClassCode,
  type CatalogModelDetailDTO,
  type CatalogModelDTO,
  type CreateCatalogModelInput,
  type UpdateCatalogModelInput,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService, type Tx } from '../../prisma/prisma.service.js';
import {
  type CatalogChangeRow,
  classSubject,
  classValues,
  createdRow,
  deletedRow,
  modelSubject,
  modelValues,
  retiredRow,
  updatedRows,
} from './catalog-change-rows.js';
import {
  assertClassCodesFree,
  assertModelCodeFree,
  codeFields,
  lockSizesForClasses,
  withCodeConflicts,
} from './catalog-codes.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { assertModelUnused } from './catalog-usage.js';
import { recordChanged } from './catalog.errors.js';
import { toCatalogModelDetailDTO, toCatalogModelDTO } from './catalog.mapper.js';
import {
  loadModel,
  lockCodes,
  lockModel,
  MODEL_ROW_INCLUDE,
  type ModelDetailRow,
} from './catalog.queries.js';

/** AC models of the catalog, which all projects share. */
@Injectable()
export class CatalogModelsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
  ) {}

  /** All models, retired ones included, in the order of their reference numbers. */
  async list(): Promise<CatalogModelDTO[]> {
    const rows = await this.prisma.db.catalogModel.findMany({
      include: MODEL_ROW_INCLUDE,
      orderBy: { refNo: 'asc' },
    });
    return rows.map(toCatalogModelDTO);
  }

  async get(id: number): Promise<CatalogModelDetailDTO> {
    return toCatalogModelDetailDTO(await loadModel(this.prisma.db, id));
  }

  async create(me: AuthUser, input: CreateCatalogModelInput): Promise<CatalogModelDetailDTO> {
    const { sizeIds, code, ...fields } = input;
    const audit = { createdById: me.id, updatedById: me.id };
    return withCodeConflicts(code, () =>
      this.prisma.db.$transaction(async (tx) => {
        await lockCodes(tx);
        const sizes = await lockSizesForClasses(tx, sizeIds);
        await assertModelCodeFree(tx, code);
        await assertClassCodesFree(
          tx,
          code,
          sizes.map((s) => s.size),
        );
        const { id } = await tx.catalogModel.create({
          data: { ...fields, ...codeFields(code), ...audit },
        });
        await tx.catalogClass.createMany({
          data: sizes.map((s) => ({
            modelId: id,
            sizeId: s.id,
            ...codeFields(catalogClassCode(code, s.size)),
            ...audit,
          })),
        });
        const model = await loadModel(tx, id);
        await this.history.recordChange(tx, me.id, `Added model ${code}`, [
          createdRow(modelSubject(model), modelValues(model)),
          ...model.classes.map((c) => createdRow(classSubject(c, code), classValues(c))),
        ]);
        return toCatalogModelDetailDTO(model);
      }),
    );
  }

  /** Changes the values sent; a new code renames the classes too, retired ones included. */
  async update(
    me: AuthUser,
    id: number,
    { updatedAt, ...next }: UpdateCatalogModelInput,
  ): Promise<CatalogModelDetailDTO> {
    return withCodeConflicts(next.code ?? '', () =>
      this.prisma.db.$transaction(async (tx) => {
        if (next.code !== undefined) await lockCodes(tx);
        const model = await lockModel(tx, id);
        if (model.updatedAt.getTime() !== Date.parse(updatedAt)) {
          throw recordChanged(model.updatedBy, model.updatedAt);
        }
        const code = next.code ?? model.code;
        const [first, ...others] = updatedRows(
          modelSubject({ id, code }),
          modelValues(model),
          next,
        );
        if (!first) return toCatalogModelDetailDTO(model);
        await tx.catalogModel.update({
          where: { id },
          data: { ...next, updatedById: me.id, ...(await this.newCode(tx, model, code)) },
        });
        const classRows = code === model.code ? [] : await renameClasses(tx, me.id, model, code);
        const summary =
          code === model.code ? `Changed model ${code}` : `Renamed model ${model.code} to ${code}`;
        await this.history.recordChange(tx, me.id, summary, [first, ...others, ...classRows]);
        return toCatalogModelDetailDTO(await loadModel(tx, id));
      }),
    );
  }

  /** Retired models leave the pick lists; they stay readable and can come back. */
  async setRetired(me: AuthUser, id: number, retired: boolean): Promise<CatalogModelDetailDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      const model = await lockModel(tx, id);
      if ((model.retiredAt !== null) === retired) return toCatalogModelDetailDTO(model);
      await tx.catalogModel.update({
        where: { id },
        data: { retiredAt: retired ? new Date() : null, updatedById: me.id },
      });
      const summary = `${retired ? 'Retired' : 'Restored'} model ${model.code}`;
      await this.history.recordChange(tx, me.id, summary, [
        retiredRow(modelSubject(model), retired),
      ]);
      return toCatalogModelDetailDTO(await loadModel(tx, id));
    });
  }

  /** Deletes a model with its classes when none had a set; their history stays. */
  async remove(me: AuthUser, id: number): Promise<void> {
    await this.prisma.db.$transaction(async (tx) => {
      const model = await lockModel(tx, id);
      assertModelUnused(model);
      await this.history.recordChange(tx, me.id, `Deleted model ${model.code}`, [
        deletedRow(modelSubject(model), modelValues(model)),
        ...model.classes.map((c) => deletedRow(classSubject(c, model.code), classValues(c))),
      ]);
      await tx.catalogClass.deleteMany({ where: { modelId: id } });
      await tx.catalogModel.delete({ where: { id } });
    });
  }

  /** `code` and `codeKey` of a rename, when neither the model nor its classes meet another one. */
  private async newCode(tx: Tx, model: ModelDetailRow, code: string) {
    if (code === model.code) return {};
    await assertModelCodeFree(tx, code, model.id);
    await assertClassCodesFree(
      tx,
      code,
      model.classes.map((c) => c.size.size),
      model.id,
    );
    return codeFields(code);
  }
}

/** Gives every class of `model` the code that follows from `code`; returns the history rows. */
async function renameClasses(
  tx: Tx,
  userId: number,
  model: ModelDetailRow,
  code: string,
): Promise<CatalogChangeRow[]> {
  // A new code may still belong to a sister class (ACU**X to ACU1**X with 25 and 125), so all
  // keys first step aside. `~` is in no code.
  await tx.$executeRaw`
    UPDATE catalog_classes SET code_key = '~' || id WHERE model_id = ${model.id}`;
  const rows: CatalogChangeRow[] = [];
  for (const cls of model.classes) {
    const classCode = catalogClassCode(code, cls.size.size);
    await tx.catalogClass.update({
      where: { id: cls.id },
      data: { ...codeFields(classCode), updatedById: userId },
    });
    rows.push(...updatedRows(classSubject(cls, code), classValues(cls), { code: classCode }));
  }
  return rows;
}
