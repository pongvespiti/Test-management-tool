// Parts used by option A, option B and the A4 sheets, so that both options are drawn with the same care and data.
const { figures, GATE } = require('./figures.cjs');
const RED = 'var(--destructive)';
const GREEN = '#2b8a3e';
const LINE = '#2552d9';
const AT = '2026-12-28 10:20';

const css = `
.tabs a{padding:8px 11px}@media(max-width:1380px){.tabs a{padding:8px 7px;font-size:13.5px}}.tabs{overflow:hidden}
.rs{display:flex;flex-direction:column;gap:14px}
.rsbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0 14px}
.scope{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px}
.paper .mono{font-size:11px}
.card h2{font-size:15px;line-height:22px}
.rs>.card,.rs .two>.card{overflow:clip}
.ch{min-height:54px;display:flex;align-items:center;gap:10px;padding:12px 16px 10px;flex-wrap:wrap}
.ch>.grow{flex:1;min-width:0}
.cf{padding:8px 16px;border-top:1px solid var(--divider);font-size:12px;color:var(--muted-foreground);display:flex;gap:4px 14px;flex-wrap:wrap;align-items:center}
.card table{--stick:0}.card>table:last-child tr:last-child td:first-child{border-bottom-left-radius:16px}.card>table:last-child tr:last-child td:last-child{border-bottom-right-radius:16px}
.card th{position:static}
/* gauges */
.units{display:flex;align-items:center;gap:3px;height:22px}
.units i{width:14px;height:14px;border-radius:3px;flex:none}
.units .mark{width:0;height:22px;border-left:2px solid var(--foreground);margin:0 3px;flex:none}
.pctg{position:relative;height:22px;flex:1;min-width:80px}
.pctg .track{position:absolute;inset:7px 0;border-radius:99px;background:#e4e7ee;overflow:hidden}
.pctg .track i{display:block;height:100%;border-radius:99px}
.pctg .mark{position:absolute;top:0;height:22px;border-left:2px solid var(--foreground)}
/* chart */
.plot{position:relative;height:138px;margin:18px 10px 0 38px}
.plot .gl{position:absolute;left:0;right:0;border-top:1px solid #e9ecef}
.plot .gl span{position:absolute;right:100%;top:-9px;margin-right:8px;font-size:11px;color:var(--muted-foreground);font-variant-numeric:tabular-nums}
.plot svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.plot .pt{position:absolute;width:11px;height:11px;border-radius:50%;border:2px solid #fff;transform:translate(-50%,-50%);background:${LINE}}
.plot .lb{position:absolute;transform:translate(-50%,-100%);font-size:12.5px;font-weight:600;white-space:nowrap;padding-bottom:7px}
.plot .lb.low{transform:translate(-50%,0);padding:8px 0 0}
.plot .col-b{position:absolute;bottom:0;width:24px;transform:translateX(-50%);border-radius:4px 4px 0 0;background:#5b6b8c}
.plot .lim{position:absolute;left:0;right:0;border-top:1.5px dashed #5c6670}
.plot .lim span{position:absolute;right:0;bottom:2px;font-size:11px;color:var(--muted-foreground);background:#fff;padding:0 3px}
.xax{display:flex;margin:6px 10px 0 38px}
.xax span{flex:1;text-align:center;font-size:11.5px;line-height:1.45;min-width:0}
.sev{display:inline-flex;gap:2px;height:22px}
.sev i{display:grid;place-items:center;font:600 11.5px/1 var(--sans);font-style:normal;height:100%}
.sev i:first-child{border-radius:0}.sev i:last-child{border-radius:0 4px 4px 0}
@media(max-width:639px){.tabs a{min-height:40px;display:inline-flex;align-items:center}.rs .btn,.rsbar .btn{min-height:40px}.rsbar .seg,.rs .seg{height:auto;padding:2px}.rsbar .seg button,.rs .seg button{height:40px}.ch{padding:12px 14px 8px}.ch>span.grow{flex:1 0 100%;order:5}}
`;

module.exports = (ui) => {
  const { t, n, x, pct, icon, date } = ui;
  const sevInk = { critical: '#fff', major: '#1b1f2a', minor: '#1b1f2a', trivial: '#1b1f2a' };
  const wholePct = (a, b) => `${Math.floor((a / b) * 100 + 1e-9)}%`;
  const subName = (s) => `${s.topic.name} › ${x(s.name)}`;

  /** Sub topic with its topic under it, so that neither is cut in a narrow card. */
  const subLines = (g) =>
    `<span class="nm" title="${subName(g)}"><span class="cut">${x(g.name)}</span><span class="cut xs muted">${g.topic.id} ${g.topic.name}</span></span>`;

  const header = () => ui.pageHeader({ title: t('reports') });
  const tabs = () =>
    ui.tabs(
      [
        'tabSummary',
        'tabTrend',
        'tabReport',
        'tabSchedule',
        'defects',
        'tabReopens',
        'tabCompare',
        'tabByBuild',
        'releases',
        'tabCoverage',
        'tabTrace',
      ].map((k, i) => ({ label: t(k), on: i === 0 })),
    );
  /** Release on the left, sheet and workbook on the right. Same place in both options. */
  const toolbar = (f, { open = false } = {}) =>
    `<div class="rsbar">${ui.releasePicker({ scope: f.release.id, single: true, open }).replace('right:0;top:40px', 'left:0;top:40px')}<span class="sp"></span><span class="sm muted nw hide-phone">${t('asOf', { at: ui.dateTime(AT) })}</span>${ui.button(t('printPdf'), { icon: 'Printer', size: 's' })}${ui.button(t('excel'), { icon: 'Download', size: 's' })}</div>`;
  /** Filters of everything below them. They never touch the verdict. */
  const scopeLine = (f, { user = 'lead' } = {}) =>
    `<div class="scope"><span class="muted">${t('onlyShow')}</span>${
      f.build
        ? ui.filterChip('Build', f.build)
        : ui.button(t('allBuilds', { n: f.builds.length }), { size: 's', after: 'ChevronDown' })
    }${ui.button(t('allPlans', { n: f.tree.length }), { size: 's', after: 'ChevronDown' })}${f.build ? ui.button(t('clearAll'), { kind: 'text', size: 's' }) : ''}<span class="sp"></span><span class="muted xs">${t('verdictWhole')} · ${t('notCounted', { n: f.defects.rejected })}</span></div>`;

  // ---- criteria
  const limitText = (c) =>
    c.kind === 'min'
      ? t('limitMin', { n: c.threshold })
      : c.threshold
        ? t('limitMax', { n: c.threshold })
        : t('limitNone');
  const actualText = (c) => (c.kind === 'min' ? `${c.actual}%` : n(c.actual));
  /** Counts are squares with the limit as a line after the allowed ones; shares are a track with a line at the limit. */
  const gauge = (c) => {
    const color = c.passed ? GREEN : RED;
    if (c.kind === 'min')
      return `<span class="pctg"><span class="track"><i style="width:${c.actual}%;background:${color}"></i></span><span class="mark" style="left:${c.threshold}%"></span></span>`;
    const square = (i) =>
      i < c.actual
        ? `<i style="background:${i < c.threshold ? (c.passed ? GREEN : '#8b93a5') : RED}"></i>`
        : '<i style="border:1px solid #adb5bd"></i>';
    const cells = Array.from({ length: Math.max(c.actual, c.threshold) }, (_, i) => square(i));
    cells.splice(c.threshold, 0, '<span class="mark"></span>');
    return `<span class="units">${cells.join('')}</span>`;
  };
  /** What is still needed, and one line of what stands behind the number. */
  const gap = (f, c) => {
    const g = f.gaps[c.key];
    if (c.kind === 'max') {
      const parts = [
        g.ready && t('readyN', { n: g.ready }),
        g.resolved && t('resolvedN', { n: g.resolved }),
        g.nobody && t('nobodyN', { n: g.nobody }),
      ].filter(Boolean);
      return {
        need: g.toClose ? t('closeMore', { n: g.toClose }) : g.open ? t('atLimit') : t('noneOpen'),
        why: g.open ? parts.join(' · ') || t('allBeingFixed') : '',
      };
    }
    if (c.key === 'executedPct')
      return {
        need: g.toTest ? t('testMore', { n: n(g.toTest) }) : t('everyCase'),
        why: g.reached
          ? t('pace', { n: n(g.last7), date: `<span class="nw">${date(g.reached)}</span>` })
          : g.stuck
            ? t('stuck', { n: g.stuck })
            : '',
      };
    const k = f.whole.counts;
    return {
      need: g.toPass
        ? t('passMore', { n: n(g.toPass), of: n(k.ng + k.blocked) })
        : t('stillBad', { ng: k.ng, blocked: k.blocked }),
      why: [f.cleared && t('cleared', { n: f.cleared }), t('cond', { n: k.ok_cond })]
        .filter(Boolean)
        .join(' · '),
    };
  };
  const basis = (f, c) => {
    if (c.key === 'executedPct') return t('ofCases', { a: n(f.whole.tested), b: n(f.whole.total) });
    if (c.key === 'passRatePct')
      return t('ofJudged', { a: n(f.gaps.passRatePct.passed), b: n(f.gaps.passRatePct.judged) });
    return '';
  };
  const goTo = (c) =>
    ({
      openCritical: 'goDefects',
      openMajor: 'goDefects',
      executedPct: 'goUnfinished',
      passRatePct: 'goNg',
    })[c.key];
  /** Link to the list behind a criterion; nothing is drawn when that list is empty. */
  const goButton = (f, c, size = 's') => {
    const k = f.whole.counts;
    const left = {
      openCritical: c.actual,
      openMajor: c.actual,
      executedPct: k.untested,
      passRatePct: k.ng + k.blocked,
    };
    return left[c.key] ? ui.button(t(goTo(c)), { kind: 'text', size, after: 'ChevronRight' }) : '';
  };
  const targetText = (f) =>
    f.daysLeft > 0
      ? t('target', { date: date(f.release.target), n: f.daysLeft })
      : t('targetPast', { date: date(f.release.target) });
  const verdict = (f) =>
    f.gate.ready
      ? { text: t('ready'), icon: 'CircleCheck', fg: '#237032', bg: '#ebfbee', line: '#b2f2bb' }
      : { text: t('notReady'), icon: 'CircleX', fg: '#c92a2a', bg: '#fff5f5', line: '#ffc9c9' };

  // ---- per build
  const xLabels = (builds) =>
    `<div class="xax">${builds.map((b) => `<span><b class="mono" style="font-size:11.5px">${b.id}</b><br><span class="muted">${date(b.date)}<br>${t('testedShort', { a: n(b.tested), b: n(b.total) })}</span></span>`).join('')}</div>`;
  const center = (i, all) => ((i + 0.5) / all) * 100;
  /** Line of the pass rate; the axis starts at the ten below the lowest value and says so. */
  const passChart = (builds, { height = 138 } = {}) => {
    const low = Math.min(
      80,
      Math.floor(Math.min(...builds.map((b) => (b.passRate ?? 1) * 100)) / 10) * 10,
    );
    const y = (v) => ((100 - v) / (100 - low)) * 100;
    const ticks = [100, (100 + low) / 2, low];
    const pts = builds.map((b, i) => [center(i, builds.length), y(b.passRate * 100), b.passRate]);
    return `<div class="plot" style="height:${height}px">${ticks.map((v) => `<span class="gl" style="top:${y(v)}%"><span>${v}%</span></span>`).join('')}<span class="lim" style="top:${y(GATE.passRatePct)}%"><span>${t('limitName', { n: GATE.passRatePct })}</span></span><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${pts.map((p) => `${p[0]},${p[1]}`).join(' ')}" fill="none" stroke="${LINE}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>${pts.map((p) => `<span class="pt" style="left:${p[0]}%;top:${p[1]}%"></span><span class="lb ${p[2] * 100 >= GATE.passRatePct ? '' : 'low'}" style="left:${p[0]}%;top:${p[1]}%">${pct(p[2])}</span>`).join('')}</div>${xLabels(builds)}`;
  };
  const openChart = (builds, { height = 138 } = {}) => {
    const top = Math.max(4, Math.ceil(Math.max(...builds.map((b) => b.stillOpen)) / 10) * 10);
    const h = (v) => (v / top) * 100;
    return `<div class="plot" style="height:${height}px">${[top, top / 2, 0].map((v) => `<span class="gl" style="top:${100 - h(v)}%"><span>${v}</span></span>`).join('')}${builds.map((b, i) => `<span class="col-b" style="left:${center(i, builds.length)}%;height:${h(b.stillOpen)}%"></span><span class="lb" style="left:${center(i, builds.length)}%;top:${100 - h(b.stillOpen)}%;padding-bottom:3px">${b.stillOpen}</span>`).join('')}</div>${xLabels(builds)}`;
  };
  const sevLegend = () =>
    `<span class="legend">${['critical', 'major', 'minor', 'trivial'].map((s) => `<span><span class="sq" style="background:${ui.SEVERITY_DOT[s]}"></span>${t(s)}</span>`).join('')}</span>`;
  const sevBar = (severity, unit) =>
    `<span class="sev">${Object.entries(severity)
      .filter(([, v]) => v)
      .map(
        ([s, v]) =>
          `<i style="width:calc(${unit}*${v});background:${ui.SEVERITY_DOT[s]};color:${sevInk[s]}">${v}</i>`,
      )
      .join('')}</span>`;
  const num = (v, { bold, bad } = {}) => ({
    right: true,
    class: 'num',
    html:
      v === 0
        ? '<span class="muted">0</span>'
        : `<span class="${bad ? 'danger' : ''}" style="${bold || bad ? 'font-weight:600' : ''}">${n(v)}</span>`,
  });
  const buildTable = (f) =>
    `${ui.table(
      [
        { label: 'Build', width: '14%' },
        { label: t('date') },
        ...[
          'critical',
          'major',
          'minor',
          'trivial',
          'newFound',
          'closedIn',
          'openSoFar',
          'rateSoFar',
          'tested',
          'passRate',
        ].map((k) => ({ label: t(k), right: true, ...(k === 'tested' ? { width: '13%' } : {}) })),
      ],
      [
        ...f.builds.map((b) =>
          ui.tr([
            `<span class="mono">${b.id}</span>`,
            `<span class="nw">${date(b.date)}</span>`,
            ...Object.values(b.severity).map((v) => num(v)),
            num(b.found, { bold: true }),
            num(b.closed),
            num(b.stillOpen, { bold: true }),
            { right: true, class: 'num', html: pct(b.closureRate) },
            { right: true, html: ui.testedOf(b) },
            { right: true, class: 'num', html: pct(b.passRate) },
          ]),
        ),
        ...(f.defects.noBuild
          ? [
              ui.tr([
                { html: `<span class="muted">${t('noBuild')}</span>`, span: 6 },
                num(f.defects.noBuild, { bold: true }),
                num(f.defects.noBuildClosed),
                { html: '', span: 4 },
              ]),
            ]
          : []),
        // one build has no total: "still open" and the closure rate of a row belong to the release up to that build
        ...(f.build
          ? []
          : [
              ui.tr(
                [
                  { html: t('whole'), span: 2 },
                  ...Object.values(f.severity).map((v) => num(v)),
                  num(f.defects.found, { bold: true }),
                  num(f.defects.closed),
                  num(f.defects.open, { bold: true }),
                  { right: true, class: 'num', html: pct(f.defects.closureRate) },
                  { right: true, html: ui.testedOf(f.sum) },
                  { right: true, class: 'num', html: pct(f.sum.passRate) },
                ],
                { class: 'g2' },
              ),
            ]),
      ],
    )}${f.cleared && !f.build ? `<div class="cf">${icon('Info', 14)}${t('asRecorded', { n: f.cleared })}</div>` : ''}`;

  // ---- results by topic, sub topic, section
  const resultsRow = (g, name, { level = 1, open = false, leaf = false } = {}) =>
    ui.tr(
      [
        leaf
          ? `<span class="cut" style="padding-left:58px">${name}</span>`
          : ui.groupName(name, { open, level }),
        ui.bar(g.counts, { height: 8 }),
        { right: true, html: ui.testedOf(g) },
        { right: true, class: 'num', html: pct(g.passRate) },
        num(g.counts.ng, { bad: true }),
        num(g.counts.blocked),
        num(g.untested),
        {
          right: true,
          class: 'num nw',
          html: g.defects ? `<b>${g.open}</b> / ${g.defects}` : '<span class="muted">0</span>',
        },
      ],
      { class: leaf ? '' : level === 1 && open ? 'g2' : '' },
    );
  const resultsTable = (f, { open = null, openSub = 0 } = {}) =>
    ui.table(
      [
        { label: t('topicName') },
        { label: t('results2'), width: '17%' },
        { label: t('tested'), width: 104, right: true },
        { label: t('passRate'), width: 88, right: true },
        { label: 'NG', width: 56, right: true },
        { label: t('blocked'), width: 82, right: true },
        { label: t('untested'), width: 98, right: true },
        { label: t('defectsCol'), width: 160, right: true },
      ],
      [
        ...f.tree.flatMap((g) => {
          const isOpen = g.topic.id === open;
          return [
            resultsRow(g, `${g.topic.id} ${g.topic.name}`, { open: isOpen }),
            ...(isOpen
              ? g.subs.flatMap((s, i) => [
                  resultsRow(s, x(s.name), { level: 2, open: i === openSub }),
                  ...(i === openSub
                    ? s.sections.map((k) => resultsRow(k, x(k.name), { leaf: true }))
                    : []),
                ])
              : []),
          ];
        }),
        ui.tr(
          [
            t('total'),
            ui.bar(f.sum.counts, { height: 8 }),
            { right: true, html: ui.testedOf(f.sum) },
            { right: true, class: 'num', html: pct(f.sum.passRate) },
            num(f.sum.counts.ng, { bad: true }),
            num(f.sum.counts.blocked),
            num(f.sum.untested),
            {
              right: true,
              class: 'num nw',
              html: `<b>${f.tree.reduce((a, g) => a + g.open, 0)}</b> / ${f.tree.reduce((a, g) => a + g.defects, 0)}`,
            },
          ],
          { class: 'g2' },
        ),
      ],
    );
  const resultsCard = (f, options) =>
    `<section class="card"><div class="ch"><h2>${t('results')}</h2><span class="grow">${ui.legend(f.sum.counts)}</span>${ui.button(t('sort', { by: t('sortTopic') }), { size: 's', after: 'ChevronDown', kind: 'outline' })}${ui.button(t('expandAll'), { kind: 'text', size: 's' })}</div><div class="hide-phone">${resultsTable(f, options)}</div>${ui.cards(
      f.tree.map((g) =>
        ui.listCard({
          title: `${g.topic.id} ${g.topic.name}`,
          state: `<b class="num">${pct(g.passRate)}</b>`,
          body: ui.resultCell(g.counts),
          meta: `${t('tested')} ${n(g.tested)} / ${n(g.total)}${g.defects ? ` · Defect ${g.open} / ${g.defects}` : ''}`,
        }),
      ),
    )}${f.defects.notLinked ? `<div class="cf">${icon('Info', 14)}${t('linkNote', { n: f.defects.notLinked })}</div>` : ''}</section>`;
  const chartOrTable = (table = false) =>
    ui.segmented([
      { label: t('chart'), on: !table, icon: 'ChartColumn' },
      { label: t('table'), on: table, icon: 'Table2' },
    ]);
  const buildNote = (f) => {
    if (f.build)
      return (
        t('buildNoteOne', { found: f.defects.found, closed: f.defects.closed }) +
        (f.releaseNoBuild ? t('noBuildOut', { n: f.releaseNoBuild }) : '')
      );
    return (
      t('buildNote', {
        found: f.defects.found,
        closed: f.defects.closed,
        pct: pct(f.defects.closureRate),
      }) + (f.defects.noBuild ? t('buildNoteNone', { n: f.defects.noBuild }) : '')
    );
  };

  /** How much of the newest build is tested: a release can pass on older builds only. */
  const latestBuild = (f) => {
    const b = f.wholeBuilds.at(-1);
    const low = b.passRate !== null && b.passRate * 100 < GATE.passRatePct;
    const part = b.tested < b.total;
    const text = b.tested
      ? t('latestBuild', { id: b.id, a: n(b.tested), b: n(b.total), pct: pct(b.passRate) })
      : t('latestNone', { id: b.id });
    const why = [part && t('latestPart'), low && t('latestLow', { n: GATE.passRatePct })]
      .filter(Boolean)
      .join(' · ');
    return `<span class="row" style="gap:6px;align-items:flex-start">${why ? `<span class="warn">${icon('TriangleAlert', 14)}</span>` : ''}<span>${text}${why ? ` <span class="warn" style="font-weight:600">(${why})</span>` : ''}</span></span>`;
  };

  return {
    latestBuild,
    GATE,
    GREEN,
    RED,
    LINE,
    figures,
    wholePct,
    subName,
    subLines,
    goButton,
    header,
    tabs,
    toolbar,
    scopeLine,
    limitText,
    actualText,
    gauge,
    gap,
    basis,
    goTo,
    targetText,
    verdict,
    passChart,
    openChart,
    sevLegend,
    sevBar,
    buildTable,
    resultsTable,
    resultsCard,
    chartOrTable,
    buildNote,
    num,
  };
};
module.exports.css = css;
module.exports.targetOf = (ui, f) => module.exports(ui).targetText(f);
module.exports.AT = AT;
