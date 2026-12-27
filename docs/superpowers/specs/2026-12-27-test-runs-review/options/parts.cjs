const path = require('path'),
  { createRequire } = require('module');
const req = createRequire(path.resolve(__dirname, '../../../../../apps/web/package.json'));
const React = req('react'),
  { renderToStaticMarkup } = req('react-dom/server'),
  L = req('lucide-react');
const ic = (n, size = 16, extra = {}) => {
  if (!L[n]) throw new Error('icon ' + n);
  return renderToStaticMarkup(React.createElement(L[n], { size, strokeWidth: 1.8, ...extra }));
};
const D = require('./data.cjs');
const MON = [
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
];
const date = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return `${d} ${MON[m - 1]}${y !== 2026 ? ' ' + y : ''}`;
};
const daysLate = (s) => Math.round((Date.parse(D.TODAY) - Date.parse(s)) / 864e5);
const n = (x) => x.toLocaleString('en-US'),
  pct = (x) => (x === null ? '—' : `${Math.round(x * 100)}%`);
const LABEL = {
  ok: 'OK',
  cond: 'OK w/ cond.',
  ng: 'NG',
  blocked: 'ถูกบล็อก',
  na: 'N/A',
  untested: 'ยังไม่ทดสอบ',
};
const bar = (c, h = 7) => {
  const t = D.total(c);
  return `<div class="bar" style="height:${h}px">${D.KEYS.map((k) => `<i class="b-${k}" style="width:${(100 * c[k]) / t}%"></i>`).join('')}</div>`;
};
const words = (c) => {
  const w = ['ng', 'blocked', 'ok', 'cond', 'na']
    .filter((k) => c[k])
    .map((k) => `<span class="${k === 'ng' ? 'red b' : ''}">${n(c[k])} ${LABEL[k]}</span>`);
  return w.length ? w.join(' · ') : 'ยังไม่มีผล';
};
const initials = (s) =>
  /^[A-Za-z]/.test(s)
    ? s
        .split(' ')
        .map((x) => x[0])
        .join('')
    : s
        .split(' ')
        .map((x) => x.replace(/^[เแโใไ]/, '')[0])
        .join('');
const av = (s, z = 20) =>
  `<span class="av" style="width:${z}px;height:${z}px">${initials(s)}</span>`;
const MENU = [
  [
    'ภาพรวม',
    [
      ['LayoutDashboard', 'แดชบอร์ด'],
      ['ChartNoAxesColumn', 'รายงาน'],
    ],
  ],
  [
    'งานทดสอบ',
    [
      ['ListTodo', 'งานของฉัน'],
      ['ClipboardList', 'แผนการทดสอบ'],
      ['CirclePlay', 'รอบการทดสอบ', 1],
      ['Compass', 'การทดสอบเชิงสำรวจ'],
      ['Bug', 'ข้อบกพร่อง'],
    ],
  ],
  [
    'วางแผน',
    [
      ['Flag', 'รุ่นที่ปล่อย'],
      ['Users', 'ทีม'],
    ],
  ],
  [
    'แล็บ',
    [
      ['Smartphone', 'อุปกรณ์ทดสอบ'],
      ['Grid2x2', 'สแตนด์ทดสอบ'],
    ],
  ],
  [
    'คลังเทสต์',
    [
      ['ListChecks', 'เทสต์เคส'],
      ['ScrollText', 'ข้อกำหนด'],
      ['Layers', 'ขั้นตอนที่ใช้ร่วมกัน'],
      ['ListPlus', 'ชุดเคส'],
    ],
  ],
];
const page = (
  tag,
  who,
  body,
  css = '',
) => `<!doctype html><html lang="th"><meta charset="utf-8"><title>${tag}</title><link rel="stylesheet" href="style.css"><style>${css}</style><body>
<div class="top"><span class="logo">${ic('Check', 18, { strokeWidth: 3 })}</span><span class="b" style="font-size:16px;margin-right:4px">Test Management</span><span class="box" style="border-color:var(--input)"><span class="key">DEMO</span><span style="font-weight:500">Smart AC controller (demo)</span>${ic('ChevronDown')}</span><span class="box m srch" style="flex:0 1 440px;background:var(--muted)">${ic('Search')}<span class="cut">ค้นหาเทสต์เคส (ชื่อ รหัส ข้อความ)…</span></span><span class="sp"></span><span class="draft">${tag} · ร่าง ยังไม่อนุมัติ</span>${ic('Bell', 18)}<span class="av" style="width:36px;height:36px;font-size:12px;background:var(--accent);color:var(--afg)">${who}</span></div>
<nav class="side">${MENU.map(([h, items]) => `<h6>${h}</h6>${items.map(([i, t, on]) => `<a class="${on ? 'on' : ''}">${ic(i, 19)}${t}</a>`).join('')}`).join('')}</nav><main>${body}</main></body></html>`;
module.exports = { D, ic, date, daysLate, n, pct, LABEL, bar, words, av, page };
