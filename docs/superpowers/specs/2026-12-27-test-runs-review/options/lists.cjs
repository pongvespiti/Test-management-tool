const { D, ic, date, daysLate, n, pct, bar, words, av, page } = require('./parts.cjs');
const { active, runs, sum, total, passRate, TOPICS } = D;
const STATE = { done: 'เสร็จ', progress: 'กำลังดำเนินการ', new: 'ยังไม่เริ่ม' },
  cnt = (f, l = active) => l.filter(f).length;
const others = runs.length - active.length;
const rowCells = (
  r,
  place = '',
) => `<div><div class="row" style="gap:6px"><span class="tag">${r.rel}</span><span class="mono link nw" style="flex:none">${r.code}</span><span class="cut" title="${r.scen}">${r.scen}</span></div><div class="s m cut">${place}Build <span class="mono">${r.build}</span></div></div>
<div><div class="mono cut" style="font-size:12.5px">${r.doc}</div><div class="s m cut">${r.planDone ? 'แผนเสร็จแล้ว' : 'แผนกำลังทดสอบ'} · ${r.plan}</div></div>
<div>${r.tester ? `<div class="row" style="gap:6px">${av(r.tester)}<span class="cut">${r.tester}</span></div>` : `<div class="row" style="gap:8px"><span class="m nw">ไม่มีคนรับ</span><span class="btn sm">มอบหมาย</span></div>`}${r.tester ? `<div class="s m cut">${r.lastResult ? 'ผลล่าสุด ' + date(r.lastResult) : 'ยังไม่มีผล'}</div>` : ''}</div>
<div class="nw">${r.due ? `<div class="${r.overdue ? 'red' : ''}">${date(r.due).replace(/ 20..$/, '')}</div>${r.overdue ? `<div class="s red b">เลย ${daysLate(r.due)} วัน</div>` : `<div class="s m">${r.due.slice(0, 4)}</div>`}` : '<span class="m">ไม่กำหนด</span>'}</div>
<div>${bar(r.c)}<div class="s m cut" style="margin-top:3px">${words(r.c)}</div></div>
<div class="num nw" style="text-align:right"><div class="b">${r.tested} / ${r.total}</div><div class="s m">ผ่าน ${pct(r.rate)}</div></div>
<div class="nw"><span class="st ${r.state}">${STATE[r.state]}</span><div class="s m" style="padding-left:9px">ผล: ${r.judge ?? (r.state === 'done' ? 'รอตัดสิน' : 'รอ')}</div></div><span class="m">${ic('Ellipsis')}</span>`;
const HEAD = (first) =>
  `<div class="g h cols"><span>${first}</span><span>แผน</span><span>Tester</span><span>กำหนดส่ง</span><span>ผลทดสอบ</span><span class="nw" style="text-align:right">ทดสอบแล้ว</span><span style="padding-left:9px">สถานะ · ผลตัดสิน</span><span></span></div>`;
const flags = (l) => {
  const o = cnt((r) => r.overdue, l),
    x = cnt((r) => r.noTester, l);
  return `<span class="row" style="gap:5px;grid-column:span 2">${o ? `<span class="st late">เลยกำหนด ${o}</span>` : ''}${x ? `<span class="st none">ไม่มีคนรับ ${x}</span>` : ''}</span>`;
};
const group = (cls, name, l, open, pad = 0) => {
  const c = sum(l),
    t = total(c);
  return `<div class="g ${cls} cols"><div class="row" style="padding-left:${pad}px">${ic(open ? 'ChevronDown' : 'ChevronRight')}<span class="cut">${name}</span></div><span class="m nw" style="font-weight:400">${l.length} รอบ · เสร็จ ${cnt((r) => r.state === 'done', l)}</span>${flags(l)}<div>${bar(c)}</div><div class="num nw" style="text-align:right">${n(t - c.untested)} / ${n(t)}</div><span class="num m nw" style="font-weight:400;padding-left:9px">ผ่าน ${pct(passRate(c))}</span><span></span></div>`;
};
const COLS = `.cols{grid-template-columns:minmax(196px,1.7fr) minmax(136px,1.05fr) 158px 68px minmax(130px,1.1fr) 92px 122px 18px}@media(max-width:1300px){.g{column-gap:10px}.cols{grid-template-columns:minmax(190px,1.6fr) minmax(128px,1fr) 146px 60px minmax(110px,.9fr) 66px 114px 16px}.pill{padding:0 9px}.wide{display:none}.srch{flex-shrink:1}}`;
const head = (sub = 'ทุกรอบทดสอบของโปรเจกต์ ทุกแผน') =>
  `<div class="row" style="align-items:flex-end;margin-bottom:14px"><div><h1 class="row">รอบการทดสอบ <span class="m">${ic('Info')}</span></h1><div class="m nw">${sub}</div></div><span class="sp"></span><span class="pill" style="height:36px;border-radius:18px;margin-left:6px"><span class="m">รุ่นที่ปล่อย คือ</span><b>1.1.7, 1.1.8</b>${ic('ChevronDown')}</span><span class="btn p" style="height:36px">${ic('Plus')}รอบทดสอบใหม่</span></div>`;
const V = [
  ['ทั้งหมด', () => 1],
  ['ของฉัน', (r) => r.tester === 'Demo Lead'],
  ['ยังไม่เสร็จ', (r) => r.state !== 'done'],
  ['เลยกำหนด', (r) => r.overdue],
  ['ไม่มีคนรับ', (r) => r.noTester],
];
const tools = (on, views = true) =>
  `<div class="tb"><span class="box m" style="flex:1 1 150px;max-width:240px;height:32px;box-shadow:none;min-width:0">${ic('Search', 15)}<span class="cut">ค้นหารอบ แผน หัวข้อ คน</span></span>${views ? V.map(([t, f], i) => `<span class="pill ${i === on ? 'on' : ''}">${t} <i>${cnt(f)}</i></span>`).join('') : ''}<span class="btn">${ic('Plus', 15)}ตัวกรอง</span><span class="sp"></span><span class="btn wide">${ic('Download', 15)}CSV</span><span class="btn">${ic('SlidersHorizontal', 15)}มุมมอง</span></div>`;
const line = (left, by, sort) =>
  `<div class="tb s" style="padding-top:0"><span class="m nw">${left} · อีก ${others} รอบอยู่ในรุ่น 1.1.6 <span class="link">ดูทุกรุ่น</span></span><span class="sp"></span><span class="link nw">ขยายทั้งหมด</span><span class="link nw" style="margin:0 6px">ย่อทั้งหมด</span><span class="m nw">จัดกลุ่มตาม</span><span class="seg">${[
    'หัวข้อ',
    'ความเร่งด่วน',
    'ไม่จัด',
  ]
    .slice(0, by === 1 ? 3 : 3)
    .filter((_, i) => i !== 1 || by === 1)
    .map((t) => `<span class="${t === ['หัวข้อ', 'ความเร่งด่วน'][by] ? 'on' : ''}">${t}</span>`)
    .join(
      '',
    )}</span><span class="btn sm" style="height:28px">${ic('ArrowDownWideNarrow', 14)}${sort}${ic('ChevronDown', 13)}</span></div>`;
const byUpd = (a, b) => b.upd - a.upd,
  subs = new Set(active.map((r) => r.topic + r.sub)).size;

// A: the table of today, made answerable
let left = 25,
  bodyA = '';
for (const [t, ss] of TOPICS) {
  if (!left) break;
  const l = active.filter((r) => r.topic === t);
  bodyA += group('t', t, l, 1);
  for (const s of ss.toSorted((a, b) => a.localeCompare(b, 'th'))) {
    const m = l.filter((r) => r.sub === s).toSorted(byUpd);
    if (!m.length || !left) continue;
    bodyA += group('u', s, m, 1, 18);
    for (const r of m.slice(0, left)) {
      bodyA += `<div class="g r cols">${rowCells(r)}</div>`;
      left--;
    }
  }
}
const count = `${active.length} รอบ ใน ${subs} หัวข้อย่อย`;
const A = page(
  'รายการ A',
  'DL',
  head() +
    `<div class="card" style="overflow:hidden">${tools(0)}${line(count, 0, 'แก้ไขล่าสุดก่อน')}${HEAD('รอบทดสอบ')}${bodyA}</div>`,
  COLS,
);
// A2: collapse all = overview of every topic
const A2 = page(
  'รายการ A · ย่อทั้งหมด',
  'DL',
  head() +
    `<div class="card" style="overflow:hidden">${tools(0)}${line(count, 0, 'แก้ไขล่าสุดก่อน')}<div class="g h cols"><span>หัวข้อ</span><span>รอบทดสอบ</span><span style="grid-column:span 2">ต้องจัดการ</span><span>ผลทดสอบ</span><span style="text-align:right" class="nw">ทดสอบแล้ว</span><span style="padding-left:9px">อัตราผ่าน</span><span></span></div>${TOPICS.map(
      ([t], i) => {
        const l = active.filter((r) => r.topic === t);
        return group('t', t, l, 0).replace('class="g t', 'class="g ov t');
      },
    ).join(
      '',
    )}<div class="g cols num" style="height:42px"><b>รวม</b><span class="nw">${active.length} รอบ · เสร็จ ${cnt((r) => r.state === 'done')}</span>${flags(active)}<div>${bar(sum(active))}</div><b style="text-align:right" class="nw">${n(total(sum(active)) - sum(active).untested)} / ${n(total(sum(active)))}</b><b style="padding-left:9px">ผ่าน ${pct(passRate(sum(active)))}</b><span></span></div><div class="foot">แสดงครบ ${TOPICS.length} หัวข้อ · กดหัวข้อเพื่อเปิดดูรอบทดสอบ</div></div>`,
  COLS + '.ov.t{background:#fff;height:40px}',
);
// B: queue by urgency
const Q = [
  ['เลยกำหนด', 'late', (r) => r.overdue, 6],
  ['ไม่มีคนรับ', 'none', (r) => r.noTester, 3],
  ['ครบกำหนดใน 7 วัน', 'progress', (r) => r.state !== 'done' && r.due && r.due <= D.day(7), 3],
  ['ทดสอบครบแล้ว รอตัดสินผล', 'cond', (r) => r.state === 'done' && !r.judge, 0],
  ['กำลังทำหรือยังไม่เริ่ม กำหนดหลังจากนั้น', 'new', (r) => r.state !== 'done', 0],
  ['ตัดสินผลแล้ว', 'done', () => 1, 0],
];
let rest = active,
  bodyB = '',
  check = 0;
for (const [t, cls, f, show] of Q) {
  const l = rest.filter(f).toSorted((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'));
  rest = rest.filter((r) => !f(r));
  check += l.length;
  const c = sum(l);
  bodyB +=
    `<div class="g t qg"><div class="row">${ic(show ? 'ChevronDown' : 'ChevronRight')}<span class="st ${cls}" style="font-size:13px;font-weight:600">${t}</span><b class="num">${l.length} รอบ</b></div><span class="m nw num" style="font-weight:400">เหลือ ${n(c.untested)} เคส${c.ng ? ` · <span class="red">${c.ng} NG</span>` : ''}</span><span class="link nw s" style="text-align:right">${show && l.length > show ? `ดูทั้งหมด ${l.length}` : ''}</span></div>` +
    l
      .slice(0, show)
      .map(
        (r) => `<div class="g r cols">${rowCells(r, `${r.topic.slice(0, 2)} › ${r.sub} · `)}</div>`,
      )
      .join('');
}
if (check !== active.length) throw new Error('queue sum');
const B = page(
  'รายการ B',
  'DL',
  head('เรียงตามสิ่งที่ต้องจัดการก่อน') +
    `<div class="card" style="overflow:hidden">${tools(0)}${line(`${active.length} รอบ · แต่ละรอบอยู่กลุ่มเดียว`, 1, 'กำหนดส่งก่อน')}${HEAD('รอบทดสอบ')}${bodyB}</div>`,
  COLS + '.qg{grid-template-columns:1fr auto 110px}',
);
// C: topic x release
const RC = ['1.1.7', '1.1.8'],
  sel = ['01 Unit operation test', '1.1.8'];
const cell = (l, on) => {
  if (!l.length) return '<div class="mc m">—</div>';
  const c = sum(l),
    t = total(c),
    o = cnt((r) => r.overdue, l),
    x = cnt((r) => r.noTester, l);
  return `<div class="mc ${on ? 'sel' : ''}"><div class="row num" style="gap:8px"><b style="width:42px">${pct((t - c.untested) / t)}</b><div style="flex:1">${bar(c)}</div><span class="s m nw" style="width:50px;text-align:right">${l.length} รอบ</span></div><div class="s row nw" style="gap:9px;padding-left:50px;height:18px">${o ? `<span class="red b">เลยกำหนด ${o}</span>` : ''}${x ? `<span class="b" style="color:#a24a07">ไม่มีคนรับ ${x}</span>` : ''}${c.ng ? `<span class="m">NG ${c.ng}</span>` : ''}</div></div>`;
};
const mrow = ([t]) => {
  const l = active.filter((r) => r.topic === t),
    c = sum(l),
    tt = total(c),
    on = t === sel[0];
  let h = `<div class="g mx"><div class="row b">${ic(on ? 'ChevronDown' : 'ChevronRight')}<span class="cut">${t}</span></div>${RC.map(
    (v) =>
      cell(
        l.filter((r) => r.rel === v),
        on && v === sel[1],
      ),
  ).join(
    '',
  )}<div class="num"><div class="b nw">${n(tt - c.untested)} / ${n(tt)}</div><div class="s m">ผ่าน ${pct(passRate(c))}</div></div></div>`;
  if (on) {
    const m = l
      .filter((r) => r.rel === sel[1])
      .toSorted(
        (a, b) =>
          b.overdue - a.overdue ||
          b.noTester - a.noTester ||
          (a.due ?? '9').localeCompare(b.due ?? '9'),
      );
    h += `<div style="background:#f8f9ff;border-top:1px solid #c5d0f7;padding:0 10px 10px"><div class="row s" style="height:34px;padding:0 6px"><b>${t} · รุ่น ${sel[1]}</b><span class="m">${m.length} รอบ เรื่องด่วนก่อน</span><span class="sp"></span><span class="link">เปิดเป็นรายการเต็ม</span></div><div style="border:1px solid var(--border);border-radius:10px;overflow:hidden">${m
      .slice(0, 4)
      .map((r) => `<div class="g r cols">${rowCells(r, r.sub + ' · ')}</div>`)
      .join(
        '',
      )}<div class="foot s" style="background:#fff;padding:7px 16px">แสดง ${Math.min(4, m.length)} จาก ${m.length} รอบ · <span class="link">ดูเพิ่ม</span></div></div></div>`;
  }
  return h;
};
const C = page(
  'รายการ C',
  'DL',
  head('ทดสอบไปแค่ไหน แยกตามหัวข้อและรุ่น') +
    `<div class="card" style="overflow:hidden">${tools(0)}<div class="tb s m" style="padding-top:0"><span>${active.length} รอบ ใน ${TOPICS.length} หัวข้อ · อีก ${others} รอบอยู่ในรุ่น 1.1.6 <span class="link">ดูทุกรุ่น</span> · กดช่องเพื่อดูรอบทดสอบ</span></div><div class="g h mx"><span>หัวข้อ</span>${RC.map((v) => `<span class="row" style="gap:6px"><span class="tag">${v}</span> ทดสอบแล้ว · ${cnt((r) => r.rel === v)} รอบ</span>`).join('')}<span>รวมสองรุ่น</span></div>${TOPICS.map(mrow).join('')}</div>`,
  COLS +
    '.mx{grid-template-columns:230px 1fr 1fr 110px;min-height:49px;column-gap:12px}.g.h.mx{min-height:34px}.mc{padding:5px 9px;border-radius:9px;border:1px solid transparent}.sel{border-color:var(--primary);background:var(--accent)}',
);
module.exports = { 'list-A': A, 'list-A2-overview': A2, 'list-B': B, 'list-C': C };
