// Option B, report and dashboard: the four criteria are the headline figures, then charts per build, sources and results.
const words = require('./release-summary/words.cjs');
const { figures } = require('./release-summary/figures.cjs');
const shared = require('./release-summary/shared.cjs');
const report = require('./release-summary/report-b.cjs');
const sheet = require('./release-summary/sheet-b.cjs');

const css = `${shared.css}${report.css}
.state{display:flex;align-items:center;gap:6px 12px;flex-wrap:wrap}
.state .big{display:inline-flex;align-items:center;gap:7px;font-size:17px;font-weight:700}
.kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.kpi{padding:13px 16px 10px;display:flex;flex-direction:column;gap:5px}
.kpi .v{font-size:38px;line-height:44px;font-weight:700;letter-spacing:-.02em}
.kpi .g{height:24px;display:flex;align-items:center}
.kpi .more .btn{margin-left:-9px}.kpi .more{margin-top:auto;padding-top:4px}
.two{display:grid;grid-template-columns:1.75fr 1fr;gap:14px;align-items:stretch}
@media(min-width:640px){.wide .src>div{grid-template-columns:240px minmax(0,560px) 74px}}
@media(max-width:1380px){.two{grid-template-columns:1.9fr 1fr}.kpi{padding-inline:13px}}
@media(max-width:639px){.two{grid-template-columns:minmax(0,1fr)}.kpis{grid-template-columns:1fr 1fr;gap:10px}.bg .r.h{display:none}.bg .r{grid-template-columns:78px minmax(0,1fr);gap:8px 12px;padding:10px 0}.bg .r .op,.bg .r .pr{grid-column:1/-1;min-height:22px}.bg small{display:block;width:104px;flex:none}.bg .hb.op i{width:calc(var(--w)*.7)}.bg .pr{grid-template-columns:104px 36px minmax(0,1fr) 74px;gap:7px}.kpi .v{font-size:30px;line-height:36px}}
`;
const kpi = (ui, s, f) => (c) => {
  const { t, icon } = ui;
  const g = s.gap(f, c);
  return `<section class="card kpi"><div class="row"><b class="sm" style="flex:1">${t(`c_${c.key}`)}</b><span class="row xs" style="gap:4px;font-weight:600;color:${c.passed ? '#237032' : '#c92a2a'}">${icon(c.passed ? 'CircleCheck' : 'CircleX', 15)}${t(c.passed ? 'met' : 'notMet')}</span></div><div class="row" style="align-items:baseline;gap:10px"><span class="v">${s.actualText(c)}</span><span class="xs muted">${s.limitText(c)}</span></div><div class="g">${s.gauge(c)}</div><span class="sm" style="font-weight:${c.passed ? 400 : 600}">${g.need}</span><span class="xs muted">${[s.basis(f, c), g.why].filter(Boolean).join(' · ')}</span><span class="more">${s.goButton(f, c, 'xs')}</span></section>`;
};
const screen =
  (release, { open = '04', table = false, build = null, user = 'lead', running = false } = {}) =>
  (ui) => {
    const { t, icon } = ui;
    const s = shared(ui);
    const f = figures(release, { build, running });
    const v = s.verdict(f);
    const from = f.subs.filter((g) => g.defects).length;
    const state = `<div class="state"><span class="big" style="color:${v.fg}">${icon(v.icon, 21)}${v.text}</span><span>${t('metOf', { n: f.gate.met, of: 4 })}</span><span class="muted sm">${f.completed ? `${t('released')} · ` : ''}${s.targetText(f)}</span><span class="sm">${s.latestBuild(f)}</span><span class="sp"></span>${user === 'lead' ? `<a class="link sm">${t('setGate')}</a>` : ''}</div>`;
    const sources = `<section class="card"><div class="ch"><h2 class="grow">${t('sources')}</h2>${from > 6 ? ui.button(t('seeMore', { n: from - 6 }), { kind: 'text', size: 's' }) : ''}</div><div class="row xs muted wrap" style="padding:0 16px 6px;gap:4px 14px">${report.sourceLegend(ui)}${f.defects.notLinked ? `<span>${t('notLinked', { n: f.defects.notLinked })}</span>` : ''}</div>${report.sourceRows(ui, s, f)}</section>`;
    const builds = `<section class="card"><div class="ch"><h2>${t('perBuild')}</h2><span class="grow xs muted">${s.buildNote(f)}</span>${s.chartOrTable(table)}</div>${table ? `<div style="overflow-x:auto">${s.buildTable(f)}</div>` : `<div style="padding:0 16px 6px">${report.legend(ui, s, f)}</div>${report.buildRows(ui, s, f)}${f.cleared && !f.build ? `<div class="cf">${ui.icon('Info', 14)}${ui.t('asRecorded', { n: f.cleared })}</div>` : ''}`}</section>`;
    return {
      menu: 'reports',
      user,
      css,
      body: `${s.header()}${s.tabs()}${s.toolbar(f)}<div class="rs">${running ? ui.banner(t('example'), { tone: 'info' }) : ''}${state}<div class="kpis">${f.gate.criteria.map(kpi(ui, s, f)).join('')}</div>${s.scopeLine(f)}${table ? `${builds}<div class="wide">${sources}</div>` : `<div class="two">${builds}${sources}</div>`}${s.resultsCard(f, { open })}</div>`,
    };
  };
module.exports = {
  name: 'release-summary-b',
  tag: 'B',
  words,
  states: {
    notready: screen('1.1.8'),
    nearly: screen('1.1.7'),
    ready: screen('1.1.6'),
    met: screen('1.1.6', { running: true }),
    viewer: screen('1.1.8', { user: 'viewer' }),
    filtered: screen('1.1.8', { build: '1.1.8.28', table: true, open: null }),
    a4: sheet('1.1.6'),
    a4nearly: sheet('1.1.7'),
    a4notready: sheet('1.1.8'),
  },
  shots: require('./release-summary-a.cjs').shots,
};
