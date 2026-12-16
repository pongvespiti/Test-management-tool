const chipTxt = { ok: 'OK', bl: 'Blocked', un: t('untested') };
document.getElementById('list').innerHTML = `<span class="newpin" id="listpin"></span>
  <div class="lf"><div class="inp">${t('filter')}</div>
  <div class="chips">${['fRes', 'fAny', 'fPri', 'fTag', 'fSec'].map(k => `<span class="dd">${t(k)}${I.chevd}</span>`).join('')}</div></div>` +
  API_LIST.map(([g, s, rows]) => `<div class="gh">${g}<span class="c">1</span><span class="s">${s}</span></div>` +
    rows.map(([id, tt, r, c, sel]) => `<div class="li ${sel ? 'sel' : ''}"><span class="cb"></span><span class="id">${id}</span><span class="tt">${tt}</span><span class="chip ${r}">${chipTxt[r]}</span></div>`).join('')).join('');
document.getElementById('listpin').outerHTML = `<span class="newpin">${newb(lang === 'th' ? 'รหัส ชื่อ ผล' : 'id, title, result')}</span>`;
document.getElementById('splitpin').outerHTML = `<span class="splitpin">${newb(lang === 'th' ? 'รายการ 40 / เคส 60' : 'list 40 / case 60')}</span>`;

/* ---- HTTP step rows (stacked) ---- */
function rowN(i) {
  const s = ST[i], st = S2[i];
  const collapsed = st === 'ok' || st === 'bl';
  let res, body = '', pin = '';
  if (collapsed || st === 'ng') res = `<div class="res">${judgedA(st)}</div>`;
  else if (st === 'cur') res = `<div class="res">${segA('live', true)}</div>`;
  else res = `<div class="res">${segA('light', false)}</div>`;
  if (st === 'cur' || st === 'ng') {
    body = `<div class="hbody">${hdrLines(s)}${s.body ? `<div class="blk" style="margin-top:10px">${codeBlock('reqBody', s.body)}</div>` : ''}<div class="blk" style="margin-top:10px"><div>${expChip(s)}</div>${s.ebody ? codeBlock('expResp', s.ebody) : ''}${s.note ? `<div class="mut">${s.note}</div>` : ''}</div></div>`;
    if (i === 1) pin = `<span class="newpin">${newb(lang === 'th' ? 'ขั้นตอน HTTP' : 'HTTP step')}</span>`;
  } else if (st === 'todo') body = `<div class="hbody"><div class="pend">${expChip(s)}<span class="mut">${t('pendhint')}</span></div></div>`;
  else if (st === 'bl') body = `<div class="hbody"><div class="notel">${I.pen}<span class="mut">${t('blkLbl')}:</span> ${t('blkNote')}</div></div>`;
  const row = `<div class="hrow ${st === 'todo' ? '' : st}">${pin}<div class="num">${st === "bl" ? I.bl : numIn(st, i + 1)}</div>${headLine(s, collapsed)}${res}${body}</div>`;
  return row + (st === 'ng' ? `<div class="notepanel"><div class="inner">${ngPanel()}</div></div>` : '');
}
const rows = [0, 1, 2].map(rowN).join('');

document.getElementById('panel').innerHTML = `<div class="pin">
  <div class="ph1"><span class="id">API-012</span><span class="badge">Normal</span><span class="dot" style="background:#ea580c;width:7px;height:7px"></span><span>High · API tests › Setpoint</span>
    <div class="r"><span class="fsb">${I.expand}${t('full')}${kbd('F')}</span><span class="btn icon" style="height:32px;width:32px">${I.copy}</span></div></div>
  <div class="ph2"><h2>${t('ctitle')}</h2><div class="saved">${t('saved')}<span class="badge dashed">${t('untested')}</span></div></div>

  <div class="info1"><span class="newpin">${newb(lang === 'th' ? 'บรรทัดเดียว' : 'one line')}</span>
    <span>${t('assignee')} <span class="av dash">DT</span><b>Demo Tester</b></span><span class="sp"></span>
    <span>${t('writer')} <span class="av">DL</span><b>Demo Lead</b></span><span class="sp"></span>
    <span>${t('estimate')} <b>6m</b></span><span class="sp"></span>
    <span>${t('last')} <b>—</b></span><span class="sp"></span>
    <span class="badge outline">api</span><span class="badge outline">setpoint</span></div>

  <div class="sect"><div class="label">${t('precondition')}</div>
    <div class="prebox"><span class="newpin">${newb(lang === 'th' ? 'ลิงก์กดได้' : 'links are clickable')}</span>
      <span class="txt">${linkify(t('apre'))}</span></div>
    ${varStrip()}</div>

  <div class="card steps withpin"><span class="newpin">${newb(lang === 'th' ? 'ขั้นตอน HTTP แบบซ้อน' : 'stacked HTTP steps')}</span>
    <div class="sh two">
      <div class="line"><div class="l"><h2>${t('steps')}</h2><div class="prog">${segsA()}</div></div><span class="a3chip">${t('a3chip')}</span></div>
      <div class="line">${bulkHtml()}<span class="mut" style="font-size:12px">${t('httphint')}</span></div>
    </div>
    ${rows}
    ${suggA()}
    ${keyFootA()}
  </div>

  <div class="tabs"><div class="on">${t('tab1')}</div><div>${t('tab2')}</div><div>${t('tab3')}</div><div>${t('tab4')}</div></div>
  <div class="rgroup">${[['#16a34a', 'OK'], ['#0e7490', 'OK w/ cond.'], ['#dc2626', 'NG'], ['#ea580c', 'Blocked'], ['#475467', 'N/T'], ['#475467', 'N/A']].map(([c, l]) => `<span class="${state === 2 && l === 'NG' ? 'sel' : ''}"><i class="dot" style="background:${c}"></i>${l}</span>`).join('')}</div>
  <div class="keys">${t('keys')} ${[['O', 'OK'], ['C', 'OK w/ cond.'], ['N', 'NG'], ['B', 'Blocked'], ['T', 'N/T'], ['A', 'N/A']].map(([k, l]) => `${kbd(k)} ${l}`).join(' · ')} · ${kbd('Enter')} ${t('savenext')}</div>
  <div style="margin-top:16px">${actualA()}</div>
  <div style="margin-top:14px">${remarkA()}</div>
  <div class="evid">${t('evdrop')}</div>
  </div>
  <div class="pfoot"><span class="tm"><span><i></i><i></i></span></span><span class="el">${state === 1 ? '1:48' : '3:05'}</span><span class="sp"></span>
    <span class="btn icon">${I.dots}</span><span class="btn ghost">${t('save')}</span><span class="btn pri">${t('saveNext')} ${I.arrowr}</span></div>`;

const N = lang === 'th' ? {
  head: 'หมายเหตุการออกแบบ (ไม่ใช่ส่วนของหน้าจอ)',
  n: [
    ['รู้ว่าเป็นขั้นตอน HTTP จากข้อความ ไม่ใช่จากแท็ก', ['ถ้าบรรทัดแรกของการกระทำเป็น GET / POST / PUT / PATCH / DELETE ตามด้วย path หรือ URL แถวนั้นจะแสดงเป็นขั้นตอน HTTP ขั้นตอนอื่นยังเป็นแถว A3 ปกติ', 'แท็ก api แสดงแค่ในบรรทัดข้อมูลเคส ไม่มีแบบฟอร์มหรือเทมเพลตแยก ข้อมูลยังเป็นเทมเพลตแบบแยกขั้นตอนเดิม', 'ตัวแปรเช่น {{base_url}} จับคู่กับรายการในสภาพแวดล้อมของรอบนี้ตามชื่อ (Base URL → base_url) ไม่มีค่าที่ฝังไว้ในโค้ด เอาเมาส์ชี้เพื่อดูค่า ปุ่มคัดลอกจะคัดลอก URL ที่แทนค่าแล้ว']],
    ['ทำไมแถวซ้อนในหน้าต่างปกติ และอยู่ข้างกันในเต็มจอ', ['แผงเคสกว้างราว 670 px ใส่บล็อก JSON สองบล็อกข้างกันไม่พอ จึงเรียงคำขอ แล้วผลที่คาดหวังลงมา', 'บล็อกโค้ดเป็นสีอ่อน (ไม่ใช่สีเข้มแบบ A22) เพราะมี 3 ขั้นตอน x 2 บล็อก ถ้าเป็นสีเข้มจะเด่นกว่าปุ่มผลลัพธ์ สีอ่อนทำให้ปุ่มผลเป็นสีที่เด่นที่สุด', 'ขั้นตอนที่ตัดสินแล้วยุบเหลือบรรทัดเดียว: method, endpoint, รหัสสถานะ, ผล, เปลี่ยน']],
    ['ผลตอบกลับจริงเก็บในช่องเดิม ไม่ต้องแก้ฐานข้อมูล', ['เมื่อ NG ช่องหมายเหตุของขั้นตอนเปลี่ยนเป็น "ผลตอบกลับจริง" แบบ monospace วางบรรทัดสถานะและ JSON ได้ เก็บใน StepResultDTO.actual เดิม (สูงสุด 10,000 ตัวอักษร)', 'ชิป "สถานะ: คาดหวัง 200 · ได้ 400" และ "เนื้อหาต่างจากที่คาดหวัง" คำนวณในเบราว์เซอร์ ไม่ต้องใช้ backend', 'ในช่องหลายบรรทัด Enter คือขึ้นบรรทัดใหม่ จึงใช้ Ctrl+Enter บันทึกและไปขั้นตอนถัดไป ข้อเสนอมีแค่สองจุด: เติมผลที่เกิดขึ้นจริงจากหมายเหตุขั้นตอน และผูกภาพ/วิดีโอกับขั้นตอน (ตามที่เสนอใน A3)']],
    ['ตัดสินใจไม่ทำ: คัดลอกเป็น curl', ['คัดลอกเป็น curl ใช้ได้เชื่อถือได้ต่อเมื่อ method, URL, header และ body เป็นข้อมูลแบบมีโครงสร้างทั้งหมด ตอนนี้เป็นข้อความอิสระ', 'ถ้ามี token ปุ่มนี้ยังชวนให้คัดลอกความลับไปวางในแชทหรือเทอร์มินัล จึงเว้นไว้ก่อน ปุ่มคัดลอกที่มีอยู่คัดลอกเฉพาะ URL และบล็อกโค้ดทีละบล็อก']],
  ],
} : {
  head: 'Design notes (not part of the screen)',
  n: [
    ['An HTTP step is detected from its text, not from the tag', ['If the first line of the action is GET / POST / PUT / PATCH / DELETE followed by a path or URL, the row is drawn as an HTTP step. Other steps stay normal A3 rows.', 'The tag "api" only shows in the case info line. There is no new template: the data is still the Steps template.', 'Variables such as {{base_url}} are matched to this run\'s Environment by label (Base URL → base_url). Nothing is hard-coded. Hover shows the value; the copy button copies the resolved URL.']],
    ['Why stacked here and side by side in full screen', ['The case panel is about 670 px: two JSON blocks side by side do not fit, so Request is followed by Expected.', 'Code blocks are light, not the dark A22 ones: with 3 steps x 2 blocks, dark blocks would out-shout the result buttons. Light blocks keep OK / NG / Blocked as the strongest colour.', 'Judged steps collapse to one line: method, endpoint, status code, result, Change.']],
    ['The actual response goes into the existing step note: no database change', ['On NG the step note becomes "Actual response": monospace, paste the status line and body. It is stored in the existing StepResultDTO.actual (max 10,000 characters).', 'The chips "Status: expected 200 · got 400" and "Body differs from expected" are computed in the browser.', 'In a multi-line box Enter is a new line, so Ctrl+Enter saves and goes to the next step. Proposals are only two: Actual result filled from step notes, and pictures and videos saved with the step (both from A3).']],
    ['Decided against: "Copy as curl"', ['Curl is only reliable when method, URL, headers and body are all structured fields; today they are free text.', 'With a token in the header it also invites copying secrets into chats and terminals. So each block has its own Copy, and the endpoint has a Copy that resolves variables.']],
  ],
};
document.getElementById('nh').textContent = N.head;
document.getElementById('notes').innerHTML = N.n.map(([h, li], i) => `<div class="note ${i === 2 ? 'prop-note' : ''}"><h3><span class="n">${i + 1}</span>${h}</h3><ul>${li.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('');
finish();
