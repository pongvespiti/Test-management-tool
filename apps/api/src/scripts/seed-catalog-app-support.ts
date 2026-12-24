/**
 * Demo app versions and the app support of the demo models, with their history. Every change goes
 * through the rules of @tmt/shared, so the demo cannot hold what the API would refuse.
 */
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@tmt/database';
import {
  appSupportChange,
  appSupportHistoryValues,
  appSupportVersionError,
  appVersionForReleaseName,
  appVersionHistoryChanges,
  appVersionHistoryValues,
  appVersionSortKey,
  catalogCodeKey,
  type AppSupportState,
  type AppVersionValues,
  type CatalogHistoryValues,
} from '@tmt/shared';
import { parseDateOnly } from '../common/users/user-refs.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { DEMO_RELEASES } from './demo-data.js';
import {
  DEMO_APP_SUPPORTS,
  DEMO_APP_VERSIONS,
  DEMO_VERSIONS_ENTERED_DAYS,
  type DemoAppSupportChange,
  type DemoAppVersion,
} from './demo-catalog.js';

type Tx = Prisma.TransactionClient;

interface SeededVersion {
  id: number;
  demo: DemoAppVersion;
}

/** The moment `days` from now, and its calendar date (UTC; demo dates need no time zone care). */
const momentAt = (days: number) => new Date(Date.now() + days * 86_400_000);
const dayAt = (days: number) => momentAt(days).toISOString().slice(0, 10);

const json = (values: CatalogHistoryValues | null) =>
  values === null ? undefined : (values as Prisma.InputJsonValue);

/** One version with the history of how it got its values: entered, target moved, released. */
async function seedVersion(tx: Tx, demo: DemoAppVersion, userId: number): Promise<SeededVersion> {
  const { name, targetDays, releasedDays, movedTarget } = demo;
  let values: AppVersionValues = {
    name,
    targetOn: dayAt(movedTarget?.fromDays ?? targetDays),
    releasedOn: null,
    note: null,
  };
  const entered = appVersionHistoryValues(values);
  const changes = [
    ...(movedTarget
      ? [
          {
            days: movedTarget.changedDays,
            next: { targetOn: dayAt(targetDays) },
            reason: movedTarget.reason,
          },
        ]
      : []),
    ...(releasedDays === null
      ? []
      : [{ days: releasedDays, next: { releasedOn: dayAt(releasedDays) }, reason: undefined }]),
  ];
  const { id } = await tx.appVersion.create({
    data: {
      name,
      sortKey: appVersionSortKey(name),
      targetOn: parseDateOnly(dayAt(targetDays))!,
      releasedOn: releasedDays === null ? null : parseDateOnly(dayAt(releasedDays)),
      createdById: userId,
      updatedById: userId,
    },
  });
  const row = { entityType: 'app_version' as const, entityId: id, userId };
  await tx.catalogChange.create({
    data: {
      ...row,
      operationId: randomUUID(),
      action: 'created',
      after: json(entered),
      at: momentAt(DEMO_VERSIONS_ENTERED_DAYS),
    },
  });
  for (const { days, next, reason } of changes) {
    const operationId = randomUUID();
    for (const change of appVersionHistoryChanges(values, next)) {
      await tx.catalogChange.create({
        data: {
          ...row,
          operationId,
          action: 'updated',
          before: json(change.before),
          after: json(change.after),
          reason,
          at: momentAt(days),
        },
      });
    }
    values = { ...values, ...next };
  }
  return { id, demo };
}

/** What a change of the demo gives, as the rules take it. */
function targetOf(
  change: DemoAppSupportChange,
  versions: ReadonlyMap<string, SeededVersion>,
): { state: AppSupportState; version: SeededVersion | null } {
  const version = change.version === undefined ? null : versions.get(change.version)!;
  return { state: { status: change.status, versionId: version?.id ?? null }, version };
}

/** The app support of one model, change by change, and the record the last one leaves. */
async function seedSupport(
  tx: Tx,
  { code, changes }: (typeof DEMO_APP_SUPPORTS)[number],
  versions: ReadonlyMap<string, SeededVersion>,
  userId: number,
): Promise<void> {
  const model = await tx.catalogModel.findUniqueOrThrow({
    where: { codeKey: catalogCodeKey(code) },
  });
  let before: AppSupportState = null;
  let stored: CatalogHistoryValues | null = null;
  for (const change of changes) {
    const { state, version } = targetOf(change, versions);
    const { action, needsReason } = appSupportChange(before, state);
    const releasedDays = version?.demo.releasedDays ?? null;
    const released = releasedDays !== null && releasedDays <= change.days;
    const refused = appSupportVersionError(
      before,
      state,
      version && { releasedOn: released ? dayAt(releasedDays) : null, retired: false },
    );
    if (!action || refused || (needsReason && !change.reason)) {
      throw new Error(`Demo app support of ${code} breaks a rule: ${refused ?? 'no reason'}`);
    }
    const after: CatalogHistoryValues | null = appSupportHistoryValues({
      status: change.status,
      version: version && { id: version.id, name: version.demo.name },
    });
    await tx.catalogChange.create({
      data: {
        operationId: randomUUID(),
        modelId: model.id,
        modelCode: model.code,
        entityType: 'app_support',
        entityId: model.id,
        action,
        before: json(stored),
        after: json(after),
        reason: change.reason,
        userId,
        at: momentAt(change.days),
      },
    });
    before = state;
    stored = after;
  }
  if (!before) return;
  const { status, versionId } = before;
  await tx.catalogAppSupport.create({
    data: {
      modelId: model.id,
      status,
      sinceVersionId: status === 'supported' ? versionId : null,
      plannedVersionId: status === 'planned' ? versionId : null,
      createdById: userId,
      updatedById: userId,
    },
  });
}

/** Demo versions and app support; call it when the demo models are there. */
export async function seedAppSupport(tx: Tx, userId: number): Promise<void> {
  const versions = new Map<string, SeededVersion>();
  for (const demo of DEMO_APP_VERSIONS) {
    versions.set(demo.name, await seedVersion(tx, demo, userId));
  }
  for (const support of DEMO_APP_SUPPORTS) await seedSupport(tx, support, versions, userId);
}

/**
 * The first demo release tests the app version of its name, when the catalog has it. The next one
 * stays unlinked, so that the proposal of the release form can be seen.
 */
export async function linkDemoRelease(prisma: PrismaService, projectId: number): Promise<void> {
  const { name } = DEMO_RELEASES[0]!;
  const versions = await prisma.db.appVersion.findMany({ where: { retiredAt: null } });
  const version = appVersionForReleaseName(name, versions);
  if (!version) return;
  await prisma.db.release.updateMany({
    where: { projectId, name, appVersionId: null },
    data: { appVersionId: version.id },
  });
}
