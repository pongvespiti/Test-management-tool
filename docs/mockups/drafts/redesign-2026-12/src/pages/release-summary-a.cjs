// Option A, decision first: verdict and what to do, four criteria with what is missing, what is left, trend, results.
const words = require('./release-summary/words.cjs');
const { figures } = require('./release-summary/figures.cjs');
const shared = require('./release-summary/shared.cjs');
const { sheet } = require('./release-summary/sheet-a.cjs');

const css = `${shared.css}
.verdict{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:6px 28px;padding:12px 20px;border-radius:15px 15px 0 0;border-bottom:1px solid}
.verdict h2{font-size:22px;line-height:30px;font-weight:700;display:flex;align-items:center;gap:8px}
.todobar{padding:10px 20px 14px;border-top:1px solid var(--border);display:grid;gap:6px}
.todo{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.todo a{display:flex;align-items:center;gap:8px;background:var(--card);border:1px solid var(--border);border-radius:10px;padding:3px 10px;min-height:40px;min-width:0;font-size:13px;line-height:1.4}
.todo a b{display:block}
.todo i{font:600 12px/20px var(--sans);width:20px;height:20px;border-radius:50%;background:var(--accent);color:var(--accent-foreground);text-align:center;flex:none}
.crit{display:grid;grid-template-columns:22px 178px 232px 132px minmax(0,1fr) auto;align-items:center;gap:0 14px;padding:7px 20px;min-height:52px;border-bottom:1px solid var(--divider)}
.crit:last-child{border-bottom:0}
.crit .val{font-size:20px;font-weight:700;line-height:1.2}
.two{display:grid;grid-template-columns:1.45fr 1fr;gap:14px;align-items:stretch}
.left td{height:44px;padding-block:4px}
.lefts{display:grid;gap:3px;padding:2px 16px 12px}
.lefts>div{display:grid;grid-template-columns:minmax(0,1fr) 88px 92px;gap:10px;align-items:center;font-size:13px;min-height:36px}.lefts .nm{display:flex;flex-direction:column;min-width:0}.lefts .nm .cut{line-height:1.35}
.lbar{display:flex;gap:2px;height:10px}.lbar i{border-radius:2px}
.trend{display:grid;grid-template-columns:1fr 1fr;gap:28px;padding:0 16px 14px}
.trend h3{font-size:13px;font-weight:600}
@media(max-width:1380px){.crit{grid-template-columns:22px 168px 170px 126px minmax(0,1fr) auto;gap:0 12px;padding-inline:16px}.verdict,.todobar{padding-inline:16px}.todo{grid-template-columns:1fr 1fr}}
@media(max-width:639px){.two,.trend,.todo{grid-template-columns:minmax(0,1fr)}.crit{grid-template-columns:22px 1fr auto;padding:10px 14px;gap:4px 10px}.crit .g{grid-column:2/4}.crit .need{grid-column:2/4}.crit .go{grid-column:2/4}.crit .val{grid-row:1;grid-column:3}.trend{gap:20px}.lefts>div{grid-template-columns:minmax(0,1fr) 74px 76px}}
`;

/**
 * What to do, worst first: critical defects in any state, then major ones by how fast they clear, then cases.
 * Every defect and every failed criterion is named by one step; nothing is dropped.
 */
const nextSteps = (ui, f, user) => {
  const { t, n } = ui;
  const list = f.wholeOpen; // the steps belong to the verdict, so a filter does not change them
  const keys = (l) =>
    l
      .slice(0, 2)
      .map((d) => d.key)
      .join(', ') + (l.length > 2 ? ` +${l.length - 2}` : '');
  const who = (l) => {
    const names = [...new Set(l.filter((d) => d.assignee).map((d) => ui.personName(d.assignee)))];
    return names.length > 2
      ? t('andOthers', { who: names[0], n: names.length - 1 })
      : names.join(', ');
  };
  const failed = (k) => !f.gate.criteria.find((c) => c.key === k).passed;
  const steps = [];
  const stepsFor = (severity, chaseSub) => {
    const mine = list.filter((d) => d.severity === severity);
    const retest = mine.filter((d) => d.status === 'ready_for_verification');
    const nobody = mine.filter((d) => !d.assignee && !retest.includes(d));
    const build = mine.filter((d) => d.assignee && d.status === 'resolved');
    const fixing = mine.filter((d) => ![...retest, ...nobody, ...build].includes(d));
    if (retest.length) steps.push([t('retest', { keys: keys(retest) }), t('retestSub')]);
    if (nobody.length) steps.push([t('findOwner', { keys: keys(nobody) }), t('findOwnerSub')]);
    if (build.length) steps.push([t('addBuild', { keys: keys(build) }), t('addBuildSub')]);
    if (fixing.length)
      steps.push([t('chase', { keys: keys(fixing) }), t(chaseSub, { who: who(fixing) })]);
  };
  if (failed('openCritical')) stepsFor('critical', 'chaseSub');
  if (failed('openMajor')) stepsFor('major', 'chaseMajorSub');
  if (failed('executedPct')) {
    const late = f.whole.overdue ? t('lateToo', { n: f.whole.overdue }) : '';
    if (f.whole.noTester)
      steps.push(
        ['lead', 'manager'].includes(user)
          ? [t('handOut', { n: f.whole.noTester }), [t('handOutSub'), late].join(' · ')]
          : [t('viewRuns', { n: f.whole.noTester }), [t('viewSub'), late].join(' · ')],
      );
    else if (f.whole.overdue)
      steps.push([t('followLate', { n: f.whole.overdue }), t('followLateSub')]);
  }
  if (failed('passRatePct'))
    steps.push([
      t('retestNg', { n: n(f.whole.counts.ng + f.whole.counts.blocked) }),
      t('retestNgSub', { n: n(f.gaps.passRatePct.toPass) }),
    ]);
  if (f.gate.ready) {
    steps.push([t('printSign'), t('printSignSub')]);
    if (list.length) steps.push([t('seeOpen', { n: list.length }), t('seeOpenSub')]);
  }
  return steps;
};

const verdictCard = (ui, s, f, user) => {
  const { t, icon } = ui;
  const v = s.verdict(f);
  const failed = f.gate.criteria.filter((c) => !c.passed);
  const why = f.gate.ready
    ? t(f.completed ? 'whyDone' : 'whyReady')
    : failed.length === 4
      ? t('whyAll')
      : t('why', { list: failed.map((c) => t(`s_${c.key}`)).join(t('listJoin')) });
  const steps = nextSteps(ui, f, user);
  const row = (c) => {
    const g = s.gap(f, c);
    return `<div class="crit"><span style="color:${c.passed ? s.GREEN : s.RED}" title="${t(c.passed ? 'met' : 'notMet')}">${icon(c.passed ? 'CircleCheck' : 'CircleX', 20)}</span><span class="col" style="gap:0"><b>${t(`c_${c.key}`)}</b><span class="xs muted">${s.limitText(c)} · ${t(c.passed ? 'met' : 'notMet')}</span></span><span class="g row">${s.gauge(c)}</span><span class="val num">${s.actualText(c)}<span class="xs muted" style="display:block;font-weight:400;white-space:nowrap">${s.basis(f, c)}</span></span><span class="need col" style="gap:0"><span style="font-weight:${c.passed ? 400 : 600}">${g.need}</span><span class="xs muted">${g.why}</span></span><span class="go">${s.goButton(f, c)}</span></div>`;
  };
  const released = `<div class="row wrap" style="gap:12px"><span class="col" style="gap:0"><p class="sm">${s.latestBuild(f)}</p><span class="xs muted"><b>${t('released')}</b> · ${t('releasedSub')}</span></span>${ui.button(t('printSummary'), { icon: 'Printer' })}</div>`;
  const todo = `<div class="todobar"><b class="xs muted">${t(f.gate.ready ? 'doNext' : 'doFirst')}</b><div class="todo">${steps.map(([a, b], i) => `<a><i>${i + 1}</i><span style="flex:1;min-width:0"><b class="cut" title="${a}">${a}</b><span class="xs muted cut" title="${b}">${b}</span></span>${icon('ChevronRight', 15)}</a>`).join('')}</div></div>`;
  return `<section class="card"><div class="verdict" style="background:${v.bg};border-color:${v.line}"><div class="col" style="gap:2px"><h2 style="color:${v.fg}">${icon(v.icon, 26)}${v.text}</h2><p style="font-weight:500">${t('metOf', { n: f.gate.met, of: 4 })} · ${why}</p></div>${f.completed ? released : `<div class="col" style="gap:2px"><p class="sm">${s.latestBuild(f)}</p><p class="xs muted">${s.targetText(f)}${user === 'lead' ? ` · <a class="link">${t('setGate')}</a>` : ''}</p></div>`}</div>${f.gate.criteria.map(row).join('')}${f.completed ? '' : todo}</section>`;
};

const defectsLeft = (ui, f) => {
  const { t, x, n } = ui;
  const serious = f.defects.list.filter((d) => ['critical', 'major'].includes(d.severity));
  const minor = f.defects.list.length - serious.length;
  const list = serious.length ? serious : f.defects.list;
  const SHOWN = serious.length ? serious.length : 6; // every blocking defect is named
  return `<section class="card"><div class="ch"><h2 class="grow">${t(serious.length ? 'blockDefects' : 'otherOpen')} <span class="muted num">${list.length}</span></h2>${list.length > SHOWN ? ui.button(t('seeMore', { n: list.length - SHOWN }), { kind: 'text', size: 's' }) : ''}</div><div class="left hide-phone">${ui.table(
    [
      { label: 'Defect' },
      { label: t('severity'), width: 84 },
      { label: t('state'), width: 150 },
      { label: t('assignee'), width: 108 },
      { label: t('age'), width: 74, right: true },
    ],
    list
      .slice(0, SHOWN)
      .map((d) =>
        ui.tr([
          `<span class="row"><a class="mono link">${d.key}</a><span class="cut2 sm" style="line-height:1.4" title="${ui.esc(x(d.title))}">${x(d.title)}</span></span>`,
          ui.severity(d.severity),
          ui.defectState(d.status),
          d.assignee
            ? `<span class="cut">${ui.personName(d.assignee)}</span>`
            : `<span class="warn" style="font-weight:600">${t('unassigned')}</span>`,
          { right: true, class: 'num nw', html: t('nDays', { n: d.age }) },
        ]),
      ),
  )}</div>${ui.cards(list.slice(0, SHOWN).map((d) => ui.listCard({ title: `<a class="mono link">${d.key}</a> ${x(d.title)}`, meta: `${ui.severity(d.severity)} ${d.assignee ? ui.personName(d.assignee) : t('unassigned')} · ${t('nDays', { n: d.age })}`, state: ui.defectState(d.status) })))}${serious.length && minor ? `<div class="cf">${t('otherSev', { n: n(minor) })}</div>` : ''}</section>`;
};

const casesLeft = (ui, s, f) => {
  const { t, n } = ui;
  const done = f.sum.untested === 0;
  const parts = done ? ['ng', 'blocked'] : ['untested', 'blocked'];
  const color = { ng: ui.RESULT_BAR.ng, blocked: ui.RESULT_BAR.blocked, untested: '#aeb6c4' };
  const of = (g) => parts.reduce((a, k) => a + g.counts[k], 0);
  const rows = f.subs
    .filter(of)
    .sort((a, b) => of(b) - of(a) || a.topic.id.localeCompare(b.topic.id));
  const most = of(rows[0]);
  const SHOWN = 6;
  return `<section class="card"><div class="ch"><h2 class="grow">${t(done ? 'badCases' : 'blockCases')} <span class="muted num">${n(of(f.sum))}</span></h2>${rows.length > SHOWN ? ui.button(t('seeMore', { n: rows.length - SHOWN }), { kind: 'text', size: 's' }) : ''}</div><div class="row xs muted wrap" style="padding:0 16px 8px;gap:4px 14px">${parts.map((k) => `<span class="row" style="gap:6px"><span class="sq" style="background:${color[k]}"></span>${t(k)} <b class="num" style="color:var(--foreground)">${n(f.sum.counts[k])}</b></span>`).join('')}<span>${t('bySub')}</span></div><div class="lefts">${rows
    .slice(0, SHOWN)
    .map(
      (g) =>
        `<div>${s.subLines(g)}<span class="lbar">${parts
          .filter((k) => g.counts[k])
          .map((k) => `<i style="width:${(g.counts[k] / most) * 100}%;background:${color[k]}"></i>`)
          .join(
            '',
          )}</span><span class="num nw right">${parts.map((k) => (g.counts[k] ? `<b>${n(g.counts[k])}</b>` : '0')).join(' + ')}</span></div>`,
    )
    .join('')}</div></section>`;
};

const trendCard = (ui, s, f, table) => {
  const { t } = ui;
  return `<section class="card"><div class="ch"><h2>${t('trend')}</h2><span class="grow xs muted">${s.buildNote(f)}</span>${s.chartOrTable(table)}</div>${
    table
      ? `<div style="overflow-x:auto">${s.buildTable(f)}</div>`
      : `<div class="trend"><div><h3>${t('passLine')} <span class="xs muted" style="font-weight:400">${t('passAxis', { n: 80 })}</span></h3>${s.passChart(f.builds)}</div><div><h3>${t('stillOpenBars')}</h3>${s.openChart(f.builds)}</div></div>${f.cleared && !f.build ? `<div class="cf">${ui.icon('Info', 14)}${ui.t('asRecorded', { n: f.cleared })}</div>` : ''}`
  }</section>`;
};

const screen =
  (
    release,
    {
      open = '04',
      table = false,
      build = null,
      user = 'lead',
      banner = false,
      running = false,
    } = {},
  ) =>
  (ui0, D) => {
    const ui = { ...ui0, personName: (id) => D.personOf(id).name };
    const s = shared(ui);
    const f = figures(release, { build, running });
    return {
      menu: 'reports',
      user,
      css,
      body: `${s.header()}${s.tabs()}${s.toolbar(f)}<div class="rs">${running ? ui.banner(ui.t('example'), { tone: 'info' }) : ''}${banner ? ui.banner(ui.t('newer'), { tone: 'info', actions: [ui.button(ui.t('reload'), { size: 'xs', icon: 'RefreshCw' })] }) : ''}${verdictCard(ui, s, f, user)}${s.scopeLine(f)}<div class="two">${defectsLeft(ui, f)}${casesLeft(ui, s, f)}</div>${trendCard(ui, s, f, table)}${s.resultsCard(f, { open })}</div>`,
    };
  };

module.exports = {
  name: 'release-summary-a',
  tag: 'A',
  words,
  states: {
    notready: screen('1.1.8'),
    nearly: screen('1.1.7'),
    ready: screen('1.1.6'),
    met: screen('1.1.6', { running: true }),
    viewer: screen('1.1.8', { user: 'viewer' }),
    filtered: screen('1.1.8', { build: '1.1.8.28', table: true, open: null }),
    a4: sheet('1.1.6'),
    a4nearly: sheet('1.1.7'),
    a4notready: sheet('1.1.8'),
  },
  shots: [
    { state: 'notready', lang: 'th', width: 1440, full: true },
    { state: 'notready', lang: 'en', width: 1440, full: true },
    { state: 'notready', lang: 'th', width: 1280 },
    { state: 'nearly', lang: 'th', width: 1440, full: true },
    { state: 'ready', lang: 'th', width: 1440, full: true },
    { state: 'filtered', lang: 'th', width: 1440, full: true },
    { state: 'met', lang: 'th', width: 1440 },
    { state: 'viewer', lang: 'th', width: 1440 },
    { state: 'notready', lang: 'th', width: 390, full: true },
    { state: 'a4', lang: 'th', width: 900, height: 2400 },
    { state: 'a4nearly', lang: 'th', width: 900, height: 2400 },
    { state: 'a4notready', lang: 'th', width: 900, height: 2400 },
  ],
  screen,
};
