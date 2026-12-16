document.getElementById('wtop').innerHTML = `<span class="code">RUN-2</span><span class="nm">API tests</span><span class="pill">Build 1.0.0(2.0.0)</span><span class="pill">FW 1.0.0-rc2</span>
  <div class="pg"><span class="b"><i style="width:80%"></i></span>${t('execd')}</div>
  <div class="nav"><span class="btn">${I.chevl}${t('prev')}${kbd('K')}</span>${t('caseof')}<span class="btn">${t('next')}${kbd('J')}${I.chev}</span></div>
  <span class="btn" style="margin-left:8px">${I.shrink}${t('exitfull')}${kbd('Esc')}</span>`;
const chipTxt = { ok: 'OK', bl: 'Blocked', un: t('untested') };
document.getElementById('wlist').innerHTML = `<div class="f"><span class="inp">${t('filtercases')}</span><span class="col">«</span></div>
  <div class="qf"><span class="on">${t('cAll')}</span><span>${t('cUn')}</span><span>${t('cNok')}</span></div>` +
  API_LIST.map(([g, s, rows]) => `<div class="lg">${g}</div>` + rows.map(([id, tt, r, c, sel]) => `<div class="lr ${sel ? 'sel' : ''}"><div class="a"><span class="id">${id}</span><span class="dot" style="background:${c}"></span><span class="chip ${r}">${chipTxt[r]}</span></div><div class="tt">${tt}</div></div>`).join('')).join('');

function rowF(i) {
  const s = ST[i], st = S2[i];
  const open = st === 'cur' || st === 'ng';
  const cls = st === 'todo' ? '' : st;
  let c2, c3, c4;
  if (open) {
    c2 = reqCell(s); c3 = expCell(s);
    c4 = st === 'ng' ? `<div class="res">${judgedA('ng')}</div>` : `<div class="res stack">${segA('live', true).replace('seg live', 'seg live v')}</div>`;
  } else if (st === 'todo') {
    c2 = headLine(s, false); c3 = `<div class="pend">${expChip(s)}<span class="mut">${t('pendhint')}</span></div>`; c4 = `<div class="res">${segA('light', false)}</div>`;
  } else {
    c2 = headLine(s, false) + (st === 'bl' ? `<div class="notel" style="margin-top:6px">${I.pen}<span class="mut">${t('blkLbl')}:</span> ${t('blkNote')}</div>` : '');
    c3 = `<span class="stchip">${s.status}</span>`; c4 = `<div class="res">${judgedA(st)}</div>`;
  }
  const pin = (i === 1) ? `<span class="newpin">${newb(lang === 'th' ? 'ขั้นตอน HTTP' : 'HTTP step')}</span>` : '';
  return `<div class="hgrid row pinrow ${cls}">${pin}<div class="num">${st === 'bl' ? I.bl : numIn(st, i + 1)}</div><div class="cell">${c2}</div><div class="cell">${c3}</div><div>${c4}</div></div>`
    + (st === 'ng' ? `<div class="notepanel"><div class="inner">${ngPanel()}</div></div>` : '');
}
const rows = [0, 1, 2].map(rowF).join('');

document.getElementById('wcase').innerHTML = `
  <div class="ch1"><span class="id">API-012</span><span class="badge">Normal</span><span class="dot" style="background:#ea580c;width:7px;height:7px"></span><span>High · API tests › Setpoint</span></div>
  <div class="ch2"><h2>${t('ctitle')}</h2><div class="saved">${t('saved')}<span class="badge dashed">${t('untested')}</span></div></div>
  <div class="ibox"><div>${t('assignee')}<b><span class="av dash">DT</span>Demo Tester</b></div><div>${t('writer')}<b><span class="av">DL</span>Demo Lead</b></div>
    <div>${t('estimate')}<b>6m</b></div><div>${t('last')}<b>—</b></div><div>${t('tags')}<b><span class="badge outline">api</span><span class="badge outline">setpoint</span></b></div></div>
  <div class="prestrip"><span class="newpin">${newb(lang === 'th' ? 'ลิงก์กดได้' : 'links are clickable')}</span>
    <span class="ic">${I.check2}</span><span class="label">${t('precondition')}</span><span class="txt">${linkify(t('apre'))}</span></div>
  ${varStrip()}

  <div class="card steps" style="overflow:visible;position:relative"><span class="a3chip" style="position:absolute;top:-10px;right:14px;background:#fff">${t('a3chip')}</span>
    <div class="sh"><div class="l"><h2>${t('steps')}</h2><div class="prog">${segsA()}</div></div>
      <div class="r">${bulkHtml()}<span class="vsep"></span>${legendHtml()}</div></div>
    <div class="hgrid colh"><div>#</div><div>${lang === 'th' ? 'คำขอ' : 'Request'}</div><div>${t('expected')}</div><div>${t('result')}</div></div>
    ${rows}
    ${suggA()}
    ${keyFootA()}
  </div>

  <div class="tabs"><div class="on">${t('tab1')}</div><div>${t('tab2')}</div><div>${t('tab3')}</div><div>${t('tab4')}</div></div>
  <div class="two"><div>${actualA()}</div><div>${remarkA()}</div></div>
  <div class="evid">${t('evdrop')}</div>`;

document.getElementById('wbar').innerHTML = `<span class="tm"><span><i></i><i></i></span></span><span class="el">${state === 1 ? '1:48' : '3:05'}</span>
  <div class="rbs">${[['#16a34a', 'OK', 'O'], ['#0e7490', 'OK w/ cond.', 'C'], ['#dc2626', 'NG', 'N'], ['#ea580c', 'Blocked', 'B'], ['#475467', 'N/T', 'T'], ['#475467', 'N/A', 'A']].map(([c, l, k]) => `<span class="rb ${state === 2 && l === 'NG' ? 'sel' : ''}"><i class="dot" style="background:${c}"></i>${l}${kbd(k)}</span>`).join('')}</div>
  <span class="btn icon" style="width:44px">${I.dots}</span><span class="btn ghost">${t('save')}</span><span class="btn pri">${t('saveNext')} ${I.arrowr}${kbd('Enter')}</span>`;

const N = lang === 'th' ? {
  head: 'หมายเหตุการออกแบบ (ไม่ใช่ส่วนของหน้าจอ)',
  n: [
    ['เต็มจอ: คำขอและผลที่คาดหวังอยู่ข้างกัน', ['ตาราง A3 เป็น # | คำขอ | ผลที่คาดหวัง | ผล คำขอ (method, endpoint, header, เนื้อหา) อยู่ซ้าย ผลตอบกลับที่คาดหวัง (ชิป "คาดหวัง 200" และบล็อก JSON) อยู่ขวา เทียบกันได้ในแถวเดียว', 'เพื่อให้บล็อกโค้ดกว้างพอ ปุ่มผล OK / NG / Blocked ในแถวปัจจุบันเรียงเป็นแนวตั้งในคอลัมน์แคบ (กว้าง 148 px) ปุ่มและปุ่มลัด 1 2 3 เหมือนเดิม', 'บล็อกโค้ดสูงสุด 220 px ถ้ายาวกว่านั้นเลื่อนในบล็อก ตัวเลือกขนาดรูปซ่อนเพราะไม่มีขั้นตอนไหนมีรูป']],
    ['ส่วนที่คงไว้', ['แถบบน รายการเคสซ้าย กล่องข้อมูลเคส แถบเงื่อนไขก่อนทดสอบ แท็บผลการทดสอบ ผลที่เกิดขึ้นจริง + หมายเหตุอยู่ข้างกัน ช่องวางหลักฐาน และแถบล่าง (6 ปุ่มผล, บันทึก, บันทึกและถัดไป) เหมือนเต็มจอที่อนุมัติแล้ว', 'ตัวแปรจากสภาพแวดล้อมแสดงใต้เงื่อนไขก่อนทดสอบ ตัวแปรที่ไม่มีในรอบนี้ (เช่น {{token}}) เป็นสีเหลืองอำพันว่า "กรอกเอง" ไม่ใช่ข้อผิดพลาด']],
    ['ผลตอบกลับจริงเก็บในช่องเดิม ไม่ต้องแก้ฐานข้อมูล', ['ขั้นตอนที่ NG แสดงช่อง "ผลตอบกลับจริง" แบบ monospace เก็บใน StepResultDTO.actual เดิม (สูงสุด 10,000 ตัวอักษร) ชิปสถานะและเนื้อหาคำนวณในเบราว์เซอร์', 'ข้อเสนอมีสองจุดเท่านั้น (ทั้งสองมาจาก A3): เติมผลที่เกิดขึ้นจริงจากหมายเหตุขั้นตอน และผูกภาพ/วิดีโอกับขั้นตอน', 'Ctrl+Enter บันทึกและไปขั้นตอนถัดไป เพราะในช่องหลายบรรทัด Enter คือขึ้นบรรทัดใหม่ ส่วน 1 2 3 และ O C N B T A ไม่ชนกัน']],
    ['บล็อกโค้ดสีอ่อน และไม่ทำปุ่มคัดลอกเป็น curl', ['บล็อกสีอ่อนทำให้ปุ่มผลลัพธ์ยังเป็นสีที่เด่นที่สุด สีเข้มแบบ A22 จะเด่นเกินเมื่อมี 6 บล็อก', 'คัดลอกเป็น curl ไม่ทำ: ต้องมี method, URL, header และ body แบบมีโครงสร้างจึงเชื่อถือได้ และถ้ามี token จะชวนให้คัดลอกความลับ']],
  ],
} : {
  head: 'Design notes (not part of the screen)',
  n: [
    ['Full screen: request and expected side by side', ['The A3 table becomes # | Request | Expected | Result. Request (method, endpoint, header, body) is on the left and the expected response (status chip "Expect 200" and JSON block) on the right, so they compare in one row.', 'To give the code blocks room, OK / NG / Blocked on the current step stack vertically in a narrow 148 px column. Same buttons, same keys 1 2 3.', 'Code blocks are capped at 220 px high (longer bodies scroll inside the block). The Pictures Small / Large toggle is hidden because no step has a picture.']],
    ['Kept as approved', ['Top bar, case list, case info box, precondition strip, Result tab with Actual result | Remark side by side, evidence drop zone and the bottom bar (6 result buttons, Save, Save & next) are as in the approved full screen.', 'Variables from the run environment sit under the precondition. A variable the run does not have (such as {{token}}) is amber and says "fill in by hand". It is not an error.']],
    ['The actual response goes into the existing step note: no database change', ['An NG step shows "Actual response" (monospace) stored in the existing StepResultDTO.actual (max 10,000 characters). The status and body chips are computed in the browser.', 'Only two proposals (both from A3): Actual result filled in from the step notes, and pictures and videos saved with the step.', 'Ctrl+Enter saves and goes to the next step, because Enter is a new line in a multi-line box. 1 2 3 and O C N B T A still do not clash.']],
    ['Light code blocks, and no "Copy as curl"', ['Light blocks keep the result buttons as the strongest colour; six dark A22 blocks would out-shout them.', '"Copy as curl" is dropped: it is only reliable when method, URL, headers and body are structured fields, and with a token it invites copying secrets.']],
  ],
};
document.getElementById('nh').textContent = N.head;
document.getElementById('notes').innerHTML = N.n.map(([h, li], i) => `<div class="note ${i === 2 ? 'prop-note' : ''}"><h3><span class="n">${i + 1}</span>${h}</h3><ul>${li.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('');
finish();
