/** Change points of an SW/EEPROM set: what has to be tested again, and when a list can be saved. */
import type {
  CatalogChangePointCounts,
  CatalogHistoryPoint,
  CatalogHistoryValues,
  CatalogSetDTO,
  CatalogTouchedFunction,
} from '../../dto';
import { CATALOG_LIMITS } from '../../constants';
import type { CatalogChangeDecision, CatalogControlPath } from '../../enums';
import { catalogIdsOf } from './ids';
import { hasSavableCharacters } from './text';

/** A change point as it is typed; `decision` null = not chosen yet. */
export interface CatalogChangePointDraft {
  text: string;
  decision: CatalogChangeDecision | null;
  reason: string;
  functions: readonly CatalogTouchedFunction[];
}

export interface CatalogChangePointEffect {
  /** Points by decision. */
  counts: CatalogChangePointCounts;
  /** Ids of the functions to test again, each once, in the order the points name them. */
  testAgain: Record<CatalogControlPath, number[]>;
}

/**
 * What the points ask for. A function that one point wants tested again is tested again, whatever
 * another one says. A point without a decision does not count. Leave withdrawn points out.
 */
export function changePointEffect(
  points: readonly Pick<CatalogChangePointDraft, 'decision' | 'functions'>[],
): CatalogChangePointEffect {
  const counts: CatalogChangePointCounts = { test_again: 0, no_new_test: 0 };
  const testAgain = { app: new Set<number>(), remote: new Set<number>() };
  for (const { decision, functions } of points) {
    if (decision === null) continue;
    counts[decision] += 1;
    if (decision !== 'test_again') continue;
    for (const { functionId, controlPaths } of functions) {
      for (const path of controlPaths) testAgain[path].add(functionId);
    }
  }
  return { counts, testAgain: { app: [...testAgain.app], remote: [...testAgain.remote] } };
}

/** What a point still needs. `functions`: Test again without one. `paths`: one has no path. */
export type CatalogChangePointProblem = 'text' | 'functions' | 'paths' | 'reason' | 'decision';

/** What is wrong with the list as a whole: "Nothing changed" and points exclude each other. */
export type CatalogChangePointListProblem = 'nothing_chosen' | 'both_chosen' | 'too_many';

const isSavable = (value: string, max: number): boolean => {
  const { length } = value.trim();
  return length > 0 && length <= max && hasSavableCharacters(value);
};

export function catalogChangePointProblems({
  text,
  decision,
  reason,
  functions,
}: CatalogChangePointDraft): CatalogChangePointProblem[] {
  const problems: CatalogChangePointProblem[] = [];
  if (!isSavable(text, CATALOG_LIMITS.maxChangePointText)) problems.push('text');
  if (decision === 'test_again' && functions.length === 0) problems.push('functions');
  if (functions.some((f) => f.controlPaths.length === 0)) problems.push('paths');
  if (!isSavable(reason, CATALOG_LIMITS.maxReason)) problems.push('reason');
  if (decision === null) problems.push('decision');
  return problems;
}

export function catalogChangePointListProblem(
  pointCount: number,
  nothingChanged: boolean,
): CatalogChangePointListProblem | null {
  if (pointCount > CATALOG_LIMITS.maxChangePoints) return 'too_many';
  if (pointCount === 0) return nothingChanged ? null : 'nothing_chosen';
  return nothingChanged ? 'both_chosen' : null;
}

export interface CatalogChangePointsCheck {
  ok: boolean;
  list: CatalogChangePointListProblem | null;
  /** Of each point, in the same order; empty = nothing is missing. */
  points: CatalogChangePointProblem[][];
}

/** The rules of Change to Final and Edit change points; the request schemas use the same ones. */
export function checkCatalogChangePoints(
  points: readonly CatalogChangePointDraft[],
  nothingChanged: boolean,
): CatalogChangePointsCheck {
  const list = catalogChangePointListProblem(points.length, nothingChanged);
  const problems = points.map(catalogChangePointProblems);
  return { ok: list === null && problems.every((p) => p.length === 0), list, points: problems };
}

/**
 * One side of a `finalised`, `points_changed` or `reopened` history row. `points` = those that are
 * not withdrawn, in order; empty = "Nothing changed in the unit", null = the set has no review.
 */
export function catalogReviewValues(
  set: Omit<CatalogSetDTO, 'id'>,
  points: readonly CatalogHistoryPoint[] | null,
): CatalogHistoryValues {
  return {
    ...catalogIdsOf(set),
    label: set.label,
    ...(points && { points: points.map(toHistoryPoint) }),
  };
}

const toHistoryPoint = ({
  text,
  decision,
  reason,
  functions,
}: CatalogHistoryPoint): CatalogHistoryPoint => ({
  text,
  decision,
  reason,
  functions: functions.map(({ functionId, name, controlPaths }) => ({
    functionId,
    name,
    controlPaths: [...controlPaths],
  })),
});
