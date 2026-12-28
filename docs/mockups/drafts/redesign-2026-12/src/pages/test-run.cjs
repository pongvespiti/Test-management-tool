// The run page: one frame that grows. Focus view (F) is the same frame without the menus; the result fields then stand beside the steps.
const CSS = require('./test-run/style.cjs');
const makeParts = require('./test-run/parts.cjs');
const makeCompare = require('./test-run/compare.cjs');
const makePhone = require('./test-run/phone.cjs');
const more = require('./test-run/more.cjs');

const okAll = (steps) => steps.map((s) => ({ ...s, status: 'ok' }));

const screen = (
  ui,
  D,
  { left, body, bar, alert = '', overlay = '', unitOn, no = 58, css = '' },
) => {
  const p = makeParts(ui, D);
  return {
    menu: 'testRuns',
    user: 'tA',
    css: CSS + css,
    overlay,
    body: `${p.head()}${p.strip({ unitOn })}<div class="card frame"><div class="work"><section class="left">${left}</section><section class="case">${p.positionRow(no)}<div class="cb">${body}</div></section></div>${alert}${bar}</div>`,
  };
};
const heroCase = (D) => D.hero.cases[D.hero.CURRENT - 1];

const SHORT = '@media (max-width:1300px){.scroll .cr:nth-child(-n+5){display:none}}';

const mainState = (ui, D, extra = {}) => {
  const p = makeParts(ui, D);
  const d = D.hero.currentCase;
  return screen(ui, D, {
    left: p.panels() + p.list({ from: 51, open: 58 }),
    body:
      p.caseHead(heroCase(D), d) +
      p.steps(d.steps, { current: 2 }) +
      p.resultTabs() +
      p.resultFields(),
    bar: p.bar(),
    // the list and the case scroll to the open case and the current step; the pictures show that position
    css: SHORT,
    ...extra,
  });
};

module.exports = {
  name: 'test-run',
  tag: 'R2',
  words: require('./test-run/words.cjs'),
  states: {
    main: (ui, D) => mainState(ui, D),
    ng: (ui, D) => {
      const p = makeParts(ui, D);
      const { t } = ui;
      const d = D.hero.currentCase;
      const thumb = (temp, label) =>
        `<span class="thumb">${p.heatScreen(temp, 0.56)}<span>${label}</span></span>`;
      const note = t('ngNoteText');
      return mainState(ui, D, {
        body:
          p.caseHead(heroCase(D), d) +
          p.steps(d.steps, {
            ng: {
              at: 2,
              note,
              pictures: thumb('24.0', t('shouldSee')) + thumb('22.0', t('myPicture')),
            },
            advice: { tone: 'ng', text: t('ngSuggests', { n: 3 }) },
          }) +
          p.resultTabs() +
          p.resultFields({ actual: `${t('stepN', { n: 3 })} (NG): ${note}` }),
        bar: p.bar({
          suggested: 'ng',
          key: 'Ctrl Enter', // a text field has the cursor: plain Enter goes to the next step there
          left: `<span class="lefttext xs warn" style="margin-right:8px;line-height:1.3">${t('stepsLeft', { n: d.steps.length - 3 })}</span>`,
        }),
        css: `${SHORT}.sv{display:none}.svi{display:inline-flex}@media (max-width:1300px){.cb>*:first-child{margin-top:-248px}.bar2 .res kbd{display:none}}.bar2{gap:5px;padding:0 9px}`,
      });
    },
    unit: (ui, D) => {
      const p = makeParts(ui, D);
      return mainState(ui, D, { left: p.panels('unit') + p.unitPanel(), unitOn: true });
    },
    conflict: (ui, D) => {
      const p = makeParts(ui, D);
      const { t } = ui;
      const d = D.hero.currentCase;
      const line = (label, pill, text) =>
        `<span class="muted sm" style="padding-top:2px">${label}</span><span>${pill}</span><span class="sm">${text}</span>`;
      return mainState(ui, D, {
        body:
          p.caseHead(heroCase(D), d) +
          p.steps(okAll(d.steps), { advice: { tone: 'ok', text: t('allJudgedOk', { n: 5 }) } }) +
          p.resultTabs() +
          p.resultFields(),
        bar: p.bar({ value: 'ok' }),
        overlay: ui.dialog({
          title: t('conflictTitle', { who: p.name('tC'), code: 'UO-058' }),
          hint: t('conflictText'),
          width: 560,
          body: `<div style="display:grid;grid-template-columns:auto auto 1fr;gap:12px 14px;align-items:start;border:1px solid var(--border);border-radius:10px;padding:14px">${line(t('resultNow'), ui.resultPill('ng'), `“${t('conflictNote')}”<br><span class="xs muted">${p.name('tC')} · 10:38</span>`)}${line(t('yourResult'), ui.resultPill('ok'), `<span class="muted">${t('noText')}</span>`)}</div><p class="xs muted" style="margin-top:10px">${t('replacedStays', { who: p.name('tC') })}</p>`,
          footer: [
            ui.button(t('useMine')),
            ui.button(t('keepIt', { who: p.name('tC') }), { kind: 'primary focus' }),
          ],
        }),
      });
    },
    unsaved: (ui, D) => {
      const p = makeParts(ui, D);
      const { t, x } = ui;
      const c = D.hero.cases[60];
      const pending = { 58: 'ok', 59: 'ok', 60: 'ng' };
      const step = (i) => ({ action: t(`fanA${i}`), expected: t(`fanE${i}`), status: 'untested' });
      const row = (no) => {
        const k = D.hero.cases[no - 1];
        return `<div class="item"><span class="mono" style="font-size:12px">${k.code}</span><span class="cut" style="flex:1" title="${ui.esc(x(k.title))}">${x(k.title)}</span>${ui.resultPill(pending[no])}</div>`;
      };
      return mainState(ui, D, {
        no: 61,
        left: p.panels() + p.list({ from: 54, open: 61, pending }),
        body:
          p.caseHead(c, { author: 'lead', precondition: t('fanPre') }) +
          p.steps([step(1), step(2), step(3)], { current: 0 }) +
          p.resultTabs() +
          p.resultFields(),
        alert: `<div class="alertbar" role="alert"><span class="warn">${ui.icon('CloudOff', 18)}</span><b class="nw">${t('notSavedN', { n: 3 })}</b><span class="cut" style="flex:1" title="${t('notSavedWhy')}">${t('notSavedWhy')}</span>${ui.anchor(ui.button(t('hide'), { kind: 'text', size: 'xs' }), ui.pop(`<p class="xs muted" style="padding:9px 12px 4px">${t('notCounted')}</p>${[58, 59, 60].map(row).join('')}`, 400), 'right:0;bottom:38px')}${ui.button(t('retry'), { size: 'xs' })}</div>`,
        bar: p.bar({ saved: `<b class="warn">${t('waitingSave')} 3</b>`, ok: false }),
        css: '.frame,.alertbar{overflow:visible}',
      });
    },
    focus: (ui, D) => {
      const p = makeParts(ui, D);
      const { t, x } = ui;
      const d = D.hero.currentCase;
      const c = heroCase(D);
      return {
        bare: true,
        css: `${CSS}.main{padding:0;gap:0;background:var(--card)}.frame{border:0;border-radius:0;box-shadow:none}.work{--cols:360px 1fr}.fh{display:flex;align-items:center;gap:12px;height:46px;padding:0 14px;border-bottom:1px solid var(--border)}.fe{display:flex;align-items:center;gap:14px;height:42px;padding:0 14px;border-bottom:1px solid var(--border);background:var(--muted)}.two{display:grid;grid-template-columns:minmax(0,1fr) 318px;gap:16px;flex:1;min-height:0}.two>aside{border-left:1px solid var(--border);padding-left:16px;display:flex;flex-direction:column;gap:10px}.two>div{display:flex;flex-direction:column;gap:10px}.cb{padding-bottom:12px}.aside .tabs{flex-wrap:wrap}.tag{display:inline-flex}.bar2{border-radius:0}.two>aside .tabs>*{padding:9px 8px;font-size:13px}.sh{height:46px}.st{padding-top:11px;padding-bottom:11px}`,
        body: `<main class="main"><header class="fh"><b class="mono">${p.run.code}</b><b class="cut">${x(p.run.scenario)}</b>${ui.releaseChip(p.run.release)}<span class="sm muted nw">Build ${p.run.build}</span><span class="sp"></span>${p.progress(160)}<span class="wide sm nw"><b class="danger">${p.run.counts.ng} NG</b> · ${p.run.counts.blocked} ${t('blocked')} · ${t('passOf')} ${ui.pct(p.run.passRate)}</span><span class="sp"></span><span class="draft">R2 · ${t('draft')}</span>${ui.button(t('leaveFocus'), { icon: 'Minimize2', size: 's', key: 'Esc' })}</header><div class="fe">${p.envLine()}<span class="sp"></span>${p.timeButton}${p.defectButton}</div><div class="frame"><div class="work"><section class="left">${p.list({ from: 46, open: 58 })}</section><section class="case">${p.positionRow(58, { focus: ui.button(t('hideList'), { icon: 'PanelLeftClose', size: 's' }) })}<div class="cb"><div class="two"><div>${p.caseHead(c, d)}${p.steps(okAll(d.steps), { advice: { tone: 'ok', text: t('allJudgedOk', { n: 5 }) } })}</div><aside>${ui.tabs([{ label: t('resultTab'), on: true }, { label: t('history'), count: 0 }, { label: t('otherRuns'), count: 1 }, { label: `${t('moreActions')} ▾` }])}${p.resultFields()}</aside></div></div></section></div>${p.bar({ suggested: 'ok' })}</div></main>`,
      };
    },
    noresult: (ui, D) => {
      const p = makeParts(ui, D);
      const { t } = ui;
      const step = (i) => ({ action: t(`fanA${i}`), expected: t(`fanE${i}`), status: 'untested' });
      return mainState(ui, D, {
        no: 61,
        left: p.panels() + p.list({ from: 54, open: 61 }),
        body:
          p.caseHead(D.hero.cases[60], { author: 'lead', precondition: t('fanPre') }) +
          p.steps([step(1), step(2), step(3)], { current: 0 }) +
          p.resultTabs() +
          p.resultFields(),
        alert: `<div class="alertbar" role="alert"><span class="warn">${ui.icon('CircleAlert', 18)}</span><b>${t('chooseFirst')}</b><span class="muted">${t('nothingSaved')}</span></div>`,
        bar: p.bar(),
        css: '.bar2 .res{border-color:var(--primary);box-shadow:0 0 0 2px #dbe4fd}',
      });
    },
    bulk: (ui, D) => {
      const p = makeParts(ui, D);
      const { t } = ui;
      const sec = heroCase(D).section;
      const picked = D.hero.cases.filter((c) => c.section === sec);
      const free = picked.filter((c) => c.status === 'untested').length;
      const k = picked.length - free;
      const choice = (on, title, sub) =>
        `<div class="row" style="align-items:flex-start;border:1px solid ${on ? 'var(--primary)' : 'var(--border)'};background:${on ? 'var(--accent)' : 'var(--card)'};border-radius:10px;padding:10px 12px">${ui.radio(on).replace('class="radio', 'style="margin-top:3px" class="radio')}<span><b>${title}</b><br><span class="sm muted">${sub}</span></span></div>`;
      return mainState(ui, D, {
        left:
          p.panels() +
          `<div class="bulk" style="border-top:0">${ui.check('some')}<b class="nw">${t('nSelected', { n: picked.length })}</b>${ui.button(t('setResult'), { size: 'xs', after: 'ChevronDown' })}<span class="sp"></span>${ui.iconButton('X', t('clear'), { size: 'xs' })}</div>` +
          p.list({ from: 46, open: 58, picked: picked.map((c) => c.no) }),
        overlay: ui.dialog({
          title: t('bulkTitle', { result: t('blocked'), n: picked.length }),
          hint: t('bulkText', { k, n: picked.length }),
          body: `<div class="col">${choice(true, t('onlyUntested', { n: free }), t('onlyUntestedSub', { k }))}${choice(false, t('replaceAll', { n: picked.length }), t('replaceAllSub', { k }))}<div style="margin-top:6px">${ui.field(t('bulkNote'), `<div class="area" style="min-height:52px">${t('bulkNoteText')}</div>`, { hint: t('bulkNoteHint') })}</div></div>`,
          footer: [ui.button(t('cancel')), ui.button(t('setOn', { n: free }), { kind: 'primary' })],
        }),
      });
    },
    gui: (ui, D) => {
      const p = makeParts(ui, D);
      return makeCompare(ui, D, p, (extra) => mainState(ui, D, extra));
    },
    phone: (ui, D) => makePhone(ui, D, makeParts(ui, D), CSS),
    phoneUnsaved: (ui, D) => makePhone(ui, D, makeParts(ui, D), CSS, { unsaved: true }),
    api: more.api,
    text: more.text,
    finished: more.finished,
    viewer: more.viewer,
    unitStates: more.unitStates,
  },
  shots: [
    { state: 'main', lang: 'th', width: 1440 },
    { state: 'main', lang: 'en', width: 1440 },
    { state: 'main', lang: 'th', width: 1280 },
    ...['ng', 'noresult', 'unit', 'unsaved', 'conflict', 'focus', 'bulk', 'gui'].map((state) => ({
      state,
      lang: 'th',
      width: 1440,
    })),
    { state: 'ng', lang: 'th', width: 1280 },
    { state: 'phone', lang: 'th', width: 390 },
    { state: 'phoneUnsaved', lang: 'th', width: 390 },
    ...['api', 'text', 'finished', 'viewer', 'unitStates'].map((state) => ({
      state,
      lang: 'th',
      width: 1440,
    })),
    { state: 'api', lang: 'th', width: 1280 },
  ],
};
