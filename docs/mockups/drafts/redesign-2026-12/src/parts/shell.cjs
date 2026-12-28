// The page around a screen: side menu, top bar, page header, A4 paper.
const D = require('../data.cjs');
const { tokens } = require('./core.cjs');
/** components/layout/nav-config.ts. `who` = roles that see the entry; without it everybody does. */
const MENU = [
  [
    'overview',
    [
      ['dashboard', 'LayoutDashboard'],
      ['reports', 'ChartColumn'],
    ],
  ],
  [
    'testing',
    [
      ['myWork', 'ListTodo'],
      ['testPlans', 'ClipboardList'],
      ['testRuns', 'CirclePlay'],
      ['exploratory', 'Compass'],
      ['defects', 'Bug'],
    ],
  ],
  [
    'planning',
    [
      ['releases', 'Flag'],
      ['team', 'UsersRound', ['lead', 'manager']],
    ],
  ],
  [
    'lab',
    [
      ['devices', 'Smartphone'],
      ['stands', 'Grid2x2'],
    ],
  ],
  [
    'library',
    [
      ['testCases', 'ListChecks'],
      ['requirements', 'ScrollText'],
      ['sharedSteps', 'Layers'],
      ['caseSets', 'ListPlus'],
      ['caseReviews', 'ClipboardCheck'],
    ],
  ],
  [
    'products',
    [
      ['acModels', 'AirVent'],
      ['functionSupport', 'Grid3x3'],
      ['appSupport', 'CalendarRange'],
      ['compareIds', 'GitCompareArrows'],
      ['approvals', 'Stamp', ['lead', 'manager', 'tester']],
    ],
  ],
  [
    'projectSettings',
    [
      ['members', 'Users'],
      ['suitesFields', 'SlidersHorizontal', ['lead']],
      ['settings', 'Settings', ['lead']],
    ],
  ],
];
module.exports = (c, k, s) => {
  const { t, icon, lang } = c;
  const logo = `<svg width="30" height="30" viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="var(--primary)"/><path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const sidebar = (active, user) => {
    const roleOf = D.personOf(user).role;
    return `<nav class="sidebar">${MENU.map(([title, items]) => {
      const seen = items.filter((i) => !i[2] || i[2].includes(roleOf));
      return `<h6>${t(title)}${title === 'products' ? `<small>${icon('Globe', 12)}${t('allProjects')}</small>` : ''}</h6>${seen.map(([key, ic]) => `<a class="${key === active ? 'on' : ''}">${icon(ic, 20, 1.8)}<span class="cut">${t(key)}</span></a>`).join('')}`;
    }).join('')}</nav>`;
  };
  const topbar = (user, tag) =>
    `<header class="topbar"><span class="only-small">${k.iconButton('Menu', t('menu'))}</span><span class="brand">${logo}<b>Test Management</b></span><button class="btn outline hide-phone"><span class="mono" style="font-size:11px;background:var(--accent);color:var(--accent-foreground);border-radius:6px;padding:2px 7px">${D.PROJECT.key}</span>${D.PROJECT.name}${icon('ChevronDown', 16)}</button><span class="input ph topsearch" style="background:var(--muted)">${icon('Search', 16)}<span class="cut">${t('searchCases')}</span></span><span class="sp"></span>${tag ? `<span class="draft">${tag} · ${t('draft')}</span>` : ''}${k.iconButton('Bell', t('notifications'))}<span class="av me" style="width:32px;height:32px;font-size:12px">${s.avatar(user).replace(/<[^>]+>/g, '')}</span></header>`;
  /** badges and eyebrow above the title, subtitle below, actions at the right (components/common/page-header.tsx) */
  const pageHeader = ({
    title,
    crumbs = [],
    badges = '',
    subtitle = '',
    actions = '',
    help = true,
  }) =>
    `${crumbs.length ? `<nav class="crumbs">${crumbs.map((x, i) => (i === crumbs.length - 1 ? `<b>${x}</b>` : x)).join(icon('ChevronRight', 13))}</nav>` : ''}<header class="phead"><div class="col" style="gap:2px">${badges ? `<div class="row">${badges}</div>` : ''}<div class="row" style="gap:6px"><h1>${title}</h1>${help ? k.iconButton('Info', t('help'), { size: 'xs' }) : ''}</div>${subtitle ? `<p class="muted">${subtitle}</p>` : ''}</div>${actions ? `<div class="row wrap" style="gap:10px">${actions}</div>` : ''}</header>`;
  const html = (body, { css = '', title = '' } = {}) =>
    `<!doctype html>\n<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><link rel="stylesheet" href="../theme.css"><style>${tokens()}\n${css}</style></head>\n<body>${body}</body></html>\n`;
  /** The whole page. screen: { menu, user, body, overlay, css, bare } */
  const page = ({ menu = '', user = 'lead', body, overlay = '', css = '', bare = false }, tag) =>
    html(
      bare
        ? body + overlay
        : `${topbar(user, tag)}${sidebar(menu, user)}<main class="main">${body}</main>${overlay}`,
      { css, title: tag },
    );
  /** One A4 sheet. Signature boxes are optional: { make, check, approve } = person ids, null = left blank for a pen. */
  const paper = ({ head, body, page: p = 1, of = 1, signs = null }) => {
    const box = (r) =>
      `<div><h6>${t(r)}</h6><div class="ink">${signs[r] ? D.personOf(signs[r]).name.replace(/^Demo /, '') : ''}</div><p class="muted">${signs[r] ? `${D.personOf(signs[r]).name} · ${c.date(D.TODAY, { year: true })}` : t('signDate')}</p></div>`;
    return `<article class="paper">${head}${body}${signs ? `<div class="signs" style="margin-top:18px">${['make', 'check', 'approve'].map(box).join('')}</div>` : ''}<footer><span>${D.PROJECT.name}</span><span>${t('printedOn', { date: c.date(D.TODAY, { year: true }) })}</span><span class="num">${t('page', { n: p, of })}</span></footer></article>`;
  };
  /** The screen the app under test shows; the same drawing is evidence on the run page and on the defect page. */
  const phoneScreen = (temp, { scale = 1 } = {}) =>
    `<span style="display:inline-block;zoom:${scale}"><span class="phone"><span class="muted">Living room</span><span class="big">${temp}°</span><span class="muted">Room 27 °C · Auto</span><span class="modes">${['Cool', 'Heat', 'Dry', 'Auto'].map((m) => `<span class="${m === 'Auto' ? 'on' : ''}">${m}</span>`).join('')}</span><span class="cta">Power</span></span></span>`;
  const code = (text) => `<pre class="code">${c.esc(text)}</pre>`;
  return { page, html, pageHeader, paper, phoneScreen, code, sidebar, topbar };
};
