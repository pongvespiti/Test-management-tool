// The rules of the real app, copied by hand (source named at each one), and the one new rule of 2026-12-28.
const STATUSES = ['ok', 'ok_cond', 'ng', 'blocked', 'nt', 'na', 'untested']; // RESULT_BAR_ORDER, apps/web/src/lib/status.ts
const DEFECT_STATES = [
  'new',
  'open',
  'assigned',
  'in_progress',
  'resolved',
  'ready_for_verification',
  'closed',
  'reopened',
  'rejected',
];
const OPEN_STATES = DEFECT_STATES.filter((s) => s !== 'closed' && s !== 'rejected'); // enums.ts OPEN_DEFECT_STATUSES
const SEVERITIES = ['critical', 'major', 'minor', 'trivial'];
// enums.ts DEFECT_TRANSITIONS
const TRANSITIONS = {
  new: ['open', 'assigned', 'rejected'],
  open: ['assigned', 'in_progress', 'resolved', 'rejected'],
  assigned: ['in_progress', 'resolved', 'open', 'rejected'],
  in_progress: ['resolved', 'assigned', 'open'],
  resolved: ['ready_for_verification', 'reopened'],
  ready_for_verification: ['closed', 'reopened'],
  closed: ['reopened'],
  reopened: ['assigned', 'in_progress', 'resolved'],
  rejected: ['reopened'],
};
// enums.ts DEFECT_QUICK_VIEWS
const DEFECT_VIEWS = {
  open: ['new', 'open', 'assigned', 'reopened'],
  in_progress: ['in_progress'],
  verify: ['resolved', 'ready_for_verification'],
  closed: ['closed', 'rejected'],
};
const GATE = { openCritical: 0, openMajor: 2, executedPct: 95, passRatePct: 95 }; // logic/release-gate.ts defaults

const empty = () => Object.fromEntries(STATUSES.map((s) => [s, 0]));
const add = (a, b) => Object.fromEntries(STATUSES.map((s) => [s, a[s] + b[s]]));
const total = (c) => STATUSES.reduce((n, s) => n + c[s], 0);
const executed = (c) => total(c) - c.untested;
// logic/metrics.ts passRateOf
const passRate = (c) => {
  const passed = c.ok + c.ok_cond;
  const denom = passed + c.ng + c.blocked;
  return denom === 0 ? null : passed / denom;
};
// logic/metrics.ts suggestJudgement
const suggestJudgement = (c) => {
  if (total(c) === 0) return null;
  if (c.ng > 0) return 'not_pass';
  if (c.untested > 0 || c.blocked > 0) return null;
  if (c.ok_cond > 0) return 'pass_with_condition';
  return c.ok === 0 ? null : 'pass';
};
const runState = (c) =>
  executed(c) === 0 ? 'not_started' : c.untested === 0 ? 'done' : 'in_progress';
/** Owner, 2026-12-28: one rule on every page. A run of a completed plan is never overdue. */
const isOverdue = (run, today) =>
  !!run.due && run.due < today && run.state !== 'done' && !run.planDone;
// logic/run-handout.ts
const canChangeHands = (run) => !run.planDone && run.state !== 'done';
const needsTester = (run) => run.tester === null && canChangeHands(run);
// logic/release-gate.ts evaluateReleaseGate: whole percent, rounded down
const wholePct = (x) => (x === null ? null : Math.floor(x * 100 + 1e-9));
const evaluateGate = (facts, gate = GATE) => {
  const actual = {
    openCritical: facts.openCritical,
    openMajor: facts.openMajor,
    executedPct: wholePct(facts.executed),
    passRatePct: wholePct(facts.passRate),
  };
  const criteria = Object.keys(gate).map((key) => {
    const kind = key.startsWith('open') ? 'max' : 'min';
    const a = actual[key];
    const passed = kind === 'max' ? a <= gate[key] : a !== null && a >= gate[key];
    return { key, kind, threshold: gate[key], actual: a, passed };
  });
  const met = criteria.filter((c) => c.passed).length;
  return { criteria, met, ready: met === criteria.length };
};
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

module.exports = {
  STATUSES,
  DEFECT_STATES,
  OPEN_STATES,
  SEVERITIES,
  TRANSITIONS,
  DEFECT_VIEWS,
  GATE,
  empty,
  add,
  total,
  executed,
  passRate,
  suggestJudgement,
  runState,
  isOverdue,
  canChangeHands,
  needsTester,
  evaluateGate,
  wholePct,
  daysBetween,
};
