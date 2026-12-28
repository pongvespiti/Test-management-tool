// The urgency groups: every run stands in exactly one, the first that fits. In the app this is one pure function in packages/shared.
const SOON_DAYS = 7;
const ORDER = ['overdue', 'noTester', 'soon', 'toJudge', 'later', 'closed'];
const FAR = '9999';
module.exports = (D) => {
  const soonEnd = new Date(Date.parse(D.TODAY) + SOON_DAYS * 864e5).toISOString().slice(0, 10);
  const groupOf = (r) => {
    if (r.planDone || (r.state === 'done' && r.judgement)) return 'closed';
    if (r.overdue) return 'overdue';
    if (r.noTester) return 'noTester';
    if (r.state === 'done') return 'toJudge';
    return r.due && r.due <= soonEnd ? 'soon' : 'later';
  };
  const byDue = (a, b) => (a.due ?? FAR).localeCompare(b.due ?? FAR) || a.id - b.id;
  const byLast = (a, b) => (b.lastResult ?? '').localeCompare(a.lastResult ?? '') || a.id - b.id;
  const SORT = {
    toJudge: (a, b) => b.counts.ng - a.counts.ng || byDue(a, b),
    closed: byLast,
  };
  const groups = (runs) =>
    ORDER.map((id) => {
      const list = runs.filter((r) => groupOf(r) === id).toSorted(SORT[id] ?? byDue);
      return { id, list, ...D.sum(list) };
    }).filter((g) => g.runs);
  return { groups, groupOf, SOON_DAYS };
};
