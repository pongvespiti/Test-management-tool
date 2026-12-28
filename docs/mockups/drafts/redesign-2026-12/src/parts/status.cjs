// Colours by meaning (apps/web/src/lib/status.ts) and everything that shows a state, a result or a person.
const D = require('../data.cjs');
const R = D.rules;
const TONES = {
  green: ['#237032', '#ebfbee'],
  red: ['#c92a2a', '#fff5f5'],
  teal: ['#0b7285', '#e3fafc'],
  orange: ['#b45309', '#fff4e6'],
  gray: ['#495057', '#f1f3f5'],
  blue: ['#1864ab', '#e7f5ff'],
  violet: ['#6741d9', '#f3f0ff'],
  outline: ['#5c6670', '#ffffff', '1px dashed #adb5bd'],
  quiet: ['#5c6670', '#ffffff', '1px solid #ced4da'],
};
const RESULT_TONE = {
  ok: 'green',
  ok_cond: 'teal',
  ng: 'red',
  blocked: 'orange',
  nt: 'gray',
  na: 'gray',
  untested: 'outline',
};
const RESULT_BAR = {
  ok: '#40c057',
  ok_cond: '#0c8599',
  ng: '#c92a2a',
  blocked: '#f08c00',
  nt: '#495057',
  na: '#adb5bd',
  untested: '#e9ecef',
};
const RESULT_KEY = { ok: 'O', ok_cond: 'C', ng: 'N', blocked: 'B', nt: 'T', na: 'A' };
const RUN_TONE = { not_started: 'gray', in_progress: 'blue', done: 'green' };
const JUDGE_TONE = { pass: 'green', pass_with_condition: 'teal', not_pass: 'red' };
const DEFECT_TONE = {
  new: 'gray',
  open: 'blue',
  assigned: 'violet',
  in_progress: 'orange',
  resolved: 'green',
  ready_for_verification: 'teal',
  closed: 'gray',
  reopened: 'red',
  rejected: 'quiet',
};
const SEVERITY_DOT = {
  critical: '#9b1c1c',
  major: '#e8590c',
  minor: '#fab005',
  trivial: '#adb5bd',
};
const PRIORITY_COLOR = { high: '#c92a2a', medium: '#1971c2', low: '#5c6670' };
/** Words beside a bar say the bad news first, so that a cut never hides an NG. */
const WORD_ORDER = ['ng', 'blocked', 'ok', 'ok_cond', 'nt', 'na'];

module.exports = (c) => {
  const { t, n, pct, icon, esc, date } = c;
  const pill = (text, tone = 'gray', { icon: i, title } = {}) => {
    const [fg, bg, border] = TONES[tone];
    return `<span class="pill" ${title ? `title="${esc(title)}"` : ''} style="color:${fg};background:${bg};${border ? `border:${border}` : ''}">${i ? icon(i, 12, 2.4) : ''}${text}</span>`;
  };
  const dot = (color) => `<span class="dot" style="background:${color}"></span>`;

  // runs
  const resultPill = (s) => pill(t(s), RESULT_TONE[s]);
  const runState = (s) => pill(t(s), RUN_TONE[s]);
  const judgement = (j) =>
    j ? pill(t(`j_${j}`), JUDGE_TONE[j]) : `<span class="xs muted nw">${t('j_pending')}</span>`;
  const planState = (s) =>
    pill(t(`plan_${s}`), { draft: 'gray', in_progress: 'blue', completed: 'green' }[s]);
  const overdueCount = (k) => (k ? pill(`${t('overdue')} ${n(k)}`, 'red') : '');
  const noTesterCount = (k) => (k ? pill(`${t('noTester')} ${n(k)}`, 'orange') : '');
  /** Due date of a run; late in words and colour, never for a run of a completed plan. */
  const due = (run) => {
    if (!run.due) return `<span class="muted nw">${t('noDue')}</span>`;
    if (!run.overdue) return `<span class="nw">${date(run.due)}</span>`;
    return `<span class="danger nw">${date(run.due)}<br><b class="xs">${t('daysLate', { n: run.daysLate })}</b></span>`;
  };
  const releaseChip = (rel) =>
    rel ? `<span class="chip">${rel}</span>` : `<span class="chip none">${t('noRelease')}</span>`;

  // results
  const bar = (counts, { height = 8, width } = {}) =>
    `<span class="bar" style="height:${height}px;${width ? `width:${width}px` : 'width:100%'}">${R.STATUSES.filter(
      (s) => counts[s],
    )
      .map((s) => `<i style="flex:${counts[s]} 0 0;background:${RESULT_BAR[s]}"></i>`)
      .join('')}</span>`;
  const plainWords = (counts) =>
    WORD_ORDER.filter((s) => counts[s])
      .map((s) => `${n(counts[s])} ${t(s)}`)
      .join(' · ') || t('noResults');
  const resultWords = (counts) => {
    const list = WORD_ORDER.filter((s) => counts[s]).map(
      (s) =>
        `<span class="${s === 'ng' ? 'danger' : ''}" ${s === 'ng' ? 'style="font-weight:600"' : ''}>${n(counts[s])} ${t(s)}</span>`,
    );
    return `<span class="cut xs muted" title="${esc(plainWords(counts))}">${list.join(' · ') || t('noResults')}</span>`;
  };
  /** Bar with the words under it: how results look in every row. */
  const resultCell = (counts) =>
    `<span class="col" style="gap:3px">${bar(counts, { height: 7 })}${resultWords(counts)}</span>`;
  const legend = (counts, { all = false } = {}) =>
    `<span class="legend">${R.STATUSES.filter((s) => all || counts[s])
      .map(
        (s) =>
          `<span><span class="sq" style="background:${RESULT_BAR[s]};${s === 'untested' ? 'border:1px solid #ced4da' : ''}"></span><b class="num">${n(counts[s])}</b>${t(s)}</span>`,
      )
      .join('')}</span>`;
  const testedOf = (s) => `<span class="nw num"><b>${n(s.tested)}</b> / ${n(s.total)}</span>`;
  /** The six results with their keys. `value` = chosen, `suggested` = what the steps say. */
  const resultButtons = ({ value = null, suggested = null } = {}) =>
    `<span class="row" style="gap:6px">${Object.keys(RESULT_KEY)
      .map((s) => {
        const [fg, bg] = TONES[RESULT_TONE[s]];
        const look =
          value === s
            ? `background:${fg};color:#fff;border-color:${fg}`
            : suggested === s
              ? `background:${bg};border-color:${fg};color:${fg}`
              : '';
        return `<button class="res" style="${look}">${value === s ? icon('Check', 14, 3) : dot(RESULT_BAR[s])}${t(s)}<kbd ${value === s ? 'style="background:transparent;color:#fff;border-color:rgb(255 255 255/.5)"' : ''}>${RESULT_KEY[s]}</kbd></button>`;
      })
      .join('')}</span>`;

  // defects
  const defectState = (s) => pill(t(`d_${s}`), DEFECT_TONE[s]);
  const severity = (s) =>
    `<span class="row nw" style="gap:6px;display:inline-flex">${dot(SEVERITY_DOT[s])}${t(s)}</span>`;
  const priority = (p) => `<b class="nw" style="color:${PRIORITY_COLOR[p]}">${t(p)}</b>`;

  // people
  const initials = (name) =>
    name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2);
  const avatar = (id, { size = 24 } = {}) => {
    const p = id ? D.personOf(id) : null;
    return `<span class="av ${p ? '' : 'none'}" style="width:${size}px;height:${size}px;font-size:${size < 28 ? 10.5 : 12}px">${p ? initials(p.name) : '?'}</span>`;
  };
  /** Avatar and name; `sub` = a small second line. Nobody is said in words. */
  const person = (id, { size = 24, sub = '', nobody = t('noTester') } = {}) => {
    const name = id ? D.personOf(id).name : `<span class="muted">${nobody}</span>`;
    return `<span class="row">${avatar(id, { size })}<span class="col" style="gap:0"><span class="cut">${name}</span>${sub ? `<span class="xs muted cut">${sub}</span>` : ''}</span></span>`;
  };
  const role = (id) => t(D.personOf(id).role);
  return {
    TONES,
    RESULT_BAR,
    SEVERITY_DOT,
    pill,
    dot,
    resultPill,
    runState,
    judgement,
    planState,
    overdueCount,
    noTesterCount,
    due,
    releaseChip,
    bar,
    resultWords,
    resultCell,
    legend,
    testedOf,
    resultButtons,
    defectState,
    severity,
    priority,
    avatar,
    person,
    role,
    pct,
  };
};
