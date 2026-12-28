// The parts of the defect page. Every part takes the defect in its state, so all pictures say the same thing.
const R = require('./rules.cjs');
module.exports = (ui, D) => {
  const { t, x, icon } = ui;
  const S = D.hero.failedCase;
  const run = D.heroRun;
  const failing = S.steps[2];
  const isFrom = (d) => ({ p: run.docNo, r: run.code, c: S.code, s: d.step, b: d.foundBuild });
  /** The report text ends with how often it was seen; the page shows that as its own value. */
  const actual = (d) => x(d.actual).replace(/ (เกิด 3 จาก 3 ครั้ง|Seen 3 of 3 times\.)$/, '');
  const cause = (d) => x(D.ROOT_CAUSES[d.rootCauseType]);
  const seen = ui.pill(t('seen'), 'red');
  const video = (d) => d.evidence.find((e) => e.kind === 'video');

  const place = ({ view, n, of }) =>
    `<div class="back"><a>${icon('ArrowLeft', 15)}${t('backTo', { view, n: of })}</a><span class="sp"></span><span class="muted sm num">${t('placeOf', { n, of })}</span>${ui.iconButton('ChevronUp', t('prevDefect'), { kind: 'outline' })}${ui.iconButton('ChevronDown', t('nextDefect'), { kind: 'outline' })}</div>`;
  const head = (d, { canEdit = true } = {}) =>
    `<header class="dhead"><div style="flex:1;min-width:0"><div class="dmeta"><span class="mono link" style="font-size:14px">${d.key}</span>${ui.defectState(d.status)}${ui.severity(d.severity)}<span class="muted">${t('prio')} ${ui.priority(d.priority)}</span><span class="muted">${d.isOpen ? t('openedFor', { n: d.age }) : d.age ? t('tookDays', { n: d.age }) : t('tookNone')}</span>${ui.releaseChip(d.release)}<span class="hide-phone muted">${D.topicOf(d.topic).id} ${D.topicOf(d.topic).name}</span></div><h1>${x(d.title)}</h1></div><div class="only-phone">${ui.iconButton('Ellipsis', t('moreActions'), { kind: 'outline' })}</div><div class="row hide-phone">${ui.iconButton('Link', t('copyLink'), { kind: 'outline', size: '' })}${canEdit ? ui.button(t('editDefect'), { icon: 'Pencil' }) + ui.iconButton('Ellipsis', t('moreActions'), { kind: 'outline', size: '' }) : ''}</div></header>`;

  const path = (d) => {
    const dates = {};
    for (const h of d.history) dates[h.what === 'created' ? 'new' : h.to] = h.at;
    if (d.status === 'rejected')
      return `<ol class="path"><li class="past">${t('d_new')} <small>${ui.date(dates.new)}</small></li><li class="now bad">${t('d_rejected')} <small>${ui.date(dates.rejected)}</small></li></ol>`;
    const at = R.indexOf(d.status);
    return `<ol class="path">${R.PATH.map((s, i) => {
      const bad = i === at && d.status === 'reopened';
      const key = bad ? 'reopened' : s;
      const c = ui.cls(
        i < at && 'past',
        i === at && 'now',
        bad && 'bad',
        d.status === 'closed' && i === at && 'end',
      );
      // a step that was reached before the defect came back keeps its date, marked as the earlier one
      const day = dates[key] ? ui.date(dates[key]) : '';
      return `<li class="${c}">${t(`d_${key}`)} <small>${day && i > at ? t('earlier', { date: day }) : day}</small></li>`;
    }).join('')}</ol>`;
  };
  /** The band: where the defect is, whose turn it is, what to do, and the form of that step under it. */
  const band = (d, user, { work = '', say, button, plain = false } = {}) => {
    const step = R.STEP[d.status];
    const turn = R.turnOf(d);
    const role = D.personOf(user).role;
    const mine = turn === user || (turn === 'lead' && role === 'lead');
    const reader = role === 'viewer' || role === 'manager';
    const who = turn === 'lead' ? t('leadWord') : turn ? D.personOf(turn).name : '';
    const line =
      say ??
      t(`nx_${d.status}`, {
        b: d.fixedBuild ?? '',
        date: ui.date(d.changedAt),
        who: D.personOf(d.history.at(-1).by).name,
        why: d.history.at(-1).note ? ui.x(d.history.at(-1).note) : '',
      });
    const state = !turn
      ? ui.pill(t('nxNobody'), 'green', { icon: 'Check' })
      : mine
        ? ui.pill(t('nxYou'), 'blue')
        : ui.pill(t('nxWait', { who }), 'gray');
    const main =
      button ??
      (step.act && !reader
        ? ui.button(t(step.act), { kind: mine && d.status !== 'rejected' ? 'primary' : 'outline' })
        : '');
    const phoneStep =
      R.indexOf(d.status) < 0
        ? ''
        : `<span class="muted xs only-phone">${t('stepOf', { n: R.indexOf(d.status) + 1 })}</span>`;
    return `<section class="card band">${path(d)}<div class="next">${turn ? ui.avatar(turn, { size: 32 }) : `<span style="color:var(--success)">${icon('CircleCheck', 26)}</span>`}<div class="say">${state}${phoneStep}<span class="line">${line}</span></div>${reader ? `<span class="muted sm">${t('viewerNote')}</span>` : `${step.others.length ? ui.button(t('otherSteps'), { kind: 'ghost', after: 'ChevronDown' }) : ''}${main}`}</div>${work ? `<div class="${ui.cls('work', plain && 'plain')}">${work}</div>` : ''}</section>`;
  };

  /** Sketch A only: the workflow as a card in the side column, as today. */
  const sideFlow = (d) =>
    `<section class="card p"><h2 style="margin-bottom:10px">${t('state')}</h2><ol class="col" style="gap:5px">${R.PATH.map((s, i) => `<li class="row sm ${i > R.indexOf(d.status) ? 'muted' : ''}">${ui.dot(i < R.indexOf(d.status) ? '#8ecfa0' : i === R.indexOf(d.status) ? 'var(--primary)' : '#dfe3e8')}${t(`d_${s}`)}</li>`).join('')}</ol><div class="row wrap" style="margin-top:12px">${ui.button(t('doSend'), { kind: 'primary', size: 's' })}${ui.button(t('doReopen'), { size: 's' })}</div></section>`;

  const half = (good, picture, text, extra, src) =>
    `<div class="half ${good ? 'good' : 'bad'}"><h3>${icon(good ? 'Check' : 'X', 15, 3)}${t(good ? 'shouldBe' : 'was')}</h3><div><span class="pic">${ui.phoneScreen(picture, { scale: 0.74 })}</span><div class="txt"><p>${text}</p>${extra}<span class="src">${src}</span></div></div></div>`;
  const by = (e) => `${D.personOf(e.by).name} · ${ui.dateTime(e.at)}`;
  const compare = (d) => {
    const f = isFrom(d);
    const [exp, act] = d.evidence;
    return `<div class="cmp">${half(true, '25.5', x(failing.expected), '', `${t('fromCase', f)}<br>${by(exp)}`)}${half(false, '25', actual(d), `<span>${seen}</span>`, `${t('fromRun', f)}<br>${by(act)}<br>Build ${d.foundBuild} · ${D.hero.unit.cls}`)}</div>`;
  };
  /** `look`: while testing again the step is not failed, it is the one to look at. */
  const stepsList = ({ look = false } = {}) =>
    `<ol class="steps"><li class="cap"><span></span><span>${t('stepWord')}</span><span>${t('shouldBe')}</span></li>${S.steps.map((s, i) => `<li class="${s.status === 'ng' ? 'no' : ''}"><span class="n num">${i + 1}</span><span>${x(s.action)}</span><span class="${s.status === 'ng' ? '' : 'muted'}">${x(s.expected)}${s.status === 'ng' ? ` <b class="danger nw">${icon(look ? 'Eye' : 'X', 12, 3).replace('<svg', '<svg style="display:inline;vertical-align:-1px"')} ${t(look ? 'lookHere' : 'failedHere')}</b>` : ''}</span></li>`).join('')}</ol>`;
  const videoCard = (d) => {
    const v = video(d);
    return `<div class="filecard"><span class="vid">${icon('Play', 18)}</span><span class="col" style="gap:1px"><b class="cut sm" title="${v.name}">${v.name}</b><span class="xs muted">${t('videoOf', { ...isFrom(d), len: v.length })}</span><span class="xs muted">${by(v)}</span></span></div>`;
  };
  const failed = (d, { canAdd = true, steps = true } = {}) =>
    `<section class="card p"><div class="sec"><h2>${t('failedTitle')}</h2>${ui.pill(t('failedAt', { n: d.step, of: S.steps.length }), 'red', { icon: 'X' })}<span style="flex:1 1 120px;min-width:0" class="sm">${x(failing.action)}</span>${ui.button(t('compare'), { icon: 'Columns2', size: 's' })}${ui.button(t('openStep'), { icon: 'ExternalLink', size: 's' })}</div>${compare(d)}
    ${steps ? `<h3 class="label" style="margin:14px 0 4px">${t('allSteps')}</h3><p class="sm muted" style="padding:0 10px 4px">${t('precondition')}: ${x(S.precondition)}</p>${stepsList()}` : ''}
    <h3 class="label" style="margin:14px 0 8px">${t('moreFiles')}</h3><div class="files">${videoCard(d)}${canAdd ? `<div class="drop">${icon('Upload', 16)}${t('addFile')}</div>` : ''}</div></section>`;

  const retestLine = (d) =>
    d.retest
      ? `<span class="row wrap" style="gap:4px 8px">${ui.resultPill(d.retest.result)}<span>${D.personOf(d.retest.by).name} · ${ui.dateTime(d.retest.at)}<br><span class="xs muted">${t(`retestSeen_${d.retest.result}`)} · ${t('unitPhone')}</span></span></span>`
      : `<span class="muted">${t('retestWait')}</span>`;
  const fix = (d, { canEdit = true } = {}) =>
    d.rootCause
      ? `<section class="card p"><div class="sec"><h2>${t('fixTitle')}</h2>${ui.pill(t('fixRound', { n: 1 }), d.retest?.result === 'ng' ? 'red' : 'gray')}<span class="sm muted" style="flex:1">${t('fixedBy', { who: D.personOf(d.assignee).name, date: ui.dateTime(d.resolvedAt) })}</span>${canEdit ? ui.button(t('editFix'), { icon: 'Pencil', size: 's' }) : ''}</div><div class="two"><div><span class="label">${t('cause')}</span><p>${x(d.rootCause)}</p><p style="margin-top:6px">${ui.pill(cause(d), 'quiet')}</p></div><div><span class="label">${t('modify')}</span><p>${x(d.modifyPoint)}</p></div><div><span class="label">${t('fixedBuild')}</span>${d.fixedBuild ? `<span class="mono">${d.fixedBuild}</span>` : `<span class="muted">${t('noFixBuild')}</span>`}</div><div><span class="label">${t('retestOf')}</span>${retestLine(d)}</div></div></section>`
      : '';

  const EVENT = {
    new: 'Bug',
    open: 'CircleCheck',
    assigned: 'UserPlus',
    in_progress: 'Wrench',
    resolved: 'Check',
    ready_for_verification: 'Send',
    closed: 'CircleCheck',
    reopened: 'RotateCcw',
    rejected: 'Ban',
  };
  const timeline = (d, { canWrite = true } = {}) => {
    const steps = d.history.map((h) => {
      const key = h.what === 'created' ? 'created' : h.back ? 'sentBack' : h.to;
      const text = t(`h_${key}`, {
        ...isFrom(d),
        b: d.fixedBuild ?? '',
        who: h.who ? D.personOf(h.who).name : '',
        ...(key === 'resolved' ? { c: cause(d) } : {}),
      });
      return {
        at: h.at,
        html: `<li><span class="ev">${icon(EVENT[h.to ?? 'new'], 13)}</span><span><b>${D.personOf(h.by).name}</b> ${text}${h.note ? `<span class="bub" style="display:block">${x(h.note)}</span>` : ''}</span><time class="num">${ui.dateTime(h.at)}</time></li>`,
      };
    });
    const talk = d.comments.map((c) => ({
      at: c.at,
      html: `<li>${ui.avatar(c.by)}<span><b>${D.personOf(c.by).name}</b><span class="bub" style="display:block">${x(c.text)}</span></span><time class="num">${ui.dateTime(c.at)}</time></li>`,
    }));
    const all = [...steps, ...talk].sort((a, b) => (a.at < b.at ? 1 : -1));
    return `<section class="card p"><div class="sec"><h2 class="talk">${t('talk')}</h2>${ui.segmented(
      [
        { label: t('all'), on: true, count: all.length },
        { label: t('onlyComments'), count: talk.length },
        { label: t('onlySteps'), count: steps.length },
      ],
    )}</div>${canWrite ? `<div class="row"><span class="input ph" style="flex:1;min-width:0">${t('writeComment')}<span class="hide-phone">&nbsp;${t('sendKey')}</span></span>${ui.iconButton('Paperclip', t('addShort'), { kind: 'outline', size: '' })}${ui.button(t('send'))}</div>` : ''}<ol class="tl">${all.map((i) => i.html).join('')}</ol></section>`;
  };

  const facts = (rows) =>
    `<dl class="facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const who = (id) =>
    `${ui.avatar(id, { size: 20 })}<span class="cut">${D.personOf(id).name}</span>`;
  const rail = (d, { canEdit = true } = {}) => {
    const env = D.hero.environment.flatMap((g) => g.values);
    const pinned = env.filter((v) => v.pinned);
    const team = D.TEAMS.find((m) => m.id === d.team);
    return `<aside class="rail col" style="gap:16px"><section class="card"><div class="row" style="margin-bottom:8px"><h2 style="flex:1;margin:0">${t('people')}</h2>${canEdit && d.assignee && d.status !== 'closed' ? ui.button(`${t('change')}…`, { size: 'xs' }) : ''}</div>${facts(
      [
        [
          t('assignee'),
          d.assignee ? who(d.assignee) : `<span class="warn">${t('unassigned')}</span>`,
        ],
        ...(team ? [[t('fixingTeam'), x(team.name)]] : []),
        [t('reporter'), who(d.reporter)],
      ],
    )}</section>
    <section class="card"><h2>${t('where')}</h2>${facts([['Build', `<span class="mono">${d.foundBuild}</span>`], ...pinned.map((v) => [v.label, `<span class="cut">${v.value}</span>`])])}<p style="margin-top:9px"><a class="link sm">${t('moreValues', { n: env.length - pinned.length })}</a></p></section>
    <section class="card"><h2>${t('links')}</h2>${facts([
      [t('run'), `<a class="mono link">${run.code}</a>`],
      [t('caseWord'), `${ui.resultPill('ng')}<a class="mono link">${S.code}</a>`],
      [t('plan'), `<a class="mono link" style="font-size:12px">${run.docNo}</a>`],
    ])}${canEdit ? `<p style="margin-top:9px"><a class="link sm">${t('linkResult')}</a></p>` : ''}</section></aside>`;
  };

  /** Where the defect stands in the list it was opened from. */
  // `shown`: the state this picture draws the sample defect in, so its place in the queue fits.
  const inList = (user, shown = 'resolved') => {
    const all = D.defectsPage(D.DEFAULT_SCOPE).list.map((d) =>
      d.id === D.heroDefect.id ? { ...d, status: shown } : d,
    );
    const list = R.waitsFor(all, D.personOf(user));
    return { all, list, n: list.findIndex((d) => d.id === D.heroDefect.id) + 1 };
  };
  return {
    S,
    run,
    failing,
    isFrom,
    actual,
    cause,
    seen,
    by,
    place,
    head,
    band,
    path,
    sideFlow,
    failed,
    compare,
    stepsList,
    videoCard,
    fix,
    timeline,
    rail,
    facts,
    inList,
  };
};
