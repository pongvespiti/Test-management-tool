// The defect page, the report form from an NG step, and the list that leads to it. See ../../defect.md.
const words = require('./defect/words.cjs');
const style = require('./defect/style.cjs');
const blocks = require('./defect/blocks.cjs');
const works = require('./defect/work.cjs');
const form = require('./defect/form.cjs');
const list = require('./defect/list.cjs');
const { bySeverity } = require('./defect/rules.cjs');
const css = `${style}.only-phone{display:none}@media(max-width:639px){.only-phone{display:inline}}`;

/** One page for every state and role: only the band, the fix and the buttons differ. */
const detail =
  (state, user, option = () => ({}), change = (d) => d) =>
  (ui, D) => {
    const B = blocks(ui, D);
    const W = works(ui, D, B);
    const at = D.heroDefectAt(state);
    const d = change(at);
    const { role } = D.personOf(user);
    const canEdit = !['viewer', 'manager'].includes(role);
    const canFix = role === 'lead' || user === d.assignee;
    const o = option({ ui, D, B, W, d });
    return {
      menu: 'defects',
      user,
      css: css + (o.css ?? ''),
      body: `${B.place(o.place ?? { view: ui.t('notClosed'), ...o.at })}${B.head(d, { canEdit })}${B.band(d, user, o.band)}<div class="grid"><div class="main-col">${o.first ?? ''}${B.failed(d, { canAdd: canEdit, steps: !o.stepsAbove })}${B.fix(d, { canEdit: canFix })}${B.timeline(d, { canWrite: canEdit })}</div>${B.rail(d, { canEdit })}</div>`,
      overlay: o.overlay ?? '',
    };
  };
const openAt = (D, keep = (d) => d.isOpen) => {
  const list = D.defectsPage(D.DEFAULT_SCOPE).list.filter(keep).sort(bySeverity);
  return { of: list.length, n: list.findIndex((d) => d.id === D.heroDefect.id) + 1 };
};
const mineAt = (B, user, shown) => {
  const at = B.inList(user, shown);
  return { of: at.list.length, n: at.n };
};
const DATA = require('../data.cjs');
const D_LATER = DATA.heroDefectAt('in_progress').history;
const mine =
  (user, shown, band) =>
  ({ ui, B, W, d }) => ({
    place: { view: ui.t('waitingMe'), ...mineAt(B, user, shown) },
    band: band({ ui, B, W, d }),
  });
const retest = (result, extra = () => ({})) =>
  detail('ready_for_verification', 'tA', (c) => ({
    ...mine('tA', 'ready_for_verification', ({ W, d }) => ({
      work: W.retest(d, { result }),
      button: ' ',
    }))(c),
    stepsAbove: true,
    ...extra(c),
  }));
const report = (option) => (ui, D) => {
  const F = form(ui, D, blocks(ui, D), option?.(D));
  return { menu: 'testRuns', user: 'tA', css, body: F.behind, overlay: F.dialog };
};
const states = {
  tester: detail('resolved', 'tA', ({ D }) => ({ at: openAt(D) })),
  new: detail(
    'new',
    'lead',
    mine('lead', 'new', () => ({})),
  ),
  resolve: detail(
    'in_progress',
    'dA',
    mine('dA', 'in_progress', ({ W }) => ({ work: W.resolve(), button: ' ' })),
  ),
  send: detail(
    'resolved',
    'dA',
    mine('dA', 'resolved', ({ W, d }) => ({ work: W.send(d), button: ' ' })),
  ),
  retest: retest('ok'),
  retestwait: retest('wait'),
  // the band has left the screen: key, state and the way back to the open form stay
  scrolled: retest('ok', ({ ui, d }) => ({
    overlay: `<div class="slim"><span class="mono link">${d.key}</span>${ui.defectState(d.status)}<b class="cut" style="flex:1" title="${ui.x(d.title)}">${ui.x(d.title)}</b>${ui.pill(ui.t('nxYou'), 'blue')}${ui.button(ui.t('toResult'), { kind: 'primary', size: 's', icon: 'ArrowUp' })}</div>`,
  })),
  reopened: detail(
    'reopened',
    'dA',
    mine('dA', 'reopened', ({ W, d }) => ({ work: W.found(d), plain: true })),
  ),
  // second round: the texts of the first one are filled in and only have to be corrected
  refix: detail(
    'reopened',
    'dA',
    mine('dA', 'in_progress', ({ ui, W }) => ({
      work: W.resolve({ note: ui.banner(ui.t('prefilled'), { tone: 'info' }) }),
      button: ' ',
    })),
    (d) => ({
      ...d,
      status: 'in_progress',
      history: [
        ...d.history,
        { by: 'dA', at: '2026-12-28 15:05', what: 'status', to: 'in_progress' },
      ],
    }),
  ),
  conflict: detail(
    'assigned',
    'dA',
    mine('dA', 'assigned', ({ ui, W, d }) => ({
      button: ' ',
      say: ui.t('nx_in_progress'),
      work: W.resolve({
        action: 'confirmResolved',
        aside: ui.button(ui.t('asComment'), { kind: 'ghost' }),
        note: ui.banner(
          `<b>${ui.t('conflict', { who: DATA.personOf('lead').name, s: ui.t('d_assigned'), time: '16:18' })}</b><br>“${ui.x(d.history.at(-1).note)}”<br><span class="muted">${ui.t('conflictKept')}</span>`,
        ),
      }),
    })),
    (d) => ({
      // the lead sent it back while the developer was typing
      ...d,
      changedAt: '2026-12-26 16:18',
      history: [
        ...D_LATER,
        {
          by: 'lead',
          at: '2026-12-26 16:18',
          what: 'status',
          to: 'assigned',
          back: true,
          note: words.leadNote,
        },
      ],
    }),
  ),
  // the view it was opened from stays, with the place it had there, until the person goes back
  saved: detail('closed', 'tA', ({ ui, B, d }) => ({
    place: { view: ui.t('waitingMe'), ...mineAt(B, 'tA', 'ready_for_verification') },
    overlay: ui.toast(ui.t('closedToast', { key: d.key })),
  })),
  rejected: detail(
    'new',
    'tA',
    ({ ui, D }) => ({ place: { view: ui.t('all'), ...openAt(D, () => true) } }),
    (d) => ({
      ...d,
      status: 'rejected',
      isOpen: false,
      age: 0,
      changedAt: '2026-12-22 11:20',
      history: [
        ...d.history,
        {
          by: 'lead',
          at: '2026-12-22 11:20',
          what: 'status',
          to: 'rejected',
          note: words.rejectNote,
        },
      ],
    }),
  ),
  closed: detail('closed', 'viewer', ({ ui, D }) => ({
    place: { view: ui.t('all'), ...openAt(D, () => true) },
  })),
  form: report(),
  formdup: report((D) => ({ known: D.heroDefectAt('in_progress') })),
  // sketches to compare; option B is the page itself (state tester)
  optionA: (ui, D) => {
    const B = blocks(ui, D);
    const d = D.heroDefectAt('resolved');
    return {
      menu: 'defects',
      user: 'dA',
      css,
      body: `${ui.pageHeader({ title: ui.x(d.title), crumbs: [ui.t('defects'), d.key], badges: ui.defectState(d.status) + ui.severity(d.severity), actions: ui.button(ui.t('edit'), { icon: 'Pencil' }) })}<div class="grid"><div class="main-col">${B.fix(d)}${B.failed(d)}${B.timeline(d)}</div><div class="col" style="gap:16px">${B.sideFlow(d)}${B.rail(d)}</div></div>`,
    };
  },
  optionC: (ui, D) => {
    const B = blocks(ui, D);
    const d = D.heroDefectAt('resolved');
    return {
      menu: 'defects',
      user: 'dA',
      css: `${css}.desk{display:grid;grid-template-columns:270px minmax(0,1fr);gap:16px;align-items:start}.desk .q li{flex-wrap:wrap;row-gap:2px}.desk .q li>.col{flex:1 1 calc(100% - 30px)!important;min-width:0}.desk .q li>.col>*{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.desk .q li>.col~*{margin-left:20px}.desk .q li>.col~*~*{margin-left:0}`,
      body: `<div class="desk"><section class="card" style="overflow:hidden"><div style="padding:12px">${ui.search(ui.t('findDefect'), { width: 244 })}</div>${list(ui, D, B).queue('dA')}</section><div>${B.head(d)}${B.band(d, 'dA')}<div class="main-col">${B.failed(d)}${B.fix(d)}${B.timeline(d)}</div></div></div>`,
    };
  },
  list: (ui, D) => ({ ...list(ui, D, blocks(ui, D)).page('dA'), css }),
  open: (ui, D) => ({ ...list(ui, D, blocks(ui, D)).page('lead', 'notClosed'), css }),
};
module.exports = {
  name: 'defect',
  tag: 'D',
  words,
  states,
  shots: [
    ...Object.keys(states).map((state) => ({
      state,
      lang: 'th',
      width: 1440,
      scroll: state === 'scrolled' ? 560 : 0,
      full: ['closed', 'tester', 'reopened'].includes(state),
    })),
    ...['tester', 'retest', 'form', 'list'].map((state) => ({ state, lang: 'en', width: 1440 })),
    ...['tester', 'retest', 'form', 'list', 'open'].map((state) => ({
      state,
      lang: 'th',
      width: 1280,
    })),
    ...['retest', 'form', 'formdup', 'list', 'open'].map((state) => ({
      state,
      lang: 'th',
      width: 390,
      full: state === 'retest',
    })),
  ],
};
