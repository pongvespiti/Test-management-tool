// Quick sketches of three different ideas, before anything was drawn in full. Grey boxes, real headings, real numbers.
const { figures } = require('./release-summary/figures.cjs');
const words = {
  ...require('./release-summary/words.cjs'),
  title: ['สรุปรุ่นที่ปล่อย: 3 แนวที่ลองร่าง', 'Release summary: three ideas'],
  aName: ['A ตัดสินใจก่อน', 'A Decision first'],
  aIdea: [
    'ตอบก่อนว่าปล่อยได้ไหม ขาดอะไร และต้องทำอะไรต่อ',
    'First: can we release, what is missing, what to do',
  ],
  bName: ['B รายงานและแดชบอร์ด', 'B Report and dashboard'],
  bIdea: [
    'ตัวเลขหลัก 4 ช่อง แล้วกราฟต่อ Build ใช้ประกอบการนำเสนอ',
    'Four headline figures, then charts per build for a presentation',
  ],
  cName: ['M ตารางหัวข้อ × เกณฑ์', 'M Topic by criterion'],
  cIdea: [
    'ทุกหัวข้อมีคำตัดสินของตัวเอง เห็นว่าหัวข้อไหนถ่วงรุ่น',
    'Each topic has its own verdict, so the slow topic stands out',
  ],
  zVerdict: ['คำตัดสิน + เหตุผล + ทำก่อน 4 ข้อ', 'Verdict + reason + four things to do'],
  zRows: [
    '4 เกณฑ์: แถบวัด ค่าจริง สิ่งที่ยังขาด ลิงก์',
    'Four criteria: gauge, value, what is missing, link',
  ],
  zBlock: ['Defect ที่ขวาง (รายชื่อ)', 'Blocking defects by name'],
  zCases: ['เคสที่เหลือ ตามหัวข้อย่อย', 'Cases left per sub topic'],
  zTrend: ['แนวโน้มต่อ Build 2 กราฟ', 'Trend per build, two charts'],
  zResults: ['ผลตามหัวข้อ › หัวข้อย่อย › หมวด', 'Results: topic › sub topic › section'],
  zPerBuild: [
    'ต่อ Build: Defect ใหม่ · ยังเปิด · อัตราผ่าน',
    'Per build: new, still open, pass rate',
  ],
  zSource: ['Defect มาจากส่วนไหน', 'Where defects come from'],
  critShort: ['วิกฤต', 'Crit.'],
  majShort: ['ร้ายแรง', 'Major'],
};
const css = `
.sk{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;padding:26px 28px}
.f{background:#fff;border:1px solid var(--border);border-radius:14px;padding:16px;display:flex;flex-direction:column;gap:8px}
.f h2{font-size:17px}.f p{min-height:40px}
.z{border:1.5px solid #c3c9d4;border-radius:8px;padding:8px 10px;font-size:12px;background:#f7f8fa;color:#3a4152;display:flex;flex-direction:column;justify-content:center}
.z.k{background:#eef2ff;border-color:#9db2f0}
.g2{display:grid;grid-template-columns:1.4fr 1fr;gap:8px}.g4{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.fold{border-top:2px dashed #e8590c;color:#b45309;font-size:11px;text-align:right;height:0;overflow:visible}
.m{width:100%;font-size:11.5px;table-layout:auto}.m th{position:static;height:24px}.m td{padding:4px 6px}.m .x{color:#c92a2a;font-weight:600}
`;
module.exports = {
  name: 'release-summary-sketch',
  words: { ...words, fold: ['ขอบจอแรก 1440×900', 'First screen at 1440×900'] },
  states: {
    ideas: (ui) => {
      const { t, pct, n } = ui;
      const f = figures('1.1.8');
      const z = (key, h, k = '') => `<div class="z ${k}" style="height:${h}px">${t(key)}</div>`;
      const fold = `<div class="fold"><span style="background:#fff;padding:0 4px;position:relative;top:-9px">${t('fold')}</span></div>`;
      const head = (a, b) => `<h2>${t(a)}</h2><p class="muted sm">${t(b)}</p>`;
      const sev = (g, s) =>
        f.wholeOpen.filter(
          (d) => d.severity === s && f.runs.some((r) => r.id === d.runId && r.topic === g.topic.id),
        ).length;
      const cell = (v, bad) => `<td class="num right ${bad ? 'x' : ''}">${v}</td>`;
      const matrix = `<table class="m"><thead><tr><th>${t('topic')}</th><th class="right">${t('critShort')}</th><th class="right">${t('majShort')}</th><th class="right">${t('tested')}</th><th class="right">${t('passRate')}</th></tr></thead><tbody>${f.tree
        .map(
          (g) =>
            `<tr><td>${g.topic.id} ${g.topic.name}</td>${cell(sev(g, 'critical'), sev(g, 'critical') > 0)}${cell(sev(g, 'major'), false)}${cell(pct(g.tested / g.total), g.tested / g.total < 0.95)}${cell(pct(g.passRate), g.passRate < 0.95)}</tr>`,
        )
        .join('')}</tbody></table>`;
      return {
        bare: true,
        css,
        body: `<div style="padding:22px 28px 0"><h1>${t('title')}</h1><p class="muted">1.1.8 · ${n(f.whole.tested)} / ${n(f.whole.total)}</p></div><div class="sk">
<section class="f">${head('aName', 'aIdea')}${z('zVerdict', 78, 'k')}${z('zRows', 120, 'k')}<div class="g2">${z('zBlock', 96, 'k')}${z('zCases', 96, 'k')}</div>${fold}<div class="g2">${z('zTrend', 86)}${z('table', 86)}</div>${z('zResults', 150)}</section>
<section class="f">${head('bName', 'bIdea')}<div class="g4">${['c_openCritical', 'c_openMajor', 'c_executedPct', 'c_passRatePct'].map((k) => z(k, 112, 'k')).join('')}</div><div class="g2">${z('zPerBuild', 170, 'k')}${z('zSource', 170, 'k')}</div>${fold}${z('zResults', 190)}</section>
<section class="f">${head('cName', 'cIdea')}${matrix}${fold}${z('zPerBuild', 80)}</section></div>`,
      };
    },
  },
  shots: [{ state: 'ideas', lang: 'th', width: 1440, height: 740, full: true }],
};
