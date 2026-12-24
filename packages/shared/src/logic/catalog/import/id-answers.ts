/** The answers about IDs: which class becomes the reference class, and which set it gets. */
import type { CatalogIds } from '../../../dto';
import type {
  CatalogImportProblemDTO,
  CatalogImportSetValues,
  CatalogImportWarningDTO,
} from '../../../dto-catalog-import';
import type { CatalogSetLabel } from '../../../enums';
import type { CatalogImportDecisions } from '../../../schemas/catalog-import';
import { catalogIdsKey, catalogIdsOf } from '../ids';
import { catalogStartRange, recordCatalogPeriod } from '../periods';
import {
  blankIdWarnings,
  classCodeOf,
  type CatalogClassIdEffect,
  type CatalogIdCase,
  type CatalogLabelOf,
} from './id-options';
import type { CatalogClassCodes } from './models';
import type { CatalogSetIndex } from './set-index';
import type { CatalogImportModelWrite, CatalogImportSetWrite, CatalogImportState } from './types';
import { CATALOG_WORKBOOK_ID_PLACES } from './workbook';

type Answer = CatalogImportDecisions['ids'][number];
type ClassAnswer = Exclude<Answer, { action: 'leave_out' }>;
type Problem = Omit<CatalogImportProblemDTO, 'list' | 'key'>;

/** A set to record or to correct, before the labels of all models are settled. */
export interface CatalogPlannedSet {
  action: 'fill' | 'new_set' | 'correct';
  classId: number | null;
  size: number;
  classCode: string;
  before: CatalogImportSetValues | null;
  ids: CatalogIds;
  validFrom: string | null;
  /** The label the person chose. */
  chosen: CatalogSetLabel | null;
  /** The wrong set of a correction; its label goes to the right set when that is new. */
  wrong: { id: number; label: CatalogSetLabel; reason: string } | null;
}

export interface CatalogIdPlan {
  problem: Problem | null;
  warnings: CatalogImportWarningDTO[];
  /** What to remember as the last file; empty = nothing. */
  workbookIds: CatalogImportModelWrite['workbookIds'];
  /** The new reference class; null = as it is. */
  reference: (NonNullable<CatalogImportModelWrite['reference']> & { classCode: string }) | null;
  set: CatalogPlannedSet | null;
}

const NOTHING: CatalogIdPlan = {
  problem: null,
  warnings: [],
  workbookIds: {},
  reference: null,
  set: null,
};
const refused = (problem: Problem): CatalogIdPlan => ({ ...NOTHING, problem });

/** `sizes`: the list with the sizes this import adds. */
export interface CatalogIdContext {
  sets: CatalogSetIndex;
  codes: CatalogClassCodes;
  sizes: ReadonlyMap<number, { retired: boolean; added: boolean }>;
  latestDate: string;
}

/** The size list, with every size that an answer adds. */
export function catalogSizesWith(
  sizes: CatalogImportState['sizes'],
  answers: readonly Answer[],
): CatalogIdContext['sizes'] {
  const all = new Map(sizes.map((s) => [s.size, { retired: s.retired, added: false }]));
  for (const a of answers) {
    if (a.action === 'leave_out' || a.size === undefined || !a.addSize) continue;
    if (!all.has(a.size)) all.set(a.size, { retired: false, added: true });
  }
  return all;
}

export function planCatalogIds(
  c: CatalogIdCase,
  answer: Answer | undefined,
  context: CatalogIdContext,
): CatalogIdPlan {
  if (!answer && c.required) return refused({ problem: 'missing' });
  const { file } = c.pair;
  if (answer?.action === 'leave_out') {
    // With a reference class that has IDs, "keep" is the word for it.
    const possible = c.reference === null || !c.required;
    return possible ? { ...NOTHING, workbookIds: file.ids } : refused({ problem: 'not_possible' });
  }
  return planForClass(c, answer ?? { code: file.code, action: 'fill', addSize: false }, context);
}

function planForClass(
  c: CatalogIdCase,
  answer: ClassAnswer,
  { sets, codes, sizes, latestDate }: CatalogIdContext,
): CatalogIdPlan {
  const { file, stored, code } = c.pair;
  const size = answer.size ?? c.reference?.size;
  if (size === undefined) return refused({ problem: 'not_possible' });
  const existing = c.classes.find(({ cls }) => cls.size === size);
  const effect = existing?.effect ?? c.newClass;
  const cls = existing?.cls ?? null;
  const classCode = classCodeOf(c.pair, { size });
  const warnings: CatalogImportWarningDTO[] = [];

  if (!cls) {
    // A class of this size that is not among the choices is retired.
    if (stored?.classes.some((x) => x.size === size)) return refused({ problem: 'not_possible' });
    const listed = sizes.get(size);
    if (listed?.retired) return refused({ problem: 'size_retired' });
    if (!listed || listed.added) {
      const adding = listed !== undefined;
      const modelId = stored?.id ?? null;
      warnings.push({ kind: 'size_unknown', modelId, code: file.code, size, adding });
      // Nothing is remembered, so the next file asks again.
      if (!adding) return { ...NOTHING, warnings };
    }
  }
  if (!effect.actions.includes(answer.action)) return refused({ problem: 'not_possible' });
  if (!cls) {
    const taken = codes.give(code, [size]);
    if (taken !== null) return refused({ problem: 'code_taken', code: taken });
  }
  if (answer.action === 'new_set') {
    const existingId = sets.find(effect.newIds)?.id ?? null;
    const next = { configurationId: existingId, validFrom: answer.validFrom };
    const periods = cls!.periods;
    if (!recordCatalogPeriod(periods, next, latestDate).ok) {
      return refused({ problem: 'start', start: catalogStartRange(periods, latestDate) });
    }
  }
  if (cls) warnings.push(...blankIdWarnings(c.pair, cls, effect));

  const moved = c.reference?.size !== size;
  return {
    problem: null,
    warnings,
    // Another class was never compared, so an ID the file does not state is forgotten.
    workbookIds: moved
      ? Object.fromEntries(CATALOG_WORKBOOK_ID_PLACES.map((p) => [p, file.ids[p] ?? null]))
      : file.ids,
    reference: moved ? { classId: cls?.id ?? null, size, classCode } : null,
    set: plannedSet(answer, effect, { classId: cls?.id ?? null, size, classCode }, sets),
  };
}

function plannedSet(
  answer: ClassAnswer,
  { current, newIds, correctIds }: CatalogClassIdEffect,
  cls: Pick<CatalogPlannedSet, 'classId' | 'size' | 'classCode'>,
  sets: CatalogSetIndex,
): CatalogPlannedSet | null {
  if (answer.action === 'keep') return null;
  const old = current && sets.get(current.configurationId);
  const before = old && { ...catalogIdsOf(old), label: old.label };
  const base = { ...cls, action: answer.action, before };
  if (answer.action === 'correct') {
    return {
      ...base,
      ids: correctIds,
      validFrom: current!.validFrom,
      chosen: null,
      wrong: { id: old!.id, label: old!.label, reason: answer.reason },
    };
  }
  return {
    ...base,
    ids: newIds,
    validFrom: answer.action === 'new_set' ? answer.validFrom : null,
    chosen: answer.label ?? null,
    wrong: null,
  };
}

/**
 * One label per set for the whole file. A set that is there has its label; a corrected one that is
 * new, or was itself corrected away, takes the label of the wrong set, Final when that was the
 * label of one of them; else the label that was chosen counts, for all models that make the set. `labels[i]` belongs to
 * `planned[i]`; `refused[i]` = another label was chosen for it.
 */
export function settleCatalogLabels(
  planned: readonly CatalogPlannedSet[],
  labelOf: CatalogLabelOf,
): { labels: CatalogSetLabel[]; refused: boolean[] } {
  const groups = new Map<string, CatalogPlannedSet[]>();
  for (const p of planned) {
    const key = catalogIdsKey(p.ids);
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const settled = new Map<string, CatalogSetLabel>();
  for (const [key, group] of groups) {
    const { label, labelFixed } = labelOf(group[0]!.ids);
    const corrected = group.flatMap((p) => p.wrong?.label ?? []);
    const inherited = corrected.includes('final') ? 'final' : corrected[0];
    const chosen = group.find((p) => p.chosen !== null)?.chosen;
    settled.set(key, labelFixed ? label : (inherited ?? chosen ?? label));
  }
  const labels = planned.map((p) => settled.get(catalogIdsKey(p.ids))!);
  // Nobody chooses the label of a correction.
  return { labels, refused: planned.map((p, i) => p.chosen !== null && p.chosen !== labels[i]) };
}

export function toCatalogSetWrite(
  p: CatalogPlannedSet,
  label: CatalogSetLabel,
): CatalogImportSetWrite {
  const { classId, ids } = p;
  return p.wrong
    ? {
        kind: 'correct',
        classId,
        ids,
        label,
        wrongSetId: p.wrong.id,
        wrongLabel: p.wrong.label,
        reason: p.wrong.reason,
      }
    : { kind: 'record', classId, ids, label, validFrom: p.validFrom };
}
