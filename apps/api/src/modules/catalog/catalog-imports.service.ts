import { Injectable } from '@nestjs/common';
import type { Prisma } from '@tmt/database';
import {
  catalogImportFingerprint,
  compareCatalogImport,
  type CatalogImportConfirmInput,
  type CatalogImportDecisions,
  type CatalogImportDetailDTO,
  type CatalogImportDTO,
  type CatalogImportPreviewDTO,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService, type Tx } from '../../prisma/prisma.service.js';
import { LONG_TX } from '../library/library.errors.js';
import type { MultipartFile } from '../storage/upload.service.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { readCatalogImportFile } from './catalog-import-file.js';
import { toCatalogImportDetailDTO, toCatalogImportDTO } from './catalog-import.mapper.js';
import {
  loadCatalogImportState,
  loadCatalogRevision,
  loadImport,
  loadImports,
  loadLastCatalogChange,
} from './catalog-import.queries.js';
import { catalogImportDiff } from './catalog-import-result.js';
import { writeCatalogImport } from './catalog-import-write.js';
import { importChanged, importDecisions } from './catalog.errors.js';
import { lockCatalog } from './catalog.queries.js';

const json = (value: object) => value as unknown as Prisma.InputJsonValue;

/** The Excel import of AC models with their IDs and declared spec. */
@Injectable()
export class CatalogImportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
  ) {}

  /** What the file would do with the decisions so far; writes nothing. */
  async preview(
    file: MultipartFile | undefined,
    decisions: CatalogImportDecisions,
  ): Promise<CatalogImportPreviewDTO> {
    const { fileName, sha256, workbook } = await readCatalogImportFile(file);
    // One picture of the catalog, which is also the one the fingerprint stands for.
    const { state, revision } = await this.prisma.db.$transaction(
      async (tx) => ({
        revision: await loadCatalogRevision(tx),
        state: await loadCatalogImportState(tx),
      }),
      { ...LONG_TX, isolationLevel: 'RepeatableRead' },
    );
    const { writes: _, ...found } = compareCatalogImport(workbook, state, decisions);
    const fingerprint = catalogImportFingerprint(sha256, revision);
    return { fileName, sheet: workbook.sheet, fingerprint, ...found };
  }

  /**
   * Imports the file with the decisions, all or nothing. The comparison is made again here: only
   * the answers come from the browser, never what is written.
   */
  async confirm(
    me: AuthUser,
    file: MultipartFile | undefined,
    { fingerprint, decisions }: CatalogImportConfirmInput,
  ): Promise<CatalogImportDetailDTO> {
    const { fileName, sha256, workbook } = await readCatalogImportFile(file);
    return this.prisma.db.$transaction(async (tx) => {
      await lockCatalog(tx);
      await assertUnchanged(tx, fingerprint, sha256);
      const state = await loadCatalogImportState(tx);
      const comparison = compareCatalogImport(workbook, state, decisions);
      const { problems, writes, stats } = comparison;
      if (problems.length > 0) throw importDecisions({ problems });

      const { id } = await tx.catalogImport.create({
        data: {
          fileName,
          sha256,
          sheet: workbook.sheet,
          stats: json(stats),
          decisions: json(decisions),
          diff: {},
          createdById: me.id,
          // Not the default of the column: that is the start of the transaction, before it waited.
          createdAt: new Date(),
        },
      });
      const written = await writeCatalogImport(tx, { userId: me.id, importId: id }, state, writes);
      await this.history.recordImport(tx, me.id, { id, fileName }, written.rows);
      await tx.catalogImport.update({
        where: { id },
        data: {
          functionIds: written.functionIds,
          diff: json(catalogImportDiff(comparison, written.added)),
        },
      });
      return toCatalogImportDetailDTO(await loadImport(tx, id));
    }, LONG_TX);
  }

  /** Confirmed imports, newest first. */
  async list(): Promise<CatalogImportDTO[]> {
    return (await loadImports(this.prisma.db)).map(toCatalogImportDTO);
  }

  async get(id: number): Promise<CatalogImportDetailDTO> {
    return toCatalogImportDetailDTO(await loadImport(this.prisma.db, id));
  }
}

/** 409 unless this is the file and the catalog of the preview; call it under `lockCatalog`. */
async function assertUnchanged(tx: Tx, fingerprint: string, sha256: string): Promise<void> {
  if (fingerprint === catalogImportFingerprint(sha256, await loadCatalogRevision(tx))) return;
  // Another file is nobody's change of the catalog.
  const last = fingerprint.startsWith(`${sha256}:`) ? await loadLastCatalogChange(tx) : null;
  throw importChanged(last?.user ?? null, last?.at ?? new Date());
}
