// The forms that open inside the band: mark resolved, retest, and the same with a conflict.
module.exports = (ui, D, B) => {
  const { t, x } = ui;
  const resolve = ({ conflict = '' } = {}) => {
    const d = D.heroDefectAt('resolved');
    return `${conflict}
    <div class="fixform">
    ${ui.field(t('cause'), `<div class="area" style="min-height:96px">${x(d.rootCause)}</div>`, { required: true, hint: t('causeHint') })}
    ${ui.field(t('modify'), `<div class="${ui.cls('area', !conflict && 'focus')}" style="min-height:96px">${x(d.modifyPoint)}</div>`, { required: true, hint: t('modifyHint') })}
    <div class="col" style="gap:10px">${ui.field(t('causeType'), ui.select(B.cause(d)), { required: true })}
    ${ui.field(`${t('fixedBuild')} <span class="muted" style="font-weight:400">(${t('optional')})</span>`, ui.select(`<span class="muted">${t('chooseBuild')}</span>`), { hint: t('buildHint') })}</div></div>
    <div class="row wrap" style="margin-top:12px"><span class="xs muted" style="flex:1">${t('reqMark')} · ${t('draftKept')}</span>${ui.button(t('cancel'))}${ui.button(t('doResolve'), { kind: 'primary' })}</div>`;
  };
  const retest = (d, { result = 'ok' } = {}) =>
    `<p class="sm" style="margin-bottom:8px">${t('retestDo', { x: x(B.failing.expected) })}</p>
    <div class="row wrap" style="align-items:flex-end;gap:12px"><span class="row picks"><button class="${ui.cls('pick', result === 'ok' && 'ok')}">${ui.icon('Check', 16, 3)}${t('retestOk')}</button><button class="${ui.cls('pick', result === 'ng' && 'ng')}">${ui.icon('X', 16, 3)}${t('retestNg')}</button></span>
    <div style="flex:1 1 280px;min-width:0"><span class="label">${t('retestNote')} <span class="muted" style="font-weight:400">${t('retestNoteOk')}</span></span><div class="area" style="min-height:36px;padding:7px 12px">${t('retestSample')}</div></div></div>
    <div class="row wrap" style="margin-top:12px"><span class="xs muted" style="flex:1 1 240px">${t('retestKeep', { r: B.run.code, b: d.foundBuild })}</span>${ui.button(t('addShort'), { icon: 'Paperclip' })}${ui.button(t(result === 'ok' ? 'saveClose' : 'saveReopen'), { kind: 'primary' })}</div>`;
  /** A reopened defect says at once what the retest saw. */
  const found = (d) =>
    ui.banner(
      `<b>${t('whatFound')}</b> · ${D.personOf(d.retest.by).name} · ${ui.dateTime(d.retest.at)}<br>${x(d.retest.note)}`,
      { tone: 'error' },
    );
  return { resolve, retest, found };
};
