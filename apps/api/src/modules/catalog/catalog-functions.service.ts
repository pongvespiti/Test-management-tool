import { Injectable } from '@nestjs/common';
import {
  catalogFunctionKey,
  moveCatalogFunction,
  placeCatalogFunction,
  type CatalogFunctionDTO,
  type CreateCatalogFunctionInput,
  type UpdateCatalogFunctionInput,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService, type Tx } from '../../prisma/prisma.service.js';
import {
  createdRow,
  deletedRow,
  functionSubject,
  functionValues,
  retiredRow,
  updatedRows,
} from './catalog-change-rows.js';
import { toCatalogFunctionDTO } from './catalog-function.mapper.js';
import { findFunction, loadFunctions, type FunctionRow } from './catalog-function.queries.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { assertFunctionUnused } from './catalog-usage.js';
import { functionNameTaken, functionNotFound, recordChanged } from './catalog.errors.js';
import { lockFunctions } from './catalog.queries.js';

/** The unit functions that models are specified against. */
@Injectable()
export class CatalogFunctionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
  ) {}

  /** All of them, retired ones included. */
  async list(): Promise<CatalogFunctionDTO[]> {
    return (await loadFunctions(this.prisma.db)).map(toCatalogFunctionDTO);
  }

  /** A new function goes to the end of its group, a new group to the end. */
  async create(me: AuthUser, input: CreateCatalogFunctionInput): Promise<CatalogFunctionDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockFunctions(tx);
      const all = await loadFunctions(tx);
      const place = placeCatalogFunction(all, input.groupName);
      const nameKey = catalogFunctionKey(place.groupName, input.name);
      assertNameFree(all, nameKey);
      const values = { name: input.name, nameTh: input.nameTh };
      const { id } = await tx.catalogFunction.create({
        data: { ...place, ...values, nameKey, createdById: me.id, updatedById: me.id },
      });
      await this.history.recordChange(tx, me.id, `Added function ${input.name}`, [
        createdRow(functionSubject({ id }), functionValues({ ...place, ...values })),
      ]);
      return this.read(tx, id);
    });
  }

  /** Names, and one step up or down inside the group; a step that cannot be made changes nothing. */
  async update(
    me: AuthUser,
    id: number,
    { updatedAt, move, ...names }: UpdateCatalogFunctionInput,
  ): Promise<CatalogFunctionDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockFunctions(tx);
      const all = await loadFunctions(tx);
      const fn = all.find((f) => f.id === id);
      if (!fn) throw functionNotFound();
      if (fn.updatedAt.getTime() !== Date.parse(updatedAt)) {
        throw recordChanged(fn.updatedBy, fn.updatedAt);
      }
      const rows = updatedRows(functionSubject(fn), functionValues(fn), names);
      const nameKey = catalogFunctionKey(fn.groupName, names.name ?? fn.name);
      assertNameFree(all, nameKey, id);
      const data = rows.length > 0 ? { ...names, nameKey } : {};
      const moves = move ? moveCatalogFunction(all, id, move) : [];
      if (moves.length > 0) rows.push(...movedRow(all, fn, moves));
      const [first, ...others] = rows;
      if (!first) return toCatalogFunctionDTO(fn);

      const sortOrder = moves.find((m) => m.id === id)?.sortOrder;
      await tx.catalogFunction.update({
        where: { id },
        data: { ...data, sortOrder, updatedById: me.id },
      });
      for (const other of moves.filter((m) => m.id !== id)) {
        await tx.catalogFunction.update({
          where: { id: other.id },
          data: { sortOrder: other.sortOrder, updatedById: me.id },
        });
      }
      const summary = `Changed function ${names.name ?? fn.name}`;
      await this.history.recordChange(tx, me.id, summary, [first, ...others]);
      return this.read(tx, id);
    });
  }

  /** A retired function leaves every page and pick list; its values come back with Restore. */
  async setRetired(me: AuthUser, id: number, retired: boolean): Promise<CatalogFunctionDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockFunctions(tx);
      const fn = await this.load(tx, id);
      if ((fn.retiredAt !== null) === retired) return toCatalogFunctionDTO(fn);
      await tx.catalogFunction.update({
        where: { id },
        data: { retiredAt: retired ? new Date() : null, updatedById: me.id },
      });
      const summary = `${retired ? 'Retired' : 'Restored'} function ${fn.name}`;
      await this.history.recordChange(tx, me.id, summary, [
        retiredRow(functionSubject(fn), retired),
      ]);
      return this.read(tx, id);
    });
  }

  /** Deletes a function that nothing uses; its history stays. */
  async remove(me: AuthUser, id: number): Promise<void> {
    await this.prisma.db.$transaction(async (tx) => {
      await lockFunctions(tx);
      const fn = await this.load(tx, id);
      assertFunctionUnused(fn);
      await this.history.recordChange(tx, me.id, `Deleted function ${fn.name}`, [
        deletedRow(functionSubject(fn), functionValues(fn)),
      ]);
      // Only "not known" values are left, which say the same as no value.
      await tx.catalogSpec.deleteMany({ where: { functionId: id } });
      await tx.catalogFunction.delete({ where: { id } });
    });
  }

  private async load(tx: Tx, id: number): Promise<FunctionRow> {
    const fn = await findFunction(tx, id);
    if (!fn) throw functionNotFound();
    return fn;
  }

  private async read(tx: Tx, id: number): Promise<CatalogFunctionDTO> {
    return toCatalogFunctionDTO(await this.load(tx, id));
  }
}

function assertNameFree(all: readonly FunctionRow[], nameKey: string, ownId?: number): void {
  const taken = all.find((f) => f.nameKey === nameKey && f.id !== ownId);
  if (taken) {
    const { id, groupName, name, retiredAt } = taken;
    throw functionNameTaken({ functionId: id, groupName, name, retired: retiredAt !== null });
  }
}

/**
 * The history of a move: the places in the group, counted from 1, before and after. `moves` holds
 * the functions whose number changes; a number that stays is the new place already.
 */
function movedRow(
  all: readonly FunctionRow[],
  fn: FunctionRow,
  moves: readonly { id: number; sortOrder: number }[],
) {
  const before = all.filter((f) => f.groupName === fn.groupName).indexOf(fn) + 1;
  const after = moves.find((m) => m.id === fn.id)?.sortOrder ?? fn.sortOrder;
  return updatedRows(functionSubject(fn), { sortOrder: before }, { sortOrder: after });
}
