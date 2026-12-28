import { Injectable } from '@nestjs/common';
import type { Prisma } from '@tmt/database';
import {
  compareTests,
  type CatalogCompareDTO,
  type CatalogModelRunDTO,
  type ListCatalogModelRunsQuery,
  type Paged,
} from '@tmt/shared';
import { escapeLike, pageWindow, paged } from '../../common/http/pagination.js';
import type { AuthUser } from '../../common/types/auth.js';
import { dateOnly } from '../../common/users/user-refs.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { localDate } from '../reports/report-dates.js';
import { loadEarlierTests } from './catalog-earlier-tests.js';
import {
  toCatalogCompareWaitingDTO,
  toCatalogEarlierTestDTO,
  toCatalogRunRefDTO,
} from './catalog-evidence.mapper.js';
import { type CatalogReader, CatalogReaderService } from './catalog-reader.service.js';
import { RUN_REF_INCLUDE } from './catalog-run-links.js';
import { stateOfUnit, UNIT_STATE_INCLUDE } from './catalog-run-state.js';
import { modelNotFound } from './catalog.errors.js';

const IN_USE = {
  retiredAt: null,
  model: { retiredAt: null },
} satisfies Prisma.CatalogClassWhereInput;

const EVIDENCE_NO = /^e-?(\d{1,9})$/i;

/** What was tested on the units of the catalog: read only. */
@Injectable()
export class CatalogTestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly readers: CatalogReaderService,
  ) {}

  /** Everything Compare SW/EEPROM shows beside the IDs, in one round of queries. */
  async compare(me: AuthUser): Promise<CatalogCompareDTO> {
    const { db } = this.prisma;
    const [reader, classes, tests] = await Promise.all([
      this.readers.of(db, me),
      db.catalogClass.findMany({
        where: IN_USE,
        select: {
          id: true,
          periods: { where: { validTo: null }, select: { configurationId: true } },
          proposals: {
            where: { status: 'waiting' },
            include: { run: { select: { code: true } } },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          },
        },
        orderBy: { id: 'asc' },
      }),
      loadEarlierTests(db, IN_USE, this.readers.timeZone),
    ]);
    return {
      units: classes.map(({ id, periods, proposals }) => {
        const setId = periods[0]?.configurationId ?? null;
        const ofClass = tests.get(id) ?? [];
        const ofSet = ofClass.filter((t) => t.configurationId === setId);
        const previous = ofSet.length === 0 ? ofClass[0] : undefined;
        return {
          classId: id,
          setId,
          tests: ofSet.map((t) => toCatalogEarlierTestDTO(t, reader)),
          previous: previous ? toCatalogEarlierTestDTO(previous, reader) : null,
          waiting: proposals.map(toCatalogCompareWaitingDTO),
        };
      }),
    };
  }

  /** The runs that name a class of the model, newest first like the earlier tests. */
  async runsOfModel(
    me: AuthUser,
    modelId: number,
    query: ListCatalogModelRunsQuery,
  ): Promise<Paged<CatalogModelRunDTO>> {
    const { db } = this.prisma;
    const model = await db.catalogModel.findUnique({
      where: { id: modelId },
      select: { id: true },
    });
    if (!model) throw modelNotFound();
    const reader = await this.readers.of(db, me);
    const { timeZone } = reader;
    const found = await db.runConfiguration.findMany({
      where: runsWhere(modelId, query, reader),
      select: { runId: true, linkedAt: true, run: { select: { testedDate: true } } },
    });
    const { skip, take } = pageWindow(query.page, query.pageSize);
    const ids = found
      .map(({ runId, linkedAt, run }) => ({
        runId,
        testedOn: dateOnly(run.testedDate),
        recordedOn: localDate(linkedAt, timeZone),
      }))
      .sort(compareTests)
      .slice(skip, skip + take)
      .map(({ runId }) => runId);
    const rows = await db.runConfiguration.findMany({
      where: { runId: { in: ids } },
      include: { ...RUN_REF_INCLUDE, ...UNIT_STATE_INCLUDE },
    });
    const byId = new Map(rows.map((row) => [row.runId, row]));
    const items = ids.flatMap((id) => {
      const row = byId.get(id);
      if (!row) return [];
      const { state } = stateOfUnit(row, row.run, timeZone);
      return [{ ...toCatalogRunRefDTO(row, reader), state }];
    });
    return paged(items, found.length, query.page, query.pageSize);
  }
}

/** The search looks only at what the person may see, so a count never tells about the rest. */
function runsWhere(
  modelId: number,
  { q, classId, configurationId }: ListCatalogModelRunsQuery,
  { isAdmin, projectIds }: CatalogReader,
): Prisma.RunConfigurationWhereInput {
  const has = q ? { contains: escapeLike(q), mode: 'insensitive' as const } : null;
  const evidenceOf = q && EVIDENCE_NO.exec(q)?.[1];
  const visible = isAdmin ? {} : { projectId: { in: [...projectIds] } };
  return {
    class: { modelId },
    ...(classId !== undefined && { classId }),
    ...(configurationId !== undefined && { configurationId }),
    ...(has && {
      OR: [
        { classCode: has },
        { run: { code: has } },
        { run: { plan: { docNo: has, ...visible } } },
        ...(evidenceOf ? [{ runId: Number(evidenceOf) }] : []),
      ],
    }),
  };
}
