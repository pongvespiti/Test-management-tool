// Menus, dialogs, messages, the bottom bar, the release picker and the assign dialog.
const D = require('../data.cjs');
module.exports = (c, k, s) => {
  const { t, n, icon, cls } = c;
  /** Something that hangs from a control: anchor(button, pop, 'right:0;top:42px') */
  const anchor = (control, layer, at) =>
    `<span class="anchor">${control}${layer ? layer.replace(/style="/, `style="${at};`) : ''}</span>`;
  const pop = (html, width) => `<div class="pop" style="width:${width}px">${html}</div>`;
  /** items: { label, icon, hot, danger, after } or null for a line */
  const menu = (items, width = 220) =>
    pop(
      items
        .map((i) =>
          i
            ? `<div class="${cls('item', i.hot && 'hot', i.danger && 'danger')}">${i.icon ? icon(i.icon, 15) : ''}<span class="cut" style="flex:1">${i.label}</span>${i.after ? `<span class="muted num xs">${i.after}</span>` : ''}</div>`
            : '<hr>',
        )
        .join(''),
      width,
    );
  const tooltip = (text) => `<span class="tip" style="">${text}</span>`;
  const dialog = ({ title, hint = '', body, footer = [], left = '', width = 512 }) =>
    `<div class="shade"><div class="dialog" role="dialog" style="max-width:${width}px"><header><h2>${title}</h2>${hint ? `<p class="muted sm" style="margin-top:3px">${hint}</p>` : ''}</header><span class="x">${k.iconButton('X', t('close'))}</span><section>${body}</section>${footer.length ? `<footer>${left}<span class="sp"></span>${footer.join('')}</footer>` : ''}</div></div>`;
  /** Bottom right, above a bottom bar when the page has one (set --bottom on it), so it never covers Save. */
  const toast = (text, { undo = true, tone = 'ok' } = {}) =>
    `<div class="toasts"><div class="toast" role="status"><span style="color:${tone === 'ok' ? 'var(--success)' : 'var(--destructive)'}">${icon(tone === 'ok' ? 'CircleCheck' : 'CircleAlert', 18)}</span><span style="flex:1">${text}</span>${undo ? k.button(typeof undo === 'string' ? undo : t('undo'), { icon: 'Undo2', size: 'xs' }) : ''}</div></div>`;
  const BANNER = {
    warning: ['#b45309', '#fff4e6', '#f3d9ad', 'TriangleAlert'],
    error: ['#c92a2a', '#fff5f5', '#ffc9c9', 'CircleAlert'],
    info: ['#243b9e', '#eef2ff', '#c5d2f6', 'Info'],
    ok: ['#237032', '#ebfbee', '#b2f2bb', 'CircleCheck'],
  };
  const banner = (text, { tone = 'warning', actions = [], icon: i } = {}) => {
    const [fg, bg, line, ic] = BANNER[tone];
    return `<div class="banner" style="background:${bg};border-color:${line}"><span style="color:${fg}">${icon(i ?? ic, 17)}</span><span style="flex:1">${text}</span>${actions.join('')}</div>`;
  };
  const bottomBar = (html, { fixed = false } = {}) =>
    `<div class="${cls('bottom', fixed && 'fixed')}">${html}</div>`;

  /**
   * Which releases the page shows. One press for all being tested, one press for a single release; "no release" has its own
   * place, finished releases are behind "Others". scope: 'testing' | release id | null (no release).
   * single: a page about exactly one release (Release summary). count: what the small number says.
   */
  const releasePicker = ({
    scope = 'testing',
    open = false,
    single = false,
    count = (r) => r.runs,
  } = {}) => {
    const rows = D.releasePicker();
    const active = rows.filter((r) => r.release?.state === 'active');
    const none = rows.find((r) => r.id === null);
    const finished = rows.filter((r) => r.release && r.release.state !== 'active');
    const items = [
      !single && {
        id: 'testing',
        label: t('beingTested'),
        count: active.concat(none).reduce((m, r) => m + count(r), 0),
      },
      ...active.map((r) => ({ id: r.id, label: r.id, count: count(r) })),
      !single && { id: null, label: t('noRelease'), count: count(none) },
      ...finished
        .filter((r) => r.id === scope)
        .map((r) => ({ id: r.id, label: r.id, count: count(r) })),
    ].filter(Boolean);
    const strip = `<span class="seg">${items.map((i) => `<button class="${i.id === scope ? 'on' : ''}">${i.label}<i>${n(i.count)}</i></button>`).join('')}<button>${t('otherReleases')}${icon('ChevronDown', 14)}</button></span>`;
    const line = (r) =>
      `<div class="item">${single ? '' : k.check(scope === 'testing' ? r.release?.state === 'active' || r.id === null : r.id === scope)}<b class="nw" style="min-width:52px">${r.id ?? t('noRelease')}</b><span class="muted cut" style="flex:1">${r.release ? t(`rel_${r.release.state}`) : ''}</span><span class="muted num nw">${t('casesLeft', { n: n(r.untested) })}</span></div>`;
    const layer = open
      ? pop(
          `${single ? '' : `<p class="muted xs" style="padding:10px 12px 4px">${t('pickSeveral')}</p>`}${rows
            .filter((r) => !single || r.id)
            .map(line)
            .join('')}`,
          330,
        )
      : '';
    return `<span class="row" style="gap:10px"><span class="muted sm nw hide-phone">${t('release')}</span>${anchor(strip, layer, 'right:0;top:40px')}</span>`;
  };

  /** Hand a run (or a case, a defect) to one person: everybody with the work left, least first. */
  const assignDialog = ({
    what,
    detail,
    chosen,
    now = null,
    releases = D.DEFAULT_SCOPE,
    shown = 6,
  }) => {
    const people = [...D.teamPage().people].sort(
      (a, b) => a.untested - b.untested || a.person.name.localeCompare(b.person.name),
    );
    const top = people.slice(0, shown);
    if (chosen && !top.some((p) => p.person.id === chosen))
      top[shown - 1] = people.find((p) => p.person.id === chosen);
    const head = [
      { label: t('person') },
      ...releases.map((r) => ({
        label: r ?? t('noRelease'),
        width: r ? 62 : 108,
        right: true,
        class: 'hide-phone',
      })),
      { label: t('total'), width: 70, right: true },
      { label: t('overdue'), width: 92, right: true },
    ];
    const rows = top.map((p) =>
      k.tr(
        [
          `<span class="row">${k.radio(p.person.id === chosen)}${s.person(p.person.id, { sub: p.person.id === now ? t('tester') : '' })}</span>`,
          ...releases.map((r) => ({
            right: true,
            class: 'num muted hide-phone',
            html: n(p.perRelease[r ?? 'none'].untested),
          })),
          { right: true, class: 'num', html: `<b>${n(p.untested)}</b>` },
          {
            right: true,
            class: 'num',
            html: p.overdue ? `<b class="danger">${p.overdue}</b>` : '0',
          },
        ],
        { class: p.person.id === chosen ? 'sel' : '' },
      ),
    );
    const body = `<div class="row" style="margin-bottom:12px;align-items:flex-start">${detail}</div>${k.search(t('findPerson'), { size: '' })}<p class="xs muted" style="margin:12px 0 6px">${t('leftPerRelease')}</p><div style="border:1px solid var(--border);border-radius:10px;overflow:hidden">${k.table(head, rows, { style: '--stick:0' })}</div><p class="xs muted" style="margin-top:8px">${t('morePeople', { n: people.length - top.length })}</p>`;
    return dialog({
      title: t('assignTitle', { what }),
      hint: t('assignHint'),
      body,
      width: 600,
      left: now
        ? k.button(t('takeBack'), { kind: 'ghost' })
        : `<span class="muted sm">${t('keepDue')}</span>`,
      footer: [k.button(t('cancel')), k.button(t('assign'), { kind: 'primary', off: !chosen })],
    });
  };
  /** Hand a defect to a developer, or to a team (its lead gets it). */
  const assignDefectDialog = ({ what, detail, chosen, now = null }) => {
    const open = D.defects.filter((d) => d.isOpen);
    const people = D.PEOPLE.filter((p) => p.role === 'developer')
      .map((p) => {
        const mine = open.filter((d) => d.assignee === p.id);
        const serious = mine.filter((d) => ['critical', 'major'].includes(d.severity)).length;
        return { p, open: mine.length, serious };
      })
      .sort((a, b) => a.open - b.open || a.p.name.localeCompare(b.p.name));
    const teams = k.segmented(
      [{ label: t('all'), on: true }].concat(D.TEAMS.map((x) => ({ label: c.x(x.name) }))),
    );
    const head = [
      { label: t('person') },
      { label: t('openDefects'), width: 110, right: true },
      { label: t('critMajor'), width: 130, right: true },
    ];
    const rows = people.map(({ p, open: count, serious }) => {
      const team = D.TEAMS.find((x) => x.id === p.team);
      const sub = `${c.x(team.name)}${team.lead === p.id ? ` · ${t('teamLead')}` : ''}`;
      return k.tr(
        [
          `<span class="row">${k.radio(p.id === chosen)}${s.person(p.id, { sub })}</span>`,
          { right: true, class: 'num', html: `<b>${count}</b>` },
          { right: true, class: 'num', html: String(serious) },
        ],
        { class: p.id === chosen ? 'sel' : '' },
      );
    });
    const body = `<div class="row" style="margin-bottom:12px;align-items:flex-start">${detail}</div><div class="row wrap" style="margin-bottom:12px">${k.search(t('findPerson'), { width: 220 })}${teams}</div><div style="border:1px solid var(--border);border-radius:10px;overflow:hidden">${k.table(head, rows, { style: '--stick:0' })}</div>`;
    return dialog({
      title: t('assignTitle', { what }),
      hint: t('assignDefectHint'),
      body,
      width: 600,
      left: now ? k.button(t('unassign'), { kind: 'ghost' }) : '',
      footer: [k.button(t('cancel')), k.button(t('assign'), { kind: 'primary', off: !chosen })],
    });
  };
  return {
    assignDefectDialog,
    anchor,
    pop,
    menu,
    tooltip,
    dialog,
    toast,
    banner,
    bottomBar,
    releasePicker,
    assignDialog,
  };
};
