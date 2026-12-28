// The one made-up data set behind all four pages, and the numbers each page shows.
// A page never types a total: it asks here. `node check.cjs` proves that the pages agree.
const C = require('./data/catalog.cjs');
const R = require('./data/rules.cjs');
const H = require('./data/hero.cjs');
const G = require('./data/generate.cjs');

const personOf = (id) => C.PEOPLE.find((p) => p.id === id) ?? null;
const topicOf = (id) => C.TOPICS.find((t) => t.id === id);
const planOf = (run) => G.plans.find((p) => p.id === run.planId);
const buildOf = (id) => C.BUILDS.find((b) => b.id === id);
const runOf = (id) => G.runs.find((r) => r.id === id);

G.runs.forEach((r) => {
  r.total = R.total(r.counts);
  r.tested = R.executed(r.counts);
  r.overdue = R.isOverdue(r, C.TODAY);
  r.daysLate = r.overdue ? R.daysBetween(r.due, C.TODAY) : 0;
  r.noTester = R.needsTester(r);
  r.passRate = R.passRate(r.counts);
  r.suggested = R.suggestJudgement(r.counts);
  r.remaining = r.counts.untested * r.minutes; // minutes
  r.docNo = planOf(r).docNo;
  r.last7 =
    r.lastResult && R.daysBetween(r.lastResult, C.TODAY) < 7
      ? Math.min(r.tested, Math.ceil(r.tested * (r.state === 'done' ? 1 : 0.6)))
      : 0;
});
G.defects.forEach((d) => {
  d.isOpen = R.OPEN_STATES.includes(d.status);
  d.age = R.daysBetween(d.created, C.TODAY);
  d.next = R.TRANSITIONS[d.status];
});

/** null = "no release". Opening scope of the list and the team page. */
const DEFAULT_SCOPE = [...C.RELEASES.filter((r) => r.state === 'active').map((r) => r.id), null];
const ALL_RELEASES = [...C.RELEASES.map((r) => r.id), null];

const runsIn = (scope = DEFAULT_SCOPE) => G.runs.filter((r) => scope.includes(r.release));
const defectsIn = (scope = DEFAULT_SCOPE) => G.defects.filter((d) => scope.includes(d.release));

/** Every number a group of runs can show: header rows, footers, tiles. */
const sum = (runs) => {
  const counts = runs.reduce((c, r) => R.add(c, r.counts), R.empty());
  const n = (f) => runs.filter(f).length;
  return {
    runs: runs.length,
    counts,
    total: R.total(counts),
    tested: R.executed(counts),
    untested: counts.untested,
    passRate: R.passRate(counts),
    done: n((r) => r.state === 'done'),
    inProgress: n((r) => r.state === 'in_progress'),
    notStarted: n((r) => r.state === 'not_started'),
    unfinished: n((r) => r.state !== 'done'),
    overdue: n((r) => r.overdue),
    noTester: n((r) => r.noTester),
    withNg: n((r) => r.counts.ng > 0),
    remaining: runs.reduce((t, r) => t + r.remaining, 0),
    last7: runs.reduce((t, r) => t + r.last7, 0),
    state: runs.every((r) => r.state === 'not_started')
      ? 'not_started'
      : runs.every((r) => r.state === 'done')
        ? 'done'
        : 'in_progress',
  };
};
const by = (runs, key) => {
  const m = new Map();
  runs.forEach((r) => m.set(key(r), [...(m.get(key(r)) ?? []), r]));
  return m;
};

/** Topic > sub topic > runs, in the order of the test reports; each level with its `sum`. */
const tree = (runs) =>
  C.TOPICS.map((topic) => {
    const mine = runs.filter((r) => r.topic === topic.id);
    return {
      topic,
      list: mine,
      ...sum(mine),
      subs: topic.subs
        .map((name, i) => ({
          name,
          index: i,
          list: mine.filter((r) => r.sub === i),
          ...sum(mine.filter((r) => r.sub === i)),
        }))
        .filter((s) => s.runs),
    };
  }).filter((t) => t.runs);

/** Test runs list: numbers of the quick views and of the release picker. */
const listPage = (scope = DEFAULT_SCOPE, me = 'lead') => {
  const runs = runsIn(scope);
  const s = sum(runs);
  return {
    runs,
    sum: s,
    tree: tree(runs),
    views: {
      all: s.runs,
      mine: runs.filter((r) => r.tester === me).length,
      unfinished: s.unfinished,
      overdue: s.overdue,
      noTester: s.noTester,
      withNg: s.withNg,
    },
  };
};
const releasePicker = () =>
  ALL_RELEASES.map((id) => ({
    id,
    release: C.RELEASES.find((r) => r.id === id) ?? null,
    ...sum(runsIn([id])),
    openDefects: defectsIn([id]).filter((d) => d.isOpen).length,
  }));

/** Team: a row per lead and tester (also with nothing to do) and one for runs nobody has. `perRelease` splits the untested cases. */
const teamPage = (scope = DEFAULT_SCOPE) => {
  const runs = runsIn(scope);
  const row = (person, mine) => ({
    person,
    ...sum(mine),
    openRuns: mine.filter(R.canChangeHands).length,
    perRelease: Object.fromEntries(
      scope.map((rel) => [rel ?? 'none', sum(mine.filter((r) => r.release === rel))]),
    ),
    list: mine,
  });
  const people = C.PEOPLE.filter((p) => p.role === 'lead' || p.role === 'tester').map((p) =>
    row(
      p,
      runs.filter((r) => r.tester === p.id),
    ),
  );
  return {
    runs,
    sum: sum(runs),
    people,
    nobody: row(
      null,
      runs.filter((r) => r.tester === null),
    ),
    tree: tree(runs),
  };
};

const countBy = (list, keys, f) =>
  Object.fromEntries(keys.map((k) => [k, list.filter((d) => f(d) === k).length]));
const defectsPage = (scope = DEFAULT_SCOPE) => {
  const list = defectsIn(scope);
  return {
    list,
    total: list.length,
    open: list.filter((d) => d.isOpen).length,
    byState: countBy(list, R.DEFECT_STATES, (d) => d.status),
    bySeverity: countBy(list, R.SEVERITIES, (d) => d.severity),
    openBySeverity: countBy(
      list.filter((d) => d.isOpen),
      R.SEVERITIES,
      (d) => d.severity,
    ),
    views: Object.fromEntries(
      Object.entries(R.DEFECT_VIEWS).map(([v, st]) => [
        v,
        list.filter((d) => st.includes(d.status)).length,
      ]),
    ),
  };
};

/** Release summary of one release: gate, what blocks it, per build, per topic, sub topic and section. */
const summaryPage = (release) => {
  const runs = runsIn([release]);
  const s = sum(runs);
  const d = defectsPage([release]);
  const gate = R.evaluateGate({
    openCritical: d.openBySeverity.critical,
    openMajor: d.openBySeverity.major,
    executed: s.total ? s.tested / s.total : 0,
    passRate: s.passRate,
  });
  const builds = C.BUILDS.filter((b) => b.release === release).map((b, i, all) => {
    const until = all[i + 1]?.date ?? '9999';
    const mine = d.list.filter((x) => x.foundBuild === b.id);
    return {
      ...b,
      ...sum(runs.filter((r) => r.build === b.id)),
      found: mine.length,
      foundBySeverity: countBy(mine, R.SEVERITIES, (x) => x.severity),
      foundClosed: mine.filter((x) => x.status === 'closed').length,
      // defects of the release still open the day before the next build (today for the newest)
      openAfter: d.list.filter(
        (x) => x.created < until && !(x.closed && x.closed < until) && x.status !== 'rejected',
      ).length,
    };
  });
  const sections = new Map();
  runs.forEach((r) =>
    r.cases.forEach((c) => {
      const name = r.hero ? H.SECTIONS[c.section].name : C.SECTIONS[c.section];
      const key = `${r.topic}|${r.sub}|${name.en}`;
      if (!sections.has(key))
        sections.set(key, { topic: topicOf(r.topic), sub: r.sub, name, counts: R.empty() });
      sections.get(key).counts[c.status] += 1;
    }),
  );
  return {
    release: C.RELEASES.find((r) => r.id === release),
    sum: s,
    defects: d,
    gate,
    builds,
    tree: tree(runs),
    sections: [...sections.values()],
    noBuild: d.list.filter((x) => !x.foundBuild).length,
    notLinked: d.list.filter((x) => !x.runId).length,
    counted: d.total - d.byState.rejected,
    closureRate:
      d.total - d.byState.rejected ? d.byState.closed / (d.total - d.byState.rejected) : null,
    blockers: {
      defects: d.list.filter((x) => x.isOpen && ['critical', 'major'].includes(x.severity)),
      toRetest: d.list.filter((x) => x.status === 'ready_for_verification'),
      untested: s.untested,
      blocked: s.counts.blocked,
    },
    casesToGate: Math.max(0, Math.ceil((R.GATE.executedPct / 100) * s.total) - s.tested),
  };
};

/** The defect page in another state than today's: history, fix details and status as they are then. Other pages do not follow. */
const heroDefectAt = (status) => {
  const later = H.defectLater;
  const all = [...H.defect.history, later.ready, ...(later[status] ? [later[status]] : [])];
  const end = all.findIndex((e) => e.to === status || (status === 'new' && e.what === 'created'));
  if (end < 0) throw new Error(`the hero defect has no state ${status}`);
  const events = all.slice(0, end + 1);
  const at = events.at(-1).at;
  const fixed = events.some((e) => e.to === 'resolved');
  const sent = events.includes(later.ready);
  return {
    ...G.heroDefect,
    ...H.defect,
    status,
    isOpen: R.OPEN_STATES.includes(status),
    next: R.TRANSITIONS[status],
    history: events,
    comments: H.defect.comments.filter((c) => c.at <= at),
    changedAt: at,
    changed: at.slice(0, 10),
    closed: status === 'closed' ? at.slice(0, 10) : null,
    team: status === 'new' ? null : H.defect.team,
    assignee: ['new', 'open'].includes(status) ? null : H.defect.assignee,
    resolvedAt: fixed ? H.defect.resolvedAt : null,
    rootCauseType: fixed ? H.defect.rootCauseType : null,
    rootCause: fixed ? H.defect.rootCause : null,
    modifyPoint: fixed ? H.defect.modifyPoint : null,
    fixedBuild: sent ? later.build : null,
    retest: later[status]?.result ? later[status] : null,
  };
};

module.exports = {
  ...C,
  rules: R,
  hero: H,
  plans: G.plans,
  runs: G.runs,
  defects: G.defects,
  heroRun: G.hero,
  heroDefect: G.heroDefect,
  heroDefectAt,
  DEFAULT_SCOPE,
  ALL_RELEASES,
  personOf,
  topicOf,
  planOf,
  buildOf,
  runOf,
  runsIn,
  defectsIn,
  sum,
  by,
  tree,
  listPage,
  releasePicker,
  teamPage,
  defectsPage,
  summaryPage,
};
