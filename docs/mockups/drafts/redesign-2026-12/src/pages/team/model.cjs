// Numbers of the Team page, also after a hand-out. The shared data is never changed: a hand-out works on copies of the runs.
const D = require('../../data.cjs');
const R = D.rules;

/** Work that counts as load: untested cases of runs that can still change hands (not done, plan not completed). */
const open = (runs) => runs.filter(R.canChangeHands);
const leftOf = (runs) => open(runs).reduce((n, r) => n + r.counts.untested, 0);
const minutesOf = (runs) => open(runs).reduce((n, r) => n + r.remaining, 0);

/** All runs after `ids` went to `to` (null = nobody). */
const after = (ids, to) =>
  D.runs.map((r) => {
    if (!ids.includes(r.id)) return r;
    const next = { ...r, tester: to };
    return { ...next, noTester: R.needsTester(next) };
  });

const REL = ['1.1.8', '1.1.7', null];
const load = (person, runs, scope) => {
  const mine = runs.filter(
    (r) => r.tester === (person?.id ?? null) && D.DEFAULT_SCOPE.includes(r.release),
  );
  const shown = mine.filter((r) => scope.includes(r.release));
  return {
    person,
    list: shown,
    ...D.sum(shown),
    openRuns: open(shown).length,
    left: leftOf(shown),
    minutes: minutesOf(shown),
    // Work in every release being tested, also when one release is shown: that decides who can take more.
    leftAll: leftOf(mine),
    openAll: open(mine).length,
    overdueAll: mine.filter((r) => r.overdue).length,
    perRelease: REL.map((rel) => leftOf(mine.filter((r) => r.release === rel))),
    runsPerRelease: REL.map((rel) => mine.filter((r) => r.release === rel).length),
  };
};
const byLeast = (a, b) =>
  a.leftAll - b.leftAll || a.openAll - b.openAll || a.person.name.localeCompare(b.person.name);

const team = ({ scope = D.DEFAULT_SCOPE, runs = D.runs } = {}) => {
  const shown = runs.filter((r) => scope.includes(r.release));
  const people = D.PEOPLE.filter((p) => p.role === 'lead' || p.role === 'tester')
    .map((p) => load(p, runs, scope))
    .sort(byLeast);
  const nobody = load(null, runs, scope);
  return {
    scope,
    runs: shown,
    sum: D.sum(shown),
    tree: D.tree(shown),
    people,
    nobody,
    left: leftOf(shown),
    minutes: minutesOf(shown),
    max: Math.max(1, ...people.map((p) => p.leftAll), nobody.leftAll),
    withoutRuns: D.TOPICS.flatMap((t) => t.subs.map((name, i) => ({ t, name, i }))).filter(
      ({ t, i }) => !shown.some((r) => r.topic === t.id && r.sub === i),
    ).length,
  };
};

module.exports = { team, after, open, leftOf, minutesOf, REL, R };
