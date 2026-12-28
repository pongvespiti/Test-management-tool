// The parts of the run page. Normal view and focus view use the same ones; only the frame around them changes.
module.exports = (ui, D, over = {}) => {
  const { t, x, n } = ui;
  const run = over.run ?? D.heroRun;
  const H = over.H ?? D.hero;
  const dotOf = { ok: 'Check', ng: 'X', blocked: 'Minus' };
  const cut = (s, cls = '') => `<span class="cut ${cls}" title="${ui.esc(s)}">${s}</span>`;
  const name = (id) => D.personOf(id).name;

  // ---- head and strip
  const head = () =>
    `<div class="hd"><nav class="crumbs"><span>${t('testPlans')}</span>${ui.icon('ChevronRight', 13)}<span class="mono">${run.docNo}</span>${ui.icon('ChevronRight', 13)}<b class="mono">${run.code}</b></nav><span class="sp"></span>${ui.button(t('report'), { icon: 'FileChartColumn', size: 'xs' })}${ui.button(t('edit'), { icon: 'Pencil', size: 'xs' })}${ui.button(t('moreActions'), { icon: 'Ellipsis', size: 'xs' })}</div>
    <div class="ttl"><h1 title="${ui.esc(x(run.scenario))}">${x(run.scenario)}</h1>${ui.iconButton('Info', t('help'), { size: 'xs' })}${ui.runState(run.state)}${ui.releaseChip(run.release)}<span class="sm muted nw">Build ${run.build}</span><span class="sm muted nw">· ${name(run.tester)}</span><span class="sm muted nw">· ${t('dueShort', { date: ui.date(run.due) })}</span><a class="link sm nw">${t('runDetails')}</a></div>`;
  const values = H.environment.flatMap((g) => g.values);
  // a pinned value that the unit button already says is not repeated
  const pins = values.filter((v) => v.pinned && v.value !== H.unit.cls);
  const differs = Object.keys(H.unit.read).filter((k) => H.unit.read[k] !== H.unit.recorded[k]);
  const unitState = `${differs.length ? `<span class="warn row" style="gap:3px;font-weight:600">${ui.icon('TriangleAlert', 13)}${t('differsN', { n: differs.length })}</span>` : ''}${H.unit.state === 'waiting' ? ui.pill(t('unitWaiting'), 'orange') : ''}`;
  const unitButton = (on) =>
    `<button class="sbtn ${on ? 'on' : ''}">${ui.icon('AirVent', 14)}${t('unit')} <b>${H.unit.cls}</b><span class="muted">· Develop</span>${unitState}</button>`;
  // on a narrower screen the last pinned value is counted with the others
  const more = (k, cls) => `<a class="link xs nw ${cls}">${t('moreValues', { n: k })}</a>`;
  const envLine = (on) =>
    `${unitButton(on)}${pins.map((v, i) => `<span class="pinv ${i === pins.length - 1 ? 'wide' : ''}">${v.label} <b>${v.value}</b></span>`).join('')}${more(values.length - pins.length - 1, 'wide')}${more(values.length - pins.length, 'narrow')}`;
  const timeButton = `<button class="sbtn">${ui.icon('Clock', 14)}${t('timeSpent', { t: `<b>${ui.minutes(H.time.spent)}</b>` })}<span class="wide muted">· ${t('timeLeft', { t: ui.minutes(H.time.remaining) })}</span></button>`;
  const defects = D.defects.filter((d) => d.runId === run.id);
  const defectButton = `<button class="sbtn">${ui.icon('Bug', 14)}${t('defects')} <b>${defects.length}</b></button>`;
  const progress = (w) =>
    `<span style="font-size:15px">${ui.testedOf(run)}</span>${ui.bar(run.counts, { height: 8, width: w })}`;
  const verdict = () =>
    `<span class="sm muted nw">${t('passOf')} <b style="color:var(--foreground)">${ui.pct(run.passRate)}</b></span><span class="sm muted nw">${t('judgement')} <b style="color:var(--foreground)">${t('j_pending')}</b>${run.suggested ? `<span class="wide"> · ${t('suggestedShort', { result: t(`j_${run.suggested}`) })}</span>` : ''}</span>`;
  const strip = ({ unitOn } = {}) =>
    `<div class="card strip"><div class="row" style="gap:12px">${progress(150)}${ui.legend(run.counts)}<span class="sp"></span>${verdict()}</div><div class="row" style="gap:8px">${envLine(unitOn)}<span class="sp"></span>${timeButton}${defectButton}</div></div>`;

  // ---- left panel
  const panels = (on = 'cases') =>
    ui.tabs([
      { label: t('tabCases'), count: run.total, on: on === 'cases' },
      { label: t('unit'), on: on === 'unit' },
      { label: t('tabTime') },
      { label: t('defects'), count: defects.length },
    ]);
  const caseRow = (c, { open, picked, pending } = {}) =>
    `<div class="cr ${c.no === open ? 'on' : ''}">${ui.check(!!picked?.includes(c.no))}<span class="mono" style="font-size:12px">${c.code}</span><span class="ct cut2" title="${ui.esc(x(c.title))}">${x(c.title)}</span>${c.assignee === run.tester ? '' : ui.avatar(c.assignee, { size: 20 })}${pending?.[c.no] ? `<span class="col" style="gap:2px;align-items:flex-end">${ui.resultPill(pending[c.no])}<span class="warn nw" style="font-size:11px">${t('waitingSave')}</span></span>` : ui.resultPill(c.status)}</div>`;
  const list = ({ from, open, picked = [], pending, all = false }) => {
    const rows = [];
    let sec = -1;
    H.cases.slice(from - 1, from + 20).forEach((c) => {
      if (c.section !== sec) {
        sec = c.section;
        const mine = H.cases.filter((k) => k.section === sec);
        const done = mine.filter((k) => k.status !== 'untested').length;
        const some = mine.filter((k) => picked.includes(k.no)).length;
        rows.push(
          `<div class="sec">${ui.check(some === mine.length ? true : some ? 'some' : false)}${ui.icon('ChevronDown', 14)}${cut(x(H.SECTIONS[sec].name))}<span class="sp"></span><span class="xs nw num" style="font-weight:400">${done} / ${mine.length}</span></div>`,
        );
      }
      rows.push(caseRow(c, { open, picked, pending }));
    });
    const views = [
      ['all', run.total],
      ['untested', run.counts.untested],
      ['ng', run.counts.ng],
      ['blocked', run.counts.blocked],
    ];
    return `<div class="lf">${ui.search(t('findCase'), { size: 's' }).replace('style=""', 'style="flex:1"')}${ui.button(t('filter'), { icon: 'Plus', size: 's' })}</div><div class="lq">${views
      .slice(0, all ? 4 : 4)
      .map(([id, k], i) => `<button class="qv ${i ? '' : 'on'}">${t(id)}<i>${n(k)}</i></button>`)
      .join('')}</div><div class="scroll">${rows.join('')}</div>`;
  };
  const unitPanel = () => {
    const u = H.unit;
    const place = (k) => {
      const bad = u.recorded[k] !== u.read[k];
      return `<span class="${bad ? 'bad' : ''}">${t(k)}</span><span class="mono ${bad ? 'bad' : ''}">${u.recorded[k]}</span><span class="${bad ? 'bad' : ''}"><span class="mono">${u.read[k]}</span>${bad ? ` <b class="warn xs nw">${t('different')}</b>` : ''}</span>`;
    };
    return `<div class="scroll"><div class="upane">
      <div class="row"><h2 style="font-size:14px">${t('unitTitle')}</h2><b>${u.cls}</b><span class="chip" style="font-family:var(--sans)">Develop</span>${H.unit.state === 'waiting' ? ui.pill(t('unitWaiting'), 'orange') : ''}</div>
      <p class="sm muted">${t('sentBy', { who: name(u.sentBy), date: ui.date(u.sentAt) })}</p>
      <div class="ids"><span class="h"></span><span class="h">${t('recorded')}</span><span class="h">${t('read')}</span>${['swIn', 'eeIn', 'swOut', 'eeOut'].map(place).join('')}</div>
      <div class="row">${ui.button(t('change'), { size: 's' })}${ui.button(t('withdraw'), { size: 's', kind: 'ghost' })}</div>
      <div class="row" style="border-top:1px solid var(--border);padding-top:10px"><h2 style="font-size:14px">${t('environment')}</h2><span class="muted sm">${t('nValues', { n: values.length })}</span><span class="sp"></span>${ui.button(t('copyAll'), { icon: 'Copy', size: 'xs' })}${ui.button(t('edit'), { icon: 'Pencil', size: 'xs' })}</div>
      <p class="xs muted" style="margin-top:-6px">${t('pinLegend')} · ${t('sharedInTable')}</p>
      ${H.environment
        .map(
          (g) =>
            `<div><b class="xs muted">${g.group}</b><div class="envg">${g.values
              // software and EEPROM IDs stand once, in the unit table above
              .filter((v) => !/^(Software|EEPROM)/.test(v.label))
              .map(
                (v) =>
                  `<div><span class="muted cut" title="${v.label}">${v.pinned ? '● ' : ''}${v.label}</span><b class="nw ${/ID|firmware|model|Adapter/.test(v.label) ? 'mono' : ''}">${v.value}</b></div>`,
              )
              .join('')}</div></div>`,
        )
        .join('')}
      <div class="row sm" style="border-top:1px solid var(--border);padding-top:10px">${ui.icon('ChevronRight', 14)}<b>${t('functions')}</b><span class="muted">${t('functionsText', { a: H.functions.tested, b: H.functions.total, c: H.functions.differs })}</span></div>
    </div></div>`;
  };

  // ---- case
  const positionRow = (no, { focus } = {}) =>
    `<div class="pos">${ui.button(t('prev'), { icon: 'ChevronLeft', size: 's', key: 'K' })}<b class="nw">${t('position', { n: no, of: run.total })}</b>${ui.button(t('next'), { after: 'ChevronRight', size: 's', key: 'J' })}<button class="btn s" style="background:var(--accent);color:var(--accent-foreground)">${t('nextUntested')}${ui.icon('SkipForward', 14)}<kbd>U</kbd></button><span class="sp"></span>${focus ?? ui.button(t('focus'), { icon: 'Maximize2', size: 's', key: 'F' })}</div>`;
  const caseHead = (c, detail) =>
    `<div><div class="row sm" style="gap:9px"><a class="mono link">${c.code}</a>${ui.pill(t(c.type), 'gray')}${ui.priority(c.priority)}<span class="muted cut">${x(H.SECTIONS[c.section].name)}</span><span class="sp"></span><span class="xs muted nw">${t('saved')}</span>${ui.resultPill(c.status)}</div><h2>${x(c.title)}</h2></div>
    <div class="info"><span>${t('assignee')} <b>${name(c.assignee)}</b></span><span class="wide">${t('author')} <b>${name(detail.author)}</b></span><span>${t('estimate')} <b>${ui.minutes(c.minutes)}</b></span>${detail.lastTested ? `<span>${t('lastTested')} <b>${ui.date(detail.lastTested.at)} OK</b> Build ${detail.lastTested.build}</span>` : ''}${(detail.tags ?? []).map((k) => `<span class="chip tag" style="font-family:var(--sans)">${k}</span>`).join('')}</div>
    <div class="pre1"><span class="muted nw">${t('precondition')}</span><span style="flex:1">${x(detail.precondition)}</span>${detail.references ? `<a class="link xs nw row" style="gap:5px">${ui.icon('Image', 14)}${t('reference')}</a>` : ''}</div>`;
  const tri = ({ keys, dim, hit } = {}) =>
    `<span class="tri ${dim ? 'dim' : ''}">${[
      ['ok', '#237032', 1],
      ['ng', '#c92a2a', 2],
      ['blocked', '#b45309', 3],
    ]
      .map(
        ([s, color, k]) =>
          `<span class="${hit === s ? 'hit' : ''}"><span style="color:${hit === s ? '#fff' : color}">${ui.icon(dotOf[s], 14, 2.6)}</span>${s === 'blocked' ? t('blockedStep') : t(s)}${keys ? `<kbd>${k}</kbd>` : ''}</span>`,
      )
      .join('')}</span>`;
  /** The screen in the pictures of the open case: Heat mode, room at 25 °C. */
  const heatScreen = (temp, scale) =>
    ui
      .phoneScreen(temp, { scale })
      .replace('Room 27 °C · Auto', 'Room 25 °C · Heat')
      .replace('<span class="">Heat', '<span class="on">Heat')
      .replace('<span class="on">Auto', '<span class="">Auto');
  const ngBlock = (note, pictures) =>
    `<div style="margin-top:8px"><span class="label" style="font-size:12.5px;margin-bottom:4px">${t('howDifferent')} <span class="danger">*</span> <span class="muted" style="font-weight:400">${t('ngNeeds')}</span></span><div class="input" style="border-color:var(--primary);height:auto;min-height:36px;white-space:normal;padding:6px 11px;font-size:13px">${note}<span style="border-left:1.5px solid var(--foreground);height:16px"></span></div>
    <div class="row" style="align-items:flex-end;gap:12px;margin-top:9px">${pictures}<span class="col" style="gap:6px;align-items:flex-start">${ui.button(t('compare'), { icon: 'Columns2', size: 'xs', key: 'V' })}${ui.button(t('attach'), { icon: 'Camera', size: 'xs' })}${ui.button(t('makeDefect'), { icon: 'Bug', size: 'xs' })}<a class="link xs">${t('linkDefect')}</a></span></div></div>`;
  const stepRow = (s, i, { current, ng, wide } = {}) => {
    const state = ng ? 'ng' : s.status === 'ok' ? 'ok' : current ? 'cur' : '';
    const right =
      ng || s.status === 'ok'
        ? `<span class="row">${ui.resultPill(ng ? 'ng' : 'ok')}<a class="link xs nw">${t('change')}</a></span>`
        : `${tri({ keys: current, dim: !current })}${current ? '' : `<span class="tap xs muted">${t('tapToJudge')}</span>`}`;
    return `<div class="st ${state}"><span class="no">${state === 'ok' ? ui.icon('Check', 15, 3) : state === 'ng' ? ui.icon('X', 15, 3) : i + 1}</span><div class="tx"><b>${x(s.action)}</b><p>${t('expected')}: <b>${x(s.expected)}</b></p>${current && !ng ? `<p style="margin-top:2px"><a class="link xs">${t('attach')}</a> <span class="xs hint">${t('pasteHint')}</span></p>` : ''}${ng ? ngBlock(ng.note, ng.pictures) : ''}</div>${s.picture && !ng ? `<span class="thumb">${wide ?? heatScreen('24.0', 0.42)}</span>` : ''}${right}</div>`;
  };
  const steps = (listOf, { current, ng, advice } = {}) => {
    const done = listOf.filter((s, i) => s.status === 'ok' || (ng && ng.at === i)).length;
    return `<div class="steps"><div class="sh"><b>${t('steps')} (${listOf.length})</b><span class="sm muted">${t('judged', { n: done, of: listOf.length })}</span><span class="sp"></span>${done === listOf.length ? '' : `<button class="btn s" style="color:#237032;background:#ebfbee;border:1px solid #b2f2bb">${ui.icon('CheckCheck', 15)}${t('allOk')}<kbd>Shift 1</kbd></button>`}</div>${listOf.map((s, i) => stepRow(s, i, { current: i === current, ng: ng?.at === i ? ng : null })).join('')}${advice ? `<div class="advice" style="background:${advice.tone === 'ng' ? '#fff5f5' : '#f3fbf5'}"><span style="color:${advice.tone === 'ng' ? '#c92a2a' : '#237032'}">${ui.icon('Sparkle', 15)}</span><b>${advice.text}</b></div>` : ''}</div>`;
  };
  const resultTabs = () =>
    ui.tabs([
      { label: t('resultTab'), on: true },
      { label: t('history'), count: 0 },
      { label: t('defects'), count: 0 },
      { label: t('otherRuns'), count: 1 },
      { label: t('comments'), count: 0 },
    ]);
  const resultFields = ({ actual, evidence = '' } = {}) =>
    `<div class="rf"><div><span class="label">${t('actual')}</span><div class="area ${actual ? '' : 'ph'}">${actual ?? t('actualEmpty')}</div>${actual ? `<p class="xs muted" style="margin-top:3px">${t('actualFromStep')}</p>` : ''}</div><div><span class="label">${t('note')}</span><div class="area ph">${t('noteEmpty')}</div></div><div><span class="label">${t('evidence')}</span>${evidence}<div class="drop">${t('dropEvidence')}</div></div></div>`;

  // ---- bar
  const bar = ({
    value,
    suggested,
    ok = true,
    saved = `<b style="color:#237032">${t('savedAt', { code: 'UO-057' })}</b><br>10:41`,
    left = '',
    key = 'Enter',
  } = {}) => {
    const chosen = value ?? suggested;
    return `<div class="bar2">${ui.iconButton('Pause', 'Pause', { kind: 'outline' })}<span class="num sm">${H.time.current}</span><span class="sv" style="margin-left:4px">${saved}</span><span class="svi" style="color:${ok ? '#237032' : '#b45309'}" title="${t('savedAt', { code: 'UO-057' })} 10:41">${ui.icon(ok ? 'CircleCheck' : 'CloudOff', 18)}</span><span class="sp"></span>${left}${ui.resultButtons({ value, suggested })}<span class="sp"></span>${ui.button(t('save'), { size: '' })}${ui.button(chosen ? t('saveAsNext', { result: t(chosen) }) : t('saveNext'), { kind: 'primary', key })}</div>`;
  };
  return {
    run,
    H,
    values,
    pins,
    defects,
    name,
    head,
    strip,
    envLine,
    progress,
    timeButton,
    defectButton,
    panels,
    list,
    unitPanel,
    positionRow,
    caseHead,
    steps,
    tri,
    heatScreen,
    resultTabs,
    resultFields,
    bar,
  };
};
