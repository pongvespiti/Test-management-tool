// The Defects list: what waits for me comes first; every other view says who has it. The pane carries the next step.
const R = require('./rules.cjs');
module.exports = (ui, D, B) => {
  const { t, x, n } = ui;
  const picked = D.heroDefect.id;
  /** A run code is unique only inside its plan, so the document number stands beside it. */
  const from = (d) => {
    if (d.runId === null) return t('noRunShort');
    const run = D.runOf(d.runId);
    return `${run.docNo} › ${run.code}`;
  };
  const age = (d) =>
    `<span class="${ui.cls('xs num nw', d.age > 3 ? 'warn' : 'muted')}">${d.age ? t('daysOpen', { n: d.age }) : t('today')}</span>`;
  /** Is there a build made after the fix? It does not prove that the build contains the fix, so it only says that it is newer. */
  const newer = (d) => {
    const last = D.BUILDS.filter((b) => b.release === d.release && b.date > d.changed).at(-1);
    return last
      ? `<span class="xs nw" style="color:var(--success)">${t('buildSince', { b: last.id })}</span>`
      : `<span class="xs muted nw">${t('noBuildSince')}</span>`;
  };
  const row = (d, extra = '') =>
    `<li class="${d.id === picked ? 'on' : ''}">${ui.dot(ui.SEVERITY_DOT[d.severity])}<span class="col" style="gap:0;flex:1 1 200px"><b class="cut" title="${ui.esc(x(d.title))}">${x(d.title)}</b><span class="xs muted cut" title="${from(d)}"><span class="mono" style="font-size:12px">${d.key}</span> · ${t(d.severity)} · ${d.release ?? t('noRelease')} · ${from(d)}</span></span>${extra}${age(d)}</li>`;
  const queue = (user) =>
    R.waiting(B.inList(user).all, D.personOf(user))
      .map(
        (g) =>
          `<h3 class="${ui.cls('qg', g.s === 'critical' && 'urgent')}">${t(`g_${g.s}`)} <span class="num">${n(g.list.length)}</span></h3><ul class="q">${g.list.map((d) => row(d, g.s === 'critical' ? ui.defectState(d.status) : g.s === 'resolved' ? newer(d) : '')).join('')}</ul>`,
      )
      .join('');
  /** Outside "Waiting for me" the group no longer says the state, so the row does, with the person who has it. */
  const everyRow = (list) =>
    `<ul class="q">${list
      .map((d) =>
        row(
          d,
          `<span class="st">${ui.defectState(d.status)}</span><span class="ho">${d.assignee ? ui.person(d.assignee, { size: 20 }) : `<span class="warn sm" style="font-weight:600">${t('unassigned')}</span>`}</span>`,
        ),
      )
      .join('')}</ul>`;

  const pane = (user) => {
    const d = D.heroDefectAt('resolved');
    const [, act] = d.evidence;
    const mine = R.turnOf(d) === user;
    return `<aside class="pane"><div class="dmeta"><span class="mono link">${d.key}</span>${ui.defectState(d.status)}${ui.severity(d.severity)}</div><h2 style="font-size:17px;line-height:26px">${x(d.title)}</h2>
    <p class="row wrap sm muted" style="gap:2px 12px">${ui.avatar(d.assignee, { size: 20 })}<span style="margin-left:-6px;color:var(--foreground)">${D.personOf(d.assignee).name}</span><span>${x(D.TEAMS.find((m) => m.id === d.team).name)}</span><span>${t('prio')} ${ui.priority(d.priority)}</span>${ui.releaseChip(d.release)}</p>
    <div class="${ui.cls('panenext', !mine && 'wait')}"><span class="row">${mine ? ui.pill(t('nxYou'), 'blue') : ui.pill(t('nxWait', { who: D.personOf(d.assignee).name }), 'gray')}</span><p class="sm" style="margin:6px 0 10px">${t('nx_resolved')}</p><div class="row">${ui.button(t('doSend'), { kind: mine ? 'primary' : 'outline' })}${ui.button(t('openPage'), { key: 'Enter' })}</div></div>
    <div class="sec" style="margin:0">${ui.pill(t('failedAt', { n: d.step, of: B.S.steps.length }), 'red', { icon: 'X' })}<span class="sm">${x(B.failing.action)}</span></div>
    <div class="panecmp"><div><span class="xs" style="color:var(--success);font-weight:600">${t('shouldBe')}</span><p class="sm">${x(B.failing.expected)}</p>${ui.phoneScreen('25.5', { scale: 0.72 })}</div><div><span class="xs danger" style="font-weight:600">${t('was')}</span><p class="sm">${x(B.failing.note)}</p>${ui.phoneScreen('25', { scale: 0.72 })}</div></div>
    <p class="xs muted">${t('fromRun', B.isFrom(d))} · ${B.by(act)} · Build ${d.foundBuild} · ${D.hero.unit.cls}</p>
    <div><span class="label">${t('cause')}</span><p class="sm">${x(d.rootCause)}</p></div></aside>`;
  };

  /** `view`: "me" (grouped by what to do) or "notClosed" (one list, worst and oldest first). */
  const page = (user, view = 'me') => {
    const all = D.defectsPage(D.DEFAULT_SCOPE);
    const mine = B.inList(user).list;
    const open = all.list.filter((d) => d.isOpen).sort(R.bySeverity);
    const views = [
      { id: 'me', label: t('waitingMe'), count: mine.length },
      { id: 'notClosed', label: t('notClosed'), count: all.open },
      { id: 'verify', label: t('toVerify'), count: all.byState.ready_for_verification },
      { id: 'stuck', label: t('stuck'), count: open.filter((d) => d.age > 3).length },
      { id: 'all', label: t('all'), count: all.total },
    ];
    const SIZE = 25;
    const list = view === 'me' ? mine : open;
    const shown = Math.min(SIZE, list.length);
    const body = view === 'me' ? queue(user) : everyRow(list.slice(0, SIZE));
    return {
      menu: 'defects',
      user,
      body: `${ui.pageHeader({ title: t('defects'), actions: ui.releasePicker({ count: (r) => D.defectsPage([r.id]).open }) + ui.button(t('newDefect'), { kind: 'primary', icon: 'Plus' }) })}
    <div class="card">${ui.filterBar({ search: ui.search(t('findDefect'), { width: 240 }), quick: ui.quickViews(views, view), right: ui.button(t('view'), { icon: 'SlidersHorizontal', size: 's' }), sub: `<span>${t('nDefects', { n: list.length })}</span><span class="sp"></span><span class="muted">${t(view === 'me' ? 'orderMe' : 'orderAll')}</span>` })}<div class="lay"><div style="min-width:0">${body}<p class="xs muted hide-phone" style="padding:12px 16px">${t('listHint')}</p></div>${pane(user)}</div>${ui.pagingFooter({ from: 1, to: shown, total: list.length, page: 1, pages: Math.ceil(list.length / SIZE), size: SIZE })}</div>`,
    };
  };
  return { page, queue };
};
