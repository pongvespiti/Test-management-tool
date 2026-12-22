import { inUse } from './catalog.errors.js';
import type { ClassRow, ModelDetailRow, SizeRow } from './catalog.queries.js';

/*
 * The one place that says what is in use and so can only be retired. Call it with a row read under
 * its lock, before the history of a delete is written.
 */

export function assertSizeUnused({ size, _count }: SizeRow): void {
  if (_count.classes > 0) {
    throw inUse(`Size ${size} is used by ${_count.classes} model(s)`, _count.classes);
  }
}

/** A class is in use once a set was recorded for it, also when that was long ago. */
export function assertClassUnused({ code, periods }: Pick<ClassRow, 'code' | 'periods'>): void {
  if (periods.length > 0) throw inUse(`Class ${code} has SW/EEPROM IDs recorded`, periods.length);
}

/** A model goes together with its classes, retired ones too, so each of them must be unused. */
export function assertModelUnused({ code, classes }: ModelDetailRow): void {
  const count = classes.filter((c) => c.periods.length > 0).length;
  if (count > 0) {
    throw inUse(`Model ${code} has ${count} class(es) with SW/EEPROM IDs recorded`, count);
  }
}
