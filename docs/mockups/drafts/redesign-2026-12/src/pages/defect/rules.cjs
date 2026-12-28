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
/** Severity first, then the longest open. */
const bySeverity = (a, b) =>
  WEIGHT.indexOf(a.severity) - WEIGHT.indexOf(b.severity) || b.age - a.age;
/** Groups of "Waiting for me" per role. A critical defect stands above all of them, whatever has to be done with it. */
const GROUPS = {
  developer: ['reopened', 'resolved', 'in_progress', 'assigned'],
  tester: ['ready_for_verification', 'rejected'],
  lead: ['new', 'open'],
};
const TURN_OF = { developer: 'assignee', tester: 'reporter' };
/** [{ s, list }] in the order of the page; `s` is "critical" or the state of the group. */
const waiting = (list, person) => {
  const states = GROUPS[person.role] ?? [];
  const mine = list
    .filter((d) => states.includes(d.status))
    .filter((d) => person.role === 'lead' || d[TURN_OF[person.role]] === person.id)
    .sort(bySeverity);
  const urgent = mine.filter((d) => d.severity === 'critical');
  const rest = mine.filter((d) => d.severity !== 'critical');
  return [
    { s: 'critical', list: urgent },
    ...states.map((s) => ({ s, list: rest.filter((d) => d.status === s) })),
  ].filter((g) => g.list.length);
};
const waitsFor = (list, person) => waiting(list, person).flatMap((g) => g.list);
module.exports = { PATH, STEP, turnOf, indexOf, waiting, waitsFor, bySeverity };
