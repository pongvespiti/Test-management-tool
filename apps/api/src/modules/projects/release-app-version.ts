import { releaseAppVersionError } from '@tmt/shared';
import type { Tx } from '../../prisma/prisma.service.js';
import { badAppVersion, versionRetired } from '../catalog/catalog.errors.js';
import { lockAppVersions } from '../catalog/catalog.queries.js';

/**
 * Checks the app version a release is to test, under the lock that keeps it from being retired or
 * deleted until the save is done. `releaseId` null = a new release; a retired version that the
 * release has already stays. Null as the version takes the link away and needs no check.
 */
export async function assertReleaseAppVersion(
  tx: Tx,
  next: number | null,
  releaseId: number | null,
): Promise<void> {
  await lockAppVersions(tx);
  if (next === null) return;
  const linked =
    releaseId === null
      ? null
      : await tx.release.findUnique({ where: { id: releaseId }, select: { appVersionId: true } });
  const version = await tx.appVersion.findUnique({
    where: { id: next },
    select: { name: true, retiredAt: true },
  });
  const error = releaseAppVersionError(
    next,
    linked?.appVersionId ?? null,
    version && { retired: version.retiredAt !== null },
  );
  // Without the version the rule can only say that it does not exist.
  if (error) throw version ? versionRetired(version.name) : badAppVersion();
}
