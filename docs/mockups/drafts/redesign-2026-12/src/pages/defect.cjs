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
    const canEdit = !['viewer', 'manager'].includes(D.personOf(user).role);
    const o = option({ ui, D, B, W, d });
    return {
      menu: 'defects',
      user,
      css: css + (o.css ?? ''),
      body: `${B.place(o.place ?? { view: ui.t('notClosed'), ...o.at })}${B.head(d, { canEdit })}${B.band(d, user, o.band)}<div class="grid"><div class="main-col">${o.first ?? ''}${B.failed(d, { canAdd: canEdit })}${B.fix(d, { canEdit })}${B.timeline(d, { canWrite: canEdit })}</div>${B.rail(d, { canEdit })}</div>`,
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
const D_LATER = require('../data.cjs').heroDefectAt('in_progress').history;
const states = {
  tester: detail('resolved', 'tA', ({ D }) => ({ at: openAt(D) })),
  new: detail('new', 'lead', ({ D }) => ({ at: openAt(D) })),
  resolve: detail('in_progress', 'dA', ({ ui, B, W }) => ({
    place: { view: ui.t('waitingMe'), ...mineAt(B, 'dA', 'in_progress') },
    band: { work: W.resolve(), button: ' ' },
  })),
  retest: detail('ready_for_verification', 'tA', ({ D, W, d }) => ({
    at: openAt(D),
    band: { work: W.retest(d), button: ' ' },
  })),
  reopened: detail('reopened', 'dA', ({ ui, B, W, d }) => ({
    place: { view: ui.t('waitingMe'), ...mineAt(B, 'dA', 'reopened') },
    band: { work: W.found(d), plain: true },
  })),
  conflict: detail(
    'assigned',
    'dA',
    ({ ui, D, B, W }) => ({
      place: { view: ui.t('waitingMe'), ...mineAt(B, 'dA', 'assigned') },
      band: {
        button: ' ',
        say: ui.t('nx_in_progress'),
        work: W.resolve({
          conflict: `<div style="margin-bottom:12px">${ui.banner(ui.t('conflict', { who: D.personOf('lead').name, s: ui.t('d_assigned'), time: '16:18' }), { actions: [ui.button(ui.t('conflictSee'), { size: 'xs' })] })}</div>`,
        }),
      },
    }),
    (d) => ({
      // the lead gave it back to the developer while he was typing
      ...d,
      changedAt: '2026-12-26 16:18',
      history: [
        ...D_LATER,
        { by: 'lead', at: '2026-12-26 16:18', what: 'assigned', to: 'assigned', who: 'dA' },
      ],
    }),
  ),
  closed: detail('closed', 'viewer', ({ ui, D }) => ({
    place: { view: ui.t('all'), ...openAt(D, () => true) },
  })),
  form: (ui, D) => {
    const F = form(ui, D, blocks(ui, D));
    return { menu: 'testRuns', user: 'tA', css, body: F.behind, overlay: F.dialog };
  },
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
      css: `${css}.desk{display:grid;grid-template-columns:270px minmax(0,1fr);gap:16px;align-items:start}`,
      body: `<div class="desk"><section class="card" style="overflow:hidden"><div style="padding:12px">${ui.search(ui.t('findDefect'), { width: 244 })}</div>${list.queue(ui, D, B, 'dA')}</section><div>${B.head(d)}${B.band(d, 'dA')}<div class="main-col">${B.failed(d)}${B.fix(d)}${B.timeline(d)}</div></div></div>`,
    };
  },
  list: (ui, D) => ({ ...list(ui, D, blocks(ui, D), 'dA'), css }),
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
      full: ['closed', 'tester', 'reopened'].includes(state),
    })),
    ...['tester', 'retest', 'form', 'list'].map((state) => ({ state, lang: 'en', width: 1440 })),
    ...['tester', 'retest', 'form', 'list'].map((state) => ({ state, lang: 'th', width: 1280 })),
    ...['retest', 'form', 'list'].map((state) => ({
      state,
      lang: 'th',
      width: 390,
      full: state === 'retest',
    })),
  ],
};
