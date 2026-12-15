/**
 * Read helpers for test case lists (filters and section-tree order in SQL), DTO assembly across
 * suites and the run history of a library case. Shared with the execution and imports modules.
 */
import { Prisma, type Suite, type TestCase } from '@tmt/database';
import {
  displayId,
  type CasePriority,
  type CaseFacetsDTO,
  type CaseSearchResultDTO,
  type CaseSort,
  type CaseStatus,
  type CaseType,
  type SortDirection,
  type TestCaseDTO,
} from '@tmt/shared';
import { escapeLike } from '../../common/http/pagination.js';
import { loadUserRefs } from '../../common/users/user-refs.js';
import type { Db } from '../../prisma/prisma.service.js';
import { caseUserIds, toCaseDTO } from './library.mapper.js';
import { loadSharedStepLookup } from './library.queries.js';
import { loadSectionTree, type SectionTree } from './section-tree.js';

export interface CaseFilter {
  /** Keep cases of these sections (already checked against the suite's tree). */
  sectionIds?: number[];
  /** Only cases outside any section. */
  unsectioned?: boolean;
  caseType?: CaseType[];
  status?: CaseStatus[];
  priority?: CasePriority[];
  /** Cases of these owners. */
  ownerIds?: number[];
  /** One tag, compared case-insensitively. */
  tag?: string;
  /** Free text searched in every text column, tags, steps and custom values (LIKE-escaped). */
  q?: string;
}

/** WHERE clause (alias `tc`) for the live cases of a suite that match the list filters. */
export function caseFilterSql(suiteId: number, f: CaseFilter = {}): Prisma.Sql {
  const conds: Prisma.Sql[] = [Prisma.sql`tc.suite_id = ${suiteId}`, Prisma.sql`NOT tc.is_deleted`];
  if (f.sectionIds) {
    conds.push(
      f.sectionIds.length > 0
        ? Prisma.sql`tc.section_id IN (${Prisma.join(f.sectionIds)})`
        : Prisma.sql`FALSE`,
    );
  }
  if (f.unsectioned) conds.push(Prisma.sql`tc.section_id IS NULL`);
  if (f.caseType && f.caseType.length > 0) {
    conds.push(Prisma.sql`tc.case_type::text IN (${Prisma.join(f.caseType)})`);
  }
  if (f.status && f.status.length > 0) {
    conds.push(Prisma.sql`tc.status::text IN (${Prisma.join(f.status)})`);
  }
  if (f.ownerIds && f.ownerIds.length > 0) {
    conds.push(Prisma.sql`tc.owner_id IN (${Prisma.join(f.ownerIds)})`);
  }
  if (f.priority && f.priority.length > 0) {
    conds.push(Prisma.sql`tc.priority::text IN (${Prisma.join(f.priority)})`);
  }
  if (f.tag) {
    conds.push(
      Prisma.sql`EXISTS (SELECT 1 FROM unnest(tc.tags) AS t(tag) WHERE lower(t.tag) = lower(${f.tag}))`,
    );
  }
  if (f.q) conds.push(caseTextSql(f.q));
  return Prisma.join(conds, ' AND ');
}

/** Free-text predicate (alias `tc`): every text column, tags, steps and custom values. */
export function caseTextSql(q: string): Prisma.Sql {
  const p = `%${escapeLike(q)}%`;
  return Prisma.sql`(tc.title ILIKE ${p} OR tc.code ILIKE ${p}
      OR tc.precondition ILIKE ${p} OR tc.procedure ILIKE ${p} OR tc.expected ILIKE ${p}
      OR tc.remark ILIKE ${p} OR tc.refs ILIKE ${p} OR array_to_string(tc.tags, ' ') ILIKE ${p}
      OR tc.steps::text ILIKE ${p} OR tc.custom::text ILIKE ${p})`;
}

interface CaseSearchRow {
  id: number;
  seq: number;
  code: string | null;
  title: string;
  status: CaseStatus;
  priority: CasePriority;
  suite_id: number;
  suite_name: string;
  prefix: string;
}

/**
 * Project-wide search over the live cases of every active (not archived) suite. Cases whose title
 * or code matches come first (`IS TRUE`: a NULL code must not sort ahead), then suite order and
 * case number.
 */
export async function searchProjectCases(
  db: Db,
  projectId: number,
  q: string,
  limit: number,
): Promise<CaseSearchResultDTO> {
  const scope = Prisma.sql`s.project_id = ${projectId} AND NOT s.is_archived
    AND NOT tc.is_deleted AND ${caseTextSql(q)}`;
  const from = Prisma.sql`FROM test_cases tc JOIN suites s ON s.id = tc.suite_id`;
  const head = `%${escapeLike(q)}%`;
  const [count] = await db.$queryRaw<{ total: number }[]>(
    Prisma.sql`SELECT count(*)::int AS total ${from} WHERE ${scope}`,
  );
  const total = count?.total ?? 0;
  if (total === 0) return { items: [], total };
  const rows = await db.$queryRaw<CaseSearchRow[]>(
    Prisma.sql`SELECT tc.id, tc.seq, tc.code, tc.title, tc.status::text AS status,
        tc.priority::text AS priority, s.id AS suite_id, s.name AS suite_name, s.prefix
      ${from} WHERE ${scope}
      ORDER BY ((tc.title ILIKE ${head} OR tc.code ILIKE ${head}) IS TRUE) DESC,
        s.sort_order, s.id, tc.seq
      LIMIT ${limit}`,
  );
  return {
    total,
    items: rows.map((r) => ({
      id: r.id,
      displayId: displayId(r.prefix, r.seq),
      code: r.code,
      title: r.title,
      status: r.status,
      priority: r.priority,
      suiteId: r.suite_id,
      suiteName: r.suite_name,
    })),
  };
}

/** Number of cases matching a {@link caseFilterSql} clause. */
export async function countCases(db: Db, where: Prisma.Sql): Promise<number> {
  const [row] = await db.$queryRaw<{ total: number }[]>(
    Prisma.sql`SELECT count(*)::int AS total FROM test_cases tc WHERE ${where}`,
  );
  return row?.total ?? 0;
}

type CaseFacetField = keyof CaseFacetsDTO;

/** Filters a menu leaves out when it counts its own values. */
export const CASE_FACET_LEFT_OUT: Record<CaseFacetField, readonly (keyof CaseFilter)[]> = {
  status: ['status'],
  priority: ['priority'],
  type: ['caseType'],
  owner: ['ownerIds'],
  tag: ['tag'],
};

/** What each menu groups by (alias `tc`); the tag menu counts every tag of a case once. */
const FACET_SQL: Record<CaseFacetField, { from: Prisma.Sql; key: Prisma.Sql }> = {
  status: { from: Prisma.sql`test_cases tc`, key: Prisma.sql`tc.status::text` },
  priority: { from: Prisma.sql`test_cases tc`, key: Prisma.sql`tc.priority::text` },
  type: { from: Prisma.sql`test_cases tc`, key: Prisma.sql`tc.case_type::text` },
  owner: { from: Prisma.sql`test_cases tc`, key: Prisma.sql`tc.owner_id::text` },
  tag: {
    from: Prisma.sql`test_cases tc, LATERAL (SELECT DISTINCT lower(t) AS tag FROM unnest(tc.tags) AS t) tg`,
    key: Prisma.sql`tg.tag`,
  },
};

/**
 * Value counts of the list filter menus: each menu counts the live cases that match every OTHER
 * filter (`filterOf` gives the filter without that menu's own keys), so ticking a value never
 * hides its siblings.
 */
export async function caseFacets(
  db: Db,
  suiteId: number,
  filterOf: (leftOut: readonly (keyof CaseFilter)[]) => CaseFilter,
): Promise<CaseFacetsDTO> {
  const out = {} as CaseFacetsDTO;
  for (const field of Object.keys(FACET_SQL) as CaseFacetField[]) {
    const { from, key } = FACET_SQL[field];
    const where = caseFilterSql(suiteId, filterOf(CASE_FACET_LEFT_OUT[field]));
    const rows = await db.$queryRaw<{ key: string | null; n: number }[]>(
      Prisma.sql`SELECT ${key} AS key, count(*)::int AS n FROM ${from} WHERE ${where} GROUP BY 1`,
    );
    out[field] = Object.fromEntries(rows.flatMap((r) => (r.key === null ? [] : [[r.key, r.n]])));
  }
  return out;
}

/** A column order of the case list (see `CASE_SORTS`). */
export interface CaseOrder {
  by: CaseSort;
  dir: SortDirection;
}

/** ORDER BY of a column sort; ties fall back to the case number, empty owners last. */
export function caseOrderSql(order: CaseOrder): Prisma.Sql {
  const dir = order.dir === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;
  switch (order.by) {
    case 'id':
      return Prisma.sql`tc.seq ${dir}`;
    case 'title':
      return Prisma.sql`lower(tc.title) ${dir}, tc.seq`;
    case 'owner':
      return Prisma.sql`(SELECT lower(u.display_name) FROM users u WHERE u.id = tc.owner_id) ${dir} NULLS LAST, tc.seq`;
    case 'updated':
      return Prisma.sql`tc.updated_at ${dir}, tc.seq`;
  }
}

/**
 * Cases matching a {@link caseFilterSql} clause, by default in library order: section tree order
 * (unsectioned first), then sort order and case number; or by a column when `order` is given.
 * One page, or every case when `page` is omitted.
 */
export async function orderedCases(
  db: Db,
  where: Prisma.Sql,
  tree: SectionTree,
  page?: { skip: number; take: number },
  order?: CaseOrder,
): Promise<TestCase[]> {
  const limit = page ? Prisma.sql`LIMIT ${page.take} OFFSET ${page.skip}` : Prisma.empty;
  const orderBy = order
    ? caseOrderSql(order)
    : Prisma.sql`array_position(string_to_array(${tree.ordered.join(',')}, ',')::int[], tc.section_id)
        NULLS FIRST, tc.sort_order, tc.seq`;
  const ids = await db.$queryRaw<{ id: number }[]>(
    Prisma.sql`SELECT tc.id FROM test_cases tc WHERE ${where}
      ORDER BY ${orderBy}
      ${limit}`,
  );
  if (ids.length === 0) return [];
  const rows = await db.testCase.findMany({ where: { id: { in: ids.map((r) => r.id) } } });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap(({ id }) => byId.get(id) ?? []);
}

/** TestCaseDTOs of cases of one suite (prefix and section tree known). */
export async function suiteCaseDTOs(
  db: Db,
  rows: readonly TestCase[],
  suite: Pick<Suite, 'prefix'>,
  tree: SectionTree,
): Promise<TestCaseDTO[]> {
  const users = await loadUserRefs(db, rows.flatMap(caseUserIds));
  const shared = await loadSharedStepLookup(db, rows);
  return rows.map((r) => toCaseDTO(r, suite.prefix, tree, users, shared));
}

/** TestCaseDTOs of cases of any suites of a project (prefixes and trees loaded per suite). */
export async function toCaseDTOs(db: Db, rows: readonly TestCase[]): Promise<TestCaseDTO[]> {
  if (rows.length === 0) return [];
  const suiteIds = [...new Set(rows.map((r) => r.suiteId))];
  const suites = await db.suite.findMany({
    where: { id: { in: suiteIds } },
    select: { id: true, prefix: true },
  });
  const prefixes = new Map(suites.map((s) => [s.id, s.prefix]));
  const trees = new Map<number, SectionTree>();
  for (const id of suiteIds) trees.set(id, await loadSectionTree(db, id));
  const users = await loadUserRefs(db, rows.flatMap(caseUserIds));
  const shared = await loadSharedStepLookup(db, rows);
  return rows.map((r) =>
    toCaseDTO(r, prefixes.get(r.suiteId) ?? '', trees.get(r.suiteId)!, users, shared),
  );
}

/** Results of one library case in runs (newest first) — owned by the execution queries. */
export { caseRunHistory } from '../execution/execution.queries.js';
