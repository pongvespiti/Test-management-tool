// Language, dates, icons and escaping. Everything else in parts/ builds on this.
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const ROOT = path.resolve(__dirname, '../../../../../..');
const req = createRequire(path.join(ROOT, 'apps/web/package.json'));
const React = req('react');
const { renderToStaticMarkup } = req('react-dom/server');
const lucide = req('lucide-react');
const WORDS = require('./words.cjs');
const { TODAY } = require('../data/catalog.cjs');

const MONTHS = {
  th: [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
const iconCache = {};
/** A lucide icon by its component name, as in the app. */
const icon = (name, size = 16, stroke = 2) => {
  if (!lucide[name]) throw new Error(`no lucide icon ${name}`);
  return (iconCache[name + size + stroke] ??= renderToStaticMarkup(
    React.createElement(lucide[name], { size, strokeWidth: stroke, 'aria-hidden': true }),
  ));
};
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );
const cls = (...names) => names.filter(Boolean).join(' ');
/** The :root block of globals.css: the pictures use the real tokens, not a copy that can grow old. */
const tokens = () => {
  const css = fs.readFileSync(path.join(ROOT, 'apps/web/src/app/globals.css'), 'utf8');
  return css.match(/:root \{[^}]*\}/)[0];
};

module.exports = (lang, extraWords = {}) => {
  const words = { ...WORDS, ...extraWords };
  /** Text of a key. Throws when the key or a {value} is missing, so no picture shows a raw key. */
  const t = (key, values = {}) => {
    const entry = words[key];
    if (!entry) throw new Error(`no words for "${key}"`);
    let s = entry[lang === 'th' ? 0 : 1];
    if (Array.isArray(s)) s = s[Number(String(values.n).replace(/,/g, '')) === 1 ? 0 : 1];
    return s.replace(/\{(\w+)\}/g, (_, k) => {
      if (values[k] === undefined) throw new Error(`"${key}" needs {${k}}`);
      return values[k];
    });
  };
  /** Text of a { th, en } value of the data; plain strings pass. */
  const x = (v) => (typeof v === 'string' ? v : v[lang]);
  const n = (v) => v.toLocaleString('en-US');
  const pct = (v) => (v === null ? '—' : `${Math.floor(v * 100 + 1e-9)}%`);
  /** "28 ธ.ค." / "Dec 28"; another year than this one is written out. */
  const date = (iso, { year = false } = {}) => {
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    const showYear = year || y !== Number(TODAY.slice(0, 4));
    if (lang === 'th') return `${d} ${MONTHS.th[m - 1]}${showYear ? ` ${y}` : ''}`;
    return `${MONTHS.en[m - 1]} ${d}${showYear ? `, ${y}` : ''}`;
  };
  const dateTime = (s) => `${date(s)} ${s.slice(11, 16)}`;
  const minutes = (m) =>
    m < 60
      ? t('min', { m })
      : m >= 600 || m % 60 === 0
        ? t('h', { h: Math.round(m / 60) })
        : t('hm', { h: Math.floor(m / 60), m: m % 60 });
  return { lang, t, x, n, pct, date, dateTime, minutes, icon, esc, cls };
};
module.exports.tokens = tokens;
module.exports.ROOT = ROOT;
