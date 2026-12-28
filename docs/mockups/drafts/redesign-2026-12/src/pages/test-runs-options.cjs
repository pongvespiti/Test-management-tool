// Quick sketches of the options for the Test runs list and the run page: only where things stand, not how they look.
// Boxes are drawn on a 660 x 412 frame = 1440 x 900 at 0.458.
const L = {
  // list
  LA: ['LA ตามหัวข้อ', 'LA By topic'],
  LAx: ['ตารางหัวข้อ > หัวข้อย่อย > รอบ มีปุ่มมุมมอง', 'Topic > sub topic > run with quick views'],
  LB: ['LB คิวตามความเร่งด่วน', 'LB Queue by urgency'],
  LBx: ['แต่ละรอบอยู่กลุ่มเดียว เรื่องด่วนอยู่บน', 'Each run in one group, urgent first'],
  LC: ['LC หัวข้อ x รุ่นที่ปล่อย', 'LC Topic x release'],
  LCx: ['เห็นภาพรวมทุกหัวข้อ กดช่องเพื่อเปิดรอบ', 'Every topic at once, a cell opens its runs'],
  LD: ['LD ตารางเดียว 2 วิธีจัดกลุ่ม (เลือก)', 'LD One table, two groupings (chosen)'],
  LDx: [
    'เปิดมาเป็น LB กด "หัวข้อ" เป็นภาพรวมที่มีแถบแยกตามรุ่นแบบ LC แล้วกางลงถึงรอบแบบ LA',
    'Opens as LB. "Topic" folds into an overview with one bar per release (LC) and unfolds to runs (LA)',
  ],
  RA: ['RA แถบเดียวเหนืองาน', 'RA One strip above the work'],
  RAx: ['ข้อมูลรอบเป็น 2 บรรทัด รายการเคสข้างเคส', 'Run information in 2 lines, list beside case'],
  RB: ['RB ข้อมูลรอบเป็นแท็บ', 'RB Run information as tabs'],
  RBx: ['เปิดสภาพแวดล้อมแล้วเคสหายไป', 'Opening the environment hides the case'],
  RC: ['RC ทีละเคสกับแผนที่', 'RC One case with a map'],
  RCx: [
    'เคสได้ความกว้างเต็ม ไม่เห็นชื่อเคสอื่น',
    'The case gets the full width, no titles of others',
  ],
  RD: ['RD กรอบเดียวที่ขยายได้ (เลือก)', 'RD One frame that grows (chosen)'],
  RDx: [
    'แผงซ้ายสลับเคส เครื่อง เวลา Defect โดยเคสไม่หาย กด F ซ่อนเมนู แล้วช่องผลย้ายมาข้างขั้นตอน',
    'The left panel switches between cases, unit, time and defects while the case stays. F hides the menus and the result moves beside the steps',
  ],
  quick: ['มุมมองด่วน + ตัวกรอง', 'Quick views + filter'],
  late: ['เลยกำหนด', 'Overdue'],
  nobody: ['ยังไม่มี Tester', 'No tester'],
  soon: ['ส่งใน 7 วัน', 'Due in 7 days'],
  judge: ['รอตัดสินผล', 'To be judged'],
  runs3: ['รอบ', 'runs'],
  group: ['จัดกลุ่ม: ความเร่งด่วน | หัวข้อ | ไม่จัด', 'Group: urgency | topic | none'],
  nextStep: ['ขั้นต่อไป', 'Next step'],
  strip: [
    'ผล · ผลตัดสิน · เครื่อง · สภาพแวดล้อม · เวลา · Defect',
    'Results · judgement · unit · environment · time · defects',
  ],
  cases: ['รายการเคส', 'Case list'],
  theCase: ['เคสที่เปิด: ขั้นตอน', 'Open case: steps'],
  position: ['เคส 58 จาก 120 · ยังไม่ทดสอบถัดไป', 'Case 58 of 120 · next untested'],
  bar: ['ผล 6 แบบ · สถานะการบันทึก · บันทึกและถัดไป', 'Six results · save state · save & next'],
  result: ['ผลจริง หมายเหตุ หลักฐาน', 'Actual, note, evidence'],
  tabsRow: ['ทดสอบ | สภาพแวดล้อม | เวลา | Defect', 'Test | Environment | Time | Defects'],
  map: ['แผนที่ผล 120 เคส', 'Map of 120 results'],
  panels: ['เคส | เครื่อง | เวลา | Defect', 'Cases | Unit | Time | Defects'],
  focusPart: ['เต็มจอ (F)', 'Focus (F)'],
  listTitle: ['รายการรอบทดสอบ: ทางเลือก', 'List of runs: options'],
  runTitle: ['หน้ารอบทดสอบ: ทางเลือก', 'Run page: options'],
  sub: [
    'ภาพร่างหยาบ บอกแค่ตำแหน่ง คะแนนและเหตุผลอยู่ใน test-runs.md',
    'Rough sketches of positions only. Scores and reasons are in test-runs.md',
  ],
};
const css = `body{background:#fff}.sheet{padding:28px 40px;width:1440px}.sheet h1{margin-bottom:2px}.g{display:grid;grid-template-columns:660px 660px;gap:26px 40px;margin-top:18px}
.f{position:relative;width:660px;height:412px;background:var(--background);border:1px solid #adb5bd;border-radius:8px;overflow:hidden}.f.pick{border:2px solid var(--primary)}
.f>i{position:absolute;font-style:normal;font-size:12px;line-height:15px;border-radius:4px;display:flex;align-items:center;padding:0 7px;overflow:hidden;white-space:nowrap;color:var(--foreground)}
.k{background:#fff;border:1px solid var(--border)}.m{background:#e3e6ec}.b{background:var(--accent);border:1px solid #c5d2f6}.r{background:#fff5f5;border:1px solid #ffc9c9}.o{background:#fff4e6;border:1px solid #f3d9ad}.gr{background:#ebfbee;border:1px solid #b2f2bb}.gb{background:#40c057}.p{background:var(--primary);color:#fff!important}.n{background:none}`;
const box = (x, y, w, h, c, text = '') =>
  `<i class="${c}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${text}</i>`;
const shell = () => box(0, 0, 660, 28, 'k') + box(0, 28, 110, 384, 'k');
const rows = (x, y, w, n, h = 21, c = 'k') =>
  Array.from({ length: n }, (_, i) => box(x, y + i * h, w, h - 2, c)).join('');
const frame = (t, key, html, pick) =>
  `<section><h2>${t(key)}</h2><p class="muted sm" style="margin-bottom:8px">${t(`${key}x`)}</p><div class="f ${pick ? 'pick' : ''}">${html}</div></section>`;
const sheet = (t, title, frames) => ({
  bare: true,
  shoot: '.sheet',
  css,
  body: `<div class="sheet"><h1>${t(title)}</h1><p class="muted">${t('sub')} · <span class="draft">${t('draft')}</span></p><div class="g">${frames.join('')}</div></div>`,
});
const bars = (x, y, w) => box(x, y, w * 0.6, 7, 'gb') + box(x + w * 0.6, y, w * 0.4, 7, 'm');
module.exports = {
  name: 'test-runs-options',
  tag: 'R0',
  words: L,
  states: {
    list: (ui) => {
      const { t } = ui;
      const top = (extra = '') =>
        `${shell()}${box(122, 38, 150, 18, 'n', `<b>${t('testRuns')}</b>`)}${box(480, 36, 168, 20, 'k', t('release'))}${box(122, 64, 526, 20, 'k', t('quick'))}${extra}`;
      const LA =
        top() +
        box(122, 90, 526, 18, 'm', '01 Unit operation test') +
        box(132, 110, 516, 17, 'm', ui.x({ th: 'ควบคุมพื้นฐาน', en: 'Basic control' })) +
        rows(142, 129, 506, 13);
      const q = (y, c, key, n, r) =>
        box(122, y, 526, 18, c, `<b>${t(key)} ${n}</b>`) + rows(132, y + 20, 516, r);
      const LB = top() + q(90, 'r', 'late', 14, 7) + q(260, 'o', 'nobody', 17, 6);
      const topics = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      const LC =
        top(
          box(260, 88, 120, 15, 'n', '1.1.8') +
            box(390, 88, 120, 15, 'n', '1.1.7') +
            box(520, 88, 120, 15, 'n', t('noRelease')),
        ) +
        topics
          .map((i) => {
            const y = 106 + i * 25;
            return (
              box(122, y, 526, 23, 'k', String(i + 1).padStart(2, '0')) +
              bars(262, y + 8, 100) +
              bars(392, y + 8, 100) +
              (i ? '' : bars(522, y + 8, 60))
            );
          })
          .join('');
      const LD =
        top(box(400, 88, 248, 16, 'b', t('group'))) +
        q(108, 'r', 'late', 14, 5) +
        q(236, 'o', 'nobody', 17, 1) +
        box(122, 282, 526, 126, 'k') +
        box(128, 286, 120, 16, 'b', `${t('group').split(':')[0]}: ${t('topic')}`) +
        [0, 1, 2, 3]
          .map(
            (i) =>
              box(128, 305 + i * 25, 514, 23, 'm', `› ${String(i + 1).padStart(2, '0')}`) +
              bars(262, 313 + i * 25, 100) +
              bars(392, 313 + i * 25, 100),
          )
          .join('') +
        [0, 1, 2, 3, 4].map((i) => box(572, 129 + i * 21, 72, 17, 'b', t('nextStep'))).join('');
      return sheet(t, 'listTitle', [
        frame(t, 'LA', LA),
        frame(t, 'LB', LB),
        frame(t, 'LC', LC),
        frame(t, 'LD', LD, true),
      ]);
    },
    run: (ui) => {
      const { t } = ui;
      const head =
        shell() +
        box(122, 34, 300, 24, 'n', '<b>RUN-11</b>') +
        box(520, 36, 128, 20, 'k', t('moreActions'));
      const work = (y, h) =>
        box(122, y, 180, h, 'k') +
        box(128, y + 5, 168, 16, 'n', t('cases')) +
        rows(128, y + 24, 168, Math.floor((h - 28) / 24), 24, 'm') +
        box(306, y, 342, h, 'k') +
        box(312, y + 5, 330, 18, 'b', t('position')) +
        box(312, y + 40, 330, 40, 'n', t('theCase')) +
        rows(312, y + 100, 330, Math.max(1, Math.floor((h - 160) / 26)), 26, 'm');
      const bar = box(122, 382, 526, 26, 'p', t('bar'));
      const RA = head + box(122, 64, 526, 40, 'k', t('strip')) + work(110, 270) + bar;
      const RB = head + box(122, 64, 526, 20, 'k', t('tabsRow')) + work(90, 290) + bar;
      const RC =
        head +
        box(122, 64, 526, 40, 'k', t('map')) +
        Array.from({ length: 40 }, (_, i) =>
          box(250 + (i % 20) * 19, 70 + Math.floor(i / 20) * 14, 16, 11, i < 24 ? 'gr' : 'm'),
        ).join('') +
        box(122, 110, 526, 18, 'b', t('position')) +
        box(122, 132, 350, 246, 'k', t('theCase')) +
        box(476, 132, 172, 246, 'k', t('result')) +
        bar;
      const RD =
        box(0, 0, 660, 14, 'k') +
        box(0, 14, 60, 190, 'k') +
        box(68, 18, 584, 30, 'k', t('strip')) +
        box(68, 52, 200, 126, 'k') +
        box(74, 56, 188, 16, 'b', t('panels')) +
        rows(74, 76, 188, 5, 20, 'm') +
        box(272, 52, 380, 126, 'k', t('theCase')) +
        box(278, 56, 368, 16, 'b', t('position')) +
        box(68, 182, 584, 20, 'p', t('bar')) +
        box(0, 206, 660, 206, 'm') +
        box(4, 210, 652, 20, 'k', `${t('focusPart')} · ${t('strip')}`) +
        box(4, 234, 130, 150, 'k') +
        box(8, 238, 122, 16, 'b', t('cases')) +
        rows(8, 258, 122, 6, 20, 'm') +
        box(138, 234, 330, 150, 'k', t('theCase')) +
        box(142, 238, 322, 16, 'b', t('position')) +
        box(472, 234, 184, 150, 'k', t('result')) +
        box(4, 388, 652, 21, 'p', t('bar'));
      return sheet(t, 'runTitle', [
        frame(t, 'RA', RA),
        frame(t, 'RB', RB),
        frame(t, 'RC', RC),
        frame(t, 'RD', RD, true),
      ]);
    },
  },
  shots: ['list', 'run'].map((state) => ({ state, lang: 'th', width: 1440, height: 1100 })),
};
