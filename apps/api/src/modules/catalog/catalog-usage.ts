import { appVersionInUseDetails } from '@tmt/shared';
import { versionModels, versionServerModels } from './app-version.mapper.js';
import type { VersionRow } from './app-version.queries.js';
import type { FunctionRow } from './catalog-function.queries.js';
import type { ServerFeatureRow } from './catalog-server.queries.js';
import { inUse, versionInUse } from './catalog.errors.js';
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

/** What uses a class, also when that was long ago: its sets, requests of any status, and runs. */
export const classUses = ({ periods, _count }: Pick<ClassRow, 'periods' | '_count'>): number =>
  periods.length + _count.proposals + _count.runs;

const inRuns = (runs: number): string => (runs > 0 ? ` and is used in ${runs} run(s)` : '');

export function assertClassUnused(cls: Pick<ClassRow, 'code' | 'periods' | '_count'>): void {
  const { code, periods } = cls;
  const { runs } = cls._count;
  if (periods.length > 0)
    throw inUse(`Class ${code} has SW/EEPROM IDs recorded${inRuns(runs)}`, periods.length, runs);
  const uses = classUses(cls);
  if (uses > 0) throw inUse(`Class ${code} is used by ${uses} request(s) or run(s)`, uses, runs);
}

/** A model goes together with its classes, retired ones too, so each of them must be unused. */
export function assertModelUnused({ code, classes }: ModelDetailRow): void {
  const withSets = classes.filter((c) => c.periods.length > 0).length;
  const count = classes.filter((c) => classUses(c) > 0).length;
  if (count === 0) return;
  // The number of `CatalogModelDetailDTO.runCount`, so that the refusal and the page say the same.
  const runs = classes.reduce((sum, c) => sum + c._count.runs, 0);
  const why = withSets === count ? 'with SW/EEPROM IDs recorded' : 'in use';
  throw inUse(`Model ${code} has ${count} class(es) ${why}${inRuns(runs)}`, count, runs);
}

/**
 * A function with a known spec value, one that a workbook header stands for, or one that a change
 * point names, also a withdrawn one.
 */
export function assertFunctionUnused({ name, specs, changePoints, _count }: FunctionRow): void {
  if (specs.length > 0) {
    throw inUse(`Function ${name} has a spec in ${specs.length} model(s)`, specs.length);
  }
  if (_count.headers > 0) {
    throw inUse(`Function ${name} is used by the Excel import`, _count.headers);
  }
  if (changePoints.length > 0) {
    const count = changePoints.length;
    throw inUse(`Function ${name} is named by ${count} change point(s)`, count);
  }
}

/** A server feature with a value of any class, also of a retired model or class. */
export function assertServerFeatureUnused({ name, values }: ServerFeatureRow): void {
  const count = new Set(values.map((v) => v.class.model.id)).size;
  if (count > 0) throw inUse(`Server feature ${name} has a value in ${count} model(s)`, count);
}

/**
 * An app version that a model, retired ones too, is supported since or planned for, that a server
 * value starts in, or that a release tests.
 */
export function assertVersionUnused(v: VersionRow): void {
  const models = versionModels([...v.sinceSupports, ...v.plannedSupports]);
  const details = appVersionInUseDetails(models, v._count.releases, versionServerModels(v));
  if (details) throw versionInUse(v.name, details);
}
