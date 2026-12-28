// node check.cjs : proves that the four pages show the same numbers. Stops with an error when they do not.
const a = require('assert');
const D = require('./data.cjs');
const R = D.rules;
const eq = (x, y, what) => a.deepEqual(x, y, what);
const addAll = (list) => list.reduce((c, s) => R.add(c, s.counts), R.empty());
const FIELDS = [
  'runs',
  'done',
  'inProgress',
  'notStarted',
  'overdue',
  'noTester',
  'withNg',
  'untested',
  'total',
  'remaining',
  'last7',
];

const sameTotals = (groups, whole, what) => {
  eq(addAll(groups), whole.counts, `${what}: results`);
  for (const f of FIELDS)
    eq(
      groups.reduce((n, g) => n + g[f], 0),
      whole[f],
      `${what}: ${f}`,
    );
};

for (const scope of [D.DEFAULT_SCOPE, D.ALL_RELEASES, ...D.ALL_RELEASES.map((r) => [r])]) {
  const list = D.listPage(scope);
  const team = D.teamPage(scope);
  const name = scope.map((s) => s ?? 'none').join('+');
  // five independent ways to cut the same runs
  sameTotals(list.tree, list.sum, `${name} topics`);
  list.tree.forEach((t) => sameTotals(t.subs, t, `${name} sub topics of ${t.topic.id}`));
  sameTotals([...team.people, team.nobody], list.sum, `${name} people`);
  sameTotals(
    scope.map((r) => D.sum(D.runsIn([r]))),
    list.sum,
    `${name} releases`,
  );
  sameTotals(
    D.plans.map((p) => D.sum(list.runs.filter((r) => r.planId === p.id))),
    list.sum,
    `${name} plans`,
  );
  sameTotals(
    [null, ...D.BUILDS.map((b) => b.id)].map((id) =>
      D.sum(list.runs.filter((r) => r.build === id)),
    ),
    list.sum,
    `${name} builds`,
  );
  eq(team.nobody.noTester, list.views.noTester, `${name} no tester`);
  team.people.forEach((p) =>
    eq(
      Object.values(p.perRelease).reduce((n, x) => n + x.untested, 0),
      p.untested,
      `${name} ${p.person.name} per release`,
    ),
  );
  const d = D.defectsPage(scope);
  const n = (o) => Object.values(o).reduce((x, y) => x + y, 0);
  eq(
    [n(d.byState), n(d.bySeverity), n(d.views)],
    [d.total, d.total, d.total],
    `${name} defects per state, severity and view`,
  );
  eq(n(d.openBySeverity), d.open, `${name} open defects`);
  eq(
    R.OPEN_STATES.reduce((x, s) => x + d.byState[s], 0),
    d.open,
    `${name} open states`,
  );
}

for (const rel of D.RELEASES) {
  const s = D.summaryPage(rel.id);
  const list = D.listPage([rel.id]);
  eq(s.sum.counts, list.sum.counts, `summary and list ${rel.id}`);
  eq(addAll(s.sections), s.sum.counts, `sections ${rel.id}`);
  sameTotals(s.builds, s.sum, `builds ${rel.id}`);
  const gate = Object.fromEntries(s.gate.criteria.map((c) => [c.key, c.actual]));
  eq(
    [gate.openCritical, gate.openMajor],
    [s.defects.openBySeverity.critical, s.defects.openBySeverity.major],
    `gate defects ${rel.id}`,
  );
  eq(
    s.builds.reduce((n, b) => n + b.found, 0) + s.noBuild,
    s.defects.total,
    `defects per build ${rel.id}`,
  );
  eq(s.builds.at(-1).openAfter, s.defects.open, `open after the newest build ${rel.id}`);
}
eq(
  D.RELEASES.map((r) => `${r.id} ${D.summaryPage(r.id).gate.met}/4`),
  ['1.1.8 0/4', '1.1.7 2/4', '1.1.6 4/4'],
  'gate of the three releases',
);

for (const r of D.runs) {
  a.equal(R.total(r.counts), r.cases.length, `cases of run ${r.id}`);
  a.equal(R.runState(r.counts), r.state, `state of run ${r.id}`);
  a.ok(
    !(r.planDone && (r.overdue || r.noTester)),
    `run ${r.id} of a completed plan is overdue or needs a tester`,
  );
  a.ok(!r.lastResult || r.lastResult <= D.TODAY, `future result in run ${r.id}`);
  a.ok(
    r.tester === null || ['lead', 'tester'].includes(D.personOf(r.tester).role),
    `run ${r.id} is given to somebody who cannot test`,
  );
}
a.equal(
  new Set(D.runs.map((r) => r.docNo + r.code)).size,
  D.runs.length,
  'run code is unique in its plan',
);
const usedCases = new Set();
for (const d of D.defects) {
  a.ok(d.created <= d.changed && d.changed <= D.TODAY, `dates of ${d.key}`);
  if (!d.runId) continue;
  const r = D.runOf(d.runId);
  a.equal(r.cases[d.caseIndex].status, 'ng', `${d.key} comes from an NG`);
  eq([d.release, d.foundBuild, d.topic], [r.release, r.build, r.topic], `${d.key} and its run`);
  a.ok(!usedCases.has(`${d.runId}/${d.caseIndex}`), `${d.key} shares its case`);
  usedCases.add(`${d.runId}/${d.caseIndex}`);
}
for (const rel of D.ALL_RELEASES) {
  const titles = D.defectsIn([rel]).map((d) => d.title.en);
  a.equal(new Set(titles).size, titles.length, `two defects with one title in ${rel}`);
}

// the hero run and its defect
const { heroRun: run, heroDefect: hd, hero } = D;
a.equal(run.cases.length, 120);
eq([hd.caseIndex + 1, hd.reporter, hd.runId], [hero.FAILED, run.tester, run.id], 'hero defect');
a.equal(hero.failedCase.steps[hero.defect.step - 1].status, 'ng');
a.equal(hero.cases[hero.CURRENT - 1].status, 'untested');
a.equal(hero.currentCase.code, hero.cases[hero.CURRENT - 1].code);
a.equal(
  run.cases.filter((c) => c.defects).length,
  D.defects.filter((d) => d.runId === run.id).length,
  'defects of the hero run',
);
a.equal(hero.time.handsOn + hero.time.waiting + hero.time.logged, hero.time.spent);
a.equal(hero.time.remaining, run.remaining);
a.equal(hero.environment.flatMap((g) => g.values).length, 12);
D.rules.DEFECT_STATES.filter((s) => s !== 'rejected').forEach((s) => {
  const d = D.heroDefectAt(s);
  a.equal(d.status, s);
  a.equal(d.history.at(-1).to ?? 'new', s);
  const fixed = ['resolved', 'ready_for_verification', 'closed', 'reopened'].includes(s);
  a.equal(!!d.rootCause && !!d.modifyPoint, fixed, `fix details in ${s}`);
  a.equal(!!d.fixedBuild, fixed && s !== 'resolved', `fixed in build in ${s}`);
  a.equal(!!d.team, s !== 'new', `team in ${s}`);
});

// awkward cases that must stay in the data
const some = (what, list, f) => a.ok(list.some(f), `missing: ${what}`);
some(
  'unfinished, past due, completed plan',
  D.runs,
  (r) => r.release === '1.1.7' && r.planDone && r.state !== 'done' && r.due < D.TODAY,
);
some('no tester in a completed plan', D.runs, (r) => r.planDone && r.state !== 'done' && !r.tester);
some('overdue without a tester', D.runs, (r) => r.overdue && r.noTester);
some('open run without a due date', D.runs, (r) => r.state !== 'done' && !r.due);
some('run without a release', D.runs, (r) => r.release === null);
some('defect without a build and a run', D.defects, (d) => !d.foundBuild && !d.runId);
some(
  'fully tested but not judged',
  D.runs,
  (r) => r.state === 'done' && !r.judgement && !r.planDone,
);
some('run without a build', D.runs, (r) => r.build === null);
a.ok(
  D.runs.every((r) => !r.build || D.buildOf(r.build).release === r.release),
  'build and release of a run',
);
some('person without any run', D.teamPage(D.ALL_RELEASES).people, (p) => p.runs === 0);
some(
  'person with only finished runs',
  D.teamPage().people,
  (p) => p.runs > 0 && p.unfinished === 0,
);
some('N/T result', D.runs, (r) => r.counts.nt > 0);

if (require.main === module) {
  const l = D.listPage();
  console.log(
    'all pages agree',
    JSON.stringify({
      scope: D.DEFAULT_SCOPE,
      views: l.views,
      states: [l.sum.done, l.sum.inProgress, l.sum.notStarted],
      cases: `${l.sum.tested}/${l.sum.total}`,
    }),
  );
  D.releasePicker().forEach((r) =>
    console.log(
      r.id ?? 'none',
      r.runs,
      'runs',
      `${r.tested}/${r.total}`,
      'overdue',
      r.overdue,
      'no tester',
      r.noTester,
      'open defects',
      r.openDefects,
    ),
  );
  D.RELEASES.forEach((r) =>
    console.log(
      r.id,
      D.summaryPage(r.id)
        .gate.criteria.map((c) => `${c.key} ${c.actual}${c.passed ? '' : ' !'}`)
        .join(', '),
      'defects',
      D.summaryPage(r.id).defects.total,
    ),
  );
  console.log('hero', run.code, run.docNo, JSON.stringify(run.counts), hd.key);
}
