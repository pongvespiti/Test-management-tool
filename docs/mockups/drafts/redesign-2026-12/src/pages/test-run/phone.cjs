// The run page on a phone: one case at a time. The bar has the three daily results; the other three are behind "Other".
module.exports = (ui, D, p, CSS) => {
  const { t, x } = ui;
  const d = D.hero.currentCase;
  const c = D.hero.cases[57];
  const css = `${CSS}
  .main{padding:calc(var(--head)) 0 0;gap:0}.card.frame{border-radius:0;border:0}
  .ph{display:flex;align-items:center;gap:8px;padding:8px 12px 6px;background:var(--card)}
  .pe{display:flex;gap:12px;align-items:center;padding:0 12px 8px;background:var(--card);overflow:hidden;border-bottom:1px solid var(--border)}
  .cb{padding:10px 12px 0}.info{flex-wrap:wrap}.pre1{flex-wrap:wrap;gap:2px 10px}.sh .btn{height:34px}
  .st{flex-wrap:wrap}.st .tx{flex:1 1 55%}.tri{width:100%;height:42px}.tri>*{flex:1;justify-content:center;height:40px;font-size:14px}.tri.dim{display:none}
  .pb{display:grid;gap:8px;padding:9px 12px 14px;border-top:1px solid var(--border);background:var(--card);box-shadow:0 -6px 16px -12px rgb(16 24 40/.25)}
  .pb .g4{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.pb .res{height:44px;padding:0 4px}.pb kbd{display:none}
  .topbar .search,.topbar .input{display:none}.topbar{box-shadow:none;border-bottom:1px solid var(--border)}`;
  const res = (s) =>
    `<button class="res"><span class="dot" style="background:${ui.RESULT_BAR[s]}"></span>${t(s)}</button>`;
  return {
    menu: 'testRuns',
    user: 'tA',
    css,
    body: `<div class="ph">${ui.iconButton('ListChecks', t('list'), { kind: 'outline' })}<span class="col" style="gap:3px;flex:1"><span class="row sm"><b class="mono">${p.run.code}</b><span class="sp"></span>${ui.testedOf(p.run)}</span>${ui.bar(p.run.counts, { height: 6 })}</span>${ui.iconButton('Ellipsis', t('moreActions'))}</div>
    <div class="pe"><button class="sbtn">${ui.icon('AirVent', 14)}<b>${D.hero.unit.cls}</b></button>${p.pins
      .slice(1)
      .map(
        (v) =>
          `<span class="pinv"><b>${v.label === 'OS version' ? 'OS ' : ''}${v.value}</b></span>`,
      )
      .join('')}<a class="link xs nw">${t('moreValues', { n: p.values.length - 3 })}</a></div>
    <div class="frame" style="background:var(--card)"><div class="pos" style="padding:0 12px">${ui.iconButton('ChevronLeft', t('prev'), { kind: 'outline' })}<b class="nw" style="flex:1;text-align:center">${t('position', { n: 58, of: p.run.total })}</b><button class="btn s" style="background:var(--accent);color:var(--accent-foreground)">${t('nextUntested')}</button>${ui.iconButton('ChevronRight', t('next'), { kind: 'outline' })}</div><div class="cb">${p.caseHead(c, d)}${p.steps(d.steps, { current: 2 }).replace(/<kbd>[^<]*<\/kbd>/g, '')}</div>
    <div class="pb"><div class="g4">${res('ok')}${res('ng')}${res('blocked')}<button class="res">${t('others')}${ui.icon('ChevronUp', 14)}</button></div><div class="row">${ui.iconButton('Pause', 'Pause', { kind: 'outline', size: '' })}<span class="num sm">${D.hero.time.current}</span><span style="flex:1;display:grid">${ui.button(t('saveNext'), { kind: 'primary' })}</span></div></div></div>`,
  };
};
