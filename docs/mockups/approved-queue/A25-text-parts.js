/* Text-case parts: strings, mini rich-text parser (mock of the pure parser proposed for packages/shared), pane renderers */
Object.assign(T.en, {
  caseTitle: 'Power failure recovery', caseof: 'Case 4 of 10', temp3: '2 OK · 1 Blocked', cUn: 'Untested 1',
  procT: 'Test procedure', procN: '(8)', expT: 'Expected result', expN: '(5 checks)', copy: 'Copy',
  ticked: n => `Ticked ${n} of 5`, curm: 'Current', notTicked: 'not ticked',
  tickNote: 'Ticks help you while testing; they are not saved.',
  kMove: 'move marker', kClick: 'or click a row', kTick: 'tick check', kRes: 'case result',
  helperTxt: '2 checks not ticked.', helperBtn: 'Add them to Actual result', helperDone: 'Added to Actual result', undo: 'Undo',
  actualT: 'Actual result: what you saw', evT: 'Evidence', evDrop: 'Drop files or paste a screenshot (Ctrl+V)', defBtn: 'Defect',
  pre: 'Unit running in Cool, 24 °C, fan Auto. Power strip with switch between unit and mains. Manual: https://docs.example.test/acu-01/power',
  proc: `1. Set the unit to Cool, 24 °C, fan High and wait until the display is steady.
2. Switch the power strip OFF.
3. Wait 30 s. Check that the display and the indoor fan are off.
4. Switch the power strip ON.
5. Do not touch the remote. Start the stopwatch.
6. Watch the display and listen for the start beep.
7. After 3 min read mode, set point and fan on the display and in the app (Phone A).
8. Repeat steps 2-7 once more.`,
  exp: `The unit restarts by itself and keeps the last settings.
- Start beep within 10 s after power returns
- Mode returns to Cool (last mode)
- Set point stays 24 °C
- Fan returns to High
- App on Phone A shows the same values within 30 s`,
  actual2: `After power returned the unit started in Auto, not Cool. Set point 24 °C kept. Fan came back on Auto, not High. Same result on the second try.
Not met:
- Mode returns to Cool (last mode)
- Fan returns to High`,
  remark2: 'Reproduced 2/2 times.',
  nMarker: 'place marker', nTicks: 'checks you can tick', nRich: 'links and lists', nHelp: 'one click', nEv: 'evidence beside result', nWide: 'two panes',
});
Object.assign(T.th, {
  caseTitle: 'กู้คืนหลังไฟดับ', caseof: 'เคส 4 จาก 10', temp3: '2 OK · 1 ถูกบล็อก', cUn: 'ยังไม่ทดสอบ 1',
  procT: 'ขั้นตอนทดสอบ', procN: '(8)', expT: 'ผลที่คาดหวัง', expN: '(5 ข้อ)', copy: 'คัดลอก',
  ticked: n => `ติ๊กแล้ว ${n} จาก 5`, curm: 'กำลังทำ', notTicked: 'ยังไม่ติ๊ก',
  tickNote: 'ติ๊กไว้ช่วยจำระหว่างทดสอบ ไม่ถูกบันทึก',
  kMove: 'เลื่อนตำแหน่ง', kClick: 'หรือกดที่แถว', kTick: 'ติ๊กข้อ', kRes: 'ผลของเคส',
  helperTxt: 'ยังไม่ติ๊ก 2 ข้อ', helperBtn: 'เพิ่มลงในผลที่เกิดขึ้นจริง', helperDone: 'เพิ่มลงในผลที่เกิดขึ้นจริงแล้ว', undo: 'ย้อนกลับ',
  actualT: 'ผลที่เกิดขึ้นจริง: สิ่งที่เห็น', evT: 'หลักฐาน', evDrop: 'วางไฟล์หรือภาพหน้าจอ (Ctrl+V)', defBtn: 'แจ้ง defect',
  pre: 'เครื่องทำงานในโหมด Cool 24 °C พัดลม Auto มีปลั๊กพ่วงที่มีสวิตช์ต่อระหว่างเครื่องกับไฟบ้าน คู่มือ: https://docs.example.test/acu-01/power',
  proc: `1. ตั้งเครื่องเป็น Cool 24 °C พัดลม High แล้วรอจนหน้าจอนิ่ง
2. ปิดสวิตช์ปลั๊กพ่วง (OFF)
3. รอ 30 วินาที ตรวจว่าหน้าจอและพัดลมคอยล์เย็นดับ
4. เปิดสวิตช์ปลั๊กพ่วง (ON)
5. ห้ามแตะรีโมต เริ่มจับเวลาด้วยนาฬิกาจับเวลา
6. ดูหน้าจอและฟังเสียงบี๊ปเริ่มทำงาน
7. เมื่อผ่านไป 3 นาที อ่านโหมด ค่าที่ตั้ง และพัดลมจากหน้าจอเครื่องและในแอป (Phone A)
8. ทำซ้ำขั้นตอนที่ 2-7 อีก 1 รอบ`,
  exp: `เครื่องเริ่มทำงานใหม่เองและคงค่าที่ตั้งไว้ล่าสุด
- มีเสียงบี๊ปเริ่มทำงานภายใน 10 วินาทีหลังไฟกลับ
- โหมดกลับเป็น Cool (โหมดล่าสุด)
- ค่าอุณหภูมิที่ตั้งยังเป็น 24 °C
- พัดลมกลับเป็น High
- แอปบน Phone A แสดงค่าเดียวกันภายใน 30 วินาที`,
  actual2: `หลังไฟกลับ เครื่องเริ่มทำงานในโหมด Auto ไม่ใช่ Cool ค่าอุณหภูมิ 24 °C คงเดิม พัดลมกลับเป็น Auto ไม่ใช่ High ลองครั้งที่สองได้ผลเหมือนกัน
ไม่ตรงตามที่คาดหวัง:
- โหมดกลับเป็น Cool (โหมดล่าสุด)
- พัดลมกลับเป็น High`,
  remark2: 'เกิดซ้ำ 2 จาก 2 ครั้ง',
  nMarker: 'ตัวบอกตำแหน่ง', nTicks: 'ติ๊กผลที่คาดหวังได้', nRich: 'ลิงก์และรายการ', nHelp: 'คลิกเดียว', nEv: 'หลักฐานอยู่ข้างผล', nWide: 'สองช่องข้างกัน',
});

/* ---- mini rich-text parser: text -> blocks (p | ol | ul); inline: links and `code` ---- */
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function inline(s) {
  return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/(https?:\/\/[^\s<]+)/g, '<a>$1</a>');
}
function parseRich(text) {
  const out = [];
  for (const line of text.split('\n')) {
    let m, last = out[out.length - 1];
    if ((m = line.match(/^(\d+)[.)]\s+(.*)$/))) {
      if (!last || last.type !== 'ol') out.push((last = { type: 'ol', items: [] }));
      last.items.push({ n: +m[1], text: m[2] });
    } else if ((m = line.match(/^-\s+(.*)$/))) {
      if (!last || last.type !== 'ul') out.push((last = { type: 'ul', items: [] }));
      last.items.push({ text: m[1] });
    } else if (last && (last.type === 'ol' || last.type === 'ul') && line.trim()) last.items[last.items.length - 1].text += ' ' + line.trim();
    else if (line.trim()) out.push({ type: 'p', text: line });
  }
  return out;
}
const richInline = s => `<span class="rt">${inline(s)}</span>`;

/* procedure pane rows: rows before `cur` are done (reading aid only) */
const procRows = (cur, withHead) => parseRich(t('proc')).find(b => b.type === 'ol').items.map(it => {
  const cls = it.n < cur ? 'pdone' : it.n === cur ? 'pcur' : '';
  const num = it.n < cur ? I.ok : it.n;
  return `<div class="prow ${cls}"><span class="pn">${num}</span><div class="t rt">${inline(it.text)}${it.n === cur ? `<span class="curtag">${t('curm')}</span>` : ''}</div></div>`;
}).join('');
/* expected pane body: lead paragraph + checklist; `ticked` = indexes (0-based) */
const expBody = (ticked, showMiss) => {
  const bl = parseRich(t('exp'));
  const lead = bl.find(b => b.type === 'p'), ul = bl.find(b => b.type === 'ul');
  return `<div class="pbody"><p class="lead rt">${inline(lead.text)}</p>` + ul.items.map((it, i) => {
    const on = ticked.includes(i), miss = showMiss && !on;
    return `<div class="crow ${on ? 'on' : ''} ${miss ? 'miss' : ''}"><span class="cbx">${I.ok}</span><span class="tx rt">${inline(it.text)}</span>${miss ? `<span class="nt">${t('notTicked')}</span>` : ''}</div>`;
  }).join('') + `<div class="tnote">${I.info}<span>${t('tickNote')}</span></div></div>`;
};
const TICKED = state === 1 ? [0] : [0, 2, 4];
const CUR = state === 1 ? 5 : 8;
const procHead = () => `<div class="paneh"><h3>${t('procT')}<span class="cnt">${t('procN')}</span></h3><span class="gbtn">${I.copy}${t('copy')}</span></div>`;
const expHead = () => `<div class="paneh"><h3>${t('expT')}<span class="cnt">${t('expN')}</span></h3><span class="tick-s">${I.ok}${t('ticked')(TICKED.length)}</span></div>`;
const kbdLine = full => `<div class="tfoot"><span>${kbd(I.up)}${kbd(I.down)}&nbsp;${t('kMove')} <span style="color:#98a2b3">· ${t('kClick')}</span></span><span>${kbd('Space')}&nbsp;${t('kTick')}</span>${full ? `<span>${['O', 'C', 'N', 'B', 'T', 'A'].map(kbd).join('')}&nbsp;${t('kRes')}</span>` : ''}</div>`;
const pinTag = label => `<span class="newpin">${newb(label)}</span>`;

/* result extras */
const helper = () => state === 2 ? `<div class="helper used">${I.ok}<span>${t('helperTxt')}</span><span class="hb">${I.ok}${t('helperDone')}</span></div>` : '';
const actualText = () => state === 2 ? t('actual2') : t('actualPh');
const actualBox = () => `<div class="flabel">${t('actualT')}</div><div class="ta big ${state === 2 ? 'filled' : ''}">${actualText()}</div>`;
const remarkBox = () => `<div class="flabel">${t('remark')}</div><div class="ta big ${state === 2 ? 'filled' : ''}" style="min-height:${state === 2 ? 116 : 116}px">${state === 2 ? t('remark2') : t('remarkPh')}</div>`;
const videoIc = svg('<path d="m22 8-6 4 6 4z"/><rect x="2" y="6" width="14" height="12" rx="2"/>');
const evidence = pin => `${evidenceInner(pin)}`;
const evidenceInner = pin => `<div class="evhead"><div class="flabel">${t('evT')} (${state === 2 ? 1 : 0})</div><span class="btn" style="height:32px">${I.plus}${t('defBtn')}</span></div>
  <div class="evbox">${pin || ''}${state === 2 ? `<span class="fchip">${videoIc}power-recovery.mp4 <small>· 18 MB</small><span class="x">${I.ng}</span></span>` : ''}<span class="drop">${t('evDrop')}</span></div>`;
const NGSEL = state === 2 ? 'sel ng' : '';
const timerTxt = state === 1 ? '4:12' : '9:35';
