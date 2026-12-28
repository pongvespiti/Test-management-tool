// "Assign these runs to whom": chosen runs, due date, and everybody's load now and after. One component on two pages.
const D = require('../../data.cjs');
const M = require('../team/model.cjs');

const CSS = `
.who.give{display:flex;flex-direction:column;min-width:0;min-height:0}
.who.give>header{padding:10px 14px 10px;display:flex;flex-direction:column;gap:6px;background:var(--accent);border-bottom:1px solid #c5d2f6}
.who.give .plist{overflow:auto;flex:1;min-height:0;scrollbar-width:thin}
.who.give .pcols,.who.give .prow{display:grid;grid-template-columns:minmax(0,1fr) 112px 76px;gap:6px;align-items:center;padding:0 14px}
.who.give .pcols{flex:none;font-size:12px;font-weight:600;color:var(--muted-foreground);background:var(--muted);height:30px;border-bottom:1px solid var(--border);white-space:nowrap}
.who.give .prow{min-height:44px;border-bottom:1px solid var(--divider);font-size:13px;padding-top:3px;padding-bottom:3px}
.who.give .prow.hot{background:var(--accent)}
.who.give .prow.none{background:#fffaf2}
.who.give .prow .btn{width:100%;padding:0 4px}
.chosen{list-style:none;margin:0;padding:0;border:1px solid #c5d2f6;border-radius:8px;background:var(--card);overflow:hidden}
.chosen li{display:flex;align-items:center;gap:6px;padding:3px 4px 3px 9px;border-bottom:1px solid var(--divider);font-size:12.5px;line-height:17px}
.chosen li:last-child{border-bottom:0}
.chosen li>span{flex:1;min-width:0;display:flex;flex-direction:column}
.chosen li.m{color:var(--muted-foreground);padding:5px 9px;font-size:12px}
.chosen li.m2{display:none}
.lbar{display:flex;height:8px;border-radius:99px;background:#e9ecef;overflow:hidden;width:100%}
.lbar i{display:block;height:100%}
.r0{background:var(--primary)}.r1{background:#8ea6ef}.r2{background:#868e96}.rx{background:#c9d4f7}
.lbar i.new{background:repeating-linear-gradient(135deg,var(--primary) 0 3px,#c5d2f6 3px 6px)}
.lbar i.off{background:repeating-linear-gradient(135deg,#adb5bd 0 2px,#fff 2px 5px)}
@media (max-width:1300px){.who.give .pcols,.who.give .prow{grid-template-columns:minmax(0,1fr) 100px 70px;gap:4px;padding-left:12px;padding-right:12px}.who.give>header{padding-left:12px;padding-right:12px;gap:5px}}
@media (max-height:760px){.chosen li:nth-child(n+3):not(.m){display:none}.chosen li.m1{display:none}.chosen li.m2{display:flex}}
@media (max-width:639px){.who.give .prow{min-height:56px}.chosen li .btn{min-width:40px}}
`;

const sum = (runs) => runs.reduce((a, r) => a + r.counts.untested, 0);
const SHOWN = 3;

/**
 * o: ticked (runs), team (M.team), hot (person with the focus), extra (runs of the ticked group that somebody has),
 * message (result of the last hand-out), failed (load could not be read), close (header button), cls.
 */
const chooser = (ui, o) => {
  const { t, x, n } = ui;
  const { ticked, team, hot = null, extra = 0, message = '', failed = false, close = '' } = o;
  const people = team.people;
  const givesAway = (p) => ticked.some((r) => r.tester === p.person.id);
  const picked = sum(ticked);
  const late = ticked.filter((r) => r.overdue).length;
  const free = ticked.filter((r) => !r.tester).length;
  const from = people.filter(givesAway);
  const source = [
    free && t('chFree', { n: free }),
    from.length &&
      t('chFrom', { n: ticked.length - free, who: from.map((p) => p.person.name).join(', ') }),
  ]
    .filter(Boolean)
    .join(' · ');
  const chosen = () => {
    const li = ticked.slice(0, SHOWN).map((r) => {
      const topic = D.topicOf(r.topic);
      const line = `${topic.id} ${topic.name} · ${r.docNo}`;
      return `<li><span><span class="cut" title="${ui.esc(x(r.scenario))}"><b class="mono">${r.code}</b> ${x(r.scenario)}</span><span class="cut xs muted" title="${ui.esc(line)}">${r.docNo} · ${topic.name}</span></span>${ui.iconButton('X', t('chRemove'), { size: 'xs' })}</li>`;
    });
    if (ticked.length > SHOWN)
      li.push(`<li class="m m1">${t('chMoreRuns', { n: ticked.length - SHOWN })}</li>`);
    if (ticked.length > 2)
      li.push(`<li class="m m2">${t('chMoreRuns', { n: ticked.length - 2 })}</li>`);
    return `<ul class="chosen">${li.join('')}</ul>`;
  };
  const scale = Math.max(
    1,
    ...people.map((p) => p.leftAll + sum(ticked.filter((r) => r.tester !== p.person.id))),
  );
  const row = (p) => {
    const id = p.person.id;
    const mine = ticked.filter((r) => r.tester === id);
    const own = sum(mine);
    const gets = picked - own;
    const gone = !!mine.length && !gets;
    const lateOwn = mine.filter((r) => r.overdue).length;
    const after = gone ? p.overdueAll - lateOwn : p.overdueAll + late - lateOwn;
    const lateLine =
      p.overdueAll || after
        ? `<span class="danger xs nw">${after === p.overdueAll ? t('chLateNow', { a: n(after) }) : t('chLateMove', { a: n(p.overdueAll), b: n(after) })}</span>`
        : '';
    const bars = gone
      ? `<span class="lbar"><i class="r0" style="width:${((p.leftAll - own) / scale) * 100}%"></i><i class="off" style="width:${(own / scale) * 100}%"></i></span>`
      : `<span class="lbar"><i class="r0" style="width:${(p.leftAll / scale) * 100}%"></i><i class="new" style="width:${(gets / scale) * 100}%"></i></span>`;
    const load = failed
      ? '<span class="muted">—</span>'
      : `<span class="col" style="gap:2px"><span class="num nw sm">${n(p.leftAll)} → <b>${n(gone ? p.leftAll - own : p.leftAll + gets)}</b></span>${bars}${lateLine}</span>`;
    const action = gone
      ? `<span class="xs muted nw">${t('chLess')}</span>`
      : ui.button(t('assign'), { size: 'xs', kind: id === hot ? 'primary' : 'outline' });
    return `<div class="${ui.cls('prow', id === hot && 'hot')}">${ui.person(id)}${load}${action}</div>`;
  };
  const back = ticked.some((r) => r.tester)
    ? `<div class="prow none"><span class="row" style="grid-column:span 2">${ui.avatar(null)}<b class="warn">${t('noTester')}</b></span>${ui.button(t('chBack'), { size: 'xs' })}</div>`
    : '';
  const head = `<div class="row"><h2>${ticked.length ? t('chTitle', { n: ticked.length }) : t('chTitleNone')}</h2><span class="sp"></span>${close || ui.button(t('clear'), { kind: 'ghost', size: 'xs' })}</div>${message}<p class="sm">${t('chSum', { c: n(picked), m: ui.minutes(M.minutesOf(ticked)) })}</p><p class="xs">${source}</p>${late ? `<p class="xs danger">${t('chLate', { n: late })}</p>` : ''}${extra ? `<div>${ui.button(t('chMore', { n: extra }), { size: 'xs', icon: 'Plus' })}</div>` : ''}${chosen()}<div class="row" style="gap:8px">${ui.search(t('findPerson'), {})}<span class="muted xs nw">${t('due')}</span>${ui.select(t('chDueKeep'), { size: 's', width: 88 })}</div>`;
  const body = failed
    ? `<div class="prow none" style="display:block;padding:10px 14px"><b class="danger sm">${t('chLoadFail')}</b><p class="xs muted">${t('chLoadFailHint')}</p><div style="margin-top:6px">${ui.button(t('retry'), { size: 'xs', icon: 'RotateCw' })}</div></div>`
    : '';
  const list = [...from, ...people.filter((p) => !givesAway(p))].map(row).join('');
  return `<aside class="${ui.cls('who give', o.cls)}"><header>${head}</header><div class="pcols"><span>${t('chColPerson')}</span><span>${t('chColAfter')}</span><span></span></div><div class="plist">${body}${back}${list}</div></aside>`;
};

module.exports = { chooser, CSS, words: require('./words.cjs') };
