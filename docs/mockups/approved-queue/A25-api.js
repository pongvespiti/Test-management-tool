/* API case: strings, rich-text pieces and step builders (loaded after shared.js) */
Object.assign(T.en, {
  runsub: 'Suite API tests · Tester Demo Tester · Build 1.0.0(2.0.0) · Due Dec 16, 2026',
  envvals: '3 values', of1h: 'of 30m', caseof: 'Case 3 of 5', execd: '4 / 5 executed',
  cAll: 'All 5', cUn: 'Untested 1', cNok: 'Not OK 1',
  prog3: 'Judged 3 of 3 steps',
  reqBody: 'Request body · JSON', expResp: 'Expected response · JSON', expect: 'Expect', copy: 'Copy',
  actualResp: 'Actual response', actualRespPh: 'Paste the status line and body',
  statchip: 'Status: expected {e} · got {g}', diffchip: 'Body differs from expected', cmpnote: 'compared in your browser',
  vars: "Variables from this run's environment", unsetv: 'not set in this run', byhand: 'fill in by hand',
  matchhint: 'Matched by Environment label (Base URL → base_url)',
  httphint: 'HTTP step: first line is METHOD + path',
  pendhint: 'Request and expected response show when this step is current',
  ctrlenter: 'save and go to next step', pending: 'Pending',
  apre: 'ACU-01 online. Test account demo.tester exists. API docs: https://docs.example.test/api/v1',
  ctitle: 'Set target temperature via REST',
  keepTok: 'Keep the token for the next steps.',
  blkNote: 'Skipped: setpoint not applied', blkLbl: 'Note',
  remarkTxt: 'Same with 25.0 → 200; only .5 rejected.',
  suggR: 'All steps executed — suggested result', suggWhen2: 'from the 3 step results',
});
Object.assign(T.th, {
  runsub: 'ชุดทดสอบ API tests · Tester Demo Tester · Build 1.0.0(2.0.0) · กำหนดส่ง 16 ธ.ค. 2026',
  envvals: '3 ค่า', of1h: 'จาก 30m', caseof: 'เคส 3 จาก 5', execd: 'ทดสอบแล้ว 4 / 5',
  cAll: 'ทั้งหมด 5', cUn: 'ยังไม่ทดสอบ 1', cNok: 'ไม่ผ่าน 1',
  prog3: 'ตัดสินแล้ว 3 จาก 3 ขั้นตอน',
  reqBody: 'เนื้อหาคำขอ · JSON', expResp: 'ผลตอบกลับที่คาดหวัง · JSON', expect: 'คาดหวัง', copy: 'คัดลอก',
  actualResp: 'ผลตอบกลับจริง', actualRespPh: 'วางบรรทัดสถานะและเนื้อหาที่ได้',
  statchip: 'สถานะ: คาดหวัง {e} · ได้ {g}', diffchip: 'เนื้อหาต่างจากที่คาดหวัง', cmpnote: 'เทียบในเบราว์เซอร์ของคุณ',
  vars: 'ตัวแปรจากสภาพแวดล้อมของรอบนี้', unsetv: 'ยังไม่ได้ตั้งค่าในรอบนี้', byhand: 'กรอกเอง',
  matchhint: 'จับคู่ตามชื่อรายการในสภาพแวดล้อม (Base URL → base_url)',
  httphint: 'ขั้นตอน HTTP: บรรทัดแรกเป็น METHOD + path',
  pendhint: 'คำขอและผลตอบกลับที่คาดหวังจะแสดงเมื่อถึงขั้นตอนนี้',
  ctrlenter: 'บันทึกและไปขั้นตอนถัดไป', pending: 'รอดำเนินการ',
  apre: 'ACU-01 ออนไลน์อยู่ มีบัญชีทดสอบ demo.tester เอกสาร API: https://docs.example.test/api/v1',
  ctitle: 'ตั้งอุณหภูมิเป้าหมายผ่าน REST',
  keepTok: 'เก็บ token ไว้ใช้ในขั้นตอนถัดไป',
  blkNote: 'ข้ามไป: ยังไม่ได้ตั้งค่าเป้าหมาย', blkLbl: 'หมายเหตุ',
  remarkTxt: 'ใช้ 25.0 ได้ 200 มีแค่ .5 ที่ถูกปฏิเสธ',
  suggR: 'ทดสอบครบทุกขั้นตอนแล้ว — ผลที่แนะนำ', suggWhen2: 'จากผลของ 3 ขั้นตอน',
});

/* steps: API cases follow state 1 (OK, current, pending) / state 2 (OK, NG, Blocked) */
const S2 = state === 1 ? ['ok', 'cur', 'todo'] : ['ok', 'ng', 'bl'];

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const ENV = [{ label: 'Base URL', value: 'https://acu-demo.local' }, { label: 'Unit', value: 'ACU-01' }, { label: 'FW version', value: '1.0.0-rc2' }];
const envKey = l => l.toLowerCase().replace(/\s+/g, '_');
const envVal = n => (ENV.find(e => envKey(e.label) === n) || {}).value;
const varHtml = n => { const v = envVal(n); return v ? `<span class="var" title="${v}">{{${n}}}</span>` : `<span class="var unset" title="${t('unsetv')}">{{${n}}}</span>`; };
const withVars = s => esc(s).replace(/\{\{(\w+)\}\}/g, (m, n) => varHtml(n));
const linkify = s => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<span class="link">$1</span>');

/* ---- parser (the part that would live in packages/shared) ---- */
const RAW = [
  { a: 'POST {{base_url}}/api/v1/auth/login\n```json\n{"username":"demo.tester","password":"••••••"}\n```', e: '200\n```json\n{"token":"<jwt>","expiresIn":3600}\n```\n' + t('keepTok') },
  { a: 'PUT {{base_url}}/api/v1/units/ACU-01/setpoint\nAuthorization: Bearer {{token}}\n```json\n{"value":25.5}\n```', e: '200\n```json\n{"unit":"ACU-01","setpoint":25.5,"applied":true}\n```' },
  { a: 'GET {{base_url}}/api/v1/units/ACU-01/setpoint\nAuthorization: Bearer {{token}}', e: '200\n```json\n{"unit":"ACU-01","setpoint":25.5}\n```' },
];
const FENCE = /```(\w*)\n([\s\S]*?)```/;
function parseStep(r) {
  const first = r.a.split('\n')[0].match(/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(\S+)$/);
  if (!first) return null;
  const fm = r.a.match(FENCE);
  const headers = r.a.replace(FENCE, '').split('\n').slice(1).map(l => l.match(/^([A-Za-z-]+):\s*(.+)$/)).filter(Boolean).map(m => [m[1], m[2]]);
  const eFirst = r.e.split('\n')[0].match(/^(\d{3})\b/);
  const ef = r.e.match(FENCE);
  const note = r.e.replace(FENCE, '').split('\n').slice(1).join(' ').trim();
  return { method: first[1], path: first[2], headers, body: fm ? fm[2].trim() : '', status: eFirst ? eFirst[1] : '', ebody: ef ? ef[2].trim() : '', note };
}
const ST = RAW.map(parseStep);

/* ---- pieces ---- */
const pretty = s => { try { return JSON.stringify(JSON.parse(s), null, 2); } catch (e) { return s; } };
const hlJson = s => esc(s).replace(/("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|-?\b\d+(?:\.\d+)?\b/g, (m, str, col, lit) =>
  str ? (col ? `<span class="jk">${str}</span>${col}` : `<span class="js">${str}</span>`) : lit ? `<span class="jb">${m}</span>` : `<span class="jn">${m}</span>`);
const codeBlock = (labelKey, text) => `<div class="code"><div class="ch"><span>${t(labelKey)}</span><span class="cpb">${I.copy}${t('copy')}</span></div><pre>${hlJson(pretty(text))}</pre></div>`;
const mchip = m => `<span class="mt ${m.toLowerCase()}">${m}</span>`;
const epHtml = p => { const i = p.lastIndexOf('/'); return `<span class="ep"><span class="eph">${withVars(p.slice(0, i))}</span><span class="ept">${esc(p.slice(i))}</span></span>`; };
const cpIco = () => `<span class="cpi" title="Copy">${I.copy}</span>`;
const hdrLines = s => s.headers.map(([k, v]) => `<div class="hr"><span class="hk">${k}:</span><span>${withVars(v)}</span></div>`).join('');
const expChip = s => `<span class="expchip"><span class="w">${t('expect')}</span>${s.status}</span>`;
const headLine = (s, status) => `<div class="hl">${mchip(s.method)}${epHtml(s.path)}${cpIco()}${status ? `<span class="stchip">${s.status}</span>` : ''}</div>`;
const reqCell = s => `${headLine(s, false)}${hdrLines(s)}${s.body ? `<div class="blk" style="margin-top:10px">${codeBlock('reqBody', s.body)}</div>` : ''}`;
const expCell = s => `<div class="blk"><div>${expChip(s)}</div>${s.ebody ? codeBlock('expResp', s.ebody) : ''}${s.note ? `<div class="mut">${s.note}</div>` : ''}</div>`;
const rLbl = r => (r === 'bl' ? 'Blocked' : r.toUpperCase());
const judgedA = r => `<span class="rchip ${r}">${I[r]}${rLbl(r)}</span><span class="change">${I.pen}${t('change')}</span>`;
function segA(mode, labels) {
  const k = n => (mode === 'live' ? kbd(n) : '');
  const L = x => (labels ? x : '');
  return `<div class="seg ${mode} ${labels ? '' : 'ico'}"><button class="ok">${I.ok}${L('OK')}${k(1)}</button><button class="ng">${I.ng}${L('NG')}${k(2)}</button><button class="bl">${I.bl}${L('Blocked')}${k(3)}</button></div>`;
}
const segsA = () => `<div class="segs">${S2.map(s => `<i class="${s === 'todo' ? '' : s}"></i>`).join('')}</div><span>${t(state === 1 ? 'prog1' : 'prog3')}</span>`;
const bracesIc = svg('<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1"/>');
const keyFootA = () => `<div class="sf"><div class="k">
  <span>${kbd(1)}${kbd(2)}${kbd(3)}&nbsp;${t('k1')}</span><span>${kbd(I.up)}${kbd(I.down)}&nbsp;${t('k2')}</span>
  <span>${kbd('Shift')}${kbd('1')}&nbsp;${t('k5')}</span></div></div>`;
const suggA = () => state === 2
  ? `<div class="sugg on">${I.spark}<span>${t('suggR')}</span><span class="rchip ng">${I.ng}NG</span><span class="apply">${t('apply')}</span><span class="when">${t('suggWhen2')}</span></div>`
  : suggHtml();

/* variables strip */
const varStrip = () => `<div class="varstrip"><span class="newpin">${newb(lang === 'th' ? 'ตัวแปรจากสภาพแวดล้อม' : 'variables from environment')}</span>
  <span class="vl">${bracesIc}${t('vars')}</span>
  <span class="vchip"><span class="nm">{{base_url}}</span> = ${envVal('base_url')}</span>
  <span class="vchip unset"><span class="nm">{{token}}</span><span class="am">${t('unsetv')} · ${t('byhand')}</span></span>
  <span class="mh">${t('matchhint')}</span></div>`;

/* actual response (NG) + computed chips */
const ACTUAL = 'HTTP/1.1 400 Bad Request\n{"error":"VALIDATION","message":"setpoint must be a whole number"}';
function compare(s, actual) {
  const got = (actual.match(/\b(\d{3})\b/) || [])[1];
  const out = [];
  if (got && s.status && got !== s.status) out.push(['stat', t('statchip').replace('{e}', `<b>${s.status}</b>`).replace('{g}', `<b>${got}</b>`)]);
  try {
    const body = JSON.parse(actual.split('\n').slice(1).join('\n'));
    if (JSON.stringify(body) !== JSON.stringify(JSON.parse(s.ebody))) out.push(['diff', t('diffchip')]);
  } catch (e) { /* not JSON: no body chip */ }
  return out;
}
const ngPanel = () => {
  const chips = compare(ST[1], ACTUAL).map(([k, h]) => `<span class="cchip ${k === 'diff' ? 'amb' : ''}">${k === 'stat' ? I.ng : I.bl}${h}</span>`).join('');
  return `<div class="apn"><div class="nl">${t('actualResp')} <span class="req">*</span><span class="hint">${t('reqn')}</span></div>
  <div class="mta">${esc(ACTUAL)}<span class="caret"></span></div>
  <div class="cmpchips">${chips}<span class="mut" style="font-size:12px">${t('cmpnote')}</span></div>
  ${noteBtns()}
  <div class="foot">${kbd('Ctrl')}${kbd('Enter')}${t('ctrlenter')}<span class="sep">|</span>${I.cam.replace('class="i"', 'class="i" style="width:13px;height:13px"')}${t('evstep')}<span class="stepl">${t('stepl')}</span>${prop()}</div></div>`;
};

/* case result area */
const actualA = () => `<div class="flabel">${t('actual')}${state === 2 ? `<span class="prop">${t('proposal')}</span><span style="font-weight:500;font-size:12px;color:#6b21a8">${t('propfill')}</span>` : ''}</div>
  <div class="ta ${state === 2 ? 'filled' : ''}">${state === 2
    ? `<span class="pre">Step 2 (NG):</span> HTTP/1.1 400 … setpoint must be a whole number<br><span class="pre" style="color:#c2410c">Step 3 (Blocked):</span> ${t('blkNote')}`
    : t('actualPh')}</div>
  <div class="ahint">${I.info}<span>${t('ahint1')} <code>Step 2 (NG): …</code></span></div>
  <div class="ahint" style="color:#6b21a8">${prop()}<span>${t('ahint2')}</span></div>`;
const remarkA = () => `<div class="flabel">${t('remark')}</div><div class="ta ${state === 2 ? 'filled' : ''}" style="min-height:78px">${state === 2 ? t('remarkTxt') : t('remarkPh')}</div>`;

/* case list (API suite) */
const API_LIST = lang === 'th'
  ? [['Auth', 'OK', [['API-010', 'เข้าสู่ระบบด้วยรหัสผ่านผิด', 'ok', '#3b82f6']]], ['Unit', 'OK', [['API-011', 'อ่านสถานะเครื่อง', 'ok', '#3b82f6']]],
     ['Setpoint', t('untested'), [['API-012', 'ตั้งอุณหภูมิเป้าหมายผ่าน REST', 'un', '#ea580c', 1]]], ['Mode', 'OK', [['API-013', 'ตั้งโหมดผ่าน REST', 'ok', '#3b82f6']]], ['Limits', 'Blocked', [['API-014', 'จำกัดอัตราการเรียก', 'bl', '#ea580c']]]]
  : [['Auth', '1 OK', [['API-010', 'Login with wrong password', 'ok', '#3b82f6']]], ['Unit', '1 OK', [['API-011', 'Read unit status', 'ok', '#3b82f6']]],
     ['Setpoint', '1 untested', [['API-012', 'Set target temperature via REST', 'un', '#ea580c', 1]]], ['Mode', '1 OK', [['API-013', 'Set mode via REST', 'ok', '#3b82f6']]], ['Limits', '1 Blocked', [['API-014', 'Rate limit', 'bl', '#ea580c']]]];
