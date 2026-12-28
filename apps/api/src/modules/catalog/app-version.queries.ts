import type { Prisma } from '@tmt/database';
import type { Db } from '../../prisma/prisma.service.js';
import { versionNotFound } from './catalog.errors.js';

export const USER = { select: { id: true, username: true, displayName: true } } as const;

/** What a model has of the app support: the record with the version it names. */
export const APP_SUPPORT_INCLUDE = {
  sinceVersion: true,
  plannedVersion: true,
} satisfies Prisma.CatalogAppSupportInclude;

/** The models of the app supports that name a version, retired ones included, by reference. */
const MODELS_OF_VERSION = {
  select: { model: { select: { id: true, code: true, retiredAt: true } } },
  orderBy: { model: { refNo: 'asc' } },
} as const;

/** The models of the server values that start in a version, one row per class. */
const SERVER_MODELS_OF_VERSION = {
  distinct: ['classId'],
  select: { class: { select: { model: { select: { id: true, code: true, retiredAt: true } } } } },
  orderBy: [{ class: { model: { refNo: 'asc' } } }, { classId: 'asc' }],
} satisfies Prisma.AppVersion$serverStartsArgs;

/** A version with all that uses it. */
export const VERSION_INCLUDE = {
  updatedBy: USER,
  sinceSupports: MODELS_OF_VERSION,
  plannedSupports: MODELS_OF_VERSION,
  serverStarts: SERVER_MODELS_OF_VERSION,
  _count: { select: { releases: true } },
} satisfies Prisma.AppVersionInclude;

export type AppSupportRow = Prisma.CatalogAppSupportGetPayload<{
  include: typeof APP_SUPPORT_INCLUDE;
}>;
export type VersionRow = Prisma.AppVersionGetPayload<{ include: typeof VERSION_INCLUDE }>;

export async function loadVersion(db: Db, id: number): Promise<VersionRow> {
  const version = await db.appVersion.findUnique({ where: { id }, include: VERSION_INCLUDE });
  if (!version) throw versionNotFound();
  return version;
}
