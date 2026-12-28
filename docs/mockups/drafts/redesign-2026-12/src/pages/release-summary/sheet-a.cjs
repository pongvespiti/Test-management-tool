// Option A on paper: one A4 sheet for the release meeting, with the decision and blank boxes for a pen.
const { figures } = require('./figures.cjs');
const shared = require('./shared.cjs');
const css = `${shared.css}
body>div.sheets{display:grid;gap:24px}
body{background:#dfe2e8;padding:24px;display:grid;justify-content:center}
.paper h1{font-size:18px;line-height:26px}.paper h2{font-size:12.5px;line-height:18px;margin:13px 0 5px}
.vline{display:flex;align-items:center;gap:8px;border:1px solid;border-radius:8px;padding:7px 12px;margin-top:10px;font-size:13px}
.paper .num td,.paper td{line-height:1.35}.paper td{padding:3.5px 6px}.paper th{padding-inline:6px;height:23px;font-size:11px}
.dec{border:1px solid var(--border);padding:8px 10px;margin:12px 0 0;display:flex;gap:18px;flex-wrap:wrap}
.dec .rule{flex:1 0 100%;border-bottom:1px solid #adb5bd;height:20px;color:var(--muted-foreground)}
`;
/** Results by topic and sub topic: the second page of both sheets. */
const annex = (ui, s, f) => {
  const { t, n, pct, x } = ui;
  const right = (html) => ({ right: true, class: 'num', html });
  const line = (g, name, sub) =>
    ui.tr(
      [
        sub ? `<span style="padding-left:16px">${name}</span>` : name,
        right(`${n(g.tested)} / ${n(g.total)}`),
        right(pct(g.passRate)),
        right(n(g.counts.ng)),
        right(n(g.counts.blocked)),
        right(n(g.untested)),
        right(g.defects ? `${g.open} / ${g.defects}` : '0'),
      ],
      { class: sub ? '' : 'g2' },
    );
  return ui.table(
    [
      { label: t('topicName2') },
      { label: t('tested'), right: true },
      { label: t('passRate'), right: true },
      { label: 'NG', right: true },
      { label: t('blocked'), right: true },
      { label: t('untested'), right: true },
      { label: t('defectsCol'), right: true },
    ],
    f.tree.flatMap((g) => [
      line(g, `${g.topic.id} ${g.topic.name}`),
      ...g.subs.map((k) => line(k, x(k.name), true)),
    ]),
  );
};
const head = (ui, D, f, title) =>
  `<div class="row" style="align-items:flex-start"><div style="flex:1"><h1>${title}</h1><p class="muted">${D.PROJECT.name} · ${shared.targetOf(ui, f)} · ${ui.t('lastBuild', { id: f.lastBuild.id })}</p></div><p class="muted right">${ui.t('asOf', { at: `${ui.date(shared.AT, { year: true })} ${shared.AT.slice(11)}` })}<br>${ui.t('plansOf', { n: new Set(f.runs.map((r) => r.planId)).size, done: new Set(f.runs.filter((r) => r.planDone).map((r) => r.planId)).size })}</p></div>`;
const note = (ui) =>
  `<p class="muted" style="font-size:10.5px;margin-top:8px">${ui.t('notControlled')}</p>`;
const SIGNS = { make: null, check: null, approve: null };

/** Page 1: what is decided and by whom. Page 2: the results behind it. */
const sheet = (release) => (ui, D) => {
  const { t, x, icon } = ui;
  const s = shared(ui);
  const f = figures(release);
  const v = s.verdict(f);
  const criteria = ui.table(
    [
      { label: t('criterion') },
      { label: t('limit') },
      { label: t('actual'), right: true },
      { label: '' },
      { label: t('verdict') },
      { label: t('stillNeeded') },
    ],
    f.gate.criteria.map((c) =>
      ui.tr([
        t(`c_${c.key}`),
        s.limitText(c),
        { right: true, class: 'num', html: `<b>${s.actualText(c)}</b>` },
        `<span class="muted">${s.basis(f, c)}</span>`,
        `<b style="color:${c.passed ? '#237032' : '#c92a2a'}">${t(c.passed ? 'met' : 'notMet')}</b>`,
        c.passed ? '—' : s.gap(f, c).need,
      ]),
    ),
  );
  const LIMIT = 12;
  const serious = f.defects.list.filter((d) => ['critical', 'major'].includes(d.severity));
  const named = f.defects.list.length <= LIMIT ? f.defects.list : serious.slice(0, LIMIT);
  const rest = f.defects.open - named.length;
  const open = ui.table(
    [
      { label: 'Defect' },
      { label: t('severity') },
      { label: t('state') },
      { label: t('assignee') },
    ],
    named.map((d) =>
      ui.tr([
        `<span class="mono">${d.key}</span> ${x(d.title)}`,
        t(d.severity),
        t(`d_${d.status}`),
        d.assignee ? D.personOf(d.assignee).name : t('unassigned'),
      ]),
    ),
  );
  const title = t('sheetA', { id: release });
  const one = ui.paper({
    page: 1,
    of: 2,
    signs: SIGNS,
    head: head(ui, D, f, title),
    body: `<div class="vline" style="border-color:${v.line};background:${v.bg}"><b style="color:${v.fg}" class="row">${icon(v.icon, 18)}${v.text}</b><span>${t('metOf', { n: f.gate.met, of: 4 })}</span></div><p style="margin-top:5px">${s.latestBuild(f)}</p><h2>${t('gateTitle')}</h2>${criteria}<h2>${t('openAtRelease')} ${f.defects.open}</h2>${open}${rest ? `<p class="muted" style="margin-top:5px">${t('otherSevShort', { n: rest })}</p>` : ''}<h2>${t('perBuild')}</h2>${s.buildTable(f)}<div class="dec"><b>${t('decision')}</b>${['dRelease', 'dCondition', 'dHold'].map((k) => `<span class="row">${ui.check(false)}${t(k)}${k === 'dRelease' && !f.gate.ready ? ` <b style="color:#c92a2a">(${t('notYet', { n: 4 - f.gate.met })})</b>` : ''}</span>`).join('')}<span class="rule">${t('reason')}</span><span class="rule"></span></div>${note(ui)}`,
  });
  const two = ui.paper({
    page: 2,
    of: 2,
    head: `<h1>${title}</h1>`,
    body: `<h2>${t('annex')}</h2>${annex(ui, s, f)}`,
  });
  return { bare: true, shoot: '.sheets', css, body: `<div class="sheets">${one}${two}</div>` };
};
module.exports = { sheet, annex, head, note, css, SIGNS };
