// Buttons, inputs, tabs, filter bar, tables, footers.
module.exports = (c) => {
  const { t, n, icon, esc, cls } = c;
  /** kind: primary | outline | secondary | ghost | text | destructive; size: '' | s | xs */
  const button = (label, { kind = 'outline', size = '', icon: i, after, key, off } = {}) =>
    `<button class="${cls('btn', kind, size, off && 'off')}">${i ? icon(i, size === 'xs' ? 14 : 16) : ''}${label}${after ? icon(after, 15) : ''}${key ? `<kbd>${key}</kbd>` : ''}</button>`;
  const iconButton = (name, label, { kind = 'ghost', size = 's' } = {}) =>
    `<button class="${cls('btn icon', kind, size)}" aria-label="${esc(label)}" title="${esc(label)}">${icon(name, 16)}</button>`;
  const kbd = (k) => `<kbd>${k}</kbd>`;
  const check = (on = false) =>
    `<span class="${cls('check', on && 'on')}">${on === true ? icon('Check', 13, 3) : on === 'some' ? icon('Minus', 13, 3) : ''}</span>`;
  const radio = (on = false) => `<span class="${cls('radio', on && 'on')}"></span>`;
  const search = (placeholder, { size = 's', width, value } = {}) =>
    `<label class="${cls('input', size, !value && 'ph')}" style="${width ? `flex:0 1 ${width}px;min-width:150px` : ''}">${icon('Search', 15)}<span class="cut">${value ?? placeholder}</span></label>`;
  const select = (value, { size = '', width } = {}) =>
    `<span class="${cls('input', size)}" style="justify-content:space-between;${width ? `width:${width}px` : ''}"><span class="cut">${value}</span>${icon('ChevronDown', 15)}</span>`;
  const field = (label, control, { required, hint } = {}) =>
    `<div><span class="label">${label}${required ? ' <span class="danger">*</span>' : ''}</span>${control}${hint ? `<p class="xs muted" style="margin-top:4px">${hint}</p>` : ''}</div>`;
  /** [{ label, on, count }] ; one choice of a few, never for pages */
  const segmented = (items) =>
    `<span class="seg">${items.map((i) => `<button class="${i.on ? 'on' : ''}">${i.icon ? icon(i.icon, 14) : ''}${i.label}${i.count === undefined ? '' : `<i>${n(i.count)}</i>`}</button>`).join('')}</span>`;
  /** Sections of a page or a panel. */
  const tabs = (items) =>
    `<nav class="tabs">${items.map((i) => `<a class="${i.on ? 'on' : ''}">${i.label}${i.count === undefined ? '' : `<span class="muted num">${n(i.count)}</span>`}</a>`).join('')}</nav>`;

  /** views: [{ id, label, count }] ; exactly one is active, null when a filter was changed by hand */
  const quickViews = (views, active) =>
    `<span class="row views">${views.map((v) => `<button class="${cls('qv', v.id === active && 'on')}">${v.label}<i>${n(v.count)}</i></button>`).join('')}</span>`;
  const filterChip = (name, value) =>
    `<span class="fchip">${name}: <b>${value}</b>${icon('X', 14)}</span>`;
  /**
   * First line: search, quick views, "+ Filter", then what belongs to the view. It stays one line at 1280.
   * Second line: the filters in use with "Clear all", then `sub` (counts, expand all).
   */
  const filterBar = ({ search: s, quick = '', chips = [], right = '', sub = '', maxChips = 3 }) => {
    const rest = chips.length - maxChips;
    const inUse = chips.length
      ? `${chips.slice(0, maxChips).join('')}${rest > 0 ? `<button class="btn outline s" style="border-style:dashed">${t('more', { n: rest })}</button>` : ''}${button(t('clearAll'), { kind: 'text', size: 's' })}`
      : '';
    return `<div class="fbar">${s}${quick}${button(t('filter'), { icon: 'Plus', size: 's' })}<span class="sp"></span>${right}</div>${inUse || sub ? `<div class="fsub">${inUse}${sub}</div>` : ''}`;
  };
  /** A row of a list on a phone (a table is hidden there with class "hide-phone"; put the cards in `cards`). */
  const listCard = ({ title, meta = '', state = '', body = '', foot = '' }) =>
    `<article class="lcard"><div class="row" style="align-items:flex-start"><b style="flex:1;min-width:0">${title}</b>${state}</div>${meta ? `<div class="row wrap xs muted" style="gap:4px 8px">${meta}</div>` : ''}${body}${foot ? `<div class="row wrap">${foot}</div>` : ''}</article>`;
  const cards = (items) => `<div class="cards">${items.join('')}</div>`;

  /** cols: [{ label, width, right }] ; rows: strings made with `tr` or `groupRow`. The head stays in view under the top bar (or under --stick). */
  const table = (cols, rows, { style = '' } = {}) =>
    `<table style="${style}"><colgroup>${cols.map((k) => `<col class="${k.class ?? ''}" style="${k.width ? `width:${typeof k.width === 'number' ? `${k.width}px` : k.width}` : ''}">`).join('')}</colgroup><thead><tr>${cols.map((k) => `<th class="${cls(k.right && 'right', k.class)}">${k.label}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  /** cells: string, or { html, right, span, class } */
  const tr = (cells, { class: name = '' } = {}) =>
    `<tr class="${name}">${cells.map((k) => (typeof k === 'string' ? `<td>${k}</td>` : `<td class="${cls(k.right && 'right', k.class)}" ${k.span ? `colspan="${k.span}"` : ''}>${k.html}</td>`)).join('')}</tr>`;
  /** level 1 = topic or person, 2 = sub topic */
  const groupName = (name, { open = true, level = 1, extra = '' } = {}) =>
    `<span class="row" style="padding-left:${(level - 1) * 18}px">${icon(open ? 'ChevronDown' : 'ChevronRight', 16)}<span class="cut">${name}</span>${extra}</span>`;
  const pagingFooter = ({ from, to, total, page, pages, size = 25 }) =>
    `<div class="foot"><span class="muted num">${t('range', { from, to, n: n(total) })}</span><span class="sp"></span><span class="muted">${t('perPage')}</span>${select(String(size), { size: 's', width: 72 })}${iconButton('ChevronLeft', t('prev'), { kind: 'outline' })}<span class="num">${t('pageOf', { n: page, of: pages })}</span>${iconButton('ChevronRight', t('next'), { kind: 'outline' })}</div>`;
  const bulkBar = (count, buttons, { all = false } = {}) =>
    `<div class="bulk">${check(all ? true : 'some')}<b>${t('nSelected', { n: count })}</b>${buttons.join('')}<span class="sp"></span>${button(t('clear'), { kind: 'ghost', size: 'xs' })}</div>`;
  const empty = (title, text, action = '') =>
    `<div class="empty"><b style="color:var(--foreground)">${title}</b><p>${text}</p>${action}</div>`;
  return {
    button,
    iconButton,
    kbd,
    check,
    radio,
    search,
    select,
    field,
    segmented,
    tabs,
    quickViews,
    filterChip,
    filterBar,
    listCard,
    cards,
    table,
    tr,
    groupName,
    pagingFooter,
    bulkBar,
    empty,
  };
};
