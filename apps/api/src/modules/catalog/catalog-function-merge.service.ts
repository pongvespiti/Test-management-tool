import { Injectable } from '@nestjs/common';
import {
  catalogMergeLastFile,
  planCatalogMerge,
  type CatalogFunctionDTO,
  type CatalogMergeConflictDTO,
  type CatalogMergePreviewDTO,
  type CatalogMergeSpec,
  type MergeCatalogFunctionInput,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService, type Db, type Tx } from '../../prisma/prisma.service.js';
import { moveFunctionInPoints } from './catalog-change-point-write.js';
import { mergedRow } from './catalog-change-rows.js';
import { toCatalogFunctionDTO } from './catalog-function.mapper.js';
import {
  findFunction,
  loadModelCodes,
  loadSpecs,
  lockModelsWithSpecs,
  type FunctionRow,
} from './catalog-function.queries.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { mergedModelIds, mergedSpecRows } from './catalog-merge-history.js';
import {
  badFunction,
  functionNotFound,
  functionRetired,
  mergeChoices,
  mergeSelf,
} from './catalog.errors.js';
import { lockFunctions } from './catalog.queries.js';

type StoredSpec = CatalogMergeSpec & { id: number };

/** Merging a duplicate function into another one, which keeps its name. */
@Injectable()
export class CatalogFunctionMergeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
  ) {}

  /** What a merge would do; writes nothing. */
  async preview(targetId: number, fromId: number): Promise<CatalogMergePreviewDTO> {
    const db = this.prisma.db;
    const { target, duplicate } = await loadPair(db, targetId, fromId);
    const specs = await loadPairSpecs(db, targetId, fromId);
    const { movedCount, unresolved } = planCatalogMerge(specs.target, specs.duplicate);
    return {
      target: toCatalogFunctionDTO(target),
      duplicate: toCatalogFunctionDTO(duplicate),
      movedCount,
      conflicts: await withModelCodes(db, unresolved),
    };
  }

  /**
   * The values, change points and workbook headers of the duplicate, and its own name, go to the
   * target; then the duplicate is removed. Answers with the target.
   */
  async merge(
    me: AuthUser,
    targetId: number,
    { fromId, choices }: MergeCatalogFunctionInput,
  ): Promise<CatalogFunctionDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockFunctions(tx);
      const { target, duplicate } = await loadPair(tx, targetId, fromId);
      await lockModelsWithSpecs(tx, [targetId, fromId]);
      const specs = await loadPairSpecs(tx, targetId, fromId);
      const lastImport = await loadLastImport(tx);
      const lastFile = catalogMergeLastFile(lastImport?.functionIds ?? [], targetId, fromId);
      const { writes, unresolved } = planCatalogMerge(
        specs.target,
        specs.duplicate,
        choices,
        lastFile,
      );
      if (unresolved.length > 0) {
        throw mergeChoices({ conflicts: await withModelCodes(tx, unresolved) });
      }
      const modelCodes = await loadModelCodes(tx, mergedModelIds(specs.duplicate));
      await this.history.recordChange(
        tx,
        me.id,
        `Merged function ${duplicate.name} into ${target.name}`,
        [
          mergedRow(target, duplicate),
          ...mergedSpecRows(
            { ...target, specs: specs.target },
            { ...duplicate, specs: specs.duplicate },
            writes,
            modelCodes,
          ),
        ],
      );
      await writeSpecs(tx, me.id, targetId, specs.target, writes);
      await tx.catalogSpec.deleteMany({ where: { functionId: fromId } });
      await moveFunctionInPoints(tx, me.id, fromId, targetId);
      await moveHeaders(tx, duplicate, targetId);
      if (lastImport && lastFile === 'duplicate') {
        const functionIds = lastImport.functionIds.map((id) => (id === fromId ? targetId : id));
        await tx.catalogImport.update({ where: { id: lastImport.id }, data: { functionIds } });
      }
      await tx.catalogFunction.delete({ where: { id: fromId } });
      const merged = await findFunction(tx, targetId);
      return toCatalogFunctionDTO(merged!);
    });
  }
}

/** The last import, with the functions its file had a column for. */
const loadLastImport = (db: Db) =>
  db.catalogImport.findFirst({
    orderBy: { id: 'desc' },
    select: { id: true, functionIds: true },
  });

/** The two functions of a merge; only the duplicate may be retired. */
async function loadPair(db: Db, targetId: number, fromId: number) {
  if (targetId === fromId) throw mergeSelf();
  const target = await findFunction(db, targetId);
  if (!target) throw functionNotFound();
  if (target.retiredAt !== null) throw functionRetired(target.name);
  const duplicate = await findFunction(db, fromId);
  if (!duplicate) throw badFunction();
  return { target, duplicate };
}

async function loadPairSpecs(db: Db, targetId: number, fromId: number) {
  const rows = await loadSpecs(db, { functionId: { in: [targetId, fromId] } });
  const of = (functionId: number): StoredSpec[] => rows.filter((r) => r.functionId === functionId);
  return { target: of(targetId), duplicate: of(fromId) };
}

/** Adds the model codes, and orders by code; the plan has app before remote already. */
async function withModelCodes(
  db: Db,
  clashes: ReturnType<typeof planCatalogMerge>['unresolved'],
): Promise<CatalogMergeConflictDTO[]> {
  if (clashes.length === 0) return [];
  const codes = await loadModelCodes(db, [...new Set(clashes.map((c) => c.modelId))]);
  return clashes
    .map((c) => ({ ...c, modelCode: codes.get(c.modelId)! }))
    .toSorted((a, b) => a.modelCode.localeCompare(b.modelCode, 'en'));
}

const cellKey = (c: Pick<CatalogMergeSpec, 'modelId' | 'controlPath'>) =>
  `${c.modelId}:${c.controlPath}`;

/** Gives the target its cells: new ones at once, changed ones together when they become alike. */
async function writeSpecs(
  tx: Tx,
  userId: number,
  functionId: number,
  stored: readonly StoredSpec[],
  writes: readonly CatalogMergeSpec[],
): Promise<void> {
  const ids = new Map(stored.map((s) => [cellKey(s), s.id]));
  const added: CatalogMergeSpec[] = [];
  const changed = new Map<string, { cell: CatalogMergeSpec; ids: number[] }>();
  for (const cell of writes) {
    const id = ids.get(cellKey(cell));
    if (id === undefined) {
      added.push(cell);
      continue;
    }
    const alike = `${cell.value}:${cell.workbookValue}:${cell.source}`;
    const group = changed.get(alike);
    if (group) group.ids.push(id);
    else changed.set(alike, { cell, ids: [id] });
  }
  if (added.length > 0) {
    await tx.catalogSpec.createMany({
      data: added.map(({ modelId, controlPath, value, workbookValue, source }) => ({
        modelId,
        controlPath,
        functionId,
        value,
        workbookValue,
        source,
        createdById: userId,
        updatedById: userId,
      })),
    });
  }
  for (const { cell, ids: same } of changed.values()) {
    const { value, workbookValue, source } = cell;
    await tx.catalogSpec.updateMany({
      where: { id: { in: same } },
      data: { value, workbookValue, source, updatedById: userId },
    });
  }
}

/** The headers of the duplicate, and its own group and name, now stand for the target. */
async function moveHeaders(tx: Tx, duplicate: FunctionRow, targetId: number): Promise<void> {
  await tx.catalogFunctionHeader.updateMany({
    where: { functionId: duplicate.id },
    data: { functionId: targetId },
  });
  // Its name may be a header already, also one that was ignored.
  await tx.catalogFunctionHeader.upsert({
    where: { headerKey: duplicate.nameKey },
    create: { headerKey: duplicate.nameKey, functionId: targetId },
    update: { functionId: targetId },
  });
}
