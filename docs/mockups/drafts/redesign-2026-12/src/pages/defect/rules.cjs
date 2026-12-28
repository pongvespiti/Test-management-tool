// Whose turn it is and what the one main button does, per state and role. The server owns this rule in the app.
const PATH = [
  'new',
  'open',
  'assigned',
  'in_progress',
  'resolved',
  'ready_for_verification',
  'closed',
];
/** turn: whose move it is; act: the main button; others: the steps in the menu. */
const STEP = {
  new: { turn: 'lead', act: 'doAssign', others: ['doConfirm', 'doReject'] },
  open: { turn: 'lead', act: 'doAssign', others: ['doReject'] },
  assigned: { turn: 'assignee', act: 'doStart', others: ['doResolve', 'doGiveBack', 'doReject'] },
  in_progress: { turn: 'assignee', act: 'doResolve', others: ['doBack'] },
  resolved: { turn: 'assignee', act: 'doSend', others: ['doReopen'] },
  ready_for_verification: { turn: 'reporter', act: null, others: ['doReopen'] },
  closed: { turn: null, act: null, others: ['doReopen'] },
  rejected: { turn: 'reporter', act: 'doReopen', others: [] },
  reopened: { turn: 'assignee', act: 'doStart', others: ['doResolve'] },
};
const turnOf = (d) => {
  const { turn } = STEP[d.status];
  return turn === 'lead' ? 'lead' : turn ? d[turn] : null;
};
/** Step of the path a state sits on; a reopened defect stands before "in progress" again. */
const indexOf = (s) => (s === 'reopened' ? 3 : PATH.indexOf(s));
const WEIGHT = ['critical', 'major', 'minor', 'trivial'];
/** What waits for a developer: failed again first, then what one press finishes, then the rest. */
/** Severity first, then the longest open. */
const bySeverity = (a, b) =>
  WEIGHT.indexOf(a.severity) - WEIGHT.indexOf(b.severity) || b.age - a.age;
const ORDER = ['reopened', 'resolved', 'in_progress', 'assigned'];
const waitsFor = (list, id) =>
  ORDER.flatMap((s) => list.filter((d) => d.status === s && d.assignee === id).sort(bySeverity));
module.exports = { PATH, STEP, turnOf, indexOf, waitsFor, ORDER, bySeverity };
