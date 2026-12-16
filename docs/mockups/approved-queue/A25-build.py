import re
def cut(s, a, b, new, incl_b=False):
    i = s.index(a); j = s.index(b, i)
    if incl_b: j += len(b)
    return s[:i] + new + s[j:]

# ================= NORMAL =================
s = open('normal-v5.html').read()
s = s.replace('<title>Run normal v5</title>', '<title>Run normal text case</title>')
s = s.replace('<link rel="stylesheet" href="shared.css">', '<link rel="stylesheet" href="shared.css">\n<link rel="stylesheet" href="text-parts.css">')
s = s.replace('<script src="shared.js"></script>', '<script src="shared.js"></script>\n<script src="text-parts.js"></script>')
s = cut(s, "const L = [", "const chipTxt", """const L = [
  ['Mode', '3 OK', [['UO-002', 'Switch Cool → Heat → Dry → Fan', 'ok'], ['UO-003', 'Switch Cool → Heat → Dry → Fan, then back to Cool after the power is restored', 'ok'], ['UO-004', 'Mode change while defrosting', 'ok']]],
  ['Power', t('cUn').replace(/^\\D+/, '') ? (lang === 'th' ? 'ยังไม่ทดสอบ 1' : '1 untested') : '', [['UO-011', t('caseTitle'), 'un', 1]]],
  ['Temperature', t('temp3'), [['UO-005', 'Set 16 °C – lower limit', 'bl'], ['UO-006', 'Set 32 °C – upper limit', 'ok'], ['UO-007', '0.5 °C step in Auto mode', 'ok']]],
  ['Timer', '3 OK', [['UO-008', 'On-timer 1 h', 'ok'], ['UO-009', 'Off-timer across midnight', 'ok'], ['UO-010', 'Cancel timer after power failure', 'ok']]],
];
""")
s = s.replace('<span class="c">3</span>', '<span class="c">${rows.length}</span>')
newpanel = r"""/* ---- text case body ---- */
document.getElementById('panel').innerHTML = `<div class="pin">
  <div class="ph1"><span class="id">UO-011</span><span class="badge">Normal</span><span class="dot" style="background:#ea580c;width:7px;height:7px"></span><span>High · Unit operation test › Power</span>
    <div class="r"><span class="fsb">${I.expand}${t('full')}${kbd('F')}</span><span class="btn icon" style="height:32px;width:32px">${I.copy}</span></div></div>
  <div class="ph2"><h2>${t('caseTitle')}</h2><div class="saved">${t('saved')}<span class="badge dashed">${t('untested')}</span></div></div>

  <div class="info1"><span class="newpin">${newb(lang === 'th' ? 'บรรทัดเดียว' : 'one line')}</span>
    <span>${t('assignee')} <span class="av dash">DT</span><b>Demo Tester</b></span><span class="sp"></span>
    <span>${t('writer')} <span class="av">DL</span><b>Demo Lead</b></span><span class="sp"></span>
    <span>${t('estimate')} <b>15m</b></span><span class="sp"></span>
    <span class="badge outline">power</span><span class="badge outline">recovery</span></div>

  <div class="sect"><div class="label">${t('precondition')}</div>
    <div class="prebox"><span class="newpin">${newb(lang === 'th' ? 'ลิงก์กดได้' : 'clickable links')}</span>
      <span class="txt">${richInline(t('pre'))}</span></div></div>

  <div class="tcard" style="margin-top:16px"><div class="paneh">${pinTag(lang === 'th' ? 'ตัวบอกตำแหน่ง' : 'place marker')}${procHead().replace('<div class="paneh">', '').replace(/<\/div>$/, '')}</div>
    ${procRows(CUR)}
    ${kbdLine(false)}</div>

  <div class="tcard" style="margin-top:14px"><div class="paneh">${pinTag(lang === 'th' ? 'ติ๊กผลที่คาดหวังได้' : 'checks you can tick')}${expHead().replace('<div class="paneh">', '').replace(/<\/div>$/, '')}</div>
    ${expBody(TICKED, state === 2)}</div>

  <div class="tabs"><div class="on">${t('tab1')}</div><div>${t('tab2')}</div><div>${t('tab3')}</div><div>${t('tab4')}</div></div>
  <div class="rgroup">${[['#16a34a', 'OK', ''], ['#0e7490', 'OK w/ cond.', ''], ['#dc2626', 'NG', NGSEL], ['#ea580c', 'Blocked', ''], ['#475467', 'N/T', ''], ['#475467', 'N/A', '']].map(([c, l, sc]) => `<span class="${sc}"><i class="dot" style="background:${c}"></i>${l}</span>`).join('')}</div>
  <div class="keys">${t('keys')} ${[['O', 'OK'], ['C', 'OK w/ cond.'], ['N', 'NG'], ['B', 'Blocked'], ['T', 'N/T'], ['A', 'N/A']].map(([k, l]) => `${kbd(k)} ${l}`).join(' · ')} · ${kbd('Enter')} ${t('savenext')}</div>
  <div style="margin-top:16px;position:relative">${state === 2 ? `<span class="newpin" style="top:-4px">${newb(lang === 'th' ? 'คลิกเดียว' : 'one click')}</span>` : ''}${helper()}${actualBox()}</div>
  <div style="margin-top:14px">${remarkBox()}</div>
  <div>${evidence(`<span class="newpin">${newb(lang === 'th' ? 'หลักฐานอยู่ข้างผล' : 'evidence beside result')}</span>`)}</div>
  </div>
  <div class="pfoot"><span class="tm"><span><i></i><i></i></span></span><span class="el">${timerTxt}</span><span class="sp"></span>
    <span class="btn icon">${I.dots}</span><span class="btn ghost">${t('save')}</span><span class="btn pri">${t('saveNext')} ${I.arrowr}</span></div>`;

"""
s = cut(s, "/* ---- stacked step rows ---- */", "/* ---- design notes ---- */", newpanel)
notes = r"""/* ---- design notes ---- */
const N = lang === 'th' ? {
  head: 'หมายเหตุการออกแบบ (ไม่ใช่ส่วนของหน้าจอ)',
  n: [
    ['ทำไมวางซ้อนกัน ไม่วางข้างกัน', ['แผงเคสกว้างราว 670 px ถ้าแบ่งสองช่อง จะเหลือช่องละราว 310 px ภาษาไทยขึ้นบรรทัดใหม่ทุกไม่กี่คำ และสายตากระโดดไปมา (ปัญหาของหน้าปัจจุบัน)', 'วางซ้อน: อ่านขั้นตอน (ทำ) ก่อน แล้วผลที่คาดหวัง (ตัดสิน) แล้วจึงถึงผลของเคส ลำดับเดียวกับที่ทำงานจริง', 'หน้าเต็มจอวางสองช่องข้างกันได้ เพราะกว้างพอ']],
    ['ตัวบอกตำแหน่งและช่องติ๊ก ช่วยจำเท่านั้น', ['กดแถวหรือใช้ ↑ ↓ เพื่อบอกว่าทำถึงขั้นไหน แถวก่อนหน้าจางลง ช่วยให้ไม่หลงเมื่อต้องมองเครื่องจริง', 'ติ๊กผลที่คาดหวังทีละข้อระหว่างทดสอบ เก็บในแบบร่างของเบราว์เซอร์จนกว่าจะบันทึก จึงไม่ต้องแก้ฐานข้อมูลหรือ API', 'ถ้าอยากเก็บการติ๊กไว้ในรอบทดสอบ ต้องเพิ่มคอลัมน์ใหม่ จึงยังไม่ทำ']],
    ['ข้อความยาว และการจัดรูปข้อความ', ['ช่องที่ยาวเกินราว 14 แถวจะพับพร้อมแสดงเงาจาง และมีปุ่ม "แสดงทั้งหมด N ขั้นตอน" (ตัวอย่างนี้มี 8 แถว จึงแสดงเต็ม)', 'ลิงก์กดได้ ขั้นตอนที่ขึ้นต้นด้วยเลขแสดงเป็นรายการย่อหน้าห้อย บรรทัดที่ขึ้นต้นด้วย "-" เป็นช่องติ๊ก', 'ใช้ตัวแยกข้อความเดียวกัน (ฟังก์ชันล้วนใน packages/shared) ต่อไปใช้กับ Excel และงานพิมพ์ได้ ข้อความที่เก็บในฐานข้อมูลไม่เปลี่ยน']],
    ['ผลที่เกิดขึ้นจริงและหลักฐาน', ['เคส NG ที่ยังมีข้อไม่ติ๊ก จะมีบรรทัดช่วยเพิ่มข้อเหล่านั้นลงในผลที่เกิดขึ้นจริงด้วยคลิกเดียว แก้ไขต่อได้ ไม่ต้องพิมพ์ซ้ำ', 'ช่องผลที่เกิดขึ้นจริงสูงขึ้น (4 บรรทัด) เพราะเป็นสิ่งสำคัญที่สุดของเคส NG', 'หลักฐานและปุ่มแจ้ง defect ย้ายมาอยู่ติดกับผล ไม่ต้องเลื่อนไปท้ายแผง']],
  ],
} : {
  head: 'Design notes (not part of the screen)',
  n: [
    ['Why stacked, not side by side here', ['The case panel is about 670 px. Two panes would be about 310 px each: Thai wraps every few words and the eye jumps between columns (today\'s problem).', 'Stacked, it reads in the order of the work: procedure (do), expected (judge), then the case result.', 'The full-screen window has the width for two panes side by side.']],
    ['Place marker and ticks are reading aids', ['Click a row or press ↑ ↓ to mark where you are. Rows above dim, so you do not lose your place when you look at the unit.', 'Ticks on expected items live in the browser draft until Save, so no database or API change.', 'Saving the ticks in the run would need a new column, so it is left out.']],
    ['Long text and rich text', ['A pane taller than about 14 rows collapses with a fade and a "Show all N steps" button. This case has 8 rows, so it shows in full.', 'Links are clickable, lines that start with a number become a list with a hanging indent, lines that start with "-" become checks.', 'One pure parser in packages/shared, so Excel and print can reuse it later. The stored text does not change.']],
    ['Actual result and evidence', ['When NG is chosen and some checks are not ticked, one click adds them to Actual result (editable). No retyping.', 'Actual result is taller (4 rows): for an NG text case it is the main thing to write.', 'Evidence and Defect sit right under the result, not at the bottom of the panel.']],
  ],
};
document.getElementById('nh').textContent = N.head;
document.getElementById('notes').innerHTML = N.n.map(([h, li], i) => `<div class="note"><h3><span class="n">${i + 1}</span>${h}</h3><ul>${li.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('');
finish();
</script>
</body>
</html>
"""
i = s.index("/* ---- design notes ---- */")
s = s[:i] + notes
open('text-normal.html', 'w').write(s)

# ================= FULLSCREEN =================
f = open('fullscreen-v7.html').read()
f = f.replace('<title>Run full screen v7</title>', '<title>Run full screen text case</title>')
f = f.replace('<link rel="stylesheet" href="shared.css">', '<link rel="stylesheet" href="shared.css">\n<link rel="stylesheet" href="text-parts.css">')
f = f.replace('<script src="shared.js"></script>', '<script src="shared.js"></script>\n<script src="text-parts.js"></script>')
f = cut(f, "const L = [", "const chipTxt", """const L = [
  ['Mode', [['UO-003', 'Switch Cool → Heat → Dry → Fan, then back to Cool after the power is restored', 'ok', '#3b82f6'], ['UO-004', 'Mode change while defrosting', 'ok', '#ea580c']]],
  ['Power', [['UO-011', t('caseTitle'), 'un', '#ea580c', 1]]],
  ['Temperature', [['UO-005', 'Set 16 °C – lower limit', 'bl', '#ea580c'], ['UO-006', 'Set 32 °C – upper limit', 'ok', '#ea580c'], ['UO-007', '0.5 °C step in Auto mode', 'ok', '#98a2b3']]],
  ['Timer', [['UO-008', 'On-timer 1 h', 'ok', '#3b82f6'], ['UO-009', 'Off-timer across midnight', 'ok', '#3b82f6'], ['UO-010', 'Cancel timer after power failure', 'ok', '#ea580c']]],
];
""")
fbody = r"""/* ---- text case body ---- */
document.getElementById('wcase').innerHTML = `
  <div class="ch1"><span class="id">UO-011</span><span class="badge">Normal</span><span class="dot" style="background:#ea580c;width:7px;height:7px"></span><span>High · Unit operation test › Power</span></div>
  <div class="ch2"><h2>${t('caseTitle')}</h2><div class="saved">${t('saved')}<span class="badge dashed">${t('untested')}</span></div></div>
  <div class="ibox"><div>${t('assignee')}<b><span class="av dash">DT</span>Demo Tester</b></div><div>${t('writer')}<b><span class="av">DL</span>Demo Lead</b></div>
    <div>${t('estimate')}<b>15m</b></div><div>${t('last')}<b>—</b></div><div>${t('tags')}<b><span class="badge outline">power</span><span class="badge outline">recovery</span></b></div></div>
  <div class="prestrip"><span class="newpin">${newb(lang === 'th' ? 'ลิงก์กดได้' : 'clickable links')}</span>
    <span class="ic">${I.check2}</span><span class="label">${t('precondition')}</span><span class="txt">${richInline(t('pre'))}</span></div>

  <div class="tcard" style="margin-top:20px"><div class="twin">
    <div class="pane">${procHead().replace('class="paneh"', 'class="paneh"').replace('<h3>', pinTag(lang === 'th' ? 'ตัวบอกตำแหน่ง' : 'place marker') + '<h3>')}${procRows(CUR)}</div>
    <div class="pane">${expHead().replace('<h3>', pinTag(lang === 'th' ? 'ติ๊กผลที่คาดหวังได้' : 'checks you can tick') + '<h3>')}${expBody(TICKED, state === 2)}</div>
  </div>${kbdLine(true)}</div>

  <div class="tabs"><div class="on">${t('tab1')}</div><div>${t('tab2')}</div><div>${t('tab3')}</div><div>${t('tab4')}</div></div>
  <div style="position:relative;margin-top:16px">${state === 2 ? `<span class="newpin" style="top:-10px">${newb(lang === 'th' ? 'คลิกเดียว' : 'one click')}</span>` : ''}${helper()}</div>
  <div class="two" style="margin-top:${state === 2 ? 0 : 16}px"><div>${actualBox()}</div><div>${remarkBox()}</div></div>
  <div style="position:relative">${evidence()}</div>`;

document.getElementById('wbar').innerHTML = `<span class="tm"><span><i></i><i></i></span></span><span class="el">${timerTxt}</span>
  <div class="rbs">${[['#16a34a', 'OK', 'O', ''], ['#0e7490', 'OK w/ cond.', 'C', ''], ['#dc2626', 'NG', 'N', NGSEL], ['#ea580c', 'Blocked', 'B', ''], ['#475467', 'N/T', 'T', ''], ['#475467', 'N/A', 'A', '']].map(([c, l, k, sc]) => `<span class="rb ${sc}"><i class="dot" style="background:${c}"></i>${l}${kbd(k)}</span>`).join('')}</div>
  <span class="btn icon" style="width:44px">${I.dots}</span><span class="btn ghost">${t('save')}</span><span class="btn pri">${t('saveNext')} ${I.arrowr}${kbd('Enter')}</span>`;

const N = lang === 'th' ? {
  head: 'หมายเหตุการออกแบบ (ไม่ใช่ส่วนของหน้าจอ)',
  n: [
    ['สองช่องข้างกัน อ่านพร้อมกันได้', ['ขั้นตอน (ราว 58%) และผลที่คาดหวัง (ราว 42%) อยู่ข้างกัน ดูผลที่คาดหวังระหว่างทำขั้นตอนได้โดยไม่ต้องเลื่อน', 'ทั้งสองช่องเริ่มจากขอบบนเท่ากันและยืดตามเนื้อหา ไม่มีกล่องยืดเกินจริง ไม่มีแถบเลื่อนซ้อน', 'เคสนี้ไม่มีปุ่มผลรายขั้นตอน เพราะเคสแบบข้อความมีผลเดียวทั้งเคส']],
    ['ปุ่มลัด', ['↑ ↓ เลื่อนตัวบอกตำแหน่ง, Space ติ๊กผลที่คาดหวัง, O C N B T A ผลของเคส ไม่ชนกัน', 'ตัวบอกตำแหน่งและช่องติ๊กเป็นตัวช่วยอ่าน ไม่ใช่ผลทดสอบ', 'ติ๊กเก็บในแบบร่างของเบราว์เซอร์จนกว่าจะบันทึก จึงไม่ต้องแก้ฐานข้อมูลหรือ API (ถ้าจะเก็บถาวรต้องเพิ่มคอลัมน์ จึงไม่ทำ)']],
    ['เพิ่มข้อที่ไม่ติ๊กลงผลที่เกิดขึ้นจริง', ['เมื่อเลือก NG หรือ OK w/ cond. และยังมีข้อไม่ติ๊ก จะมีบรรทัดให้เพิ่มข้อเหล่านั้นลงช่องผลที่เกิดขึ้นจริงด้วยคลิกเดียว แล้วแก้ไขต่อได้', 'ช่องผลที่เกิดขึ้นจริงสูง 4 บรรทัด เพราะเป็นสิ่งสำคัญที่สุดของเคส NG หลักฐานและปุ่มแจ้ง defect อยู่ใต้ลงมาทันที']],
    ['ข้อความจัดรูปด้วยตัวแยกเดียว', ['ลิงก์กดได้ เลขนำหน้าเป็นรายการ "-" เป็นช่องติ๊ก ใช้ตัวแยกเดียวกันกับหน้าปกติ (ฟังก์ชันล้วนใน packages/shared) ต่อไปใช้กับ Excel และงานพิมพ์ได้', 'ข้อความที่เก็บในฐานข้อมูลไม่เปลี่ยน', 'ส่วนอื่นของหน้าต่าง (แถบบน รายการเคส กล่องข้อมูล แถบล่าง) เหมือนที่อนุมัติแล้ว']],
  ],
} : {
  head: 'Design notes (not part of the screen)',
  n: [
    ['Two panes side by side, readable together', ['Procedure (about 58%) and Expected (about 42%) sit side by side, so you can check what is expected while you work through the steps, without scrolling.', 'Both panes start at the same top edge and grow with their content: no stretched boxes, no nested scrolling.', 'No per-step result buttons: a text case has one result for the whole case.']],
    ['Keys', ['↑ ↓ move the place marker, Space ticks a check, O C N B T A set the case result. They do not clash.', 'The marker and the ticks are reading aids, not results.', 'Ticks are kept in the browser draft until Save, so there is no database or API change. Keeping them in the run would need a new column, so it is left out.']],
    ['Add the unticked checks to Actual result', ['When NG or OK w/ cond. is chosen and some checks are not ticked, one line adds them to Actual result with one click. The tester can keep editing.', 'Actual result is 4 rows tall because it is the main thing to write for an NG case. Evidence and Defect sit right under it.']],
    ['One parser for rich text', ['Links are clickable, numbered lines become a list, "-" lines become checks. It is one pure parser in packages/shared, so Excel and print can reuse it later.', 'The stored text does not change.', 'Everything else in the window (top bar, case list, info box, bottom bar) is as approved.']],
  ],
};
document.getElementById('nh').textContent = N.head;
document.getElementById('notes').innerHTML = N.n.map(([h, li], i) => `<div class="note"><h3><span class="n">${i + 1}</span>${h}</h3><ul>${li.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('');
finish();
</script>
</body>
</html>
"""
i = f.index("/* A3 rows */")
f = f[:i] + fbody
open('text-fullscreen.html', 'w').write(f)
