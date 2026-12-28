// The run page for the cases the first pictures do not show: API case, text case, finished run, read-only viewer, unit states.
const CSS = require('./style.cjs');
const makeParts = require('./parts.cjs');

// Made-up case titles for runs whose cases have no titles in the shared data.
const TITLES = {
  basic: [
    'เปิดเครื่องจากแอป|Switch the unit on from the app',
    'ปิดเครื่องจากแอป|Switch the unit off from the app',
    'ตั้งอุณหภูมิ 24 °C|Set 24 °C',
    'เปลี่ยนโหมดเป็นทำความร้อน|Change the mode to Heat',
    'ตั้งความเร็วพัดลมสูงสุด|Set the highest fan speed',
    'สถานะตรงกับรีโมตมีสาย|The state matches the wired remote',
    'ชื่อห้องแสดงถูกต้อง|The room name is right',
    'สั่งจากสองมือถือพร้อมกัน|Commands from two phones together',
  ],
  api: [
    'เข้าสู่ระบบด้วย REST|Sign in over REST',
    'อ่านรายการเครื่อง|List the units',
    'อ่านอุณหภูมิห้อง|Read the room temperature',
    'อ่านโหมดปัจจุบัน|Read the current mode',
    'เปลี่ยนโหมดเป็นทำความเย็น|Change the mode to Cool',
    'ตั้งอุณหภูมิเป้าหมายผ่าน REST|Set the target temperature over REST',
    'ตั้งค่าเกินช่วงต้องถูกปฏิเสธ|A value out of range is refused',
    'โทเคนหมดอายุต้องได้ 401|An expired token gets 401',
  ],
  text: [
    'แจ้งเตือนเมื่อถึงเวลาล้างแผ่นกรอง|Alert when the filter needs cleaning',
    'แจ้งเตือนเมื่อเครื่องออฟไลน์|Alert when the unit goes offline',
    'แจ้งเตือนรหัสข้อผิดพลาด|Alert with an error code',
    'ปิดการแจ้งเตือนรายเครื่อง|Turn alerts off for one unit',
    'แจ้งเตือนหลายเครื่องพร้อมกัน|Alerts of several units at once',
    'ประวัติการแจ้งเตือน|Alert history',
  ],
};

/** Parts for a real run of the shared data: its own cases (statuses as they are), with made-up titles. */
const partsOf = (ui, D, id, kind, { at = 0, user } = {}) => {
  const run = D.runs.find((r) => r.id === id);
  const names = TITLES[kind] ?? TITLES.text;
  const prefix = kind === 'api' ? 'API' : kind === 'basic' ? 'UO' : 'NT';
  const cases = run.cases.map((c, i) => {
    const [th, en] = names[i % names.length].split('|');
    return {
      no: i + 1,
      code: `${prefix}-${String(i + (kind === 'api' ? 7 : kind === 'basic' ? 101 : 1)).padStart(3, '0')}`,
      section: 0,
      title: { th, en },
      status: c.status,
      priority: 'medium',
      type: 'normal',
      assignee: run.tester,
      minutes: 6,
      by: run.tester,
    };
  });
  // the scenario names the unit and the phone of the run
  const cls = run.scenario.th.match(/ACU\d+X/)?.[0] ?? run.unit?.cls ?? D.hero.unit.cls;
  const phone = run.scenario.th.match(/Phone [A-Z]/)?.[0];
  const environment = D.hero.environment.map((g) => ({
    ...g,
    values: g.values.map((v) =>
      v.label === 'Unit model'
        ? { ...v, value: cls }
        : v.label === 'Mobile model' && phone
          ? { ...v, value: phone }
          : v,
    ),
  }));
  const H = {
    ...D.hero,
    cases,
    SECTIONS: [{ name: D.topicOf(run.topic).subs[run.sub] }],
    environment,
    unit: { ...D.hero.unit, cls, read: D.hero.unit.recorded, state: 'approved' },
    time: { ...D.hero.time, spent: run.tested * 6, remaining: run.remaining },
  };
  return { p: makeParts(ui, D, { run, H }), run, cases, at: at || 1, user: user ?? run.tester };
};

const frame = ({ p, user }, { left, pos, body, bar, css = '' }) => ({
  menu: 'testRuns',
  user,
  css: `${CSS}${css}`,
  body: `${p.head()}${p.strip()}<div class="card frame"><div class="work"><section class="left">${left}</section><section class="case">${pos}<div class="cb">${body}</div></section></div>${bar}</div>`,
});

const api = (ui, D) => {
  const { t, x } = ui;
  const c = D.hero.apiCase;
  const o = partsOf(ui, D, 131, 'api');
  // the case being judged is the first untested one
  const at = o.cases.findIndex((k) => k.status === 'untested') + 1;
  o.cases[at - 1] = { ...o.cases[at - 1], code: 'API-012', title: c.title };
  const { p } = o;
  const json = (label, text, tone = '') =>
    `<div style="min-width:0;flex:1"><div class="row xs"><b>${label}</b><span class="sp"></span><a class="link">${t('copy')}</a></div><pre class="json ${tone}">${ui.esc(text)}</pre></div>`;
  const pill = (s) => (s === 'untested' ? '' : ui.resultPill(s));
  const step = (s, i) => {
    const open = i === 1;
    const got = s.gotStatus ? `<b class="danger nw">${t('got', { n: s.gotStatus })}</b>` : '';
    const head = `<div class="row" style="gap:8px;min-width:0"><span class="no">${i + 1}</span><span class="method">${s.method}</span><span class="mono cut" style="flex:1" title="${s.path}">${s.path}</span><span class="chip">${t('expectStatus', { n: s.expectStatus })}</span>${got}${pill(s.status)}${open || s.status === 'untested' ? '' : `<a class="link xs nw">${t('change')}</a>`}</div>`;
    const more = open
      ? `<div class="row" style="align-items:stretch;gap:8px;margin-top:8px">${json(t('request'), s.request)}${json(t('expectedResponse'), s.expected)}</div><div class="row" style="margin-top:8px">${json(t('actualResponse'), s.actual, 'bad')}</div><div class="row" style="margin-top:8px;gap:8px">${p.tri({ keys: true, hit: 'ng' })}<span class="input" style="flex:1;min-width:0;height:auto;min-height:36px;white-space:normal;padding:6px 11px;font-size:13px">${t('apiNote')}</span></div><p class="xs muted" style="margin-top:3px">${t('apiNoteHint')}</p>`
      : s.note
        ? `<p class="xs muted" style="margin:4px 0 0 34px">${x(s.note)}</p>`
        : '';
    return `<div class="st ${s.status === 'ng' ? 'ng' : ''}" style="display:block">${head}${more}</div>`;
  };
  const vars = `<div class="pre1" style="flex-wrap:wrap"><span class="muted">${t('variables')}</span>${c.variables.map((v) => `<span class="mono">{{${v.name}}} = ${v.value ?? `<b class="warn">${t('notSet')}</b>`}</span>`).join('')}</div>`;
  return frame(o, {
    left: p.panels() + p.list({ from: 1, open: at }),
    pos: p.positionRow(at),
    body: `${p.caseHead(o.cases[at - 1], { author: 'lead', precondition: c.precondition })}${vars}<div class="steps">${c.steps.map(step).join('')}</div>`,
    bar: p.bar({
      suggested: 'ng',
      saved: `<b style="color:#237032">${t('savedAt', { code: o.cases[at - 2].code })}</b><br>10:41`,
    }),
    css: '.method{font:600 11px/18px var(--mono);border:1px solid var(--input);border-radius:5px;padding:0 6px}.json{margin:3px 0 0;border:1px solid var(--border);border-radius:8px;background:var(--muted);padding:6px 9px;font:12px/17px var(--mono);white-space:pre-wrap;word-break:break-word}.json.bad{background:#fff5f5;border-color:#ffc9c9}.st{padding-top:7px;padding-bottom:7px}',
  });
};

const text = (ui, D) => {
  const { t, x } = ui;
  const c = D.hero.textCase;
  const o = partsOf(ui, D, 211, 'text');
  const { p } = o;
  const lines = x(c.procedure)
    .split('\n')
    .map((l) => l.replace(/^\d\) /, ''));
  const block = `<div class="steps"><div class="sh"><b>${t('procedure')}</b></div>${lines.map((l, i) => `<div class="st"><span class="no">${i + 1}</span><div class="tx"><b>${l}</b></div></div>`).join('')}</div><div class="steps"><div class="sh"><b>${t('expected')}</b></div><div class="st"><div class="tx">${x(c.expected)}</div></div></div>`;
  return frame(o, {
    left: p.panels() + p.list({ from: 1, open: 1 }),
    pos: p.positionRow(1),
    body: `${p.caseHead(o.cases[0], { author: 'lead', precondition: c.precondition })}${block}${p.resultFields()}`,
    bar: p.bar({ saved: '' }),
  });
};

const finished = (ui, D) => {
  const { t } = ui;
  const o = partsOf(ui, D, 145, 'basic', { user: 'lead' });
  const { p, run } = o;
  const at = o.cases.findIndex((k) => k.status === 'ng') + 1;
  return frame(o, {
    left: p.panels() + p.list({ from: 1, open: at }),
    pos: p.positionRow(at),
    body: `<div class="pre1" style="background:var(--accent)"><b style="flex:1">${t('allTested', { n: run.total })}</b><span class="sm">${t('ngBlockedLeft', { ng: run.counts.ng, blocked: run.counts.blocked })}</span></div>${p.caseHead(o.cases[at - 1], { author: 'lead', precondition: D.hero.apiCase.precondition })}${p.resultTabs()}${p.resultFields({ actual: t('finishedActual') }).replace(/<p class="xs muted"[^>]*>[^<]*<\/p>/, '')}`,
    bar: `<div class="bar2"><span class="sm"><b>${t('judgeRun')}</b> <span class="muted">${t('suggestedShort', { result: t(`j_${run.suggested}`) })}</span></span>${ui.button(t('editThis'), { icon: 'Pencil' })}<span class="sp"></span>${ui.button(t('j_not_pass'))}${ui.button(t('j_pass_with_condition'))}${ui.button(t('j_pass'))}<span style="width:12px"></span>${ui.button(t('report'), { icon: 'FileChartColumn' })}</div>`,
  });
};

const viewer = (ui, D) => {
  const { t } = ui;
  const p = makeParts(ui, D);
  const d = D.hero.currentCase;
  const c = D.hero.cases[D.hero.CURRENT - 1];
  return frame(
    { p, user: 'viewer' },
    {
      left: p.panels() + p.list({ from: 51, open: 58 }),
      pos: p.positionRow(58),
      body: `${p.caseHead(c, d)}${p.steps(
        d.steps.map((k) => ({ ...k, status: 'untested' })),
        {},
      )}`,
      bar: `<div class="bar2"><span class="muted">${ui.icon('Eye', 16)}</span><span class="sm muted">${t('readOnly')}</span></div>`,
      // no controls that change anything
      css: '.tri,.tap,.sh .btn,.sh .sm,.cr .check,.sec .check,.hd .btn:nth-of-type(2){display:none!important}@media (max-width:1300px){.scroll .cr:nth-child(-n+5){display:none}}',
    },
  );
};

/** The four unit states the round 7 contract adds to "waiting" and "approved", each with its action. */
const unitStates = (ui, D) => {
  const { t } = ui;
  const p = makeParts(ui, D);
  const d = D.hero.currentCase;
  const card = (title, line, actions, tone = 'gray') =>
    `<div style="border:1px solid var(--border);border-radius:10px;padding:9px 11px;display:flex;flex-direction:column;gap:6px"><div class="row">${ui.pill(title, tone)}</div><p class="sm">${line}</p><div class="row wrap">${actions.map((a) => ui.button(a, { size: 's' })).join('')}</div></div>`;
  return frame(
    { p, user: 'tA' },
    {
      left: `${p.panels('unit')}<div class="scroll"><div class="upane"><p class="xs muted">${t('statesNote')}</p>${card(t('uNone'), t('uNoneText'), [t('uRecord')])}${card(t('uUnconfirmed'), t('uUnconfirmedText'), [t('uSameIds'), t('uOtherIds')], 'orange')}${card(t('uRejected'), t('uRejectedText'), [t('uReadAgain')], 'red')}${card(t('uWithdrawn'), t('uWithdrawnText'), [t('uReadAgain')])}</div></div>`,
      pos: p.positionRow(58),
      body: `${p.caseHead(D.hero.cases[57], d)}${p.steps(d.steps, { current: 2 })}`,
      bar: p.bar(),
    },
  );
};

module.exports = { api, text, finished, viewer, unitStates };
