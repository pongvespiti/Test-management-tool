import { inUse } from './catalog.errors.js';
import type { SizeRow } from './catalog.queries.js';

/**
 * The one place that says what is in use and so can only be retired. Nothing uses a model or a
 * class yet: a model goes together with its own classes. Call it with a row read under its lock.
 */
export function assertSizeUnused({ size, _count }: SizeRow): void {
  if (_count.classes > 0) throw inUse(`Size ${size}`, _count.classes);
}
