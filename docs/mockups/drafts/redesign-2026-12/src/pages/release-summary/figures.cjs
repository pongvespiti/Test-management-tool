// Every number of the release summary pictures, for both options and the A4 sheets. No page types a total.
// Counting rules of the real app (apps/api/src/modules/reports/release-summary.ts): rejected defects are not counted,
// a closed defect counts as closed in its fix build, "still open" adds up in build order.
const D = require('../../data.cjs');
const R = D.rules;

const GATE = R.GATE;
const COUNTED = (d) => d.status !== 'rejected';
const zero = () => Object.fromEntries(R.SEVERITIES.map((s) => [s, 0]));
const passedOf = (c) => c.ok + c.ok_cond;
const judgedOf = (c) => passedOf(c) + c.ng + c.blocked;
const addDays = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);

const sectionOf = (run, index) => {
  const c = run.cases[index];
  return run.hero ? D.hero.SECTIONS[c.section].name : D.SECTIONS[c.section];
};

/** What stands between today and each criterion, as whole things to do. */
const gaps = (runs, sum, defects) => {
  const open = (sev) => defects.filter((d) => d.isOpen && d.severity === sev);
  const of = (sev, limit) => {
    const list = open(sev);
    return {
      open: list.length,
      limit,
      toClose: Math.max(0, list.length - limit),
      ready: list.filter((d) => d.status === 'ready_for_verification').length,
      resolved: list.filter((d) => d.status === 'resolved').length,
      nobody: list.filter((d) => !d.assignee).length,
    };
  };
  const toTest = Math.max(0, Math.ceil((GATE.executedPct / 100) * sum.total) - sum.tested);
  const judged = judgedOf(sum.counts);
  const toPass = Math.max(
    0,
    Math.ceil((GATE.passRatePct / 100) * judged - 1e-9) - passedOf(sum.counts),
  );
  const perDay = sum.last7 / 7;
  const days = toTest && perDay ? Math.ceil(toTest / perDay) : 0;
  return {
    openCritical: of('critical', GATE.openCritical),
    openMajor: of('major', GATE.openMajor),
    executedPct: {
      toTest,
      last7: sum.last7,
      reached: days >= 7 ? addDays(D.TODAY, days) : null, // a guess is only worth saying from a week on
      stuck: runs.filter((r) => r.planDone).reduce((n, r) => n + r.counts.untested, 0),
    },
    passRatePct: { toPass, passed: passedOf(sum.counts), judged },
  };
};

const perBuild = (builds, runs, defects) => {
  const at = new Map(builds.map((b, i) => [b.id, i]));
  const placed = defects
    .filter((d) => at.has(d.foundBuild))
    .map((d) => {
      const found = at.get(d.foundBuild);
      return {
        d,
        found,
        closed: d.status === 'closed' ? Math.max(found, at.get(d.fixedBuild) ?? found) : null,
      };
    });
  return builds.map((b, i) => {
    const here = placed.filter((p) => p.found === i);
    const upTo = placed.filter((p) => p.found <= i).length;
    const closedUpTo = placed.filter((p) => p.closed !== null && p.closed <= i).length;
    const severity = zero();
    here.forEach((p) => (severity[p.d.severity] += 1));
    return {
      ...b,
      ...D.sum(runs.filter((r) => r.build === b.id)),
      severity,
      found: here.length,
      closed: placed.filter((p) => p.closed === i).length,
      stillOpen: upTo - closedUpTo,
      closureRate: upTo ? closedUpTo / upTo : null,
    };
  });
};

/** Topic > sub topic > section, each with case results and the defects linked to its cases. */
const bySuite = (runs, defects) => {
  const linked = defects.filter((d) => d.runId);
  const count = (list) => ({
    defects: list.length,
    open: list.filter((d) => d.isOpen).length,
    closed: list.filter((d) => !d.isOpen).length,
  });
  return D.tree(runs).map((g) => {
    const mine = linked.filter((d) => D.runOf(d.runId).topic === g.topic.id);
    return {
      ...g,
      ...count(mine),
      subs: g.subs.map((s) => {
        const ofSub = mine.filter((d) => D.runOf(d.runId).sub === s.index);
        const sections = new Map();
        s.list.forEach((r) =>
          r.cases.forEach((c, i) => {
            const name = sectionOf(r, i);
            if (!sections.has(name.en))
              sections.set(name.en, { name, counts: R.empty(), defectList: [] });
            sections.get(name.en).counts[c.status] += 1;
          }),
        );
        ofSub.forEach((d) =>
          sections.get(sectionOf(D.runOf(d.runId), d.caseIndex).en).defectList.push(d),
        );
        return {
          ...s,
          topic: g.topic,
          ...count(ofSub),
          sections: [...sections.values()].map((x) => ({
            ...x,
            total: R.total(x.counts),
            tested: R.executed(x.counts),
            untested: x.counts.untested,
            passRate: R.passRate(x.counts),
            ...count(x.defectList),
          })),
        };
      }),
    };
  });
};

const RANK = { critical: 0, major: 1, minor: 2, trivial: 3 };
const list = (defects) =>
  defects
    .filter((d) => d.isOpen)
    .sort((a, b) => RANK[a.severity] - RANK[b.severity] || b.age - a.age || a.id - b.id);

/**
 * The latest result counts (owner question 1, recommended). In the sample data this means: an NG whose linked
 * defect was closed by an OK retest counts as passed. The NG stays in the run and in the case history.
 */
const latest = (runs, defects) => {
  const fixed = new Set(
    defects.filter((d) => d.status === 'closed' && d.runId).map((d) => `${d.runId}:${d.caseIndex}`),
  );
  return runs.map((r) => {
    const counts = { ...r.counts };
    const cases = r.cases.map((c, i) => {
      if (c.status !== 'ng' || !fixed.has(`${r.id}:${i}`)) return c;
      counts.ng -= 1;
      counts.ok += 1;
      return { ...c, status: 'ok' };
    });
    return { ...r, cases, counts, passRate: R.passRate(counts) };
  });
};

// A case with several defects would need all of them retested; the sample data has one defect per case.
/**
 * One release. The gate always covers the whole release; `build` narrows only what stands below it.
 */
const figures = (release, { build = null, running = false } = {}) => {
  const page = D.summaryPage(release);
  const all = D.defectsIn([release]).filter(COUNTED);
  const allRuns = D.runsIn([release]);
  const current = latest(allRuns, all);
  const whole = D.sum(current);
  const open = (sev) => all.filter((d) => d.isOpen && d.severity === sev).length;
  const gate = R.evaluateGate({
    openCritical: open('critical'),
    openMajor: open('major'),
    executed: whole.total ? whole.tested / whole.total : 0,
    passRate: whole.passRate,
  });
  // with a build chosen, everything below the verdict shows what was recorded on that build
  const runs = build ? allRuns.filter((r) => r.build === build) : current;
  // `running` draws a completed sample release as one that is still to be released (an example state)
  const info = running ? { ...page.release, state: 'active', target: '2027-01-08' } : page.release;
  const defects = build ? all.filter((d) => d.foundBuild === build) : all;
  const everyBuild = D.BUILDS.filter((b) => b.release === release);
  const rows = perBuild(everyBuild, allRuns, all);
  const shown = build ? rows.filter((b) => b.id === build) : rows;
  const tree = bySuite(runs, defects);
  const sum = D.sum(runs);
  const subs = tree.flatMap((g) => g.subs);
  const severity = zero();
  shown.forEach((b) => R.SEVERITIES.forEach((s) => (severity[s] += b.severity[s])));
  const closed = defects.filter((d) => !d.isOpen).length;
  const f = {
    release: info,
    completed: info.state === 'completed',
    daysLeft: R.daysBetween(D.TODAY, info.target),
    gate,
    gaps: gaps(current, whole, all),
    whole,
    cleared: D.sum(allRuns).counts.ng - whole.counts.ng,
    releaseNoBuild: all.filter((d) => !d.foundBuild).length,
    wholeOpen: list(all),
    wholeBuilds: rows,
    lastBuild: everyBuild.at(-1),
    build,
    sum,
    runs,
    builds: shown,
    severity,
    tree,
    subs,
    defects: {
      list: list(defects),
      found: defects.length,
      open: defects.length - closed,
      closed,
      closureRate: defects.length ? closed / defects.length : null,
      notLinked: defects.filter((d) => !d.runId).length,
      noBuild: defects.filter((d) => !d.foundBuild).length,
      noBuildClosed: defects.filter((d) => !d.foundBuild && !d.isOpen).length,
      rejected: D.defectsIn([release]).filter((d) => !COUNTED(d)).length,
    },
  };
  prove(f, tree, defects, all, rows, allRuns);
  return f;
};

/** Stops the picture when two places of a page would show different numbers. */
function prove(f, tree, defects, all, rows, recorded) {
  const same = (what, a, b) => {
    if (a !== b) throw new Error(`release summary ${f.release.id}: ${what} ${a} is not ${b}`);
  };
  const add = (rowsOf, k) => rowsOf.reduce((n, r) => n + r[k], 0);
  if (!f.build) {
    same(
      'NG per topic',
      add(
        tree.map((g) => g.counts),
        'ng',
      ),
      f.whole.counts.ng,
    );
    tree.forEach((g) => {
      same(
        `NG in ${g.topic.id}`,
        add(
          g.subs.map((s) => s.counts),
          'ng',
        ),
        g.counts.ng,
      );
      g.subs.forEach((s) =>
        same(
          `NG in ${g.topic.id} sections`,
          add(
            s.sections.map((k) => k.counts),
            'ng',
          ),
          s.counts.ng,
        ),
      );
    });
  }
  const cleared = new Set(
    all
      .filter((d) => d.status === 'closed' && d.runId)
      .filter((d) => recorded.find((r) => r.id === d.runId).cases[d.caseIndex].status === 'ng')
      .map((d) => `${d.runId}:${d.caseIndex}`),
  );
  same('NG cleared by a retest', f.cleared, cleared.size);
  same('found per build', add(f.builds, 'found') + f.defects.noBuild, f.defects.found);
  same('last still open', rows.at(-1).stillOpen, all.filter((d) => d.isOpen).length);
  same('tested per build', add(f.builds, 'tested'), f.sum.tested);
  same('tested per topic', add(tree, 'tested'), f.sum.tested);
  same('linked defects', add(tree, 'defects') + f.defects.notLinked, f.defects.found);
  tree.forEach((g) => {
    same(`tested in ${g.topic.id}`, add(g.subs, 'tested'), g.tested);
    same(`defects in ${g.topic.id}`, add(g.subs, 'defects'), g.defects);
    g.subs.forEach((s) => {
      same(`tested in ${g.topic.id} sections`, add(s.sections, 'tested'), s.tested);
      same(`defects in ${g.topic.id} sections`, add(s.sections, 'defects'), s.defects);
    });
  });
  same(
    'severity',
    Object.values(f.severity).reduce((a, b) => a + b, 0) + f.defects.noBuild,
    defects.length,
  );
}

module.exports = { figures, GATE, passedOf, judgedOf };
