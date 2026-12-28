// Sample page: every shared part once, on made-up but true numbers. It is not a proposal for a screen.
module.exports = {
  name: 'sample',
  tag: 'S0',
  words: {
    noRunsTitle: ['ไม่พบรอบทดสอบ', 'No test runs found'],
    noRunsText: [
      'ลองล้างตัวกรอง หรือค้นด้วยคำที่สั้นลง',
      'Clear the filters or search with a shorter word',
    ],
    sampleTitle: ['ชิ้นส่วนที่ใช้ร่วมกัน', 'Shared parts'],
    sampleSub: ['หน้าตัวอย่าง ไม่ใช่แบบที่เสนอ', 'A sample page, not a proposal'],
    searchRuns: ['ค้นหารอบ แผน หัวข้อ คน', 'Search run, plan, topic, person'],
    notSaved: [
      'ยังไม่ได้บันทึก {n} ผล ข้อความยังอยู่ในเครื่องนี้',
      [
        '{n} result not saved yet. The text is kept on this computer',
        '{n} results not saved yet. The texts are kept on this computer',
      ],
    ],
    formTitle: ['สรุปรุ่นที่ปล่อย {name}', 'Release summary {name}'],
    formHint: ['ตัวอย่างกระดาษ A4', 'Sample of the A4 paper'],
    tip: ['NG 3 เคส ถูกบล็อก 2 เคส', '3 NG, 2 blocked'],
  },
  states: {
    main: (ui, D) => {
      const { t, x, n } = ui;
      const scope = D.DEFAULT_SCOPE;
      const list = D.listPage(scope);
      const topic = list.tree[1];
      const cols = [
        { label: `${t('run')}`, width: '25%' },
        { label: t('plan'), width: '17%' },
        { label: t('tester'), width: '15%' },
        { label: t('due'), width: 96 },
        { label: t('results') },
        { label: t('tested'), width: 84, right: true },
        { label: t('state'), width: 128 },
        { label: '', width: 48 },
      ];
      const head = (g, name, level) =>
        ui.tr(
          [
            ui.groupName(name, { level }),
            `<span class="muted" style="font-weight:400">${t('nRuns', { n: n(g.runs) })}</span>`,
            {
              span: 2,
              html: `<span class="row" style="gap:5px">${ui.overdueCount(g.overdue)}${ui.noTesterCount(g.noTester)}</span>`,
            },
            ui.bar(g.counts, { height: 7 }),
            { right: true, html: ui.testedOf(g) },
            { span: 2, html: ui.runState(g.state) },
          ],
          { class: `g${level}` },
        );
      const row = (r) =>
        ui.tr([
          `<span class="row" style="padding-left:36px;align-items:flex-start"><span class="col" style="gap:1px"><span class="cut" title="${ui.esc(x(r.scenario))}"><a class="mono link">${r.code}</a> ${x(r.scenario)}</span><span class="row xs muted nw" style="gap:6px">${ui.releaseChip(r.release)}${r.build ? `Build ${r.build}` : t('noBuild')}</span></span></span>`,
          `<span class="mono xs">${r.docNo}</span><br><span class="xs muted">${r.lastResult ? t('lastResult', { date: ui.date(r.lastResult) }) : t('noResults')}</span>`,
          r.tester || !r.noTester
            ? ui.person(r.tester)
            : `<span class="col" style="gap:3px;align-items:flex-start"><span class="warn xs nw">${t('noTester')}</span>${ui.button(t('assign'), { size: 'xs' })}</span>`,
          ui.due(r),
          ui.resultCell(r.counts),
          { right: true, html: ui.testedOf(r) },
          `<span class="col" style="gap:2px;align-items:flex-start">${ui.runState(r.state)}${r.state === 'done' ? ui.judgement(r.judgement) : ''}</span>`,
          ui.iconButton('Ellipsis', t('actions')),
        ]);
      const rows = [
        head(topic, topic.topic.id + ' ' + topic.topic.name, 1),
        ...topic.subs
          .slice(0, 2)
          .flatMap((s) => [head(s, x(s.name), 2), ...s.list.slice(-5).map(row)]),
      ];
      const views = Object.entries(list.views)
        .filter(([id]) => id !== 'withNg')
        .map(([id, count]) => ({ id, label: t(id), count }));
      return {
        menu: 'testRuns',
        body: `${ui.pageHeader({ title: t('sampleTitle'), subtitle: t('sampleSub'), actions: ui.releasePicker({}) + ui.button(t('newRun'), { kind: 'primary', icon: 'Plus' }) })}
        <div class="card">${ui.filterBar({ search: ui.search(t('searchRuns'), { width: 240 }), quick: ui.quickViews(views, 'all'), right: ui.button(t('view'), { icon: 'SlidersHorizontal', size: 's' }), sub: `<span class="num">${t('nRuns', { n: n(list.sum.runs) })}</span><span>${t('nCases', { n: n(list.sum.total) })}</span><span class="sp"></span><a class="link">${t('expandAll')}</a><a class="link">${t('collapseAll')}</a>` })}
        <div class="hide-phone">${ui.table(cols, rows)}</div>${ui.cards(topic.subs[1].list.slice(0, 6).map((r) => ui.listCard({ title: `<a class="mono link">${r.code}</a> ${x(r.scenario)}`, state: ui.runState(r.state), meta: `${ui.releaseChip(r.release)}<span>${topic.topic.id} ${x(topic.subs[1].name)}</span><span>${ui.t('due')} ${r.due ? ui.date(r.due) : t('noDue')}</span>${r.overdue ? `<b class="danger">${t('daysLate', { n: r.daysLate })}</b>` : ''}`, body: `<div class="row"><span style="flex:1;min-width:0">${ui.resultCell(r.counts)}</span>${ui.testedOf(r)}</div>`, foot: `${ui.person(r.tester)}<span class="sp"></span>${r.noTester ? ui.button(t('assign'), { size: 's' }) : ''}` })))}${ui.pagingFooter({ from: 1, to: 25, total: list.sum.runs, page: 1, pages: Math.ceil(list.sum.runs / 25) })}</div>`,
      };
    },
    // the same page scrolled: the head of the table stays
    scrolled: (ui, D) => module.exports.states.main(ui, D),
    filtered: (ui, D) => {
      const { t, x, n } = ui;
      const list = D.listPage(['1.1.8']);
      const mine = list.runs.filter(
        (r) => r.build === '1.1.8.28' && r.topic === '01' && r.state !== 'done',
      );
      const views = ['all', 'mine', 'unfinished', 'overdue', 'noTester'].map((id) => ({
        id,
        label: t(id),
        count: list.views[id],
      }));
      const cols = [
        { label: ui.check('some'), width: 44 },
        { label: t('run') },
        { label: t('due'), width: 110 },
        { label: t('results'), width: 260 },
        { label: t('state'), width: 140 },
      ];
      const rows = mine.map((r, i) =>
        ui.tr(
          [
            ui.check(i < 2),
            `<span class="cut" title="${ui.esc(x(r.scenario))}"><a class="mono link">${r.code}</a> ${x(r.scenario)}</span>`,
            ui.due(r),
            ui.resultCell(r.counts),
            ui.runState(r.state),
          ],
          { class: i < 2 ? 'sel' : '' },
        ),
      );
      const chips = [
        ui.filterChip(t('build'), '1.1.8.28'),
        ui.filterChip(t('topic'), D.topicOf('01').name),
        ui.filterChip(t('state'), t('unfinished')),
        ui.filterChip(t('release'), '1.1.8'),
      ];
      return {
        menu: 'testRuns',
        body: `${ui.pageHeader({ title: t('sampleTitle'), actions: ui.releasePicker({ scope: '1.1.8' }) })}
        <div class="card">${ui.filterBar({ search: ui.search(t('searchRuns'), { width: 240 }), quick: ui.quickViews(views, 'unfinished'), chips, right: ui.button(t('view'), { icon: 'SlidersHorizontal', size: 's' }), sub: `<span class="num">${t('nRuns', { n: n(mine.length) })}</span>` })}${ui.bulkBar(2, [ui.button(t('assign'), { size: 'xs' })])}${ui.table(cols, rows)}${ui.pagingFooter({ from: 1, to: mine.length, total: mine.length, page: 1, pages: 1 })}</div>
        <div class="card" style="margin-top:16px"><div class="fbar">${ui.releasePicker({ scope: '1.1.8', single: true })}<span class="sp"></span>${ui.segmented([{ label: t('topic'), on: true }, { label: t('person') }])}${ui.select('25', { size: 's', width: 72 })}</div>${ui.empty(t('noRunsTitle'), t('noRunsText'), ui.button(t('clearAll'), { size: 's' }))}</div>`,
      };
    },
    assignDefect: (ui, D) => {
      const d = D.heroDefectAt('open');
      return {
        ...module.exports.states.main(ui, D),
        menu: 'defects',
        overlay: ui.assignDefectDialog({
          what: d.key,
          chosen: 'dA',
          detail: `${ui.severity(d.severity)}<span>${ui.x(d.title)}</span>`,
        }),
      };
    },
    parts: (ui, D) => {
      const { t, x } = ui;
      const run = D.heroRun;
      const R = D.rules;
      const box = (html, title) =>
        `<section class="card p col" style="gap:12px"><h2>${title}</h2>${html}</section>`;
      const row = (...h) => `<div class="row wrap">${h.join('')}</div>`;
      return {
        menu: 'team',
        user: 'manager',
        css: '.two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:16px;align-items:start}.main{padding-bottom:150px}',
        body: `${ui.pageHeader({
          title: x(run.scenario),
          crumbs: [
            t('testPlans'),
            `<span class="mono">${run.docNo}</span>`,
            `<span class="mono">${run.code}</span>`,
          ],
          badges:
            ui.releaseChip(run.release) + ui.runState(run.state) + ui.planState('in_progress'),
          actions:
            ui.button(t('report'), { icon: 'FileChartColumn' }) +
            ui.anchor(
              ui.button(t('moreActions'), { icon: 'Ellipsis' }),
              ui.menu(
                [
                  { label: t('edit'), icon: 'Pencil', hot: true },
                  { label: t('copyLink'), icon: 'Link' },
                ],
                190,
              ),
              'right:0;top:42px',
            ),
        })}
        <div class="two">
        <div class="col" style="gap:16px">${box(`${ui.bar(run.counts, { height: 10 })}${ui.legend(run.counts, { all: true })}${row(...R.STATUSES.map(ui.resultPill))}${row(ui.judgement('pass'), ui.judgement('pass_with_condition'), ui.judgement('not_pass'), ui.judgement(null))}`, t('results'))}
        ${box(row(...R.DEFECT_STATES.map(ui.defectState)) + row(...R.SEVERITIES.map(ui.severity), '<span style="width:12px"></span>', ...['high', 'medium', 'low'].map(ui.priority)), t('defects'))}
        ${box(row(ui.person('tA', { size: 32, sub: t('tester') }), ui.person('manager', { size: 32, sub: t('manager') }), ui.person(null), ui.person(null, { nobody: t('unassigned') })) + row(ui.filterChip(t('build'), '1.1.8.28'), ui.filterChip(t('person'), 'Tester B')), t('person'))}</div>
        <div class="col" style="gap:16px">${box(
          ui.tabs([
            { label: t('results'), on: true },
            { label: t('evidence'), count: 3 },
            { label: t('defects'), count: 2 },
          ]) +
            ui.banner(t('notSaved', { n: 3 }), {
              icon: 'CloudOff',
              actions: [
                ui.button(t('show'), { kind: 'text', size: 'xs' }),
                ui.button(t('retry'), { size: 'xs' }),
              ],
            }) +
            `<div class="row wrap" style="align-items:flex-start;gap:16px">${ui.phoneScreen('25.5')}${ui.phoneScreen('25')}<div style="flex:1 1 160px">${ui.field(t('note'), `<div class="area">${x(D.hero.failedCase.steps[2].note)}</div>`, { required: true })}<div class="row" style="margin-top:12px">${ui.check(true)}${ui.check('some')}${ui.check()}${ui.radio(true)}${ui.radio()}</div><div style="margin-top:12px">${ui.anchor(ui.button(t('save'), { size: 's' }), ui.tooltip(t('tip')), 'left:0;top:38px')}</div></div></div>`,
          t('evidence'),
        )}
        ${box(ui.code(D.hero.apiCase.steps[1].actual), 'API')}</div></div>`,
        overlay:
          ui.toast(`${run.code}: ${t('given', { who: 'Tester C' })}`) +
          ui.bottomBar(
            `${ui.button(D.hero.time.current, { icon: 'Pause' })}<span class="sp"></span>${ui.resultButtons({ suggested: 'ok' })}<span class="sp"></span>${ui.button(t('saveNext'), { kind: 'primary', key: 'Enter' })}`,
            { fixed: true },
          ),
      };
    },
    assign: (ui, D) => {
      const run = D.runs.find((r) => r.overdue && r.noTester);
      const base = module.exports.states.main(ui, D);
      return {
        ...base,
        overlay: ui.assignDialog({
          what: run.code,
          chosen: 'tF',
          detail: `${ui.releaseChip(run.release)}<span class="col" style="gap:0"><span>${ui.x(run.scenario)}</span><span class="xs muted">${D.topicOf(run.topic).id} ${D.topicOf(run.topic).name} · ${ui.t('nCases', { n: run.total })} · ${ui.t('due')} ${ui.date(run.due)} · <b class="danger">${ui.t('daysLate', { n: run.daysLate })}</b></span></span>`,
        }),
      };
    },
    release: (ui, D) => {
      const base = module.exports.states.main(ui, D);
      return {
        ...base,
        body: base.body.replace(ui.releasePicker({}), ui.releasePicker({ open: true })),
      };
    },
    a4: (ui, D) => {
      const s = D.summaryPage('1.1.6');
      const { t, n } = ui;
      return {
        bare: true,
        shoot: '.paper',
        css: 'body{background:#dfe2e8;padding:24px;display:grid;justify-content:center}',
        body: ui.paper({
          signs: { make: 'lead', check: 'lead', approve: null },
          head: `<h1 style="font-size:18px;line-height:26px">${t('formTitle', { name: '1.1.6' })}</h1><p class="muted" style="margin-bottom:14px">${t('formHint')}</p>`,
          body: `${ui.bar(s.sum.counts)}<div style="margin:8px 0 16px">${ui.legend(s.sum.counts)}</div>${ui.table(
            [
              { label: t('topic') },
              { label: t('run'), right: true },
              { label: t('tested'), right: true },
              { label: 'NG', right: true },
              { label: t('passRate'), right: true },
            ],
            s.tree.map((g) =>
              ui.tr([
                `${g.topic.id} ${g.topic.name}`,
                { right: true, class: 'num', html: n(g.runs) },
                { right: true, html: ui.testedOf(g) },
                { right: true, class: 'num', html: n(g.counts.ng) },
                { right: true, class: 'num', html: ui.pct(g.passRate) },
              ]),
            ),
          )}`,
        }),
      };
    },
  },
  shots: [
    { state: 'main', lang: 'th', width: 1440 },
    { state: 'main', lang: 'en', width: 1440 },
    { state: 'main', lang: 'th', width: 1280 },
    { state: 'parts', lang: 'th', width: 1440 },
    { state: 'assign', lang: 'th', width: 1440 },
    { state: 'release', lang: 'th', width: 1440 },
    { state: 'a4', lang: 'th', width: 900, height: 1200 },
    { state: 'parts', lang: 'th', width: 390 },
    { state: 'main', lang: 'th', width: 390 },
    { state: 'assign', lang: 'th', width: 390 },
    { state: 'scrolled', lang: 'th', width: 1440, scroll: 200 },
    { state: 'filtered', lang: 'th', width: 1440 },
    { state: 'filtered', lang: 'th', width: 1280 },
    { state: 'filtered', lang: 'en', width: 1280 },
    { state: 'assignDefect', lang: 'th', width: 1440 },
  ],
};
