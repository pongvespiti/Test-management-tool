// The forms that open inside the band: mark resolved, send for verification, retest, and what they say when something is in the way.
module.exports = (ui, D, B) => {
  const { t, x, n } = ui;
  const LIMIT = 2000;
  const counted = (label, text) =>
    `<span class="row" style="justify-content:space-between"><span>${label} <span class="danger">*</span></span><span class="xs muted num" style="font-weight:400">${text.length} / ${n(LIMIT)}</span></span>`;
  /** `note`: what stands above the fields; `action`: the word on the button; `aside`: a second way out. */
  const resolve = ({ note = '', action = 'doResolve', aside = '' } = {}) => {
    const d = D.heroDefectAt('resolved');
    const cause = x(d.rootCause);
    const modify = x(d.modifyPoint);
    return `${note ? `<div style="margin-bottom:12px">${note}</div>` : ''}
    <div class="fixform">
    ${ui.field(counted(t('cause'), cause), `<div class="area" style="min-height:96px">${cause}</div>`, { hint: t('causeHint') })}
    ${ui.field(counted(t('modify'), modify), `<div class="area focus" style="min-height:96px">${modify}</div>`, { hint: t('modifyHint') })}
    <div class="col" style="gap:10px">${ui.field(t('causeType'), ui.select(B.cause(d)), { required: true })}
    ${ui.field(`${t('fixedBuild')} <span class="muted" style="font-weight:400">(${t('optional')})</span>`, ui.select(`<span class="muted">${t('chooseBuild')}</span>`), { hint: t('buildHint') })}</div></div>
    <div class="row wrap" style="margin-top:12px"><span class="input ph" style="flex:1 1 320px;min-width:0"><span class="cut" title="${t('stepComment')}">${t('stepComment')}</span></span>${aside}${ui.button(t('cancel'))}${ui.button(t(action), { kind: 'primary' })}</div>
    <p class="xs muted" style="margin-top:8px">${t('reqMark')} · ${t('draftKept')}</p>`;
  };
  /** Sending needs a build that contains the fix. When there is none, a developer can ask the people who may add one. */
  const send = (d) => {
    const newest = D.BUILDS.filter((b) => b.release === d.release).at(-1);
    return `${ui.banner(`<b>${t('noNewBuild', { r: d.release, at: ui.dateTime(d.resolvedAt) })}</b><br>${t('newestBuild', { b: newest.id, date: ui.date(newest.date) })}`)}
    <div class="row wrap" style="margin-top:12px;align-items:flex-end;gap:12px"><div style="flex:0 1 300px;min-width:200px">${ui.field(t('fixedBuild'), ui.select(`<span class="muted">${t('pickBuild')}</span>`), { required: true })}</div><span class="xs muted" style="flex:1 1 240px">${t('askBuildHint')}</span>${ui.button(t('cancel'))}${ui.button(t('askBuild'), { kind: 'primary', icon: 'Send' })}</div>`;
  };

  /** Steps at the left, the answer at the right, so that nobody scrolls between doing and recording. */
  const RESULT = {
    ok: ['ok', 'Check', 'retestOk'],
    ng: ['ng', 'X', 'retestNg'],
    wait: ['wait', 'Clock', 'retestWaitPick'],
  };
  const retest = (d, { result = 'ok' } = {}) => {
    const pick = (k) => {
      const [look, icon, word] = RESULT[k];
      return `<button class="${ui.cls('pick', result === k && look)}">${ui.icon(icon, 16, 3)}${t(word)}</button>`;
    };
    const box = (v) =>
      `<span class="input s" style="width:46px;justify-content:center">${v}</span>`;
    const wait = result === 'wait';
    const times = `<div class="row wrap" style="gap:6px 8px"><span class="label" style="margin:0">${t('sawAgain')}</span>${box(0)}<span class="muted sm">${t('ofTimes')}</span>${box(3)}<span class="muted sm">${t('times')}</span><span class="xs muted">${t('beforeSeen')}</span></div>`;
    const why = ui.field(t('waitWhy'), ui.select(t('waitNoUnit')), { required: true });
    const note = `<div><span class="label">${t(wait ? 'waitNote' : 'retestNote')} <span class="muted" style="font-weight:400">${t(wait ? 'optional' : 'retestNoteOk')}</span></span><div class="${ui.cls('area', wait && 'ph')}" style="min-height:36px;padding:7px 12px">${t(wait ? 'waitSample' : 'retestSample')}</div></div>`;
    return `<div class="retest"><div class="do"><h3>${t('retestDo')}</h3><p class="sm muted">${t('precondition')}: ${x(B.S.precondition)}</p>${B.stepsList({ look: true })}</div>
    <div class="col" style="gap:11px"><div class="on"><div>${ui.field(t('retestOn'), ui.select(d.fixedBuild, { size: 's' }))}</div><div>${ui.field(t('retestWith'), ui.select(t('unitPhone'), { size: 's' }))}</div></div>
    <div class="picks">${['ok', 'ng', 'wait'].map(pick).join('')}</div>${wait ? why : times}${note}
    <div class="row wrap"><span class="xs muted" style="flex:1 1 180px">${t(wait ? 'waitKeeps' : 'retestKeep', { r: B.run.code })}</span>${wait ? '' : ui.button(t('addShort'), { icon: 'Paperclip' })}${ui.button(t({ ok: 'saveClose', ng: 'saveReopen', wait: 'saveWait' }[result]), { kind: 'primary' })}</div></div></div>`;
  };
  /** A reopened defect says at once what the retest saw. */
  const found = (d) =>
    ui.banner(
      `<b>${t('whatFound')}</b> · ${D.personOf(d.retest.by).name} · ${ui.dateTime(d.retest.at)} · ${t('retestSeen_ng')}<br>${x(d.retest.note)}`,
      { tone: 'error' },
    );
  return { resolve, send, retest, found };
};
