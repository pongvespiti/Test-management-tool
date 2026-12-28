// "Report a defect" opened from an NG step of a run: the tester checks what TMT filled in and presses once.
const LEVELS = ['critical', 'major', 'minor', 'trivial'];
/** `known`: the defect that is already open for the same step, if there is one. */
module.exports = (ui, D, B, { known = null } = {}) => {
  const { t, x, icon } = ui;
  const d = D.heroDefectAt('new');
  const f = B.isFrom(d);
  const env = D.hero.environment.flatMap((g) => g.values);
  const ctx = { ...f, n: d.step };
  const chips = (list, on, draw) =>
    `<span class="lv">${list.map((v) => `<button class="${v === on ? 'on' : ''}">${draw(v)}</button>`).join('')}</span>`;
  const file = (thumb, name, sub, by) =>
    `<div class="filecard">${ui.check(true)}${thumb}<span class="col" style="gap:0"><b class="sm cut" title="${name}">${name}</b><span class="xs muted">${sub}</span><span class="xs muted">${by}</span></span></div>`;
  const [exp, act, vid] = d.evidence;
  const thumb = (v) => `<span style="flex:none">${ui.phoneScreen(v, { scale: 0.36 })}</span>`;
  const auto = (name, text) =>
    `<li><span style="color:var(--success)">${icon('Check', 14, 3)}</span><span class="muted">${name}</span><span class="cut" title="${text}">${text}</span></li>`;
  const often = `<div class="row"><span class="input s" style="width:46px;justify-content:center">3</span><span class="muted sm">${t('ofTimes')}</span><span class="input s" style="width:46px;justify-content:center">3</span><span class="muted sm">${t('times')}</span></div>`;
  const warning = known
    ? `<div style="margin-bottom:14px">${ui.banner(`<b>${t('known', { key: known.key })}</b><br>${x(known.title)} · ${t(`d_${known.status}`)} · ${D.personOf(known.assignee).name}`, { actions: [ui.button(t('openIt'), { size: 's' }), ui.button(t('linkNg', { key: known.key }), { kind: 'primary', size: 's' })] })}</div>`
    : '';
  const body = `${warning}<div class="logform"><div class="col" style="gap:14px">
    ${ui.field(t('title'), `<div class="input focus">${x(d.title)}</div>`, { required: true, hint: t('titleHint') })}
    <div class="two">${ui.field(t('shouldBe'), `<div class="area">${x(B.failing.expected)}</div>`)}${ui.field(t('was'), `<div class="area">${B.actual(d)}</div>`, { required: true })}</div>
    <div class="row wrap" style="gap:8px 14px"><span class="label" style="margin:0">${t('howOften')}</span>${often}</div>
    <div><span class="label">${t('filesTitle')} <span class="muted" style="font-weight:400">${t('nOf', { n: 3, of: 3 })}</span></span><div class="files">${file(thumb('25.5'), t('shouldBe'), t('fromCase', f), D.personOf(exp.by).name)}${file(thumb('25'), t('was'), t('fromRun', f), D.personOf(act.by).name)}${file(`<span class="vid" style="width:34px;height:46px">${icon('Play', 14)}</span>`, vid.name, t('videoOf', { ...f, len: vid.length }), D.personOf(vid.by).name)}<div class="drop">${icon('Upload', 16)}${t('addFile')}</div></div></div></div>
    <div class="col" style="gap:14px">
    ${ui.field(
      t('severity'),
      chips(LEVELS, 'major', (v) => ui.severity(v)),
      { hint: t('sevHint') },
    )}
    ${ui.field(
      t('priority'),
      chips(['high', 'medium', 'low'], 'high', (v) => ui.priority(v)),
    )}
    ${ui.field(t('sendTo'), ui.select(t('sendToNobody')), { hint: t('sendToHint') })}
    <div class="auto"><div class="row"><b class="sm" style="flex:1">${t('autoTitle')}</b>${ui.button(t('editAll'), { kind: 'text', size: 'xs' })}</div><ul>${auto(t('release'), d.release)}${auto('Build', d.foundBuild)}${auto(t('unitTested'), D.hero.unit.cls)}${auto(
      t('environment'),
      `${env.length} · ${env
        .filter((v) => v.pinned)
        .map((v) => v.value)
        .join(', ')}`,
    )}${auto(t('allSteps'), t('autoSteps'))}</ul></div>
    <a class="link sm">+ ${t('addDetails')}</a></div></div>`;
  const dialog = ui.dialog({
    title: t('newDefect'),
    hint: t('from', { ...f }),
    body,
    width: 1060,
    left: known
      ? `<span class="sm muted hide-phone">${t('knownHint')}</span>`
      : `<span class="sm row hide-phone" style="color:var(--success)">${icon('CircleCheck', 16)}<span class="muted">${t('sureNew')}</span></span>`,
    footer: [
      ui.button(t('cancel')),
      known
        ? ui.button(t('reportAnyway'), { icon: 'Bug' })
        : ui.button(t('newDefect'), { kind: 'primary', icon: 'Bug' }),
    ],
  });
  /** What stands behind the dialog: only enough of the run to see where the button was pressed. */
  const behind = `${ui.pageHeader({ title: x(B.run.scenario), crumbs: [t('testRuns'), `<span class="mono">${B.run.code}</span>`], badges: ui.releaseChip(B.run.release) + ui.runState(B.run.state) })}<section class="card p"><h2 style="margin-bottom:10px"><span class="mono">${B.S.code}</span> ${t('runSteps')}</h2>${B.stepsList()}</section>`;
  return { ctx, dialog, behind };
};
