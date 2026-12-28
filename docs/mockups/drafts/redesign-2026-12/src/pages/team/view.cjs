// The Team page as drawn: one filter bar, the runs at the left, the people at the right.
const D = require('../../data.cjs');
const M = require('./model.cjs');

const CSS = `
.stickbar{position:sticky;top:var(--head);z-index:6;background:var(--card);border-radius:16px 16px 0 0}
.card.team{--stick:117px}
.desk{display:grid;grid-template-columns:minmax(0,1fr) 328px;border-top:1px solid var(--border)}
.desk th{border-top-width:0}
.desk .runs{min-width:0}
.who{position:sticky;top:117px;align-self:start;max-height:calc(100vh - 118px);border-left:1px solid var(--border);display:flex;flex-direction:column;min-width:0}
.who>header{padding:10px 16px 8px;display:flex;flex-direction:column;gap:6px}
.who .plist{overflow:auto;flex:1;min-height:0;scrollbar-width:thin}
.who .pcols,.who .prow{display:grid;grid-template-columns:minmax(0,1fr) 62px 73px 25px;gap:5px;align-items:center;padding:0 16px}
.who .pcols{flex:none;font-size:12px;font-weight:600;color:var(--muted-foreground);background:var(--muted);height:34px;border:solid var(--border);border-width:0 0 1px;white-space:nowrap}

.who .prow{min-height:35px;border-bottom:1px solid var(--divider);width:100%;text-align:left;font-size:13px}
.who .prow.hot{background:var(--accent)}
.who .prow.none{background:#fffaf2}
.who.give .pcols,.who.give .prow{grid-template-columns:minmax(0,1fr) 118px 56px}
.who.give .prow{min-height:44px}
.who.give>header{background:var(--accent);border-bottom:1px solid #c5d2f6}
.who>footer{padding:8px 16px 10px;border-top:1px solid var(--border);font-size:12px;color:var(--muted-foreground);display:flex;flex-direction:column;gap:4px}
.lbar{display:flex;height:8px;border-radius:99px;background:#e9ecef;overflow:hidden;width:100%}
.lbar i{display:block;height:100%}
.r0{background:var(--primary)}.r1{background:#8ea6ef}.r2{background:#868e96}.rx{background:#c9d4f7}
.new{background:repeating-linear-gradient(135deg,var(--primary) 0 3px,#c5d2f6 3px 6px)}
.off{background:repeating-linear-gradient(135deg,#adb5bd 0 2px,#fff 2px 5px)}
td.tk{padding-right:0}
.runs td{height:40px}
.runs tr.g1 td{position:sticky;top:calc(var(--stick) + 34px);z-index:2}
.toasts{right:calc(var(--pad) + 344px)}
.runs tr.run td{height:54px}
.runs tr.given td{background:#f3fbf5}
.runs tr.taken td{background:#fff4e6}
.runs tr.sec td{background:#fbfbfd}
.pcount{color:var(--muted-foreground);font-weight:400}
.phero{padding:12px 16px;display:flex;flex-direction:column;gap:10px;border-bottom:1px solid var(--border)}
.figs{display:grid;grid-template-columns:repeat(6,auto);justify-content:space-between;gap:6px 14px}
.figs>div{display:flex;flex-direction:column}
.figs b{font-size:18px;line-height:24px;font-variant-numeric:tabular-nums;white-space:nowrap}
.figs>div>span{font-size:12px;color:var(--muted-foreground);white-space:nowrap}
.ptab td{height:44px}
.ptab .tot td{font-weight:600;background:var(--muted)}
.only-phone{display:none}
col.wide,th.wide,td.wide{}
.narrow{display:none}
@media (max-width:1300px){col.wide,th.wide,td.wide{display:none}.narrow{display:inline-flex}.wideonly{display:none}.desk{grid-template-columns:minmax(0,1fr) 296px}.who .pcols,.who .prow{grid-template-columns:minmax(0,1fr) 62px 62px 22px;gap:4px;padding:0 12px}.who>header,.who>footer{padding-left:12px;padding-right:12px}.who.give .pcols,.who.give .prow{grid-template-columns:minmax(0,1fr) 98px 54px}}
@media (max-width:639px){.desk{display:block}.who{position:static;height:auto;max-height:none;border-left:0}.only-phone{display:block}.stickbar{position:static}.who .prow{min-height:48px}.who .plist{max-height:none}.who.sheet{align-self:end;background:var(--card);border-radius:16px 16px 0 0;max-height:78vh;overflow:hidden}.who.sheet .plist{overflow:auto}.who.sheet .prow{min-height:56px}.who.sheet .btn{min-height:40px}.toasts{right:12px}}
`;

module.exports = (ui) => {
  const { t, x, n } = ui;

  // ---- small pieces
  const relBar = (parts, max, extra = '') =>
    `<span class="lbar">${parts.map((v, i) => (v ? `<i class="r${i}" style="width:${(v / max) * 100}%"></i>` : '')).join('')}${extra}</span>`;
  const buildChip = (r) =>
    r.build ? `<span class="chip">${r.build}</span>` : ui.releaseChip(r.release);
  const tick = (on) => `<span style="display:grid">${ui.check(on)}</span>`;
  const bar = ({ mode = 'topic', quick = 'all', team, chips = [], search }) => {
    const s = team.sum;
    const seg = ui.segmented([
      { label: t('byTopic'), icon: 'ListTree', on: mode === 'topic' },
      { label: t('byPerson'), icon: 'UsersRound', on: mode === 'person' },
    ]);
    const views =
      mode === 'topic'
        ? [
            ['all', t('all'), s.runs],
            ['noTester', t('noTester'), s.noTester],
            ['overdue', t('overdue'), s.overdue],
            ['unfinished', t('unfinished'), s.unfinished],
          ]
        : [
            ['all', t('quickEveryone'), team.people.length],
            ['late', t('quickLate'), team.people.filter((p) => p.overdue).length],
            ['free', t('quickFree'), team.people.filter((p) => !p.leftAll).length],
          ];
    return `<div class="stickbar">${ui.filterBar({
      search: `${seg}${ui.search(t(mode === 'topic' ? 'searchTeam' : 'searchPerson'), { width: 210, value: search })}`,
      quick: ui.quickViews(
        views.map(([id, label, count]) => ({ id, label, count })),
        quick,
      ),
      chips,
    })}</div>`;
  };

  // ---- the runs
  const COLS = (head) => [
    { label: head.tick ?? '', width: 40 },
    { label: head.name },
    { label: head.who ?? t('tester'), width: head.who ? 160 : 112 },
    { label: t('due'), width: 96 },
    { label: t('tested'), width: 136 },
    { label: t('state'), width: 110, class: 'wide' },
  ];
  const progress = (g, words, state) =>
    `<span class="col" style="gap:3px"><span class="row" style="gap:8px"><span style="flex:1;min-width:0">${ui.bar(g.counts, { height: 7 })}</span><span class="xs">${ui.testedOf(g)}</span></span>${words ? `<span class="row" style="gap:6px">${state ? `<span class="narrow">${ui.runState(state)}</span>` : ''}${state === 'not_started' ? ui.resultWords(g.counts).replace('class="cut', 'class="wideonly cut') : ui.resultWords(g.counts)}</span>` : ''}</span>`;
  const groupRow = (g, name, { level = 1, open = false, on = false, plain = false }) =>
    ui.tr(
      [
        { class: 'tk', html: g.unfinished ? tick(on) : '' },
        ui
          .groupName(
            `${name} <span class="pcount xs">${t('runsDone', { n: n(g.runs), d: n(g.done) })}</span>`,
            { open, level },
          )
          .replace('class="cut"', `class="cut" title="${ui.esc(name)}"`),
        g.noTester ? ui.pill(t('missing', { n: n(g.noTester) }), 'orange') : '',
        g.overdue ? ui.pill(t('late', { n: n(g.overdue) }), 'red') : '',
        progress(g, false),
        { class: 'wide', html: plain ? '' : ui.runState(g.state) },
      ],
      { class: `g${level}` },
    );
  const topicName = (topic) => `${topic.id} ${topic.name}`;
  /** o: { on, given, taken, sub, open, indent, topic } */
  const runRow = (r, o = {}) => {
    const can = M.R.canChangeHands(r);
    const sub = x(D.topicOf(r.topic).subs[r.sub]);
    const extra = [
      buildChip(r),
      o.sub ? `<span>${sub}</span>` : '',
      `<span class="mono" style="font-size:11.5px">${r.docNo}</span>`,
    ].filter(Boolean);
    const undo = ui.button(t('undo'), { icon: 'Undo2', size: 'xs' });
    const who = o.topic
      ? `<span class="col" style="gap:0"><span class="cut sm" title="${topicName(D.topicOf(r.topic))}">${topicName(D.topicOf(r.topic))}</span><span class="cut xs muted" title="${sub}">${sub}</span></span>`
      : o.given
        ? `<span class="col" style="gap:2px;align-items:flex-start">${ui.person(r.tester)}<span class="wideonly xs" style="color:var(--success);font-weight:600">${t('givenRow')}</span><span class="narrow">${undo}</span></span>`
        : r.tester
          ? o.taken
            ? `<span class="col" style="gap:2px">${ui.person(r.tester)}<span class="warn xs" style="line-height:1.35">${t('takenRow')}</span></span>`
            : ui.person(r.tester)
          : can
            ? `<span class="col" style="gap:3px;align-items:flex-start"><span class="warn xs nw">${t('noTester')}</span>${o.on || o.asking ? '' : ui.button(t('nowAssign'), { size: 'xs' })}</span>`
            : `<span class="muted xs">${t('noTester')}</span>`;
    const state = o.given
      ? undo
      : `<span class="col" style="gap:3px;align-items:flex-start">${ui.runState(r.state)}${r.planDone && r.state !== 'done' ? `<span class="xs muted nw">${t('planCompleted')}</span>` : ''}</span>`;
    return ui.tr(
      [
        { class: 'tk', html: can && !o.given ? tick(!!o.on) : '' },
        `<span class="row" style="align-items:flex-start;gap:6px;padding-left:${o.indent ?? 0}px">${ui.icon(o.open ? 'ChevronDown' : 'ChevronRight', 15)}<span class="col" style="gap:2px"><span class="cut" title="${ui.esc(x(r.scenario))}"><a class="mono link">${r.code}</a> ${x(r.scenario)}</span><span class="row wrap xs muted" style="gap:2px 7px">${extra.join('')}</span></span></span>`,
        who,
        ui.due(r),
        progress(r, true, r.state),
        { class: 'wide', html: state },
      ],
      { class: ui.cls('run', o.on && 'sel', o.given && 'given', o.taken && 'taken') },
    );
  };
  const sectionRows = (r) => {
    const names = [...new Set(r.cases.map((c) => c.section))];
    return names.map((s) => {
      const counts = r.cases
        .filter((c) => c.section === s)
        .reduce((acc, c) => ({ ...acc, [c.status]: acc[c.status] + 1 }), M.R.empty());
      const g = { counts, total: M.R.total(counts), tested: M.R.executed(counts) };
      return ui.tr(
        [
          '',
          `<span class="sm" style="padding-left:62px;display:block">${x(D.SECTIONS[s])}</span>`,
          '',
          '',
          progress(g, true),
          { class: 'wide', html: '' },
        ],
        { class: 'sec' },
      );
    });
  };
  const list = (rows, { head = t('colTree'), tickAll = '', fold = true, who } = {}) =>
    ui.table(
      COLS({
        tick: tickAll,
        who,
        name: `<span class="row" style="gap:10px"><span class="cut">${head}</span>${fold ? `<a class="link" style="font-weight:500">${t(fold === 'open' ? 'collapseAll' : 'openAllRows')}</a>` : ''}</span>`,
      }),
      rows,
    );

  // ---- the people
  /** ticked: runs to give; hot: person whose button has the focus; picked: person opened or just served. */
  const panel = (
    team,
    { ticked = [], hot = null, picked = null, one = false, cls: extra = '' } = {},
  ) => {
    const giving = ticked.length > 0;
    const sum = (runs) => runs.reduce((a, r) => a + r.counts.untested, 0);
    const pickedLeft = sum(ticked);
    const late = ticked.filter((r) => r.overdue).length;
    const scale = giving
      ? Math.max(
          ...team.people.map(
            (p) => p.leftAll + sum(ticked.filter((r) => r.tester !== p.person.id)),
          ),
        )
      : team.max;
    const parts = (p) => (one ? [p.left, 0, 0] : p.perRelease);
    const rest = (p) =>
      one && p.leftAll - p.left
        ? `<i class="rx" style="width:${((p.leftAll - p.left) / scale) * 100}%"></i>`
        : '';
    const nobody = team.nobody;
    const givesAway = (p) => ticked.some((r) => r.tester === p.person.id);
    // whose runs are taken: "3 without tester · 3 taken from Tester B"
    const free = ticked.filter((r) => !r.tester).length;
    const takenFrom = team.people.filter(givesAway);
    const source = [
      free && t('srcFree', { n: free }),
      takenFrom.length &&
        t('srcFrom', {
          n: ticked.length - free,
          who: takenFrom.map((p) => p.person.name).join(', '),
        }),
    ]
      .filter(Boolean)
      .join(' · ');
    const row = (p) => {
      const id = p.person?.id ?? null;
      const name = id
        ? ui.person(id)
        : `<span class="row">${ui.avatar(null)}<span class="cut ${p.openRuns || giving ? 'warn' : 'muted'}" style="font-weight:600" title="${t('nobodyRow')}">${t('nobodyRow')}</span></span>`;
      if (!giving)
        return `<button class="${ui.cls('prow', id === picked && (id || picked === 'nobody') && 'hot', !id && p.openRuns && 'none')}">${name}<span class="num nw">${id ? `<b>${n(p.openRuns)}</b><span class="muted"> / ${n(p.runs)}</span>` : `<b>${n(p.openRuns)}</b>`}</span><span class="row" style="gap:7px">${relBar(parts(p), scale, rest(p))}<span class="num" style="min-width:24px;text-align:right;line-height:1.05"><b>${n(one ? p.left : p.leftAll)}</b>${one && p.leftAll - p.left ? `<span class="muted xs"> +${n(p.leftAll - p.left)}</span>` : ''}</span></span><span class="num right">${p.overdue ? `<b class="danger">${n(p.overdue)}</b>` : '<span class="muted">0</span>'}</span></button>`;
      const own = sum(ticked.filter((r) => r.tester === id));
      const gets = id ? pickedLeft - own : 0;
      const after = p.leftAll + gets;
      if (!id && !ticked.some((r) => r.tester)) return '';
      if (!id)
        return `<div class="prow none"><span style="grid-column:span 2">${name}</span>${ui.button(t('takeBackShort'), { size: 'xs' })}</div>`;
      const gone = own && !gets;
      const bars = gone
        ? `<span class="lbar"><i class="r0" style="width:${((p.leftAll - own) / scale) * 100}%"></i><i class="off" style="width:${(own / scale) * 100}%"></i></span>`
        : `<span class="lbar"><i class="r0" style="width:${(p.leftAll / scale) * 100}%"></i><i class="new" style="width:${(gets / scale) * 100}%"></i></span>`;
      return `<div class="${ui.cls('prow', id === hot && 'hot')}">${name}<span class="col" style="gap:3px"><span class="num nw sm">${n(p.leftAll)} → <b>${n(gone ? p.leftAll - own : after)}</b>${p.overdueAll ? ` <span class="danger xs">· ${t('lateShort', { n: p.overdueAll })}</span>` : ''}</span>${bars}</span>${gone ? `<span class="xs muted nw">${t('givesAway')}</span>` : ui.button(t('give'), { size: 'xs', kind: id === hot ? 'primary' : 'outline' }).replace('class="btn', 'style="width:100%" class="btn')}</div>`;
    };
    const legend = one
      ? `<span class="row wrap" style="gap:4px 12px"><span class="row" style="gap:5px"><span class="sq r0"></span>${team.scope[0] ?? t('noRelease')}</span><span class="row" style="gap:5px"><span class="sq rx"></span>+ ${t('otherRel')}</span></span>`
      : `<span class="row wrap" style="gap:4px 12px">${M.REL.map((r, i) => `<span class="row" style="gap:5px"><span class="sq r${i}"></span>${r ?? t('noRelease')}</span>`).join('')}</span>`;
    const head = giving
      ? `<div class="row"><h2>${t('giveTitle')}</h2><span class="sp"></span>${ui.button(t('clear'), { kind: 'ghost', size: 'xs' })}</div><p class="sm">${t('picked', { n: n(ticked.length), c: n(pickedLeft), m: ui.minutes(M.minutesOf(ticked)) })}</p><p class="xs">${source}</p>${late ? `<p class="xs danger">${t('lateGoes', { n: late })}</p>` : ''}<div class="row" style="gap:8px">${ui.search(t('findPerson'), {})}<span class="muted xs nw">${t('due')}</span>${ui.select(t('keepDueShort'), { size: 's', width: 92 })}</div>`
      : `<div class="row"><h2>${t('people')} <span class="pcount sm">${n(team.people.length)}</span></h2><span class="sp"></span>${ui.button(t('leastFirst'), { kind: 'ghost', size: 'xs', after: 'ArrowUpDown' })}</div>${one ? `<p class="xs muted">${t('plusOther')}</p>` : ''}`;
    const cols = giving
      ? `<div class="pcols"><span>${t('colPerson')}</span><span>${t('colAfter')}</span><span></span></div>`
      : `<div class="pcols"><span>${t('colPerson')}</span><span>${t('colRuns')}</span><span>${t('colLeft')}</span><span class="right">${t('colLate')}</span></div>`;
    const foot = giving
      ? ''
      : `<footer><span class="row"><b style="color:var(--foreground)">${t('wholeTeam')}</b><span class="sp"></span><span class="num">${t('casesLeft', { n: n(team.left) })} · ${ui.minutes(team.minutes)}</span></span>${legend}<span>${t('hintTick')}</span></footer>`;
    return `<aside class="${ui.cls('who', giving && 'give', extra)}"><header>${head}</header>${cols}<div class="plist">${row(nobody)}${[...team.people.filter(givesAway), ...team.people.filter((p) => !givesAway(p))].map(row).join('')}</div>${foot}</aside>`;
  };

  // ---- everybody, full width
  const sq = (i) => `<span class="sq r${i}" style="margin-right:5px;vertical-align:-1px"></span>`;
  const hours = (m) =>
    `<span class="nw">${m < 60 ? t('min', { m }) : t('h', { h: m < 600 ? (Math.round(m / 6) / 10).toString() : Math.round(m / 60) })}</span>`;
  const peopleTable = (team) => {
    const cols = [
      { label: t('colPerson'), width: '14.5%' },
      { label: t('runsHeld'), right: true, width: '7%' },
      { label: t('done'), right: true, width: '5%' },
      { label: t('stillOpen'), right: true, width: '5%' },
      { label: t('overdue'), right: true, width: '7.5%' },
      { label: t('tested'), right: true, width: '9.5%' },
      {
        label: `${t('colLeft')} ${ui.icon('ArrowDown', 12)}`.replace(
          '<svg',
          '<svg style="display:inline;vertical-align:-2px"',
        ),
        width: '12.5%',
      },
      { label: `${sq(0)}1.1.8`, right: true, width: '5.5%' },
      { label: `${sq(1)}1.1.7`, right: true, width: '5.5%' },
      { label: `${sq(2)}${t('noRelease')}`, right: true, width: '9.5%' },
      { label: t('timeLeft'), right: true, width: '7.5%' },
      { label: 'NG', right: true, width: '4.5%' },
      { label: t('last7'), right: true },
    ];
    const rows = [team.nobody, ...[...team.people].reverse()].map((p) =>
      ui.tr(
        [
          p.person
            ? ui.person(p.person.id)
            : `<span class="row">${ui.avatar(null)}<b class="warn cut" title="${t('nobodyRow')}">${t('nobodyRow')}</b></span>`,
          num(`<b>${n(p.runs)}</b>`),
          num(n(p.done)),
          num(n(p.openRuns)),
          num(p.overdue ? `<b class="danger">${n(p.overdue)}</b>` : grey(0)),
          num(p.total ? ui.testedOf(p) : grey(0)),
          `<span class="row">${relBar(p.perRelease, team.max)}<b class="num right" style="min-width:32px">${n(p.left)}</b></span>`,
          ...p.perRelease.map((v) => num(v ? n(v) : grey(0))),
          num(p.minutes ? hours(p.minutes) : grey('–')),
          num(p.counts.ng ? `<span class="danger">${n(p.counts.ng)}</span>` : grey(0)),
          num(p.last7 ? n(p.last7) : grey(0)),
        ],
        { class: p.person ? '' : 'g2' },
      ),
    );
    const s = team.sum;
    rows.push(
      ui.tr(
        [
          t('wholeTeam'),
          num(n(s.runs)),
          num(n(s.done)),
          num(n(M.open(team.runs).length)),
          num(n(s.overdue)),
          num(ui.testedOf(s)),
          num(n(team.left)),
          ...M.REL.map((rel) => num(n(M.leftOf(team.runs.filter((r) => r.release === rel))))),
          num(hours(team.minutes)),
          num(n(s.counts.ng)),
          num(n(s.last7)),
        ],
        { class: 'tot' },
      ),
    );
    return `<div class="ptab">${ui.table(cols, rows)}</div>`;
  };
  const num = (html) => ({ right: true, class: 'num', html: String(html) });
  const grey = (v) => `<span class="muted">${v}</span>`;

  // ---- one person
  const personHead = (p) => {
    const split = M.REL.map((rel, i) =>
      p.perRelease[i] ? `${rel ?? t('noRelease')}: ${n(p.perRelease[i])}` : '',
    ).filter(Boolean);
    const figs = [
      [t('runsHeld'), n(p.runs)],
      [t('stillOpen'), n(p.openRuns)],
      [t('overdue'), p.overdue ? `<span class="danger">${n(p.overdue)}</span>` : '0'],
      [split.join(' · ') || t('colLeft'), t('casesLeft', { n: n(p.left) })],
      [t('timeLeft'), ui.minutes(p.minutes)],
      [t('last7Long'), t('nCases', { n: n(p.last7) })],
    ];
    return `<div class="phero"><div class="row">${ui.button(t('allPeople'), { kind: 'ghost', size: 's', icon: 'ArrowLeft' })}${ui.avatar(p.person.id, { size: 32 })}<h2>${p.person.name}</h2><span class="muted sm">${ui.role(p.person.id)}</span><span class="sp"></span>${ui.iconButton('ChevronUp', t('prevPerson'), { kind: 'outline' })}${ui.iconButton('ChevronDown', t('nextPerson'), { kind: 'outline' })}${ui.button(t('openWork'), { size: 's', after: 'ArrowRight' })}</div><div class="figs">${figs.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('')}</div></div>`;
  };
  const byDue = (a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.id - b.id;
  // ---- phone
  const topicCard = (g, { open = false, on = false } = {}) =>
    ui.listCard({
      title: `<span class="row">${tick(on)}${ui.icon(open ? 'ChevronDown' : 'ChevronRight', 16)}<span>${topicName(g.topic)}</span></span>`,
      meta: `<span>${t('runsDone', { n: n(g.runs), d: n(g.done) })}</span>${g.noTester ? ui.pill(t('missing', { n: g.noTester }), 'orange') : ''}${g.overdue ? ui.pill(t('late', { n: g.overdue }), 'red') : ''}`,
      body: progress(g, false),
    });
  const runCard = (r, { on = false } = {}) =>
    `<div style="${on ? 'background:var(--accent)' : ''}">${ui.listCard({
      title: `<span class="row">${tick(on)}<span class="cut" title="${ui.esc(x(r.scenario))}"><a class="mono link">${r.code}</a> ${x(r.scenario)}</span></span>`,
      state: ui.runState(r.state),
      meta: `${buildChip(r)}<span>${x(D.topicOf(r.topic).subs[r.sub])}</span><span class="mono" style="font-size:11.5px">${r.docNo}</span><span>${t('due')} ${r.due ? ui.date(r.due) : t('noDue')}</span>${r.overdue ? `<b class="danger">${t('daysLate', { n: r.daysLate })}</b>` : ''}`,
      body: progress(r, true),
    })}</div>`;
  /** The people panel as a sheet from below. */
  const sheet = (team, ticked) =>
    `<div class="shade" style="place-items:end stretch;padding:0">${panel(team, { ticked, hot: 'tM', cls: 'sheet' })}</div>`;
  const line = (html) => `<div class="foot muted">${html}</div>`;

  const sums = (team) =>
    `<div class="foot"><b class="nw">${t('sumAll')}</b>${ui.legend(team.sum.counts)}</div>`;

  const header = (picker) =>
    ui.pageHeader({ title: t('team'), subtitle: t('sub'), actions: picker });
  const desk = (left, right) => `<div class="desk"><div class="runs">${left}</div>${right}</div>`;
  const card = (html) => `<div class="card team">${html}</div>`;

  return {
    CSS,
    bar,
    groupRow,
    topicName,
    runRow,
    sectionRows,
    list,
    panel,
    peopleTable,
    personHead,
    byDue,
    line,
    sums,
    topicCard,
    runCard,
    sheet,
    header,
    desk,
    card,
    relBar,
    progress,
    buildChip,
    tick,
  };
};
module.exports.CSS = CSS;
