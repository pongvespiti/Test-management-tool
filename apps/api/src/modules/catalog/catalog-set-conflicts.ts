import type { CatalogConfiguration } from '@tmt/database';
import type { CatalogPeriodPlan, CatalogSetLabel, UserRef } from '@tmt/shared';
import type { AppException } from '../../common/errors/app.exception.js';
import { isConstraintViolation } from '../../common/errors/prisma-errors.js';
import type { Db } from '../../prisma/prisma.service.js';
import { loadLastSetChange, loadSetUsers } from './catalog-sets.queries.js';
import {
  periodOverlap,
  recordChanged,
  sameSet,
  setLabelDiffers,
  startRequired,
} from './catalog.errors.js';

const SET_CONSTRAINTS = [
  'catalog_configurations_ids_key',
  'catalog_class_configurations_current_key',
  'catalog_class_configurations_no_overlap',
  'catalog_class_configurations_days_check',
];

/** A class, or anything else that says who changed it last when its history does not. */
export interface SetOwner {
  id: number;
  updatedBy: UserRef | null;
  updatedAt: Date;
}

/**
 * 409: the sets of the class are no longer what the person saw. `classIds` when it is not known
 * which of several classes changed: the newest change of them all is one the person did not see.
 */
export async function setsChanged(
  db: Db,
  owner: SetOwner,
  classIds: readonly number[] = [owner.id],
): Promise<AppException> {
  const last = await loadLastSetChange(db, classIds);
  return last ? recordChanged(last.user, last.at) : recordChanged(owner.updatedBy, owner.updatedAt);
}

/** The error for a change the shared period rules refuse. */
export async function planRefused(
  db: Db,
  owner: SetOwner,
  plan: Extract<CatalogPeriodPlan, { ok: false }>,
): Promise<AppException> {
  switch (plan.problem) {
    case 'same_set':
      return sameSet();
    case 'start_required':
      return startRequired();
    case 'overlap':
      return periodOverlap(plan);
    case 'not_used':
      return setsChanged(db, owner);
  }
}

/** 409 with the only label possible and the classes that use the set now (null = a new set). */
export async function labelRefused(
  db: Db,
  label: CatalogSetLabel,
  set: Pick<CatalogConfiguration, 'id'> | null,
): Promise<AppException> {
  const users = set ? await loadSetUsers(db, set.id) : { classCodes: [], classCount: 0 };
  return setLabelDiffers({ label, ...users });
}

/**
 * Runs a transaction that changes sets. The checks inside come first; this maps what the database
 * still refuses (a writer that does not take `lockSets`) to the 409 for "someone saved first".
 */
export async function withSetConflicts<T>(change: () => Promise<T>): Promise<T> {
  try {
    return await change();
  } catch (e) {
    if (SET_CONSTRAINTS.some((name) => isConstraintViolation(e, name))) {
      throw recordChanged(null, new Date());
    }
    throw e;
  }
}
