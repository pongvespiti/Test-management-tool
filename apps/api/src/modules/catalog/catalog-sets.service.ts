import { Injectable } from '@nestjs/common';
import type {
  CatalogClassDTO,
  CatalogSetDetailDTO,
  CorrectCatalogSetInput,
  RecordCatalogSetInput,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { LONG_TX } from '../library/library.errors.js';
import { namedClasses } from './catalog-change-rows.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { CatalogReaderService } from './catalog-reader.service.js';
import {
  correctClassConfigurations,
  linkWhenUnused,
  setClassConfiguration,
} from './catalog-set-changes.js';
import { setsChanged, withSetConflicts } from './catalog-set-conflicts.js';
import { loadSetDetail } from './catalog-set-detail.js';
import { loadSet } from './catalog-sets.queries.js';
import { classNotFound, classRetired } from './catalog.errors.js';
import { toCatalogClassDTO } from './catalog.mapper.js';
import { loadClass, lockClasses, lockFunctions, lockSets } from './catalog.queries.js';

/** SW/EEPROM sets: which four IDs each class uses, since when, and what used them before. */
@Injectable()
export class CatalogSetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
    private readonly readers: CatalogReaderService,
  ) {}

  async get(me: AuthUser, id: number): Promise<CatalogSetDetailDTO> {
    const db = this.prisma.db;
    return loadSetDetail(db, id, await this.readers.of(db, me));
  }

  /** The first set of a class, or a new one that ends the current one. */
  async record(
    me: AuthUser,
    classId: number,
    { currentPeriodId, ...next }: RecordCatalogSetInput,
  ): Promise<CatalogClassDTO> {
    return withSetConflicts(() =>
      this.prisma.db.$transaction(async (tx) => {
        await lockSets(tx);
        // A record that was corrected away loses its change points, which name functions.
        await lockFunctions(tx);
        const [cls] = await lockClasses(tx, [classId]);
        if (!cls) throw classNotFound();
        if (cls.retiredAt !== null || cls.model.retiredAt !== null) throw classRetired(cls.code);
        const current = cls.periods.find((p) => p.validTo === null);
        if ((current?.id ?? null) !== currentPeriodId) throw await setsChanged(tx, cls);
        const rows = await setClassConfiguration(tx, me.id, cls, next);
        const summary = `Recorded SW/EEPROM IDs of class ${cls.code}`;
        await this.history.recordChange(tx, me.id, summary, rows);
        return toCatalogClassDTO(await loadClass(tx, classId), await this.readers.of(tx, me));
      }, LONG_TX),
    );
  }

  /** Puts a wrong ID or start right for the chosen classes, retired ones too; returns the right set. */
  async correct(
    me: AuthUser,
    id: number,
    { classIds, ...correction }: CorrectCatalogSetInput,
  ): Promise<CatalogSetDetailDTO> {
    return withSetConflicts(() =>
      this.prisma.db.$transaction(async (tx) => {
        await lockSets(tx);
        // A new right set gets copies of the change points, which name functions.
        await lockFunctions(tx);
        const wrong = await loadSet(tx, id);
        const classes = await lockClasses(tx, classIds);
        const goneId = classIds.find((classId) => !classes.some((c) => c.id === classId));
        if (goneId !== undefined) {
          throw await setsChanged(tx, { id: goneId, updatedBy: null, updatedAt: wrong.updatedAt });
        }
        const { right, rows } = await correctClassConfigurations(
          tx,
          me.id,
          classes,
          wrong,
          correction,
        );
        await linkWhenUnused(tx, me.id, wrong.id, right.id);
        const [first, ...others] = rows;
        const changed = classes.filter((c) => rows.some((r) => r.classId === c.id));
        const what = namedClasses(changed.map((c) => c.code));
        await this.history.recordChange(tx, me.id, `Corrected SW/EEPROM IDs of ${what}`, [
          first!,
          ...others,
        ]);
        return loadSetDetail(tx, right.id, await this.readers.of(tx, me));
      }, LONG_TX),
    );
  }
}
