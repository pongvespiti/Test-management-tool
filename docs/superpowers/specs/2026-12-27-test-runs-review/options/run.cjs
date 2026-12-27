const { D, ic, n, pct, bar, page, av } = require('./parts.cjs');
// The same run as in the review: 400 cases, 24 sections, 165/13/17/16/15/174.
const C = { ok: 165, cond: 13, ng: 17, blocked: 16, na: 15, untested: 174 },
  T = D.total(C),
  TESTED = T - C.untested;
const ST = {
  ok: ['OK', 'done'],
  cond: ['OK w/ cond.', 'cond'],
  ng: ['NG', 'late'],
  blocked: ['ถูกบล็อก', 'none'],
  na: ['N/A', 'new'],
  untested: ['ยังไม่ทดสอบ', 'unt'],
};
const AREAS = [
  'เปิดปิดเครื่อง',
  'ตั้งอุณหภูมิ',
  'โหมดทำงาน',
  'ความเร็วพัดลม',
  'ทิศทางลม',
  'ตั้งเวลา',
  'ตารางรายสัปดาห์',
  'จับคู่อุปกรณ์',
  'ควบคุมเป็นกลุ่ม',
  'สิทธิ์ผู้ใช้',
  'แจ้งเตือน',
  'รายงานพลังงาน',
  'ออฟไลน์',
  'ไฟดับ',
  'เกตเวย์',
  'รหัสผิดปกติ',
  'หลายภาษา',
  'ผู้ช่วยเสียง',
  'อัปเดตแอป',
  'บัญชีผู้ใช้',
  'วิดเจ็ต',
  'หน้าจอเล็ก',
  'แท็บเล็ต',
  'ภาพรวม',
];
let seed = 77;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const POS = 214; // open case: all but 16 cases before it are tested, the rest of the tested ones come later
const pool = ['ok', 'cond', 'ng', 'blocked', 'na'].flatMap((k) => Array(C[k]).fill(k));
for (let i = pool.length - 1; i; i--) {
  const j = Math.floor(rnd() * (i + 1));
  [pool[i], pool[j]] = [pool[j], pool[i]];
}
const SECT = AREAS.map((a, i) => ({ a, n: i < 16 ? 17 : 16 })); // 16x17 + 8x16 = 400
const st = Array(T).fill('untested'),
  skip = new Set();
while (skip.size < 16) skip.add(Math.floor(rnd() * 200));
let q = 0;
for (let i = 0; i < T && q < pool.length; i++)
  if (i !== POS - 1 && !skip.has(i) && !(i > POS - 1 && i < POS + 3)) st[i] = pool[q++];
for (const k of D.KEYS)
  if (st.filter((x) => x === k).length !== C[k]) throw new Error('run sum ' + k);
const TI = [
  'ตั้งอุณหภูมิ 25.5 องศา ขณะเครื่องกำลังละลายน้ำแข็ง แล้วเทียบค่าบนรีโมตมีสาย',
  'เปลี่ยนโหมดทำความเย็นเป็นลดความชื้น',
  'ปิดแอปแล้วเปิดใหม่ ค่าที่ตั้งไว้ต้องเหมือนเดิม',
  'สั่งงานจากแอปและรีโมตพร้อมกัน คำสั่งสุดท้ายต้องมีผล',
  'ปิดเราเตอร์ 5 นาทีแล้วเปิดใหม่',
  'สลับ Wi-Fi 2.4 กับ 5 GHz ระหว่างสั่งงาน',
  'หน้าจอต้องแสดงค่าเดียวกันภายใน 3 วินาที',
];
const cid = (i) => `UO-${String(i + 1).padStart(3, '0')}`,
  title = (i) => TI[(i - POS + 1 + 700) % 7];
const pill = (k) => `<span class="st ${ST[k][1]}" style="font-size:11.5px">${ST[k][0]}</span>`;
const secOf = (i) => {
  let a = 0;
  for (const s of SECT) {
    if (i < a + s.n) return { ...s, from: a };
    a += s.n;
  }
};
const actions = `<span class="btn">${ic('FileText', 15)}รายงาน</span><span class="btn">${ic('Pencil', 15)}แก้ไข</span><span class="btn">เพิ่มเติม ${ic('Ellipsis', 15)}</span>`;
const crumb = `<div class="row nw"><span class="m">แผนการทดสอบ</span><span class="m">${ic('ChevronRight', 13)}</span><span class="mono m">26TR-DEMO-01-801</span><span class="m">${ic('ChevronRight', 13)}</span><span class="mono b">RUN-1</span><span class="st progress">กำลังดำเนินการ</span><span class="sp"></span>${actions}</div>`;
const ttl = `<h1 class="cut" style="font-size:20px;margin-top:3px">ทดสอบถดถอยทั้งแอปก่อนปล่อยรุ่น 1.1.8 บน Phone C และ Wi-Fi 5 GHz</h1><div class="m s cut">ชุดทดสอบ Full regression · Tester ใบเตย ตัวอย่าง · Build 1.1.8.28 · กำหนดส่ง 5 ม.ค. 2027</div>`;
const leg = (k) =>
  `<span class="nw s"><i class="b-${k}" style="display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:5px"></i><b class="num">${C[k]}</b> ${ST[k][0]}</span>`;
const env = [
  ['Unit model', 'ACU-01'],
  ['Mobile model', 'Phone C'],
  ['OS version', '26'],
  ['Software ID', '23906'],
];
const chips = (m = 4) =>
  env
    .slice(0, m)
    .map(([k, v]) => `<span class="tagx s nw"><span class="m">${k}</span> <b>${v}</b></span>`)
    .join('') +
  `<span class="tagx s nw" style="background:var(--accent);color:var(--afg);border-color:transparent;font-weight:600">+อีก ${12 - m}</span>`;
const kv = (k, v, x = '') =>
  `<span class="nw s"><span class="m">${k}</span> <b>${v}</b> <span class="m">${x}</span></span>`;
const prog = `<b class="nw num">${TESTED} / ${T}</b>`;
const rows = (from, count) => {
  let h = '',
    s = secOf(from);
  const head = (s) =>
    `<div class="lsec"><span class="ck"></span><b class="cut">${s.a}</b><span class="m">${s.n}</span><span class="sp"></span><span class="m s nw">ยังไม่ทดสอบ ${st.slice(s.from, s.from + s.n).filter((x) => x === 'untested').length}</span></div>`;
  h += head(s);
  for (let i = from; i < from + count; i++) {
    if (i > from && secOf(i).from === i) h += head(secOf(i));
    h += `<div class="lrow ${i === POS - 1 ? 'on' : ''}"><span class="ck"></span><span class="mono s">${cid(i)}</span><span class="two">${title(i)}</span>${pill(st[i])}</div>`;
  }
  return h;
};
const list = `<div class="list"><div class="row" style="padding:10px 12px 8px"><span class="box m" style="flex:1;height:32px;box-shadow:none;min-width:0">${ic('Search', 15)}<span class="cut">กรองตามรหัสหรือชื่อ</span></span><span class="btn">${ic('Plus', 14)}ตัวกรอง</span></div><div class="row lp" style="padding:0 12px 10px;gap:6px"><span class="pill on sm">ทั้งหมด <i>${T}</i></span><span class="pill sm">ยังไม่ทดสอบ <i>${C.untested}</i></span><span class="pill sm">NG <i>${C.ng}</i></span><span class="pill sm wide">ถูกบล็อก <i>${C.blocked}</i></span></div>${rows(POS - 5, 16)}</div>`;
const posBar = `<div class="row" style="padding:8px 16px;border-bottom:1px solid var(--divider)"><span class="btn sm">${ic('ChevronLeft', 14)}ก่อนหน้า <kbd>K</kbd></span><b class="num nw">เคส ${POS} จาก ${T}</b><span class="btn sm">ถัดไป <kbd>J</kbd>${ic('ChevronRight', 14)}</span><span class="btn sm" style="color:var(--afg);background:var(--accent);border-color:transparent">ยังไม่ทดสอบถัดไป ${ic('SkipForward', 13)}</span><span class="sp"></span><span class="btn sm">${ic('Maximize2', 13)}เต็มจอ <kbd>F</kbd></span></div>`;
const caseHead = `<div class="row s"><span class="mono link">${cid(POS - 1)}</span><span class="st new">Boundary</span><span class="m nw">สำคัญมาก · ${secOf(POS - 1).a}</span><span class="sp"></span><span class="m nw">ผลที่บันทึกไว้</span>${pill('untested')}</div><div class="b" style="font-size:16.5px;line-height:1.5;margin:3px 0 7px">${title(POS - 1)}</div><div class="s info"><span class="m">ผู้รับผิดชอบ</span> ใบเตย ตัวอย่าง · <span class="m">ผู้เขียนเคส</span> Demo Lead · <span class="m">เวลาโดยประมาณ</span> 20m · <span class="m">ทดสอบล่าสุด</span> —</div><div class="s info" style="margin-top:6px"><span class="m">เงื่อนไขก่อนทดสอบ</span> ติดตั้งและจับคู่แล้ว ต่อรีโมตมีสาย อุณหภูมิห้อง 25 °C</div>`;
const STEPS = [
  ['เปิดเครื่องในโหมดทำความร้อนจนเริ่มละลายน้ำแข็ง', 'รีโมตมีสายแสดงสัญลักษณ์ละลายน้ำแข็ง', 1],
  ['ตั้งอุณหภูมิ 25.5 °C จากแอป', 'แอปแสดง 25.5 °C ภายใน 3 วินาที', 1],
  ['อ่านค่าบนรีโมตมีสายและหน้าจอตัวเครื่อง', 'ทั้งสามจุดแสดง 25.5 °C เท่ากัน', 0],
  ['ปิดแอป รอ 1 นาที แล้วเปิดใหม่', 'ค่ายังเป็น 25.5 °C', -1],
  ['ปิดเราเตอร์ 5 นาทีแล้วเปิดใหม่', 'แอปต่อใหม่ได้เอง และค่าไม่เปลี่ยน', -1],
];
const ok3 = (cur) =>
  `<span class="row o3" style="${cur ? '' : 'opacity:.45'}"><span>${ic('Check', 14, { color: '#237032' })}OK${cur ? ' <kbd>1</kbd>' : ''}</span><span>${ic('X', 14, { color: '#c92a2a' })}NG${cur ? ' <kbd>2</kbd>' : ''}</span><span>${ic('Minus', 14, { color: '#b45309' })}Blocked${cur ? ' <kbd>3</kbd>' : ''}</span></span>`;
const stepsHead = (all) =>
  `<div class="row sh"><b>ขั้นตอน (5)</b><span class="s m nw">ตัดสินแล้ว ${all ? 5 : 2} จาก 5</span><span class="sp"></span><span class="btn sm" style="color:#237032;background:#ebfbee;border-color:#b2dfbb">${ic('CheckCheck', 14)}ทุกขั้นตอน OK <kbd>Shift</kbd><kbd>1</kbd></span></div>`;
const steps = `<div class="stp">${stepsHead()}${STEPS.map(([a, e, s], i) => `<div class="step ${s === 1 ? 'sd' : s === 0 ? 'sc' : ''}"><span class="no ${s === 1 ? 'ok' : ''}">${s === 1 ? ic('Check', 14, { strokeWidth: 3 }) : i + 1}</span><div style="flex:1;min-width:0"><div style="font-weight:500">${a}</div><div class="s"><span class="m">ผลที่คาดหวัง:</span> ${e}</div></div>${s === 1 ? `<span class="st done">OK</span><span class="s m nw row" style="gap:4px">${ic('Pencil', 12)}เปลี่ยน</span>` : ok3(s === 0)}</div>`).join('')}</div>`;
const panel = `<div class="case">${posBar}<div style="padding:11px 16px">${caseHead}${steps}<div class="row tabs"><b class="on">ผลการทดสอบ</b><span>ประวัติ (0)</span><span>Defect (0)</span><span>รอบทดสอบอื่น (2)</span><span>ความคิดเห็น (0)</span></div><div class="ta m">ผลที่เกิดขึ้นจริง</div></div></div>`;
const six = [
  ['ok', 'O'],
  ['cond', 'C'],
  ['ng', 'N'],
  ['blocked', 'B'],
  ['nt', 'T'],
  ['na', 'A'],
]
  .map(
    ([k, key]) =>
      `<span class="btn res"><i class="${k === 'nt' ? '' : 'b-' + k}" style="width:8px;height:8px;border-radius:50%;${k === 'nt' ? 'background:#495057' : ''}"></i>${k === 'nt' ? 'N/T' : k === 'blocked' ? 'Blocked' : ST[k][0]} <kbd>${key}</kbd></span>`,
  )
  .join('');
const save = (sug) =>
  `<div class="save ${sug ? 'sug' : ''}"><span class="btn p" style="width:36px;justify-content:center;padding:0;height:36px">${ic('Pause', 16)}</span><span class="mono" style="color:var(--primary)">0:42</span><span class="sp"></span>${six}<span class="sp"></span><span class="btn" style="height:36px">บันทึก</span><span class="btn p" style="height:36px">บันทึกและถัดไป ${ic('ArrowRight', 15)}<kbd style="background:transparent;color:#fff;border-color:#8fa6ee">Enter</kbd></span></div>`;
const css = `main{padding:14px 28px 14px;display:flex;flex-direction:column}.tagx{border:1px solid var(--input);border-radius:12px;padding:2px 9px;background:#fff}.strip{padding:9px 14px;margin:9px 0 10px}.strip .row{height:26px;gap:12px}
.work{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}.wk{flex:1;min-height:0;display:flex}.list{width:396px;flex:none;border-right:1px solid var(--border);overflow:hidden}.case{flex:1;min-width:0;overflow:hidden}
.pill.sm{height:26px;font-size:12px;padding:0 9px}.ck{width:15px;height:15px;border:1px solid var(--input);border-radius:4px;flex:none;background:#fff}.lsec{display:flex;gap:9px;align-items:center;height:32px;background:#eceef3;padding:0 12px;border-top:1px solid var(--border)}.lrow{display:flex;gap:9px;align-items:center;min-height:50px;padding:4px 12px;border-top:1px solid var(--divider)}.lrow.on{background:var(--accent);box-shadow:inset 3px 0 0 var(--primary);font-weight:600}
.two{flex:1;min-width:0;font-size:13px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.lrow .mono{flex:none}.info{background:var(--muted);border-radius:9px;padding:6px 11px}.stp{border:1px solid var(--border);border-radius:12px;margin-top:10px;overflow:hidden}.sh{padding:6px 13px}.step{display:flex;align-items:center;gap:11px;padding:4px 13px;border-top:1px solid var(--border)}.sd{background:#f3fbf5}.sc{background:#f8f9ff;box-shadow:inset 0 0 0 2px #b9c6f5}.no{width:25px;height:25px;border-radius:50%;border:1.5px solid var(--input);display:grid;place-items:center;font-size:12px;font-weight:600;flex:none}.no.ok{background:#237032;border:0;color:#fff}.sc .no{border-color:var(--primary);color:var(--primary)}
.o3{border:1px solid var(--input);border-radius:9px;background:#fff;padding:4px 9px;gap:11px;font-size:12.5px;font-weight:500}.o3>span{display:flex;gap:4px;align-items:center;white-space:nowrap}.tabs{gap:18px;border-bottom:1px solid var(--border);margin-top:10px;font-size:13px;color:var(--mfg);white-space:nowrap}.tabs>*{padding:7px 0}.tabs .on{color:var(--primary);box-shadow:0 2px 0 var(--primary)}.ta{border:1px solid var(--input);border-radius:9px;padding:8px 11px;margin-top:10px;height:64px;font-size:13px}
.save{display:flex;align-items:center;gap:7px;padding:9px 14px;border-top:1px solid var(--border);background:#fff}.res{height:36px}
@media(max-width:1300px){.list{width:330px}.save{gap:5px;padding:7px 10px}.save kbd{padding:0 4px}.res{padding:0 7px;font-size:12.5px;gap:4px}.wide{display:none}.strip .row{gap:9px}.o3 kbd{display:none}}`;
const A = page(
  'หน้ารอบทดสอบ A',
  'บต',
  `${crumb}${ttl}<div class="card strip"><div class="row">${prog}<div style="width:120px;flex:none">${bar(C, 8)}</div>${D.KEYS.map(leg).join('')}<span class="sp"></span>${kv('ผ่าน', pct(D.passRate(C)))}${kv('ผลตัดสิน', 'รอ', 'แนะนำ NOT PASS')}</div><div class="row" style="gap:6px;margin-top:3px"><span class="row b s nw" style="gap:4px">${ic('ChevronRight', 14)}สภาพแวดล้อม</span>${chips(3)}<span class="sp"></span>${kv(`เหลือ`, '67h', 'จาก 157h')}<span class="btn sm">${ic('Clock', 13)}เวลา <b>44h 4m</b></span><span class="btn sm">${ic('Bug', 13)}Defect <b>8</b></span></div></div><div class="card work"><div class="wk">${list}${panel}</div>${save()}</div>`,
  css,
);
const tab = (i, t, v, on) =>
  `<span class="row nw ${on ? 'on' : ''}" style="gap:6px;padding:9px 0">${ic(i, 15)}<b style="font-weight:${on ? 600 : 500}">${t}</b> <span class="m">${v}</span></span>`;
const B = page(
  'หน้ารอบทดสอบ B',
  'บต',
  `${crumb}${ttl}<div class="row" style="gap:24px;border-bottom:1px solid var(--border);margin:8px 0 12px"><style>.on2{}</style>${tab('ListChecks', 'ทดสอบ', T, 1).replace('class="row nw on"', 'class="row nw" ').replace('padding:9px 0', 'padding:9px 0;color:var(--primary);box-shadow:0 2px 0 var(--primary)')}${tab('Gauge', 'สรุปผล', 'รอตัดสิน')}${tab('Cpu', 'สภาพแวดล้อม', 12)}${tab('Clock', 'เวลา', '44h 4m')}${tab('Bug', 'Defect', 8)}<span class="sp"></span>${prog}<div style="width:130px">${bar(C, 8)}</div><span class="s m">${pct(TESTED / T)}</span></div><div class="card work"><div class="wk">${list}${panel}</div>${save()}</div>`,
  css,
);
// C: one case at a time, the list becomes a map
const map = `<div style="display:flex;flex-wrap:wrap;gap:4px 9px">${SECT.map((s) => {
  let from = secOf(SECT.slice(0, SECT.indexOf(s)).reduce((a, x) => a + x.n, 0)).from;
  return `<span title="${s.a}" style="display:flex;gap:1.5px">${st
    .slice(from, from + s.n)
    .map(
      (k, j) =>
        `<i class="b-${k}" style="width:6.6px;height:14px;border-radius:2px;${k === 'untested' ? 'background:#dfe3e8;' : ''}${from + j === POS - 1 ? 'outline:2px solid var(--primary);outline-offset:1px;background:#fff;margin:0 3px;position:relative;z-index:1' : ''}"></i>`,
    )
    .join('')}</span>`;
}).join('')}</div>`;
const tableSteps = `<div class="stp" style="margin-top:0">${stepsHead()}<div class="c4 s m b" style="background:var(--muted);padding:6px 13px"><span>#</span><span>การกระทำ</span><span>ผลที่คาดหวัง</span><span style="text-align:right">ผล</span></div>${STEPS.map(([a, e, s], i) => `<div class="step c4 ${s === 1 ? 'sd' : s === 0 ? 'sc' : ''}" style="min-height:52px"><span class="no ${s === 1 ? 'ok' : ''}">${s === 1 ? ic('Check', 14, { strokeWidth: 3 }) : i + 1}</span><span style="font-weight:500">${a}</span><span>${e}</span><span class="row" style="justify-content:flex-end">${s === 1 ? `<span class="st done">OK</span><span class="s m nw row" style="gap:4px">${ic('Pencil', 12)}เปลี่ยน</span>` : ok3(s === 0)}</span></div>`).join('')}</div>`;
const CC = page(
  'หน้ารอบทดสอบ C',
  'บต',
  `${crumb}${ttl}<div class="card" style="padding:10px 14px;margin:9px 0 10px"><div class="row" style="gap:10px;margin-bottom:9px"><span class="btn sm">${ic('PanelLeftOpen', 14)}รายการเคส <kbd>L</kbd></span>${prog}${D.KEYS.map(leg).join('')}<span class="sp"></span><span class="btn sm">${ic('Cpu', 13)}สภาพแวดล้อม <b>12</b></span><span class="btn sm">${ic('Clock', 13)}<b>44h 4m</b></span><span class="btn sm">${ic('Bug', 13)}<b>8</b></span><span class="btn sm">ผลตัดสิน <b>รอ</b></span></div>${map}</div><div class="card work"><div class="wk"><div class="case">${posBar}<div style="padding:11px 16px;display:grid;grid-template-columns:1fr 318px;gap:18px"><div>${caseHead}<div style="height:10px"></div>${tableSteps}</div><div><div class="row tabs" style="margin-top:0;gap:13px"><b class="on">ผลการทดสอบ</b><span>ประวัติ (0)</span><span>Defect (0)</span><span>${ic('Ellipsis')}</span></div><div class="s b" style="margin-top:11px">ผลที่เกิดขึ้นจริง</div><div class="ta m" style="margin-top:4px;height:86px">เกิดอะไรขึ้น</div><div class="s b" style="margin-top:10px">หมายเหตุ</div><div class="ta m" style="margin-top:4px">ไม่บังคับ</div><div class="ta m" style="border-style:dashed;text-align:center;height:48px;padding-top:12px">วางไฟล์หรือภาพหน้าจอ (Ctrl+V)</div></div></div></div></div>${save()}</div>`,
  css + '.c4{display:grid;grid-template-columns:25px 1fr 1fr 242px;gap:14px;align-items:center}',
);
// Messages: the wording that needs a yes
const box = (t, why, h) =>
  `<section class="card" style="padding:16px 18px;overflow:hidden"><div class="row" style="margin-bottom:3px"><span class="key">${t[0]}</span><b class="cut">${t[1]}</b></div><div class="s m" style="margin-bottom:13px">${why}</div>${h}</section>`;
const dlg = (t, body, btns) =>
  `<div style="border:1px solid var(--input);border-radius:14px;padding:16px 18px;box-shadow:0 12px 28px -14px rgb(16 24 40/.35)"><b style="font-size:15.5px">${t}</b><div style="margin:7px 0 14px">${body}</div><div class="row" style="justify-content:flex-end;flex-wrap:wrap">${btns.map(([x, p]) => `<span class="btn ${p ? 'p' : ''}">${x}</span>`).join('')}</div></div>`;
const M = page(
  'ข้อความ',
  'บต',
  `<h1 style="font-size:20px">ข้อความใหม่ในหน้ารอบทดสอบ</h1><div class="m" style="margin-bottom:12px">ใช้ได้กับทุกแบบ (A, B, C) และไม่ต้องรอเลือกแบบหน้าจอ</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">${[
    box(
      ['C3', 'ทุกขั้นตอน OK แล้ว แต่เคสยังไม่มีผล'],
      'ผลที่แนะนำขึ้นในแถบล่างที่เห็นตลอด ผู้ทดสอบเป็นคนยืนยัน',
      `<div style="border:1px solid var(--border);border-radius:12px;overflow:hidden"><div class="row" style="padding:10px 13px;background:#f3fbf5"><span style="color:#237032">${ic('CheckCheck', 17)}</span><span>ครบ 5 ขั้นตอน <b>ผลที่แนะนำ: OK</b></span></div><div class="row" style="padding:10px 13px;border-top:1px solid var(--border)"><span class="btn">เลือกผลอื่น</span><span class="sp"></span><span class="btn p">บันทึกเป็น OK และถัดไป <kbd style="background:transparent;color:#fff;border-color:#8fa6ee">Enter</kbd></span></div></div><div class="s" style="margin-top:12px;background:#fff8ed;border-radius:9px;padding:8px 12px">ถ้ายังไม่มีผลแล้วกด Enter: <b>“เลือกผลก่อนบันทึก หรือกด J เพื่อข้าม”</b> และหน้าไม่เลื่อนไป</div>`,
    ),
    box(
      ['C4', 'มีคนบันทึกผลเคสนี้ก่อนแล้ว'],
      'ถามเฉพาะเมื่อผลเปลี่ยนไปจากที่เห็นตอนเปิดเคส',
      dlg(
        'ธารา สมมติ บันทึกเคสนี้แล้ว',
        `<div class="row" style="align-items:flex-start;margin-bottom:6px"><span class="m nw" style="width:92px">ผลตอนนี้</span>${pill('ng')}<span>14:02 น. “ค้างที่ 25.0 หลังละลายน้ำแข็ง”</span></div><div class="row"><span class="m nw" style="width:92px">ผลของคุณ</span>${pill('ok')}<span class="m">ไม่มีข้อความ</span></div>`,
        [['ใช้ผลของฉันแทน'], ['เก็บผลเดิม', 1]],
      ) + '<div class="s m" style="margin-top:10px">ผลที่ถูกแทนยังอยู่ในประวัติของเคส</div>',
    ),
    box(
      ['M13', 'บันทึกไม่ได้เพราะเครือข่าย'],
      'ข้อความยังอยู่ในเครื่องจนกว่าเซิร์ฟเวอร์จะตอบ (C1)',
      `<div class="row" style="background:#fff8ed;border:1px solid #f3d9ad;border-radius:11px;padding:10px 13px"><span style="color:#a24a07">${ic('CloudOff', 18)}</span><b class="nw">ยังไม่ได้บันทึก 3 ผล</b><span class="sp"></span><span class="link">แสดง</span><span class="btn sm">ลองใหม่</span></div><div style="border:1px solid var(--border);border-radius:11px;margin-top:11px;overflow:hidden">${[213, 214, 215].map((x, i) => `<div class="row" style="padding:8px 13px;${i ? 'border-top:1px solid var(--divider)' : ''}"><span class="mono s nw">${cid(x - 1)}</span><span class="cut" style="flex:1">${title(x - 1)}</span>${pill('ok')}<span class="s nw row" style="color:#a24a07;gap:4px">${ic('Clock', 13)}รอบันทึก</span></div>`).join('')}</div>`,
    ),
    box(
      ['M4', 'ใส่ผลให้หลายเคสพร้อมกัน'],
      'ถามเมื่อบางเคสมีผลอยู่แล้ว ค่าเริ่มต้นคือไม่ทับ',
      dlg('10 จาก 17 เคสมีผลอยู่แล้ว', 'ใส่ผล NG ให้เคสไหนบ้าง', [
        ['ยกเลิก'],
        ['แทนทั้ง 17 เคส'],
        ['เฉพาะ 7 เคสที่ยังไม่ทดสอบ', 1],
      ]) +
        `<div class="row" style="margin-top:12px;background:#1b1f2a;color:#fff;border-radius:10px;padding:9px 14px"><span>ใส่ผล NG ให้ 7 เคสแล้ว</span><span class="sp"></span><b style="color:#a9bcff">เลิกทำ</b></div>`,
    ),
  ].join('')}</div>`,
  'section{min-height:316px}',
);
module.exports = { 'run-A': A, 'run-B': B, 'run-C': CC, 'run-messages': M };
