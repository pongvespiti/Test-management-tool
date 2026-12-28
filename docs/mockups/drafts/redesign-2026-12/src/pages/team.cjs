// Team page, the chosen layout: tick runs at the left, everybody's load at the right, one press gives.
const D = require('../data.cjs');
const M = require('./team/model.cjs');
const view = require('./team/view.cjs');

/** The three runs of topic 03 without a tester: one is overdue. */
const GIVE = [123, 135, 159];

const page = (body, more = {}) => ({ menu: 'team', user: 'lead', body, css: view.CSS, ...more });
const pickIds = (team, ids) => ids.map((id) => team.runs.find((r) => r.id === id));

/** Topics with only the runs that `keep` takes. Sums of the head rows stay those of the whole topic. */
const filtered = (v, team, keep, opts = () => ({}), onTopic = () => false) =>
  team.tree
    .map((g) => ({ g, runs: g.list.filter(keep) }))
    .filter((e) => e.runs.length)
    .flatMap(({ g, runs }) => [
      v.groupRow(g, v.topicName(g.topic), { open: true, on: onTopic(g) }),
      ...runs.map((r) => v.runRow(r, { sub: true, ...opts(r) })),
    ]);

const listOf = (v, team, o = {}) =>
  v.list(filtered(v, team, o.keep, o.opts, o.onTopic), {
    tickAll: v.tick(o.ticked ? 'some' : false),
    fold: 'open',
  });

const states = {
  main: (ui) => {
    const v = view(ui);
    const team = M.team();
    const rows = team.tree.map((g) => v.groupRow(g, v.topicName(g.topic), {}));
    return page(
      v.header(ui.releasePicker({})) +
        v.card(
          v.bar({ team }) +
            v.desk(v.list(rows, { tickAll: v.tick() }) + v.sums(team), v.panel(team)),
        ),
    );
  },
  // one topic opened, one run opened for its sections
  topic: (ui) => {
    const v = view(ui);
    const team = M.team();
    const rows = team.tree.flatMap((g) => {
      const open = g.topic.id === '03';
      return [
        v.groupRow(g, v.topicName(g.topic), { open }),
        ...(open
          ? g.subs.flatMap((s, i) => {
              const done = s.list.length - v.openFirst(s.list).length;
              return [
                v.groupRow(s, ui.x(s.name), { level: 2, open: i === 0 }),
                ...(i === 0
                  ? [
                      ...v.openFirst(s.list).flatMap((r) => {
                        const o = r.id === 147;
                        return [
                          v.runRow(r, { indent: 36, open: o }),
                          ...(o ? v.sectionRows(r) : []),
                        ];
                      }),
                      ...(done ? [v.doneRow(done, 36)] : []),
                    ]
                  : []),
              ];
            })
          : []),
      ];
    });
    return page(
      v.header(ui.releasePicker({})) +
        v.card(
          v.bar({ team }) +
            v.desk(v.list(rows, { tickAll: v.tick() }) + v.sums(team), v.panel(team)),
        ),
    );
  },
  give: (ui) => {
    const v = view(ui);
    const team = M.team();
    const ticked = pickIds(team, GIVE);
    const rows = listOf(v, team, {
      keep: (r) => r.noTester,
      ticked: true,
      opts: (r) => ({ on: GIVE.includes(r.id), asking: true }),
      onTopic: (g) => g.topic.id === '03',
    });
    return page(
      v.header(ui.releasePicker({})) +
        v.card(
          v.bar({ team, quick: 'noTester' }) + v.desk(rows, v.panel(team, { ticked, hot: 'tM' })),
        ),
    );
  },
  // one tick on a folded topic takes only the runs nobody has; the others are a second, explicit press
  giveTopic: (ui) => {
    const v = view(ui);
    const team = M.team();
    const g = team.tree.find((e) => e.topic.id === '03');
    const open = g.list.filter(M.R.canChangeHands);
    const ticked = open.filter((r) => r.noTester);
    const rows = team.tree.map((e) =>
      v.groupRow(e, v.topicName(e.topic), { on: e === g ? 'some' : false }),
    );
    return page(
      v.header(ui.releasePicker({})) +
        v.card(
          v.bar({ team }) +
            v.desk(
              v.list(rows, { tickAll: v.tick('some') }) + v.sums(team),
              v.panel(team, { ticked, hot: 'tM', extra: open.length - ticked.length }),
            ),
        ),
    );
  },
  loadFail: (ui) => {
    const v = view(ui);
    const team = M.team();
    const ticked = pickIds(team, GIVE);
    const rows = listOf(v, team, {
      keep: (r) => r.noTester,
      ticked: true,
      opts: (r) => ({ on: GIVE.includes(r.id), asking: true }),
      onTopic: (g) => g.topic.id === '03',
    });
    return page(
      v.header(ui.releasePicker({})) +
        v.card(
          v.bar({ team, quick: 'noTester' }) +
            v.desk(rows, v.panel(team, { ticked, failed: true })),
        ),
    );
  },
  noaccess: (ui) => {
    const v = view(ui);
    return page(
      v.header('') +
        v.card(
          ui.empty(
            ui.t('noAccessTitle'),
            ui.t('noAccessText'),
            ui.button(ui.t('toMyWork'), { kind: 'primary', size: 's' }),
          ),
        ),
      { user: 'tB' },
    );
  },
  // the same page scrolled: filter bar, titles, current topic and people stay
  giveScrolled: (ui) => states.give(ui),
  given: (ui) => {
    const v = view(ui);
    const team = M.team({ runs: M.after(GIVE, 'tM') });
    const rows = listOf(v, team, {
      keep: (r) => r.noTester || GIVE.includes(r.id),
      opts: (r) => ({ given: GIVE.includes(r.id) }),
    });
    return page(
      v.header(ui.releasePicker({})) +
        v.card(
          v.bar({ team, quick: 'noTester' }) +
            v.desk(
              rows + v.line(ui.t('staysHere')),
              v.panel(team, {
                picked: 'tM',
                message: `<div class="hmsg" role="status"><span>${ui.t('messageGiven', { who: 'Tester M', n: 3, list: '03 Adapter operation test' })}</span>${ui.button(ui.t('undoAll', { n: 3 }), { icon: 'Undo2', size: 'xs' })}</div>`,
              }),
            ),
        ),
    );
  },
  people: (ui) => {
    const v = view(ui);
    const team = M.team();
    return page(
      v.header(ui.releasePicker({})) +
        v.card(
          v.bar({ team, mode: 'person' }) +
            v.peopleTable(team) +
            v.line(ui.t('closedPlan', { n: team.sum.unfinished - M.open(team.runs).length })),
        ),
    );
  },
  person: (ui) => personState(ui, []),
  // help somebody: three runs of the most loaded person go to somebody else
  move: (ui) => personState(ui, [124, 14, 132], 'tK'),
  release: (ui) => {
    const v = view(ui);
    const team = M.team({ scope: ['1.1.8'] });
    const rows = listOf(v, team, { keep: (r) => r.overdue });
    return page(
      v.header(ui.releasePicker({ scope: '1.1.8' })) +
        v.card(v.bar({ team, quick: 'overdue' }) + v.desk(rows, v.panel(team, { one: true }))),
    );
  },
  conflict: (ui) => {
    const v = view(ui);
    const [mine, other] = [[123, 159], [135]];
    const step = M.after(mine, 'tM').map((r) =>
      r.id === 135 ? { ...r, tester: 'tN', noTester: false } : r,
    );
    const team = M.team({ runs: step });
    const rows = listOf(v, team, {
      keep: (r) => r.noTester || GIVE.includes(r.id),
      opts: (r) => ({ given: mine.includes(r.id), taken: other.includes(r.id), sub: true }),
    });
    return page(
      v.header(ui.releasePicker({})) +
        v.card(
          v.bar({ team, quick: 'noTester' }) +
            v.desk(
              rows,
              v.panel(team, {
                picked: 'tM',
                message: `<div class="hmsg bad" role="alert"><span>${ui.t('partMessage', { who: 'Tester M', n: 2, of: 3, run: D.runs.find((r) => r.id === 135).code, doc: D.runs.find((r) => r.id === 135).docNo, other: 'Tester N' })}</span>${ui.button(ui.t('undoAll', { n: 2 }), { icon: 'Undo2', size: 'xs' })}</div>`,
              }),
            ),
        ),
    );
  },
  allgiven: (ui) => {
    const v = view(ui);
    // every run without a tester was given, always to the person with the least left
    let runs = M.after([], null);
    for (const r of runs.filter((q) => q.noTester)) {
      const to = M.team({ runs }).people[0].person.id;
      runs = runs.map((q) => (q.id === r.id ? { ...q, tester: to, noTester: false } : q));
    }
    const team = M.team({ runs });
    return page(
      v.header(ui.releasePicker({})) +
        v.card(
          v.bar({ team, quick: 'noTester' }) +
            v.desk(
              ui.empty(
                ui.t('allGivenTitle'),
                ui.t('allGivenText', { n: team.sum.overdue }),
                ui.button(ui.t('showLate'), { size: 's' }),
              ),
              v.panel(team),
            ),
        ),
    );
  },
  phone: (ui) => {
    const v = view(ui);
    const team = M.team();
    return page(
      v.header(ui.releasePicker({})) +
        v.card(v.bar({ team }) + ui.cards(team.tree.map((g) => v.topicCard(g)))),
    );
  },
  // ticks made, sheet not yet opened
  phonebar: (ui) => {
    const v = view(ui);
    const team = M.team();
    const g = team.tree[2];
    const ticked = pickIds(team, GIVE);
    return page(
      v.header(ui.releasePicker({})) +
        v.card(
          v.bar({ team, quick: 'noTester' }) +
            ui.cards([
              v.topicCard(g, { open: true, on: true }),
              ...g.list
                .filter((r) => r.noTester)
                .map((r) => v.runCard(r, { on: GIVE.includes(r.id) })),
            ]),
        ),
      {
        overlay: ui.bottomBar(
          `<span class="sm" style="font-weight:600">${ui.t('phonePick', { n: ticked.length, c: ticked.reduce((a, r) => a + r.counts.untested, 0) })}</span><span class="sp"></span>${ui.button(ui.t('choosePerson'), { kind: 'primary' })}`,
          { fixed: true },
        ),
      },
    );
  },
  phonegive: (ui) => {
    const v = view(ui);
    const team = M.team();
    const g = team.tree[2];
    return page(
      v.header(ui.releasePicker({})) +
        v.card(
          v.bar({ team, quick: 'noTester' }) +
            ui.cards([
              v.topicCard(g, { open: true, on: true }),
              ...g.list
                .filter((r) => r.noTester)
                .map((r) => v.runCard(r, { on: GIVE.includes(r.id) })),
            ]),
        ),
      { overlay: v.sheet(team, pickIds(team, GIVE)) },
    );
  },
  phonepeople: (ui) => {
    const v = view(ui);
    const team = M.team();
    return page(
      v.header(ui.releasePicker({})) +
        v.card(v.bar({ team, mode: 'person' }) + v.panel(team, { cls: 'flat' })),
    );
  },
  empty: (ui) => {
    const v = view(ui);
    const team = M.team({ runs: [] });
    return page(
      v.header(ui.releasePicker({ count: () => 0 })) +
        v.card(
          v.bar({ team }) +
            v.desk(
              ui.empty(
                ui.t('noneTitle'),
                ui.t('noneText'),
                ui.button(ui.t('toPlans'), { kind: 'primary', size: 's' }),
              ) +
                v.line(
                  `${ui.t('subsWithout', { n: team.withoutRuns })} <a class="link">${ui.t('showList')}</a>`,
                ),
              v.panel(team),
            ),
        ),
    );
  },
};

const personState = (ui, ids, hot = null) => {
  const v = view(ui);
  const team = M.team();
  const p = team.people.find((q) => q.person.id === 'tB');
  const ticked = pickIds(team, ids);
  const open = p.list.filter(M.R.canChangeHands).sort(v.byDue);
  const table = v.list(
    open.map((r) => v.runRow(r, { on: ids.includes(r.id), topic: true, sub: false, indent: 0 })),
    {
      head: `${ui.t('colRun')} · ${ui.t('sortDue')}`,
      tickAll: v.tick(ids.length ? 'some' : false),
      fold: false,
      who: ui.t('topic'),
    },
  );
  const views = [
    ['all', ui.t('all'), p.runs],
    ['overdue', ui.t('overdue'), p.overdue],
    ['unfinished', ui.t('unfinished'), p.unfinished],
  ].map(([id, label, count]) => ({ id, label, count }));
  const bar = `<div class="stickbar">${ui.filterBar({
    search: `${ui.segmented([
      { label: ui.t('byTopic'), icon: 'ListTree' },
      { label: ui.t('byPerson'), icon: 'UsersRound', on: true },
    ])}${ui.search(ui.t('searchTeam'), { width: 210 })}`,
    quick: ui.quickViews(views, 'unfinished'),
  })}</div>`;
  return page(
    v.header(ui.releasePicker({})) +
      v.card(
        bar +
          v.desk(
            v.personHead(p) +
              table +
              v.line(`${ui.icon('ChevronRight', 15)} ${ui.t('finishedFold', { n: p.done })}`),
            v.panel(team, { ticked, hot, picked: 'tB' }),
          ),
      ),
  );
};

module.exports = {
  name: 'team',
  tag: 'T-B',
  words: require('./team/words.cjs'),
  states,
  shots: [
    { state: 'main', lang: 'th', width: 1440 },
    { state: 'main', lang: 'en', width: 1440 },
    { state: 'main', lang: 'th', width: 1280 },
    { state: 'topic', lang: 'th', width: 1440 },
    { state: 'give', lang: 'th', width: 1440 },
    { state: 'giveTopic', lang: 'th', width: 1440 },
    { state: 'loadFail', lang: 'th', width: 1440 },
    { state: 'noaccess', lang: 'th', width: 1440 },
    { state: 'give', lang: 'th', width: 1280 },
    { state: 'give', lang: 'en', width: 1440 },
    { state: 'given', lang: 'th', width: 1440 },
    { state: 'people', lang: 'th', width: 1440 },
    { state: 'people', lang: 'th', width: 1280 },
    { state: 'person', lang: 'th', width: 1440 },
    { state: 'move', lang: 'th', width: 1440 },
    { state: 'release', lang: 'th', width: 1440 },
    { state: 'conflict', lang: 'th', width: 1440 },
    { state: 'allgiven', lang: 'th', width: 1440 },
    { state: 'empty', lang: 'th', width: 1440 },
    { state: 'giveScrolled', lang: 'th', width: 1440, scroll: 520 },
    { state: 'phone', lang: 'th', width: 390 },
    { state: 'phonebar', lang: 'th', width: 390 },
    { state: 'phonegive', lang: 'th', width: 390 },
    { state: 'phonepeople', lang: 'th', width: 390 },
  ],
};
