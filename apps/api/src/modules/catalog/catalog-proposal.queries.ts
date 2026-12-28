import type { CatalogConfiguration, Prisma } from '@tmt/database';
import type { ListCatalogProposalsQuery } from '@tmt/shared';
import { escapeLike, pageWindow } from '../../common/http/pagination.js';
import type { Db } from '../../prisma/prisma.service.js';
import { EVIDENCE_INCLUDE } from './catalog-evidence.queries.js';
import { OLDEST_TEST_FIRST, RUN_REF_INCLUDE, usedSetOf } from './catalog-run-links.js';
import { proposalNotFound } from './catalog.errors.js';
import type { ClassRow } from './catalog.queries.js';

const USER = { select: { id: true, username: true, displayName: true } } as const;

export const PROPOSAL_INCLUDE = {
  ...EVIDENCE_INCLUDE,
  runs: { include: RUN_REF_INCLUDE, orderBy: OLDEST_TEST_FIRST },
  createdBy: USER,
  decidedBy: USER,
  configuration: true,
  decidedConfiguration: true,
  decidedWrongConfiguration: true,
  class: {
    include: {
      size: { select: { size: true } },
      model: { select: { code: true, refNo: true, retiredAt: true } },
      periods: { where: { validTo: null }, include: { configuration: true } },
    },
  },
} satisfies Prisma.CatalogProposalInclude;

export type ProposalRow = Prisma.CatalogProposalGetPayload<{ include: typeof PROPOSAL_INCLUDE }>;

export async function loadProposal(db: Db, id: number): Promise<ProposalRow> {
  const row = await db.catalogProposal.findUnique({ where: { id }, include: PROPOSAL_INCLUDE });
  if (!row) throw proposalNotFound();
  return row;
}

const WAITING = { status: 'waiting' } satisfies Prisma.CatalogProposalWhereInput;
const DECIDED = { status: { not: 'waiting' } } satisfies Prisma.CatalogProposalWhereInput;

const VIEWS = {
  waiting: { where: WAITING, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
  decided: { where: DECIDED, orderBy: [{ decidedAt: 'desc' }, { id: 'desc' }] },
  all: { where: {}, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] },
} satisfies Record<
  string,
  {
    where: Prisma.CatalogProposalWhereInput;
    orderBy: Prisma.CatalogProposalOrderByWithRelationInput[];
  }
>;

/** The search and the type, which the counts of the views follow too. */
function searched({
  q,
  kind,
}: Pick<ListCatalogProposalsQuery, 'q' | 'kind'>): Prisma.CatalogProposalWhereInput {
  const code = q && { contains: escapeLike(q), mode: 'insensitive' as const };
  return {
    ...(kind && { kind }),
    ...(code && { class: { OR: [{ code }, { model: { code } }] } }),
  };
}

export async function loadProposals(db: Db, userId: number, query: ListCatalogProposalsQuery) {
  const { where: ofView, orderBy } = VIEWS[query.status ?? 'all'];
  const base = searched(query);
  const own = { createdById: userId };
  const where = { ...base, ...ofView, ...(query.mine && own) };
  const count = (more: Prisma.CatalogProposalWhereInput) =>
    db.catalogProposal.count({ where: { ...base, ...more } });
  const [rows, total, waiting, decided, mine] = await Promise.all([
    db.catalogProposal.findMany({
      where,
      include: PROPOSAL_INCLUDE,
      orderBy,
      ...pageWindow(query.page, query.pageSize),
    }),
    db.catalogProposal.count({ where }),
    count(WAITING),
    count(DECIDED),
    count(own),
  ]);
  return { rows, total, counts: { waiting, decided, mine } };
}

export const countWaiting = (db: Db) => db.catalogProposal.count({ where: WAITING });

/**
 * The set a correction would put right now: `requested` while the class uses it, else the one it was
 * corrected to, else the current one.
 */
export async function loadWrongSet(
  db: Db,
  cls: Pick<ClassRow, 'periods' | 'runs'>,
  requested: CatalogConfiguration | null,
): Promise<CatalogConfiguration | null> {
  const seen = new Set<number>();
  let set = requested;
  while (set && !seen.has(set.id)) {
    const { id, correctedToId } = set;
    if (usedSetOf(cls, id)) return set;
    seen.add(id);
    set =
      correctedToId === null
        ? null
        : await db.catalogConfiguration.findUnique({ where: { id: correctedToId } });
  }
  return cls.periods.find((p) => p.validTo === null)?.configuration ?? null;
}
