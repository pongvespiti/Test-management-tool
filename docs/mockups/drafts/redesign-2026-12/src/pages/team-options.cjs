// Quick sketches of the two layouts that were NOT chosen, on the same numbers. The chosen one is team.cjs.
const M = require('./team/model.cjs');
const view = require('./team/view.cjs');
const D = require('../data.cjs');

const CSS = `${view.CSS}
.strip{display:grid;grid-template-columns:repeat(3,auto);justify-content:space-between;gap:8px 28px;padding:12px 20px;margin-bottom:16px}
.strip h6{font-size:12px;font-weight:500;color:var(--muted-foreground);margin-bottom:6px}
.givebar{display:flex;align-items:center;gap:10px;padding:8px 16px;background:var(--accent);border:solid #c5d2f6;border-width:1px 0;color:var(--accent-foreground);font-size:13px}
.mx{table-layout:fixed}
.mx th{padding:0 2px;text-align:center;height:46px}
.mx th:first-child{text-align:left;padding-left:16px}
.mx td{padding:0;height:34px;text-align:center;font-variant-numeric:tabular-nums;font-size:13px;border-right:1px solid var(--divider)}
.mx td:first-child{text-align:left;padding-left:16px}
.mx .late{position:relative}
.mx .late::after{content:'!';position:absolute;right:3px;top:0;font-size:11px;font-weight:700;color:var(--destructive)}
.mx .picked{outline:2px solid var(--primary);outline-offset:-2px}
`;
const page = (body) => ({ menu: 'team', user: 'lead', css: CSS, body });

const states = {
  // T1 and T3 drawn again: strip of people, one wide table by topic, "Give to" bar
  a: (ui) => {
    const v = view(ui);
    const { t, n } = ui;
    const team = M.team();
    const who = (p, value, red) =>
      `<span class="row" style="gap:7px">${ui.avatar(p.person.id)}<span class="sm">${p.person.name} <b class="${red ? 'danger' : ''}">${n(value)}</b></span></span>`;
    const group = (title, list) =>
      `<div><h6>${title}</h6><div class="row" style="gap:18px">${list.join('')}</div></div>`;
    const most = [...team.people].reverse().slice(0, 3);
    const late = [...team.people].sort((a, b) => b.overdue - a.overdue).slice(0, 3);
    const strip = `<div class="card strip">${group(
      t('mostLeft'),
      most.map((p) => who(p, p.left)),
    )}${group(
      t('mostLate'),
      late.map((p) => who(p, p.overdue, true)),
    )}${group(
      t('canTake'),
      team.people.slice(0, 3).map((p) => who(p, p.left)),
    )}</div>`;
    const bar = `<div class="givebar"><b>${t('giveTo')}</b>${ui.select('Tester M', { size: 's', width: 130 })}<span>${t('hasNow', { n: 0 })}</span><span class="sp"></span><span>${t('oneByOne')}</span>${ui.button(t('stopGiving'), { kind: 'text', size: 's' })}</div>`;
    const cols = [
      { label: t('colTree') },
      { label: t('tester'), width: 130 },
      { label: t('due'), width: 110 },
      { label: t('tested'), width: 210 },
      { label: t('state'), width: 116 },
      { label: '', width: 130 },
    ];
    const rows = team.tree
      .map((g) => ({ g, list: g.list.filter((r) => r.noTester) }))
      .filter((e) => e.list.length)
      .flatMap(({ g, list }) => [
        ui.tr(
          [
            ui.groupName(
              `${v.topicName(g.topic)} <span class="pcount xs">${t('runsDone', { n: g.runs, d: g.done })}</span>`,
            ),
            ui.pill(t('missing', { n: g.noTester }), 'orange'),
            g.overdue ? ui.pill(t('late', { n: g.overdue }), 'red') : '',
            v.progress(g, false),
            { span: 2, html: ui.runState(g.state) },
          ],
          { class: 'g1' },
        ),
        ...list.map((r) =>
          ui.tr([
            `<span class="col" style="gap:2px;padding-left:22px"><span class="cut" title="${ui.esc(ui.x(r.scenario))}"><a class="mono link">${r.code}</a> ${ui.x(r.scenario)}</span><span class="row xs muted">${v.buildChip(r)}<span>${ui.x(D.topicOf(r.topic).subs[r.sub])}</span><span class="mono" style="font-size:11.5px">${r.docNo}</span></span></span>`,
            `<span class="warn sm">${t('noTester')}</span>`,
            ui.due(r),
            v.progress(r, true),
            ui.runState(r.state),
            ui.button(t('giveName', { who: 'Tester M' }), { size: 'xs' }),
          ]),
        ),
      ]);
    return page(
      v.header(ui.releasePicker({})) +
        strip +
        v.card(v.bar({ team, quick: 'noTester' }) + bar + ui.table(cols, rows)),
    );
  },
  // topics down, people across; a cell opens its runs under the matrix
  c: (ui) => {
    const v = view(ui);
    const { t, n } = ui;
    const team = M.team();
    const people = [team.nobody, ...team.people];
    const short = (p) =>
      p.person
        ? p.person.name
            .split(' ')
            .map((w) => w[0])
            .join('')
        : '?';
    const cols = [
      { label: t('topicPerson') },
      ...people.map((p) => ({
        label: `<span class="av ${p.person ? '' : 'none'}" style="width:28px;height:28px;font-size:11px">${short(p)}</span>`,
        width: 51,
      })),
      { label: t('total'), width: 62 },
    ];
    const cell = (runs, picked) => {
      const left = M.leftOf(runs);
      const late = runs.some((r) => r.overdue);
      const shade = left ? Math.min(0.42, 0.06 + left / 140) : 0;
      return {
        class: ui.cls(late && 'late', picked && 'picked'),
        html: left
          ? `<span style="display:grid;place-items:center;height:34px;background:rgb(37 82 217 / ${shade.toFixed(2)})">${n(left)}</span>`
          : '',
      };
    };
    const rows = team.tree.map((g) =>
      ui.tr([
        `<span class="cut sm" style="font-weight:600" title="${v.topicName(g.topic)}">${v.topicName(g.topic)}</span>`,
        ...people.map((p) =>
          cell(
            g.list.filter((r) => r.tester === (p.person?.id ?? null)),
            g.topic.id === '03' && !p.person,
          ),
        ),
        `<b>${n(M.leftOf(g.list))}</b>`,
      ]),
    );
    rows.push(
      ui.tr([t('left'), ...people.map((p) => `<b>${n(p.left)}</b>`), `<b>${n(team.left)}</b>`], {
        class: 'g2',
      }),
    );
    const picked = team.runs.filter((r) => r.topic === '03' && r.noTester);
    return page(
      v.header(ui.releasePicker({})) +
        `<div class="card" style="margin-bottom:16px">${ui.table(cols, rows).replace('<table', '<table class="mx"')}</div>` +
        v.card(
          `<div class="fbar"><b>03 Adapter operation test · ${t('noTester')}</b><span class="muted">${t('nRuns', { n: picked.length })}</span></div>${v.list(
            picked.map((r) => v.runRow(r, { sub: true })),
            { fold: false, head: t('run') },
          )}`,
        ),
    );
  },
};
const optionPage = {
  name: 'team-option',
  tag: 'T-A / T-C',
  words: {
    ...require('./team/words.cjs'),
    mostLeft: ['เหลือมากที่สุด (เคส)', 'Most left (cases)'],
    mostLate: ['เลยกำหนดมากที่สุด (รอบ)', 'Most overdue (runs)'],
    canTake: ['รับเพิ่มได้ (เคสที่เหลือ)', 'Can take more (cases left)'],
    giveTo: ['แจกให้', 'Give to'],
    hasNow: ['ตอนนี้เหลือ {n} เคส', '{n} cases left now'],
    oneByOne: ['กดปุ่มที่แถว ให้ทีละรอบ', 'Press the button of a row, one run at a time'],
    stopGiving: ['เลิกแจก', 'Stop'],
    giveName: ['ให้ {who}', 'Give {who}'],
    topicPerson: ['หัวข้อ / คน (เคสที่เหลือ)', 'Topic / person (cases left)'],
    left: ['เหลือ', 'Left'],
  },
  // the badge in the header names the option of the picture
  states: Object.fromEntries(
    Object.entries(states).map(([key, draw]) => [
      key,
      (...args) => {
        optionPage.tag = `T-${key.toUpperCase()}`;
        return draw(...args);
      },
    ]),
  ),
  shots: ['a', 'c'].flatMap((state) => [
    { state, lang: 'th', width: 1440 },
    { state, lang: 'th', width: 1280 },
  ]),
};

module.exports = optionPage;
