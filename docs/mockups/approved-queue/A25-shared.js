/* Shared strings, icons and steps-block pieces for Run normal v5 and full screen v7.
   Thai: existing labels use the app's words (apps/web/src/lib/i18n/th); new labels reuse A3. */
const T = {
  en: {
    // shell
    search: 'Search test cases (title, code, text)…', overview: 'Overview', dashboard: 'Dashboard', reports: 'Reports',
    testing: 'Testing', mywork: 'My work', plans: 'Test plans', runs: 'Test runs', explo: 'Exploratory', defects: 'Defects',
    planning: 'Planning', releases: 'Releases',
    inprog: 'In progress', testid: 'Test ID',
    runsub: 'Suite Unit operation test · Tester Demo Tester · Build 1.0.0(2.0.0) · Due Dec 16, 2026',
    pause: 'Pause all timers', logtime: 'Log time', report: 'Test run report', more: 'More', editrun: 'Edit test run',
    sOk: 'OK', sCond: 'OK w/ cond.', sNg: 'NG', sBl: 'Blocked', sUn: 'Untested',
    executed: 'Executed', passrate: 'Pass rate', remaining: 'Remaining estimate', of1h: 'of 1h 45m', judgement: 'Judgement',
    pending: 'Pending', suggested: 'Suggested: NOT PASS', env: 'Environment', envvals: '2 values',
    timerun: 'Time of this run', notime: 'No time recorded yet', defrun: 'Defects of this run', none: 'None',
    filter: 'Filter by id, code or title', fRes: 'Result: All', fAny: 'Anyone', fPri: 'Priority: All', fTag: 'Any tag', fSec: 'All sections',
    temp3: '1 OK · 1 Blocked · 1 untested',
    // case panel
    full: 'Full screen', saved: 'Saved result', untested: 'Untested',
    assignee: 'Assignee', writer: 'Written by', estimate: 'Estimate', last: 'Last executed', tags: 'Tags',
    precondition: 'Precondition', pre: 'Unit installed, remote paired, room at 25 °C',
    refs: 'Reference pictures (1)', refshint: 'Click to enlarge',
    steps: 'Steps (3)', legend: 'Step result:', action: 'Action', expected: 'Expected', expectedc: 'Expected:', result: 'Result',
    a1: 'Prepare the unit', e1: 'Unit in standby, display off',
    a2: 'Set Auto mode and press ▲ once (0.5 °C step)', e2: 'Set temperature rises by 0.5 °C within 1 s',
    a3: 'Observe the indoor unit and the app', e3: 'The display and the app show the same value',
    current: 'Current', change: 'Change', prog1: 'Judged 1 of 3 steps', prog2: 'Judged 2 of 3 steps',
    pics: 'Pictures:', small: 'Small', large: 'Large', bulk: 'Mark all OK',
    seehint: 'Screen you should see', compare: 'Compare with my screenshot', zoom: 'Enlarge',
    evidence: 'Attach picture or video', evlink: 'saved with this step',
    noteq: 'How is it different from expected?', reqn: 'Required for NG · Blocked note is optional',
    notetext: 'Set point went up by 1.0 °C, not 0.5 °C', defect: 'Defect', enter: 'save and go to next step',
    evstep: 'Pictures and videos are saved with', stepl: 'Step 2',
    k1: 'OK / NG / Blocked', k2: 'move step', k3: 'compare', k5: 'mark all OK',
    tab1: 'Result', tab2: 'History (1)', tab3: 'Defects (0)', tab4: 'Other runs (1)',
    suggT: 'All steps executed — suggested result', apply: 'Apply', suggWhen: 'shows here when all 3 steps are judged',
    keys: 'Keys:', savenext: 'save & next',
    actual: 'Actual result', actualPh: 'What happened? (required for NG)',
    ahint1: 'Notes of NG and Blocked steps are copied into the defect automatically, e.g.',
    ahint2: 'When a step has a note, Actual result is filled in with it. You can edit it.',
    propfill: 'Filled in from the step notes',
    remark: 'Remark', remarkPh: 'Optional — e.g. reproduced 3/3 times',
    save: 'Save', saveNext: 'Save & next', evdrop: 'Evidence: drop files or paste a screenshot (Ctrl+V)',
    // full screen
    prev: 'Previous', next: 'Next', caseof: 'Case 7 of 10', exitfull: 'Exit full screen', execd: '9 / 10 executed',
    filtercases: 'Filter cases', cAll: 'All 10', cUn: 'Untested 1', cNok: 'Not OK 2',
    proposal: 'Proposal', a3chip: 'Steps block A3 (approved)',
  },
  th: {
    search: 'ค้นหาเทสต์เคส (ชื่อ รหัส ข้อความ)…', overview: 'ภาพรวม', dashboard: 'แดชบอร์ด', reports: 'รายงาน',
    testing: 'งานทดสอบ', mywork: 'งานของฉัน', plans: 'แผนการทดสอบ', runs: 'รอบการทดสอบ', explo: 'การทดสอบเชิงสำรวจ', defects: 'ข้อบกพร่อง',
    planning: 'วางแผน', releases: 'รุ่นที่ปล่อย',
    inprog: 'กำลังดำเนินการ', testid: 'Test ID',
    runsub: 'ชุดทดสอบ Unit operation test · Tester Demo Tester · Build 1.0.0(2.0.0) · กำหนดส่ง 16 ธ.ค. 2026',
    pause: 'หยุดจับเวลาทั้งหมด', logtime: 'บันทึกเวลา', report: 'รายงานรอบการทดสอบ', more: 'เพิ่มเติม', editrun: 'แก้ไขรอบทดสอบ',
    sBl: 'ถูกบล็อก', sUn: 'ยังไม่ทดสอบ',
    executed: 'ทดสอบแล้ว', passrate: 'อัตราผ่าน', remaining: 'เวลาที่เหลือโดยประมาณ', of1h: 'จาก 1h 45m', judgement: 'ผลตัดสิน',
    pending: 'รอดำเนินการ', suggested: 'แนะนำ: NOT PASS', env: 'สภาพแวดล้อม', envvals: '2 ค่า',
    timerun: 'เวลาของรอบทดสอบนี้', notime: 'ยังไม่มีเวลาที่บันทึก', defrun: 'Defect ของรอบทดสอบนี้', none: 'ไม่มี',
    filter: 'กรองตาม id รหัส หรือชื่อ', fRes: 'ผล: ทั้งหมด', fAny: 'ใครก็ได้', fPri: 'ความสำคัญ: ทั้งหมด', fTag: 'ทุกแท็ก', fSec: 'ทุกหมวด',
    temp3: '1 OK · 1 ถูกบล็อก · ยังไม่ทดสอบ 1',
    full: 'เต็มจอ', saved: 'ผลที่บันทึกไว้', untested: 'ยังไม่ทดสอบ',
    assignee: 'ผู้รับผิดชอบ', writer: 'ผู้เขียนเคส', estimate: 'เวลาโดยประมาณ', last: 'ทดสอบล่าสุด', tags: 'แท็ก',
    precondition: 'เงื่อนไขก่อนทดสอบ', refs: 'รูปอ้างอิง (1)', refshint: 'กดเพื่อขยาย',
    steps: 'ขั้นตอน (3)', legend: 'ผลรายขั้นตอน:', action: 'การกระทำ', expected: 'ผลที่คาดหวัง', expectedc: 'ผลที่คาดหวัง:', result: 'ผล',
    current: 'ขั้นตอนปัจจุบัน', change: 'เปลี่ยน', prog1: 'ตัดสินแล้ว 1 จาก 3 ขั้นตอน', prog2: 'ตัดสินแล้ว 2 จาก 3 ขั้นตอน',
    pics: 'รูป:', small: 'เล็ก', large: 'ใหญ่', bulk: 'ทุกขั้นตอน OK',
    seehint: 'หน้าจอที่ควรเห็น', compare: 'เทียบกับภาพของฉัน', zoom: 'ขยายภาพ',
    evidence: 'แนบภาพหรือวิดีโอ', evlink: 'ผูกกับขั้นตอนนี้',
    noteq: 'ต่างจากที่คาดอย่างไร', reqn: 'ต้องใส่เมื่อ NG · Blocked ใส่หรือไม่ก็ได้',
    notetext: 'อุณหภูมิตั้งขึ้น 1.0 °C ไม่ใช่ 0.5 °C', defect: 'แจ้ง defect', enter: 'บันทึกและไปขั้นตอนถัดไป',
    evstep: 'ภาพและวิดีโอจะผูกกับ', stepl: 'ขั้นตอนที่ 2',
    k1: 'OK / NG / Blocked', k2: 'เลื่อนขั้นตอน', k3: 'เทียบภาพ', k5: 'ทุกขั้นตอน OK',
    tab1: 'ผลการทดสอบ', tab2: 'ประวัติ (1)', tab3: 'defect (0)', tab4: 'รอบทดสอบอื่น (1)',
    suggT: 'ทดสอบครบทุกขั้นตอนแล้ว — ผลที่แนะนำ', apply: 'นำไปใช้', suggWhen: 'แสดงที่นี่เมื่อตัดสินครบทั้ง 3 ขั้นตอน',
    keys: 'ปุ่มลัด:', savenext: 'บันทึกและถัดไป',
    actual: 'ผลที่เกิดขึ้นจริง', actualPh: 'เกิดอะไรขึ้น (จำเป็นสำหรับ NG)',
    ahint1: 'หมายเหตุของขั้นตอนที่ NG และ Blocked ถูกคัดลอกไปที่ defect ให้อัตโนมัติ เช่น',
    ahint2: 'เมื่อขั้นตอนมีหมายเหตุ ช่องผลที่เกิดขึ้นจริงจะถูกเติมให้ แก้ไขได้',
    propfill: 'เติมจากหมายเหตุของขั้นตอน',
    remark: 'หมายเหตุ', remarkPh: 'ไม่บังคับ — เช่น เกิดซ้ำ 3 จาก 3 ครั้ง',
    save: 'บันทึก', saveNext: 'บันทึกและถัดไป', evdrop: 'หลักฐาน: วางไฟล์หรือภาพหน้าจอ (Ctrl+V)',
    prev: 'ก่อนหน้า', next: 'ถัดไป', caseof: 'เคส 7 จาก 10', exitfull: 'ออกจากเต็มจอ', execd: 'ทดสอบแล้ว 9 / 10',
    filtercases: 'กรองเคส', cAll: 'ทั้งหมด 10', cUn: 'ยังไม่ทดสอบ 1', cNok: 'ไม่ผ่าน 2',
    proposal: 'ข้อเสนอ', a3chip: 'บล็อกขั้นตอน A3 (อนุมัติแล้ว)',
  },
};
const Q = new URLSearchParams(location.search);
const lang = Q.get('lang') === 'th' ? 'th' : 'en';
const state = Q.get('state') === '2' ? 2 : 1;
const t = k => (T[lang][k] ?? T.en[k] ?? k);
document.documentElement.lang = lang;

const svg = (d, extra = '') => `<svg class="i" viewBox="0 0 24 24"${extra}>${d}</svg>`;
const I = {
  ok: svg('<path d="M20 6 9 17l-5-5"/>'),
  ng: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
  bl: svg('<path d="M5 12h14"/>'),
  pen: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
  img: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>'),
  cols: svg('<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/>'),
  zoom: svg('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
  cam: svg('<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>'),
  bug: svg('<path d="m8 2 1.88 1.88M14.12 3.88 16 2M9 7.13v-1a3 3 0 1 1 6 0v1"/><path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6"/><path d="M12 20v-9M6.53 9C4.6 8.8 3 7.1 3 5M6 13H2M3 21c0-2.1 1.7-3.9 3.8-4M20.97 5c0 2.1-1.6 3.8-3.5 4M22 13h-4M17.2 17c2.1.1 3.8 1.9 3.8 4"/>'),
  left: svg('<path d="M19 12H5M12 19l-7-7 7-7"/>'),
  dbl: svg('<path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  up: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'),
  down: svg('<path d="M12 5v14M19 12l-7 7-7-7"/>'),
  spark: svg('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
  info: svg('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>'),
  copy: svg('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
  expand: svg('<path d="M15 3h6v6M21 3l-7 7M9 21H3v-6M3 21l7-7"/>'),
  shrink: svg('<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>'),
  chev: svg('<path d="m9 18 6-6-6-6"/>'),
  chevd: svg('<path d="m6 9 6 6 6-6"/>'),
  chevl: svg('<path d="m15 18-6-6 6-6"/>'),
  dots: svg('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  hist: svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>'),
  tag: svg('<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r=".5"/>'),
  check2: svg('<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'),
  arrowr: svg('<path d="M5 12h14M12 5l7 7-7 7"/>'),
  enter: svg('<path d="M9 10 4 15l5 5"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/>'),
};
const kbd = k => `<span class="kbd">${k}</span>`;
const newb = (label) => `<span class="newb"><span class="nw">${lang === 'th' ? 'ใหม่' : 'New'}</span>${label ? `<span>· ${label}</span>` : ''}</span>`;
const prop = () => `<span class="prop">${t('proposal')}</span>`;

// step state per mockup state: ok | ng | cur | todo
const S = state === 1 ? ['ok', 'cur', 'todo'] : ['ok', 'ng', 'cur'];
// picture size of the step-2 reference picture: Large only while step 2 is the current step
const large = S[1] === 'cur';

const segBtns = mode => {
  const k = n => (mode === 'live' ? kbd(n) : '');
  return `<div class="seg ${mode}"><button class="ok">${I.ok}OK${k(1)}</button><button class="ng">${I.ng}NG${k(2)}</button><button class="bl">${I.bl}Blocked${k(3)}</button></div>`;
};
const judged = r => `<span class="rchip ${r}">${I[r]}${r.toUpperCase()}</span><span class="change">${I.pen}${t('change')}</span>`;
const resCell = st => (st === 'ok' || st === 'ng' ? judged(st) : segBtns(st === 'cur' ? 'live' : 'light'));
const numIn = (st, n) => (st === 'ok' ? I.ok : st === 'ng' ? I.ng : n);
const curTag = st => (st === 'cur' ? `<span class="curtag">${t('current')}</span>` : '');
const segsHtml = () => `<div class="segs">${S.map(s => `<i class="${s === 'todo' ? '' : s}"></i>`).join('')}</div><span>${t(state === 1 ? 'prog1' : 'prog2')}</span>`;
const psizeHtml = () => `<div class="psize"><span>${t('pics')}</span><span class="tg"><span class="${large ? '' : 'on'}">${t('small')}</span><span class="${large ? 'on' : ''}">${t('large')}</span></span></div>`;
const bulkHtml = () => `<span class="bulk">${I.dbl}${t('bulk')}${kbd('Shift')}${kbd('1')}</span>`;
const legendHtml = () => `<div class="legend"><span>${t('legend')}</span><span style="color:var(--fg)">${I.ok.replace('class="i"', 'class="i" style="color:var(--ok)"')}OK</span><span style="color:var(--fg)">${I.ng.replace('class="i"', 'class="i" style="color:var(--ng)"')}NG</span><span style="color:var(--fg)">${I.bl.replace('class="i"', 'class="i" style="color:var(--bl)"')}Blocked</span></div>`;
const attachHtml = () => `<span class="attach">${I.cam}${t('evidence')}<span class="hint">· ${t('evlink')}</span></span>`;
const keyFoot = () => `<div class="sf"><div class="k">
  <span>${kbd(1)}${kbd(2)}${kbd(3)}&nbsp;${t('k1')}</span>
  <span>${kbd(I.up)}${kbd(I.down)}&nbsp;${t('k2')}</span>
  <span>${kbd('V')}&nbsp;${t('k3')}</span>
  <span>${kbd('Shift')}${kbd('1')}&nbsp;${t('k5')}</span></div></div>`;
const suggHtml = () => `<div class="sugg">${I.spark}<span>${t('suggT')}</span><span class="apply">${t('apply')}</span><span class="when">${t('suggWhen')}</span></div>`;
// small thumbnail with compare + enlarge bar (non-current step that has a picture)
const tbox = () => `<div class="tbox"><div class="thumb t64"><div class="phone"></div></div><div class="tbar"><span class="c">${I.cols}</span><span>${I.zoom}</span></div></div>`;
const noteLabel = () => `<div class="nl">${t('noteq')} <span class="req">*</span><span class="hint">${t('reqn')}</span></div>`;
const noteInput = () => `<div class="in"><span>${t('notetext')}</span><span class="caret"></span></div>`;
const noteBtns = () => `<div class="btns"><span class="btn">${I.cam}${t('evidence')}</span><span class="btn">${I.plus}${t('defect')}</span></div>`;
const noteFoot = () => `<div class="foot">${kbd('Enter')}${t('enter')}<span class="sep">|</span>${I.cam.replace('class="i"', 'class="i" style="width:13px;height:13px"')}${t('evstep')}<span class="stepl">${t('stepl')}</span></div>`;

// case-level actual result: hint (existing: copied to defect) + proposal (pre-fill)
const stepNote = () => `<span class="pre">Step 2 (NG):</span> ${t('notetext')}`;
const actualBlock = () => `
  <div class="flabel">${t('actual')}${state === 2 ? `<span class="prop">${t('proposal')}</span><span style="font-weight:500;font-size:12px;color:#6b21a8">${t('propfill')}</span>` : ''}</div>
  <div class="ta ${state === 2 ? 'filled' : ''}">${state === 2 ? stepNote() : t('actualPh')}</div>
  <div class="ahint">${I.info}<span>${t('ahint1')} <code>Step 2 (NG): …</code></span></div>
  <div class="ahint" style="color:#6b21a8">${prop()}<span>${t('ahint2')}</span></div>`;
const remarkBlock = () => `<div class="flabel">${t('remark')}</div><div class="ta" style="min-height:${state === 2 ? 78 : 78}px">${t('remarkPh')}</div>`;

const PHONE = `<div class="notch"></div><div class="room">Living room</div><div class="temp">25.5°</div><div class="sub">Room 27 °C · Auto</div>
<div class="modes"><span>Cool</span><span>Heat</span><span>Dry</span><span>Fan</span><span class="on">Auto</span></div>
<div class="pm"><span>−</span><span>+</span></div><div class="pw">Power</div>`;
function finish() {
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('.phone').forEach(p => (p.innerHTML = PHONE));
}
