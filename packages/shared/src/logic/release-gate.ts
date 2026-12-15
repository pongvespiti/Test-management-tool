/** Release quality gate: the four criteria a release must meet (project setting, lead edits). */
export interface ReleaseGate {
  /** Most open Critical defects allowed. */
  maxOpenCritical: number;
  /** Most open Major defects allowed. */
  maxOpenMajor: number;
  /** Least share of the run cases that must have a result, in percent. */
  minExecutedPct: number;
  /** Least pass rate, in percent. */
  minPassRatePct: number;
}

/** Criteria used until the lead saves others. */
export const DEFAULT_RELEASE_GATE: ReleaseGate = {
  maxOpenCritical: 0,
  maxOpenMajor: 2,
  minExecutedPct: 95,
  minPassRatePct: 95,
};

/** Highest number a gate count threshold may be. */
export const MAX_RELEASE_GATE_COUNT = 999;

/** The criteria in display order. */
export const RELEASE_GATE_KEYS = [
  'openCritical',
  'openMajor',
  'executedPct',
  'passRatePct',
] as const;
export type ReleaseGateKey = (typeof RELEASE_GATE_KEYS)[number];

/** What the release has now, compared with the gate. */
export interface ReleaseGateFacts {
  openCritical: number;
  openMajor: number;
  /** Executed ÷ total, 0..1. */
  executed: number;
  /** passRateOf, 0..1; null when nothing has a verdict. */
  passRate: number | null;
}

export interface ReleaseGateCriterion {
  key: ReleaseGateKey;
  /** `max` = actual must be at most the threshold; `min` = at least. */
  kind: 'max' | 'min';
  threshold: number;
  /** Count, or a whole percent rounded down; null when there is nothing to measure. */
  actual: number | null;
  passed: boolean;
}

export interface ReleaseGateResult {
  criteria: ReleaseGateCriterion[];
  met: number;
  ready: boolean;
}

/** Whole percent rounded down, so a shown 95% never fails a 95% gate. */
function wholePercent(ratio: number | null): number | null {
  return ratio === null ? null : Math.floor(ratio * 100 + 1e-9);
}

/** Checks each criterion of the gate; the release is ready when all are met. */
export function evaluateReleaseGate(gate: ReleaseGate, facts: ReleaseGateFacts): ReleaseGateResult {
  const executed = wholePercent(facts.executed);
  const passRate = wholePercent(facts.passRate);
  const criteria: ReleaseGateCriterion[] = [
    {
      key: 'openCritical',
      kind: 'max',
      threshold: gate.maxOpenCritical,
      actual: facts.openCritical,
      passed: facts.openCritical <= gate.maxOpenCritical,
    },
    {
      key: 'openMajor',
      kind: 'max',
      threshold: gate.maxOpenMajor,
      actual: facts.openMajor,
      passed: facts.openMajor <= gate.maxOpenMajor,
    },
    {
      key: 'executedPct',
      kind: 'min',
      threshold: gate.minExecutedPct,
      actual: executed,
      passed: executed !== null && executed >= gate.minExecutedPct,
    },
    {
      key: 'passRatePct',
      kind: 'min',
      threshold: gate.minPassRatePct,
      actual: passRate,
      passed: passRate !== null && passRate >= gate.minPassRatePct,
    },
  ];
  const met = criteria.filter((c) => c.passed).length;
  return { criteria, met, ready: met === criteria.length };
}
