// The run page on a phone: one case at a time. The bar has the three daily results; the other three are behind "Other".
module.exports = (ui, D, p, CSS, { unsaved = false } = {}) => {
  const { t, x } = ui;
  const d = D.hero.currentCase;
  const c = D.hero.cases[57];
  const css = `${CSS}
  .main{padding:calc(var(--head)) 0 0;gap:0}.card.frame{border-radius:0;border:0}
  .ph{display:flex;align-items:center;gap:8px;padding:8px 12px 6px;background:var(--card)}
  .pe{display:flex;gap:12px;align-items:center;padding:0 12px 8px;background:var(--card);overflow:hidden;border-bottom:1px solid var(--border)}
  .cb{padding:10px 12px 0}.info{flex-wrap:wrap}.pre1{flex-wrap:wrap;gap:2px 10px}.sh .btn{height:34px}
  .st{flex-wrap:wrap}.st .tx{flex:1 1 55%}.tri{width:100%;height:42px}.tri>*{flex:1;justify-content:center;height:40px;font-size:14px}.tri.dim{display:none}.tap{display:block;width:100%;padding:4px 0 0 37px}.st[data-x]{}.narrow{display:none}
  .pb{display:grid;gap:8px;padding:9px 12px 14px;border-top:1px solid var(--border);background:var(--card);box-shadow:0 -6px 16px -12px rgb(16 24 40/.25)}
  .pb .g4{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.pb .res{height:44px;padding:0 4px}.pb kbd{display:none}
  .topbar .search,.topbar .input{display:none}.topbar{box-shadow:none;border-bottom:1px solid var(--border)}`;
  const res = (s) =>
    `<button class="res"><span class="dot" style="background:${ui.RESULT_BAR[s]}"></span>${t(s)}</button>`;
  return {
    menu: 'testRuns',
    user: 'tA',
    css,
    body: `<div class="ph">${ui.iconButton('ListChecks', t('list'), { kind: 'outline' })}<span class="col" style="gap:3px;flex:1;min-width:0"><span class="row sm"><b class="mono">${p.run.code}</b><span class="cut" title="${ui.esc(x(p.run.scenario))}">${x(p.run.scenario)}</span><span class="sp"></span>${ui.testedOf(p.run)}</span><span class="row xs muted nw" style="gap:6px">${ui.releaseChip(p.run.release)}Build ${p.run.build}</span>${ui.bar(p.run.counts, { height: 6 })}</span>${ui.iconButton('Ellipsis', t('moreActions'))}</div>
    <div class="pe"><button class="sbtn" style="height:40px">${ui.icon('AirVent', 14)}<b>${D.hero.unit.cls}</b> · Develop <span class="warn row" style="gap:3px">${ui.icon('TriangleAlert', 13)}${t('differsN', { n: 1 })}</span>${ui.pill(t('unitWaiting'), 'orange')}</button><a class="link xs nw">${t('moreValues', { n: p.values.length - 1 })}</a></div>
    <div class="frame" style="background:var(--card)"><div class="pos" style="padding:0 12px">${ui.iconButton('ChevronLeft', t('prev'), { kind: 'outline' })}<b class="nw" style="flex:1;text-align:center">${t('position', { n: 58, of: p.run.total })}</b><button class="btn s" style="background:var(--accent);color:var(--accent-foreground)">${t('nextUntested')}</button>${ui.iconButton('ChevronRight', t('next'), { kind: 'outline' })}</div><div class="cb">${p.caseHead(c, d)}${p.steps(d.steps, { current: 2 }).replace(/<kbd>[^<]*<\/kbd>/g, '')}</div>
    <div class="pb">${unsaved ? `<div class="row xs" role="alert" style="gap:8px"><span class="warn">${ui.icon('CloudOff', 16)}</span><b style="flex:1">${t('notSavedN', { n: 3 })}</b><a class="link">${t('show')}</a>${ui.button(t('retry'), { size: 's' })}</div>` : `<div class="row xs" role="status" style="gap:6px;color:#237032">${ui.icon('CircleCheck', 15)}<b>${t('savedAt', { code: 'UO-057' })}</b> 10:41</div>`}<div class="g4">${res('ok')}${res('ng')}${res('blocked')}<button class="res">${t('others')}${ui.icon('ChevronUp', 14)}</button></div><div class="row">${ui.iconButton('Pause', 'Pause', { kind: 'outline', size: '' })}<span class="num sm">${D.hero.time.current}</span>${ui.button(t('save'), { size: '' })}<span style="flex:1;display:grid">${ui.button(t('saveNext'), { kind: 'primary' })}</span></div></div></div>`,
  };
};
