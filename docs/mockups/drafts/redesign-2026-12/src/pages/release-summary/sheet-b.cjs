// Option B on paper: the same report as the screen, page 1 figures and charts, page 2 results and blank signature boxes.
const { figures } = require('./figures.cjs');
const shared = require('./shared.cjs');
const A = require('./sheet-a.cjs');
const { legend, sourceLegend, buildRows, sourceRows, css: screenCss } = require('./report-b.cjs');
const css = `${A.css}${screenCss}
.pk{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid var(--border);margin-top:10px}
.pk>div{padding:9px 11px;border-left:1px solid var(--border)}.pk>div:first-child{border-left:0}
.paper .legend{font-size:11px}
.pk .big{font-size:26px;font-weight:700;line-height:1.25}
.paper .bg,.paper .src{padding:0;font-size:11px}
.paper .bg .r{min-height:40px}
`;
module.exports = (release) => (ui, D) => {
  const { t } = ui;
  const s = shared(ui);
  const f = figures(release);
  const v = s.verdict(f);
  const title = t('sheetB', { id: release });
  const tile = (c) =>
    `<div><b>${t(`c_${c.key}`)}</b><div class="big">${s.actualText(c)}</div><b style="color:${c.passed ? '#237032' : '#c92a2a'}">${t(c.passed ? 'met' : 'notMet')}</b> <span class="muted">${s.limitText(c)}</span><br><span class="muted">${s.basis(f, c) || s.gap(f, c).need}</span></div>`;
  const one = ui.paper({
    page: 1,
    of: 2,
    head: A.head(ui, D, f, title),
    body: `<p style="margin-top:10px;font-size:13px"><b style="color:${v.fg}">${v.text}</b> · ${t('metOf', { n: f.gate.met, of: 4 })}</p><p style="margin-top:4px">${s.latestBuild(f)}</p><div class="pk">${f.gate.criteria.map(tile).join('')}</div><h2>${t('perBuild')} <span class="muted" style="font-weight:400">${s.buildNote(f)}</span></h2>${legend(ui, s, f)}${buildRows(ui, s, f, { paper: true })}<div style="margin-top:8px">${s.buildTable(f)}</div><h2>${t('sources')} <span class="muted" style="font-weight:400">${t('sourcesHint')}${f.defects.notLinked ? ` · ${t('notLinked', { n: f.defects.notLinked })}` : ''}</span></h2>${sourceLegend(ui)}${sourceRows(ui, s, f, { shown: 14, paper: true })}`,
  });
  const two = ui.paper({
    page: 2,
    of: 2,
    signs: A.SIGNS,
    head: `<h1>${title}</h1>`,
    body: `<h2>${t('annex')}</h2>${A.annex(ui, s, f)}${A.note(ui)}`,
  });
  return {
    bare: true,
    shoot: '.sheets',
    css: `${css}.sheets .paper:last-child td{padding-block:2px}.sheets .paper:last-child{padding-block:44px 40px}.sheets .ink{height:42px!important}`,
    body: `<div class="sheets">${one}${two}</div>`,
  };
};
