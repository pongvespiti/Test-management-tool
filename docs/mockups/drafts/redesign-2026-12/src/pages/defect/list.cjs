// The Defects list: what waits for me comes first, the pane answers "what is it" and carries the same next step.
const R = require('./rules.cjs');
const queueOf = (ui, D, B, user) => {
  const { t, x, n } = ui;
  const { list: mine } = B.inList(user);
  const picked = D.heroDefect.id;
  const from = (d) => (d.runId === null ? t('noRunShort') : D.runOf(d.runId).code);
  const row = (d) =>
    `<li class="${d.id === picked ? 'on' : ''}">${ui.dot(ui.SEVERITY_DOT[d.severity])}<span class="col" style="gap:0;flex:1"><b class="cut" title="${ui.esc(x(d.title))}">${x(d.title)}</b><span class="xs muted cut"><span class="mono" style="font-size:12px">${d.key}</span> · ${t(d.severity)} · ${d.release ?? t('noRelease')} · ${from(d)}</span></span><span class="${ui.cls('xs num nw', d.age > 3 ? 'warn' : 'muted')}">${d.age ? t('daysOpen', { n: d.age }) : t('today')}</span></li>`;
  const groups = R.ORDER.map((s) => ({ s, list: mine.filter((d) => d.status === s) })).filter(
    (g) => g.list.length,
  );
  return groups
    .map(
      (g) =>
        `<h3 class="qg">${t(`g_${g.s}`)} <span class="muted num">${n(g.list.length)}</span></h3><ul class="q">${g.list.map(row).join('')}</ul>`,
    )
    .join('');
};
module.exports = (ui, D, B, user) => {
  const { t, x } = ui;
  const page = D.defectsPage(D.DEFAULT_SCOPE);
  const { list: mine } = B.inList(user);
  const views = [
    { id: 'me', label: t('waitingMe'), count: mine.length },
    { id: 'notClosed', label: t('notClosed'), count: page.open },
    { id: 'verify', label: t('toVerify'), count: page.byState.ready_for_verification },
    {
      id: 'stuck',
      label: t('stuck'),
      count: page.list.filter((d) => d.isOpen && d.age > 3).length,
    },
    { id: 'all', label: t('all'), count: page.total },
  ];
  const queue = queueOf(ui, D, B, user);
  const d = D.heroDefectAt('resolved');
  const [, act] = d.evidence;
  const pane = `<aside class="pane"><div class="dmeta"><span class="mono link">${d.key}</span>${ui.defectState(d.status)}${ui.severity(d.severity)}</div><h2 style="font-size:17px;line-height:26px">${x(d.title)}</h2>
    <p class="row wrap sm muted" style="gap:2px 12px">${ui.avatar(d.assignee, { size: 20 })}<span style="margin-left:-6px;color:var(--foreground)">${D.personOf(d.assignee).name}</span><span>${x(D.TEAMS.find((m) => m.id === d.team).name)}</span><span>${t('prio')} ${ui.priority(d.priority)}</span>${ui.releaseChip(d.release)}</p>
    <div class="panenext"><span class="row">${ui.pill(t('nxYou'), 'blue')}</span><p class="sm" style="margin:6px 0 10px">${t('nx_resolved')}</p><div class="row">${ui.button(t('doSend'), { kind: 'primary' })}${ui.button(t('openPage'), { key: 'Enter' })}</div></div>
    <div class="sec" style="margin:0">${ui.pill(t('failedAt', { n: d.step, of: B.S.steps.length }), 'red', { icon: 'X' })}<span class="sm">${x(B.failing.action)}</span></div>
    <div class="panecmp"><div><span class="xs" style="color:var(--success);font-weight:600">${t('shouldBe')}</span><p class="sm">${x(B.failing.expected)}</p>${ui.phoneScreen('25.5', { scale: 0.72 })}</div><div><span class="xs danger" style="font-weight:600">${t('was')}</span><p class="sm">${x(B.failing.note)}</p>${ui.phoneScreen('25', { scale: 0.72 })}</div></div>
    <p class="xs muted">${t('fromRun', B.isFrom(d))} · ${B.by(act)} · Build ${d.foundBuild} · ${D.hero.unit.cls}</p>
    <div><span class="label">${t('cause')}</span><p class="sm">${x(d.rootCause)}</p></div></aside>`;
  return {
    menu: 'defects',
    user,
    body: `${ui.pageHeader({ title: t('defects'), actions: ui.releasePicker({ count: (r) => D.defectsPage([r.id]).open }) + ui.button(t('newDefect'), { kind: 'primary', icon: 'Plus' }) })}
    <div class="card">${ui.filterBar({ search: ui.search(t('findDefect'), { width: 240 }), quick: ui.quickViews(views, 'me'), right: ui.button(t('view'), { icon: 'SlidersHorizontal', size: 's' }), sub: `<span>${t('nDefects', { n: mine.length })}</span><span class="sp"></span><span>${t('oldest')}</span>` })}<div class="lay"><div style="min-width:0">${queue}<p class="xs muted hide-phone" style="padding:12px 16px">${t('listHint')}</p></div>${pane}</div>${ui.pagingFooter({ from: 1, to: mine.length, total: mine.length, page: 1, pages: 1 })}</div>`,
  };
};
module.exports.queue = queueOf;
