// Test runs, list of all runs: one table that opens as a queue by urgency; "Topic" turns it into the overview per release.
const makeGroups = require('./test-runs/groups.cjs');
const FIRST = 5; // rows of a group before "Show more"
const SCOPE_COLS = ['1.1.8', '1.1.7', null];
const M = require('./team/model.cjs');
const H = require('./handout/chooser.cjs');

const CSS = `
.main{padding-top:calc(var(--head) + 14px)}
.phead{margin-bottom:12px;align-items:center}
.fbar{padding:10px 16px 8px}
.line2{display:flex;align-items:center;gap:6px 12px;height:42px;padding:0 16px 8px;font-size:13px;color:var(--muted-foreground);white-space:nowrap}
.cut2{line-height:19px;max-height:38px}
.wrapw .nw{white-space:normal;line-height:16px;display:block}
tr.g1 .pill,tr.g2 .pill{padding:0 6px;font-size:11.5px}
.bulk{height:42px;min-height:0;padding:0 16px}
td{padding-top:6px;padding-bottom:6px}
tr.run td{height:51px}
tr.run .chip{font-size:11px;line-height:17px;padding:0 5px}
tr.gu td,tr.g1 td{position:sticky;top:calc(var(--head) + 34px);z-index:2;height:36px;padding-top:4px;padding-bottom:4px;font-weight:600;border-bottom-color:var(--border)}
tr.gu.overdue td{background:#fff5f5}tr.gu.noTester td{background:#fff4e6}tr.gu.soon td,tr.gu.toJudge td,tr.gu.later td,tr.gu.closed td{background:#eceef3}
tr.g2 td{position:sticky;top:calc(var(--head) + 70px);z-index:2;height:34px;padding-top:4px;padding-bottom:4px}
tr.sum td{border-top:1px solid var(--border);font-weight:600;background:var(--muted);height:44px}
tr.g1.shut td{background:var(--card);height:40px}tr.sum td:first-child,tr:last-child td:first-child{border-bottom-left-radius:16px}tr.sum td:last-child,tr:last-child td:last-child{border-bottom-right-radius:16px}
tr.more td{padding:0 16px 0 52px;height:32px;font-size:13px}
.hint{font-weight:400;color:var(--muted-foreground);font-size:12px;overflow:hidden;text-overflow:ellipsis}
.rel{display:flex;flex-direction:column;gap:3px}
.rel>span:first-child{display:flex;flex-direction:column;align-items:flex-start;gap:2px;font-size:12px}.rel .bar{width:100%;flex:none}
.pgroup{display:flex;align-items:center;gap:8px;padding:9px 14px;font-weight:600;border-bottom:1px solid var(--border)}
@media (max-width:1300px){.wide{display:none}table col:nth-child(8):last-child{width:108px!important}table col:nth-child(3):nth-last-child(6){width:16%!important}td .warn.nw{white-space:normal;line-height:1.3}tr.g1 .cut{font-size:12.5px;letter-spacing:-.01em}tr.g1 .row{gap:3px!important}tr.g1 td{padding-left:11px;padding-right:9px}.rel .xs{font-size:11px}tr .pill{padding:0 6px;font-size:11px}}
@media (max-width:639px){.phead{gap:8px}.line2{height:auto;flex-wrap:wrap;padding-bottom:10px}.views{flex-wrap:nowrap;scrollbar-width:none}.views::-webkit-scrollbar,.seg::-webkit-scrollbar{display:none}.main{padding-left:12px;padding-right:12px;position:relative}.phead .btn.primary{position:absolute;right:12px;top:calc(var(--head) + 11px)}.fbar{padding:10px 14px 6px}.fbar .input{flex:1 1 100%!important}.line2{padding:0 14px 10px}.line2>.link,.line2>span:nth-last-child(4){display:none}}
`;

const page = (ui, D) => {
  const { t, x, n } = ui;
  const G = makeGroups(D);
  const ME = 'lead';

  /** The one step that moves this run on, for a lead; nothing when it only has to go on. */
  const nextStep = (r) => {
    if (r.planDone) return '';
    if (r.noTester) return t('assign');
    if (r.state === 'done') return r.judgement ? '' : t('judge');
    if (r.tester === ME) return t(r.state === 'not_started' ? 'startTest' : 'continueTest');
    return r.overdue ? t('change') : '';
  };
  const stepButton = (r) => {
    const text = nextStep(r);
    if (!text) return '';
    // changing tester or due date is also in the row menu, so it gives way to the name on a narrower screen
    const change = text === t('change');
    const b = ui.button(text, { size: 'xs', ...(change ? { after: 'ChevronDown' } : {}) });
    return change ? `<span class="wide">${b}</span>` : b;
  };
  const step = (r) =>
    `<span class="row" style="gap:2px;justify-content:flex-end">${stepButton(r)}${ui.iconButton('Ellipsis', t('actions'), { size: 'xs' })}</span>`;
  const name = (r, chip = true) => {
    const text = x(r.scenario);
    return `<span class="col" style="gap:1px"><span class="cut2" title="${ui.esc(text)}"><a class="mono link">${r.code}</a> ${text}</span><span class="row xs muted nw" style="gap:6px">${chip ? ui.releaseChip(r.release) : ''}${r.build ? `Build ${r.build}` : t('noBuild')}${chip ? '' : `<span class="mono" style="font-size:11.5px">${r.docNo}</span>`}</span></span>`;
  };
  const subName = (r) => x(D.topicOf(r.topic).subs[r.sub]);
  const topicPlan = (r) => {
    const topic = D.topicOf(r.topic);
    const text = `${topic.id} ${topic.name} › ${subName(r)}`;
    return `<span class="col" style="gap:1px"><span class="cut sm" title="${ui.esc(text)}">${topic.id} ${topic.name}</span><span class="cut xs muted" title="${ui.esc(`${text} · ${r.docNo}`)}">${r.docNo}</span></span>`;
  };
  const tester = (r) =>
    ui.person(r.tester, {
      sub: r.lastResult ? t('lastShort', { date: ui.date(r.lastResult) }) : t('noResults'),
    });
  const testerCell = (r) =>
    r.noTester
      ? `<span class="row">${ui.avatar(null)}<span class="warn sm nw">${t('noTester')}</span></span>`
      : `<span title="${ui.esc(r.lastResult ? t('lastResult', { date: ui.date(r.lastResult) }) : t('noResults'))}">${tester(r)}</span>`;
  // NG and blocked come first; after two kinds the rest is counted, so nothing is cut in the middle of a word
  const ORDER = ['ng', 'blocked', 'ok', 'ok_cond', 'nt', 'na'];
  const resultText = (counts) => {
    const kinds = ORDER.filter((k) => counts[k]);
    const part = (k) =>
      `<span${k === 'ng' ? ' class="danger" style="font-weight:600"' : ''}>${n(counts[k])} ${t(k)}</span>`;
    const full = kinds.map((k) => `${n(counts[k])} ${t(k)}`).join(' · ');
    const shown = kinds.slice(0, 2).map(part).join(' · ');
    const rest = kinds.length > 2 ? ` · +${kinds.length - 2}` : '';
    return `<span class="xs muted nw" title="${ui.esc(full || t('noResults'))}">${shown || t('noResults')}${rest}</span>`;
  };
  const results = (s) =>
    `<span class="col" style="gap:3px"><span class="row">${ui.bar(s.counts, { height: 7 })}<span class="sm">${ui.testedOf(s)}</span></span><span class="row">${resultText(s.counts)}<span class="sp"></span>${s.passRate === null ? '' : `<span class="xs muted nw wide">${t('pass', { pct: ui.pct(s.passRate) })}</span>`}</span></span>`;
  const state = (r) =>
    r.planDone && r.state !== 'done'
      ? `<span class="col" style="gap:2px;align-items:flex-start">${ui.runState(r.state)}<span class="xs muted">${t('planCompleted')}</span></span>`
      : `<span class="col" style="gap:3px;align-items:flex-start">${ui.runState(r.state)}${r.state === 'done' ? ui.judgement(r.judgement) : ''}</span>`;

  // ---- header, filter bar
  const views = (scope, me = ME) => {
    const v = D.listPage(scope, me).views;
    const list = ['all', 'mine', 'unfinished', 'overdue', 'noTester'].map((id) => ({
      id,
      label: t(id),
      count: v[id],
    }));
    // only who may judge sees it (lead and manager)
    const waiting = D.runsIn().filter((r) => G.groupOf(r) === 'toJudge').length;
    return [...list, { id: 'toJudge', label: t('toJudgeView'), count: waiting }];
  };
  const grouping = (on) =>
    `<span>${t('groupBy')}</span>${ui.segmented(['urgency', 'topic', 'none'].map((id) => ({ label: t(id), on: id === on })))}`;
  const old = D.runs.filter((r) => !D.DEFAULT_SCOPE.includes(r.release));
  const oldNames = [...new Set(old.map((r) => r.release))].join(', ');
  const line2 = (left, group) =>
    `<div class="line2">${left}<span class="sp"></span>${grouping(group)}<a class="link">${t(group === 'topic' ? 'expandAll' : 'collapseAll')}</a>${ui.button(t('view'), { icon: 'SlidersHorizontal', size: 's' })}</div>`;
  const scopeLine = (runs) =>
    `<span class="num" style="color:var(--foreground)">${t('nRuns', { n: n(runs.length) })}</span><span class="cut">${t('hidden', { n: n(old.length), rel: oldNames })} · <a class="link">${t('allReleases')}</a></span>`;
  const shell = ({
    scope = 'testing',
    view = 'all',
    second,
    body,
    search,
    found,
    list = D.DEFAULT_SCOPE,
  }) =>
    `${ui.pageHeader({ title: t('testRuns'), actions: ui.releasePicker({ scope }) + ui.button(t('newRun'), { kind: 'primary', icon: 'Plus' }) })}
    <div class="card">${ui.filterBar({
      search: ui.search(t('searchRuns'), { width: 200, value: search }),
      quick: ui.quickViews(
        views(list).map((v) => (found === undefined ? v : { ...v, count: found })),
        view,
      ),
    })}${second}${body}</div>`;

  // ---- grouped by urgency
  const cols = [
    { label: ui.check(), width: 36 },
    { label: t('run') },
    { label: t('topicPlan'), width: '13%' },
    { label: t('tester'), width: '12%' },
    { label: t('due'), width: 88 },
    { label: `${t('results')} · ${t('tested')}`, width: '20%' },
    { label: t('state'), width: 114 },
    { label: `<span class="wide">${t('nextStep')}</span>`, width: 156, right: true },
  ];
  const run = (r, picked) =>
    ui.tr(
      [
        ui.check(picked.includes(r.id)),
        name(r),
        topicPlan(r),
        testerCell(r),
        ui.due(r),
        results(r),
        state(r),
        { right: true, html: step(r) },
      ],
      { class: `run${picked.includes(r.id) ? ' sel' : ''}` },
    );
  const all = D.runsIn();
  const groups = G.groups(all);
  const hint = (g) => {
    if (g.id === 'overdue')
      return [
        t('hOverdue', { n: Math.max(...g.list.map((r) => r.daysLate)) }),
        g.list.some((r) => r.noTester) &&
          t('hOverdueNobody', { n: g.list.filter((r) => r.noTester).length }),
      ];
    if (g.id === 'noTester') {
      const k = all.filter((r) => r.overdue && r.noTester).length;
      return [k && t('hNoTester', { n: k })];
    }
    if (g.id === 'toJudge') return [g.withNg && t('hNg', { n: g.withNg })];
    return [];
  };
  const label = (g) => t(`g_${g.id}`, { n: G.SOON_DAYS });
  const groupHead = (g, open, picked) => {
    const some = g.list.some((r) => picked.includes(r.id));
    return ui.tr(
      [
        ui.check(some ? 'some' : false),
        {
          span: 4,
          html: `<span class="row"><span class="row" style="gap:6px;flex:none">${open ? ui.icon('ChevronDown', 16) : ui.icon('ChevronRight', 16)}${label(g)} <span class="num">${n(g.runs)}</span></span><span class="hint nw">${hint(g).filter(Boolean).join(' · ')}</span></span>`,
        },
        `<span class="row">${ui.bar(g.counts, { height: 7 })}<span class="sm">${ui.testedOf(g)}</span></span>`,
        { span: 2, html: '' },
      ],
      { class: `gu ${g.id}` },
    );
  };
  const more = (k) =>
    `<tr class="more"><td colspan="8"><a class="link">${t('showMore', { n: k })}</a></td></tr>`;
  const urgencyRows = (list, { picked = [] } = {}) =>
    list.flatMap((g) => {
      const open = g.id !== 'closed';
      return [
        groupHead(g, open, picked),
        ...(open ? g.list.slice(0, FIRST).map((r) => run(r, picked)) : []),
        open && g.runs > FIRST ? more(g.runs - FIRST) : '',
      ];
    });
  const phoneCard = (r) =>
    ui.listCard({
      title: `<a class="mono link">${r.code}</a> ${x(r.scenario)}`,
      state: ui.runState(r.state),
      meta: `${ui.releaseChip(r.release)}<span>${r.build ? `Build ${r.build}` : t('noBuild')}</span><span>${r.topic} ${D.topicOf(r.topic).name}</span><span>${r.docNo}</span>`,
      body: `<div class="row"><span style="flex:1;min-width:0">${ui.resultCell(r.counts)}</span>${ui.testedOf(r)}</div>`,
      foot: `${testerCell(r)}<span class="sp"></span>${r.overdue ? `<b class="danger sm">${t('daysLate', { n: r.daysLate })}</b>` : `<span class="sm muted">${r.due ? `${t('due')} ${ui.date(r.due)}` : t('noDue')}</span>`}${nextStep(r) ? ui.button(nextStep(r), { size: 's' }) : ''}`,
    });
  const phoneList = `<div class="cards">${groups
    .map(
      (g) =>
        `<div class="pgroup" style="background:${g.id === 'overdue' ? '#fff5f5' : g.id === 'noTester' ? '#fff4e6' : '#eceef3'}">${ui.icon('ChevronDown', 16)}${label(g)} <span class="num">${n(g.runs)}</span></div>${g.id === 'closed' ? '' : g.list.slice(0, 2).map(phoneCard).join('')}`,
    )
    .join('')}</div>`;
  const urgency = ({ picked = [], second } = {}) =>
    shell({
      second: second ?? line2(scopeLine(all), 'urgency'),
      body: `<div class="hide-phone">${ui.table(cols, urgencyRows(groups, { picked }))}</div>${phoneList}`,
    });

  // ---- grouped by topic: one column per release, a run stands in the column of its release
  const topicCols = [
    { label: ui.check(), width: 36 },
    { label: t('topicRun') },
    { label: `${t('tester')} · ${t('due')}`, width: '17%' },
    ...SCOPE_COLS.map((rel) => ({ label: rel ?? t('noRelease'), width: rel ? '9%' : '8.6%' })),
    { label: t('total'), width: 102, right: true },
    { label: t('state'), width: 118 },
    { label: t('nextStep'), width: 156, right: true },
  ];
  const cell = (list) => {
    if (!list.length) return `<span class="muted" title="${t('notHere')}">—</span>`;
    const s = D.sum(list);
    return `<span class="rel"><span>${ui.bar(s.counts, { height: 7 })}<span class="xs" style="font-weight:400">${ui.testedOf(s)}</span></span></span>`;
  };
  const topicHead = (g, text, level, open) =>
    ui.tr(
      [
        level && g.unfinished ? ui.check() : '',
        `<span class="row" style="padding-left:${(level - 1) * 18}px;gap:6px">${ui.icon(open ? 'ChevronDown' : 'ChevronRight', 16)}<span class="cut" title="${ui.esc(text)}">${text}</span></span>`,
        `<span class="row wrap" style="gap:2px 4px">${ui.overdueCount(g.overdue)}${ui.noTesterCount(g.noTester)}</span>`,
        ...SCOPE_COLS.map((rel) => cell(g.list.filter((r) => r.release === rel))),
        { right: true, html: ui.testedOf(g) },
        {
          span: 2,
          html: `<span class="xs nw" style="font-weight:400" >${t('openRunsOf', { done: n(g.done), n: n(g.runs) })}</span>`,
        },
      ],
      { class: `g${level}${open ? '' : ' shut'}` },
    );
  const topicRun = (r) =>
    ui.tr(
      [
        ui.check(),
        `<span style="display:block;padding-left:28px">${name(r, false)}</span>`,
        `<span class="row">${ui.avatar(r.tester)}<span class="col" style="gap:0"><span class="cut sm ${r.noTester ? 'warn' : ''}">${r.tester ? D.personOf(r.tester).name : t('noTester')}</span><span class="xs nw ${r.overdue ? 'danger' : 'muted'}">${r.due ? ui.date(r.due) : t('noDue')}${r.overdue ? ` · <b>${t('daysLate', { n: r.daysLate })}</b>` : ''}</span></span></span>`,
        ...SCOPE_COLS.map((rel) =>
          r.release === rel
            ? `<span class="col" style="gap:3px">${ui.bar(r.counts, { height: 7 })}<span class="wrapw">${resultText(r.counts)}</span></span>`
            : '',
        ),
        { right: true, html: ui.testedOf(r) },
        state(r),
        { right: true, html: step(r) },
      ],
      { class: 'run' },
    );
  const tree = D.listPage().tree;
  const totalRow = () => {
    const s = D.sum(all);
    return topicHead({ ...s, list: all }, t('allTopics'), 1, true)
      .replace('class="g1"', 'class="sum"')
      .replace(/<svg.*?<\/svg>/, '');
  };
  const topics = (openId) =>
    shell({
      second: line2(scopeLine(all), 'topic'),
      body: ui.table(topicCols, [
        ...tree.flatMap((g) => {
          const open = g.topic.id === openId;
          return [
            topicHead(g, `${g.topic.id} ${g.topic.name}`, 1, open),
            ...(open
              ? g.subs.flatMap((s) => [
                  topicHead(s, x(s.name), 2, true),
                  ...s.list
                    .toSorted(
                      (a, b) =>
                        (a.state === 'done') - (b.state === 'done') ||
                        (a.due ?? '9').localeCompare(b.due ?? '9'),
                    )
                    .map(topicRun),
                ])
              : []),
          ];
        }),
        totalRow(),
      ]),
    });

  // ---- nothing found
  const words = (r) =>
    [
      r.code,
      r.docNo,
      x(r.scenario),
      D.topicOf(r.topic).name,
      subName(r),
      r.build ?? '',
      r.tester ? D.personOf(r.tester).name : '',
    ]
      .join(' ')
      .toLowerCase();
  const find = (list, q) =>
    list.filter((r) =>
      q
        .toLowerCase()
        .split(/\s+/)
        .every((w) => words(r).includes(w)),
    );
  const empty = (q) => {
    if (find(all, q).length) throw new Error(`"${q}" is found, choose another word`);
    const elsewhere = find(old, q).length;
    return shell({
      search: q,
      found: 0, // the numbers of the quick views follow the search
      second: line2(`<span class="num">${t('nRuns', { n: 0 })}</span>`, 'urgency'),
      body: `<div style="border-top:1px solid var(--border);padding:40px 0">${ui.empty(t('emptyTitle', { q }), t('emptyText'), `<p style="margin:10px 0 4px;color:var(--foreground)">${t('emptyElse', { n: elsewhere })}</p><span class="row">${ui.button(t('showThem', { n: elsewhere }), { kind: 'text', size: 's', icon: 'ArrowRight' })}${ui.button(t('clearSearch'), { kind: 'text', size: 's' })}</span>`)}</div>`,
    });
  };
  return { groups, urgency, topics, empty, find, old, all };
};

module.exports = {
  name: 'test-runs',
  tag: 'R1',
  words: require('./test-runs/words.cjs'),
  states: {
    main: (ui, D) => ({ menu: 'testRuns', css: CSS, body: page(ui, D).urgency() }),
    overview: (ui, D) => ({ menu: 'testRuns', css: CSS, body: page(ui, D).topics() }),
    topic: (ui, D) => ({ menu: 'testRuns', css: CSS, body: page(ui, D).topics('02') }),
    empty: (ui, D) => ({ menu: 'testRuns', css: CSS, body: page(ui, D).empty('1.1.6 smoke') }),
    assign: (ui, D) => {
      const p = page(ui, D);
      const ticked = p.groups.find((g) => g.id === 'noTester').list.slice(0, 3);
      return {
        menu: 'testRuns',
        css: `${CSS}${H.CSS}.shade{background:rgb(0 0 0/.35);place-items:stretch end;padding:0}.who.give.side{width:400px;height:100vh;background:var(--card);box-shadow:-8px 0 24px rgb(0 0 0/.18)}.chosen li.m2{display:none}@media (max-height:760px){.chosen li.m2{display:flex}}`,
        body: p.urgency({
          picked: ticked.map((r) => r.id),
          second: ui.bulkBar(ticked.length, [
            ui.button(ui.t('assign'), { kind: 'primary', size: 'xs' }),
            ui.button(ui.t('csvPicked'), { size: 'xs' }),
          ]),
        }),
        // the same chooser as the Team page, here as a side sheet
        overlay: `<div class="shade">${H.chooser(ui, { ticked, team: M.team(), hot: 'tM', cls: 'side', close: ui.iconButton('X', ui.t('close'), { size: 'xs' }) })}</div>`,
      };
    },
  },
  shots: [
    { state: 'main', lang: 'th', width: 1440 },
    { state: 'main', lang: 'en', width: 1440 },
    { state: 'main', lang: 'th', width: 1280 },
    { state: 'overview', lang: 'th', width: 1440 },
    { state: 'overview', lang: 'th', width: 1280 },
    { state: 'topic', lang: 'th', width: 1440, scroll: 330 },
    { state: 'empty', lang: 'th', width: 1440 },
    { state: 'assign', lang: 'th', width: 1440 },
    { state: 'main', lang: 'th', width: 390 },
  ],
};
