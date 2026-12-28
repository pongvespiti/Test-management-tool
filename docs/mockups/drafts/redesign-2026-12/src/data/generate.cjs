// Builds runs and defects from a fixed seed. Same input, same data, on every machine.
const C = require('./catalog.cjs');
const R = require('./rules.cjs');
const H = require('./hero.cjs');

let seed = 20261228;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const day = (n, from = C.TODAY) =>
  new Date(Date.parse(from) + n * 864e5).toISOString().slice(0, 10);
const states = (o) => shuffle(Object.entries(o).flatMap(([k, n]) => Array(n).fill(k)));

/** How each release stands: number of runs, states of the runs, and the exact number of other results. */
const SHAPE = {
  '1.1.6': { runs: 70, open: {}, bad: { ng: 21, blocked: 4, ok_cond: 30, nt: 4, na: 20 } },
  '1.1.7': {
    runs: 120,
    open: { in_progress: 9, not_started: 3 },
    bad: { ng: 48, blocked: 9, ok_cond: 52, nt: 6, na: 38 },
  },
  '1.1.8': {
    runs: 109,
    open: { in_progress: 37, not_started: 47 },
    bad: { ng: 49, blocked: 31, ok_cond: 24, nt: 5, na: 14 },
  },
  none: {
    runs: 6,
    open: { in_progress: 3, not_started: 2 },
    bad: { ng: 1, blocked: 1, ok_cond: 1, nt: 0, na: 0 },
  },
};
/** Plans of 1.1.7 that are completed already; one of their runs was left unfinished on purpose. */
const COMPLETED_117 = ['03', '12'];

const plans = [];
const runs = [];
const plan = (release, topic) => {
  const key = release ?? 'none';
  let p = plans.find(
    (x) => (x.release ?? 'none') === key && (release === null || x.topic === topic.id),
  );
  if (!p) {
    const done = release === '1.1.6' || (release === '1.1.7' && COMPLETED_117.includes(topic.id));
    p = {
      id: plans.length + 1,
      release,
      topic: release === null ? null : topic.id,
      docNo: release === null ? '26TR-DEMO-90-001' : `26TR-DEMO-${topic.id}-${release.at(-1)}01`,
      title:
        release === null
          ? C.T(
              'ลองเราเตอร์รุ่นใหม่ก่อนกำหนดรุ่นที่ปล่อย',
              'Trial of a new router, before a release is set',
            )
          : C.T(`${topic.name} รุ่น ${release}`, `${topic.name}, release ${release}`),
      state: done ? 'completed' : 'in_progress',
      runs: 0,
      signed: done
        ? { make: 'lead', check: 'lead', approve: 'manager' }
        : { make: null, check: null, approve: null },
    };
    plans.push(p);
  }
  return p;
};

const testers = C.PEOPLE.filter((p) => p.role === 'tester' && !['tM', 'tN'].includes(p.id)).map(
  (p) => p.id,
);
const heavy = [...testers, 'tA', 'tB', 'tB', 'tB', 'tC', 'tD', 'tD', 'lead']; // uneven load, as in a real team
const SIZES = [8, 10, 12, 12, 14, 14, 16, 18, 20, 24, 30];

const addRun = (release, i, state) => {
  const topic = release === null ? C.TOPICS[1] : C.TOPICS[i % C.TOPICS.length];
  const round = Math.floor(i / C.TOPICS.length);
  const sub = release === null ? 0 : round % topic.subs.length;
  const p = plan(release, topic);
  p.runs += 1;
  const size = pick(SIZES);
  const tested =
    state === 'done'
      ? size
      : state === 'not_started'
        ? 0
        : between(Math.ceil(size * 0.25), size - 1);
  const first = runs.length % C.SECTIONS.length;
  const cases = Array.from({ length: size }, (_, k) => ({
    section: (first + Math.floor((k * 3) / size)) % C.SECTIONS.length,
    status: k < tested ? 'ok' : 'untested',
  }));
  const builds = C.BUILDS.filter((b) => b.release === (release ?? '1.1.8'));
  const build =
    state === 'done' ? pick(builds.slice(0, release === '1.1.6' ? 2 : -1)) : pick(builds.slice(-2));
  const lastResult = !tested
    ? null
    : state === 'done'
      ? day(between(1, 9), build.date)
      : day(-between(0, 5));
  runs.push({
    id: runs.length + 1,
    code: `RUN-${p.runs}`,
    release,
    planId: p.id,
    planDone: p.state === 'completed',
    topic: topic.id,
    sub,
    build: release === null ? null : build.id, // a build belongs to a release, as in the schema
    scenario: pick(C.SCENARIOS),
    tester: pick(heavy),
    state,
    cases,
    minutes: topic.min,
    due:
      state === 'done'
        ? day(between(2, 12), build.date)
        : day(between(1, release === '1.1.7' ? 9 : 32)),
    lastResult: lastResult && lastResult > C.TODAY ? C.TODAY : lastResult,
    judgement: null,
    unit: null,
    rerunOf: null,
  });
  return runs.at(-1);
};

for (const key of ['1.1.7', '1.1.8', 'none', '1.1.6']) {
  const release = key === 'none' ? null : key;
  const shape = SHAPE[key];
  const inDonePlan = (i) => key === '1.1.7' && COMPLETED_117.includes(C.TOPICS[i % 12].id);
  const free = Array.from({ length: shape.runs }, (_, i) => i).filter((i) => !inDonePlan(i)).length;
  const openCount = Object.values(shape.open).reduce((a, b) => a + b, 0);
  const list = states({ ...shape.open, done: free - openCount });
  for (let i = 0; i < shape.runs; i++)
    addRun(
      release,
      i,
      inDonePlan(i) ? (i === 38 ? 'in_progress' : i === 47 ? 'not_started' : 'done') : list.pop(),
    );
}

// ---- the hero run, 1.1.8, first plan
const heroPlan = plan('1.1.8', C.TOPICS[0]);
heroPlan.runs += 1;
const hero = {
  id: runs.length + 1,
  code: `RUN-${heroPlan.runs}`,
  release: '1.1.8',
  planId: heroPlan.id,
  planDone: false,
  topic: '01',
  sub: 1,
  build: '1.1.8.28',
  scenario: C.T('ACU35X กับ Phone A ผ่าน Wi-Fi 5 GHz', 'ACU35X with Phone A over Wi-Fi 5 GHz'),
  tester: 'tA',
  state: 'in_progress',
  cases: H.cases,
  minutes: 6,
  due: '2027-01-05',
  lastResult: C.TODAY,
  judgement: null,
  unit: { cls: 'ACU35X', state: 'waiting', label: 'develop' },
  rerunOf: null,
  hero: true,
};
runs.push(hero);

// ---- runs that must exist (check.cjs looks for each of them)
const open = (rel, state) =>
  runs.filter(
    (r) =>
      r.release === rel &&
      !r.planDone &&
      !r.hero &&
      r.state !== 'done' &&
      (!state || r.state === state),
  );
const leftOver = runs.filter((r) => r.planDone && r.release === '1.1.7' && r.state !== 'done');
leftOver.forEach((r, i) => Object.assign(r, { due: day(-9 - i), tester: i ? null : r.tester })); // past due in a completed plan: not overdue, needs nobody
open('1.1.7')
  .slice(0, 4)
  .forEach((r, i) => (r.due = day([-6, -3, -2, -1][i])));
open('1.1.8', 'in_progress')
  .slice(0, 7)
  .forEach((r, i) => (r.due = day([-12, -8, -5, -4, -4, -2, -1][i])));
open('1.1.8', 'not_started')
  .slice(0, 16)
  .forEach((r) => (r.tester = null));
open('1.1.8', 'not_started')
  .slice(0, 2)
  .forEach((r, i) => (r.due = day([-3, -1][i]))); // overdue and nobody has it
open('1.1.8', 'in_progress')
  .slice(-2)
  .forEach((r) => (r.tester = null)); // begun, then taken back
open('1.1.8', 'not_started')
  .slice(-3)
  .forEach((r) => (r.due = null));
open('1.1.7')
  .slice(-1)
  .forEach((r) => (r.tester = null));
open(null)
  .slice(0, 1)
  .forEach((r) => (r.due = day(-2)));
open(null, 'not_started')
  .slice(0, 1)
  .forEach((r) => (r.tester = null));
open('1.1.8', 'in_progress')
  .slice(8, 10)
  .forEach((r) => (r.tester = 'lead'));
runs
  .filter((r) => r.state === 'done' && r.release === '1.1.7')
  .slice(0, 5)
  .forEach((r) => (r.tester = 'tN'));

// ---- other results than OK: exact numbers per release, in a third of its runs
for (const key of Object.keys(SHAPE)) {
  const release = key === 'none' ? null : key;
  const mine = runs.filter((r) => r.release === release && !r.hero);
  const bad = mine.filter(
    (r, i) => r.cases[0].status !== 'untested' && (i % 3 === 0 || key === 'none'),
  );
  const slots = (list) => shuffle(list.flatMap((r) => r.cases.filter((c) => c.status === 'ok')));
  const bads = slots(bad);
  const all = slots(mine);
  for (const [status, n] of Object.entries(SHAPE[key].bad)) {
    const from = status === 'ng' || status === 'blocked' ? bads : all;
    for (let k = 0; k < n;) {
      const c = from.pop();
      if (c.status !== 'ok') continue;
      c.status = status;
      k += 1;
    }
  }
}

// ---- judgements and units
runs.forEach((r) => {
  r.counts = r.cases.reduce((c, x) => ((c[x.status] += 1), c), R.empty());
  const s = R.suggestJudgement(r.counts);
  if (r.state === 'done' && (r.planDone || (r.release === '1.1.7' && r.id % 5 < 3)))
    r.judgement = s;
  if (
    !r.hero &&
    r.release !== '1.1.6' &&
    ['01', '02', '03', '08'].includes(r.topic) &&
    r.state !== 'not_started'
  )
    r.unit = {
      cls: pick(['ACU25X', 'ACU35X', 'ACU50X', 'ACU70X']),
      state: pick(['known', 'known', 'known', 'approved', 'waiting', 'unconfirmed']),
      label: pick(['final', 'final', 'develop']),
    };
  if (r.scenario === C.SCENARIOS[5]) r.rerunOf = r.code === 'RUN-1' ? null : 'RUN-1';
});

// ---- defects: how many of each state and severity, per release
const DEFECTS = {
  '1.1.7': [
    ['closed', { critical: 3, major: 12, minor: 16, trivial: 4 }],
    ['rejected', { minor: 3, trivial: 1 }],
    ['ready_for_verification', { critical: 1, minor: 1 }],
    ['resolved', { major: 1 }],
    ['in_progress', { major: 1 }],
    ['assigned', { minor: 1 }],
    ['reopened', { minor: 1 }],
  ],
  '1.1.8': [
    ['closed', { major: 3, minor: 4, trivial: 1 }],
    ['rejected', { minor: 1, trivial: 1 }],
    ['new', { major: 1, minor: 3, trivial: 1 }],
    ['open', { major: 1, minor: 2, trivial: 1 }],
    ['assigned', { critical: 1, major: 2, minor: 3 }],
    ['in_progress', { critical: 1, major: 2, minor: 2, trivial: 1 }],
    ['resolved', { minor: 2 }],
    ['ready_for_verification', { major: 1, minor: 1, trivial: 1 }],
    ['reopened', { minor: 1 }],
  ],
  '1.1.6': [
    ['closed', { critical: 2, major: 7, minor: 8, trivial: 2 }],
    ['rejected', { trivial: 1 }],
    ['open', { minor: 1, trivial: 1 }],
  ],
  none: [['new', { minor: 1 }]],
};
const UNLINKED = { '1.1.7': 2, '1.1.8': 2, '1.1.6': 1, none: 1 };
const defects = [];
const used = {};
for (const key of ['1.1.6', '1.1.7', '1.1.8', 'none']) {
  const release = key === 'none' ? null : key;
  const flat = DEFECTS[key].flatMap(([status, sev]) =>
    Object.entries(sev).flatMap(([severity, n]) =>
      Array.from({ length: n }, () => ({ status, severity })),
    ),
  );
  shuffle(flat);
  // the runs with an NG, spread over the topics, each NG case used once
  const byTopic = {};
  runs
    .filter((r) => r.release === release && !r.hero)
    .forEach((r) =>
      r.cases.forEach((c, i) => c.status === 'ng' && (byTopic[r.topic] ??= []).push({ r, i })),
    );
  const ng = [];
  for (let k = 0; Object.values(byTopic).some((l) => l.length > k); k++)
    Object.values(byTopic).forEach((l) => l[k] && ng.push(l[k]));
  flat.forEach((d, i) => {
    const link = i < flat.length - UNLINKED[key] ? ng[i] : null;
    const topic = C.TOPICS.find((t) => t.id === (link ? link.r.topic : ['04', '10'][i % 2]));
    const n = (used[key + topic.id] = (used[key + topic.id] ?? 0) + 1);
    const base = topic.defects[(n - 1) % 4];
    const again = n > 4 ? ['ACU50X', 'ACU70X', 'ACU25X'][(n - 5) % 3] : null;
    if (link) link.r.cases[link.i].defects = 1;
    const build = link
      ? link.r.build
      : i % 2 && release
        ? C.BUILDS.filter((b) => b.release === release)[0].id
        : null;
    const found = link
      ? link.r.lastResult
      : build
        ? day(2, C.BUILDS.find((b) => b.id === build).date)
        : day(-4);
    const age = R.daysBetween(found, C.TODAY);
    const end = d.status === 'closed' || d.status === 'rejected';
    const fixed = ['resolved', 'ready_for_verification', 'closed'].includes(d.status);
    const after = C.BUILDS.filter((b) => b.release === release && b.id > (build ?? ''))[0];
    const changed = day(Math.min(age, end ? between(3, 14) : between(0, 5)), found);
    const assignedTo = ['new', 'open'].includes(d.status)
      ? null
      : C.TEAMS.find((t) => t.id === topic.team).lead;
    defects.push({
      id: 0,
      ...d,
      release,
      topic: topic.id,
      team: ['new'].includes(d.status) ? null : topic.team,
      title: again ? C.T(`${base.th} (${again})`, `${base.en} (${again})`) : base,
      priority:
        d.severity === 'critical'
          ? 'high'
          : d.severity === 'major'
            ? pick(['high', 'medium'])
            : pick(['medium', 'low']),
      reporter: link ? (link.r.tester ?? 'lead') : 'lead',
      assignee: assignedTo === 'dA' && i % 3 === 0 ? 'dD' : assignedTo,
      runId: link ? link.r.id : null,
      caseIndex: link ? link.i : null,
      foundBuild: build,
      fixedBuild: ['ready_for_verification', 'closed'].includes(d.status)
        ? (after?.id ?? C.BUILDS.filter((b) => b.release === release).at(-1).id)
        : null,
      created: found,
      changed,
      closed: d.status === 'closed' ? changed : null,
      rootCause: fixed ? [0, 0, 0, 1, 2, 3, 4, 5, 6][Math.floor(rnd() * 9)] : null,
      comments: between(0, 5),
    });
  });
}
const heroDefect = {
  id: 0,
  release: '1.1.8',
  topic: '01',
  runId: hero.id,
  caseIndex: H.FAILED - 1,
  foundBuild: hero.build,
  fixedBuild: null,
  hero: true,
  closed: null,
  comments: 2,
  ...{
    status: 'resolved',
    severity: H.defect.severity,
    priority: H.defect.priority,
    team: H.defect.team,
    reporter: H.defect.reporter,
    assignee: H.defect.assignee,
    title: H.defect.title,
  },
  created: H.defect.createdAt.slice(0, 10),
  changed: H.defect.changedAt.slice(0, 10),
  rootCause: H.defect.rootCauseType,
};
const second = {
  ...heroDefect,
  hero: false,
  caseIndex: 37,
  status: 'assigned',
  severity: 'minor',
  priority: 'medium',
  title: C.T(
    'ค่า 25.5 หลังปิดแอปแล้วเปิดใหม่กลับเป็น 25',
    '25.5 becomes 25 after the app is restarted',
  ),
  created: C.TODAY,
  changed: C.TODAY,
  rootCause: null,
  comments: 0,
};
defects.push(heroDefect, second);
defects
  .sort((a, b) => (a.created < b.created ? -1 : a.created > b.created ? 1 : 0))
  .forEach((d, i) => Object.assign(d, { id: i + 1, key: `BUG-${i + 1}` }));

module.exports = { plans, runs, defects, hero, heroDefect, day };
