// What the page shows when it cannot show figures, and for people who may not do everything. Same for options A and B.
const base = require('./release-summary/words.cjs');
const shared = require('./release-summary/shared.cjs');
const { figures } = require('./release-summary/figures.cjs');
const words = {
  ...base,
  s1: ['1 กำลังโหลดครั้งแรก', '1 First load'],
  s1n: [
    'โครงเท่าของจริง ไม่กระโดด ถ้าโหลดซ้ำให้ภาพเดิมอยู่แต่จางลง',
    'Same shape as the page. On a reload the old figures stay, faded',
  ],
  s2: ['2 ยังไม่มีรุ่นที่ปล่อย', '2 No release yet'],
  s2t: ['ยังไม่มีรุ่นที่ปล่อย', 'No release yet'],
  s2b: [
    'สร้างรุ่นที่ปล่อยและ Build ก่อน แล้วสรุปจะขึ้นที่นี่',
    'Create a release and its builds, then the summary appears here',
  ],
  s2a: ['สร้างรุ่นที่ปล่อย', 'Create a release'],
  s3: ['3 รุ่นยังไม่มีรอบทดสอบ', '3 The release has no runs'],
  s3b: [
    'รุ่น 1.2.0 ยังไม่มีเคสให้นับ จึงยังไม่บอกว่าพร้อมหรือไม่พร้อม',
    'Release 1.2.0 has no cases to count, so it is neither ready nor not ready',
  ],
  s3a: ['เปิดแผนการทดสอบ', 'Open test plans'],
  s4: ['4 โหลดไม่สำเร็จ', '4 Loading failed'],
  s4t: [
    'โหลดสรุปไม่ได้ ต่อเซิร์ฟเวอร์ไม่ติด',
    'The summary did not load. The server did not answer',
  ],
  s4b: [
    'ตัวเลขด้านล่างเป็นของ 28 ธ.ค. 10:20 พิมพ์และ Excel ใช้ไม่ได้จนกว่าจะโหลดได้',
    'The figures below are from Dec 28 10:20. Print and Excel are off until it loads',
  ],
  s5: ['5 มีผลใหม่ระหว่างเปิดหน้า', '5 New results while the page is open'],
  s5n: [
    'ไม่เปลี่ยนตัวเลขใต้มือคนอ่าน รอให้กดเอง และเตือนก่อนพิมพ์',
    'Figures do not change while someone reads. They press Reload, and are reminded before printing',
  ],
  s6: ['6 ปุ่มตามบทบาท', '6 Buttons by role'],
  s6lead: ['หัวหน้าทีม', 'Lead'],
  s6man: ['ผู้จัดการ, Tester', 'Manager, tester'],
  s6dev: ['นักพัฒนา, ผู้ดู', 'Developer, viewer'],
  s6a: ['ทุกอย่าง รวม “ตั้งเกณฑ์” และ “มอบหมาย”', 'Everything, with "Set criteria" and "Assign"'],
  s6b: ['ดู กรอง พิมพ์ Excel ไม่มี “ตั้งเกณฑ์”', 'See, filter, print, Excel. No "Set criteria"'],
  s6c: [
    'ดู กรอง พิมพ์ Excel ลิงก์ไปงานเปิดแบบอ่านอย่างเดียว',
    'See, filter, print, Excel. Links open lists for reading',
  ],
  board: ['สรุปรุ่นที่ปล่อย: สถานะอื่นของหน้า', 'Release summary: other states'],
};
const css = `${shared.css}
.b{display:grid;grid-template-columns:1fr 1fr;gap:20px;padding:18px 28px 28px}
.b>section>h3{font-size:14px;margin-bottom:3px}.b>section>p{margin-bottom:8px}
.sh{background:#e4e7ee;border-radius:8px}
.st{display:flex;align-items:center;gap:10px;padding:16px 20px}
`;
module.exports = {
  name: 'release-summary-states',
  words,
  states: {
    other: (ui) => {
      const { t } = ui;
      const s = shared(ui);
      const f = figures('1.1.8');
      const box = (title, note, body) =>
        `<section><h3>${t(title)}</h3>${note ? `<p class="xs muted">${t(note)}</p>` : ''}${body}</section>`;
      const sh = (w, h) =>
        `<span class="sh" style="display:block;width:${w};height:${h}px"></span>`;
      const v = s.verdict(f);
      const small = (faded) =>
        `<div class="card st" style="${faded ? 'opacity:.55;' : ''}background:${v.bg}"><b class="row" style="color:${v.fg};font-size:17px">${ui.icon(v.icon, 22)}${v.text}</b><span>${t('metOf', { n: f.gate.met, of: 4 })}</span></div>`;
      return {
        bare: true,
        css,
        body: `<div style="padding:22px 28px 0"><h1>${t('board')}</h1></div><div class="b">
${box('s1', 's1n', `<div class="card" style="padding:18px 20px;display:grid;gap:14px"><div class="row" style="gap:20px">${sh('38%', 56)}${sh('60%', 56)}</div>${sh('100%', 26)}${sh('100%', 26)}${sh('100%', 26)}</div>`)}
${box('s2', '', `<div class="card">${ui.empty(t('s2t'), t('s2b'), ui.button(t('s2a'), { icon: 'Plus', kind: 'primary', size: 's' }))}</div>`)}
${box('s3', '', `<div class="card st"><span class="muted">${ui.icon('CircleHelp', 24)}</span><span style="flex:1"><b style="font-size:17px">${t('noVerdict')}</b><br><span class="muted sm">${t('s3b')}</span></span>${ui.button(t('s3a'), { size: 's' })}</div>`)}
${box('s4', '', `<div class="col">${ui.banner(`<b>${t('s4t')}</b><br>${t('s4b')}`, { tone: 'error', actions: [ui.button(t('retry'), { size: 'xs', icon: 'RefreshCw' })] })}${small(true)}</div>`)}
${box('s5', 's5n', `<div class="col">${ui.banner(t('newer'), { tone: 'info', actions: [ui.button(t('reload'), { size: 'xs', icon: 'RefreshCw' })] })}${small(false)}</div>`)}
${box(
  's6',
  '',
  `<div class="card" style="overflow:clip">${ui.table(
    [{ label: t('person'), width: 170 }, { label: '' }],
    [
      ['s6lead', 's6a'],
      ['s6man', 's6b'],
      ['s6dev', 's6c'],
    ].map(([a, b]) => ui.tr([`<b>${t(a)}</b>`, t(b)])),
  )}</div>`,
)}
</div>`,
      };
    },
  },
  shots: [{ state: 'other', lang: 'th', width: 1440, height: 760, full: true }],
};
