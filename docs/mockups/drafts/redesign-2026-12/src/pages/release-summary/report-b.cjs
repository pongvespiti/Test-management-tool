// Option B: one row per build with three small charts beside each other, and the bars of where defects come from.
const css = `
.bg{padding:0 16px 14px}
.bg .r{display:grid;grid-template-columns:var(--cols);gap:0 16px;align-items:center;min-height:50px;border-top:1px solid var(--divider)}
.bg .r.h{min-height:32px;border-top:0;font-size:12px;font-weight:600;color:var(--muted-foreground)}
.bg .hb{display:flex;align-items:center;gap:7px}.bg .hb i{height:20px;border-radius:0 4px 4px 0;background:#5b6b8c}
.bg .dotp{position:relative;height:100%;min-height:inherit;align-self:stretch}
.bg .dotp .ax{position:absolute;left:0;right:0;top:50%;border-top:1px solid #e1e4ea}
.bg .dotp .lim{position:absolute;top:0;bottom:0;border-left:1.5px dashed #5c6670}
.bg .dotp .pt{position:absolute;top:50%;width:12px;height:12px;border-radius:50%;border:2px solid #fff;background:#2552d9;transform:translate(-50%,-50%)}
.bg .pr{display:grid;grid-template-columns:36px minmax(0,1fr) 74px;gap:8px;align-items:center;align-self:stretch;min-height:inherit}
.bg .hb.op i{width:var(--w)}
.bg small{display:none;font-size:12px;color:var(--muted-foreground)}
.src{display:grid;padding:2px 16px 12px}
.src>div{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) 74px;gap:12px;align-items:center;min-height:40px;font-size:13px}
.paper .src>div{min-height:20px;font-size:11.5px}.src .nm{display:flex;flex-direction:column}.src .nm .cut{line-height:1.35}
.src .hb{display:flex;gap:2px;height:14px}.src .hb i:last-child{border-radius:0 4px 4px 0}
`;
/** Share axis of the dots: from the ten below the lowest value to 100. */
const lowest = (f) =>
  Math.min(80, Math.floor(Math.min(...f.builds.map((b) => (b.passRate ?? 1) * 100)) / 10) * 10);

const buildRows = (ui, s, f, { paper = false } = {}) => {
  const { t, n, pct, date } = ui;
  const low = lowest(f);
  const at = (v) => ((v - low) / (100 - low)) * 100;
  const mostFound = Math.max(1, ...f.builds.map((b) => b.found));
  const mostOpen = Math.max(1, ...f.builds.map((b) => b.stillOpen));
  const cols = paper
    ? '72px 1.3fr .8fr 1.4fr'
    : '86px minmax(0,1.15fr) minmax(0,.7fr) minmax(0,1.5fr)';
  const limit = s.GATE.passRatePct;
  return `<div class="bg" style="--cols:${cols}"><div class="r h"><span>Build</span><span>${t('newBySeverity')}</span><span>${t('stillOpenShort')}</span><span>${t('passRate')}</span></div>${f.builds
    .map(
      (b) =>
        `<div class="r"><span class="col" style="gap:0"><b class="mono" style="font-size:12px">${b.id}</b><span class="xs muted nw">${date(b.date)}</span></span><span class="hb">${
          b.found
            ? `<span class="sev" style="width:${(b.found / mostFound) * 84}%">${Object.entries(
                b.severity,
              )
                .filter(([, v]) => v)
                .map(
                  ([k, v]) =>
                    `<i style="flex:${v} 0 0;background:${ui.SEVERITY_DOT[k]};color:${k === 'critical' ? '#fff' : '#1b1f2a'}">${v}</i>`,
                )
                .join('')}</span>`
            : ''
        }<b class="num">${b.found}</b></span><span class="hb op"><small>${t('stillOpenShort')}</small><i style="--w:${(b.stillOpen / mostOpen) * 74}%"></i><b class="num">${b.stillOpen}</b></span><span class="pr"><small>${t('passRate')}</small><b class="num">${pct(b.passRate)}</b><span class="dotp"><span class="ax"></span><span class="lim" style="left:${at(limit)}%"></span>${b.passRate === null ? '' : `<span class="pt" style="left:${at(b.passRate * 100)}%"></span>`}</span><span class="xs muted num nw right">${n(b.tested)}/${n(b.total)}</span></span></div>`,
    )
    .join('')}</div>`;
};

const sourceRows = (ui, s, f, { shown = 6, paper = false } = {}) => {
  const rows = f.subs
    .filter((g) => g.defects)
    .sort((a, b) => b.defects - a.defects || a.topic.id.localeCompare(b.topic.id));
  const most = Math.max(1, ...rows.map((g) => g.defects));
  const w = (v) => (v / most) * 100;
  return `<div class="src">${rows
    .slice(0, shown)
    .map(
      (g) =>
        `<div>${paper ? `<span>${s.subName(g)}</span>` : s.subLines(g)}<span class="hb">${g.closed ? `<i style="width:${w(g.closed)}%;background:#adb5bd"></i>` : ''}${g.open ? `<i style="width:${w(g.open)}%;background:#c92a2a"></i>` : ''}</span><b class="num right nw">${ui.t('openOf', { a: g.open, b: g.defects })}</b></div>`,
    )
    .join('')}</div>`;
};
/** What the colours mean, and the scale of the pass rate. */
const legend = (ui, s, f) =>
  `<div class="row wrap" style="gap:4px 18px">${s.sevLegend()}<span class="xs muted">${ui.t('scaleLimit', { low: lowest(f), n: s.GATE.passRatePct })}</span></div>`;
const sourceLegend = (ui) =>
  `<span class="row xs muted" style="gap:14px"><span class="row" style="gap:6px"><span class="sq" style="background:#adb5bd"></span>${ui.t('closedAll')}</span><span class="row" style="gap:6px"><span class="sq" style="background:#c92a2a"></span>${ui.t('stillOpen')}</span></span>`;
module.exports = { legend, sourceLegend, buildRows, sourceRows, css };
