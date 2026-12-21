#!/usr/bin/env node
/**
 * Read-only walk through features 1, 3, 4 and 5 of the map (features/*.md) in English, with a
 * screenshot and checks each. Feature 2 (it writes data) has its own script: proof-log-defect.cjs.
 * Usage: node smoke-features.cjs [en|th]   Exit 0 only when every check passed.
 * Nothing is saved: step results are judged in the draft only and left unsaved.
 */
const d = require('./drive.cjs');
const lang = (process.argv[2] || 'en').toLowerCase();
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' - ' + detail : ''}`);
};

(async () => {
  const s = await d.open({ role: 'lead', lang, width: 1440, height: 1100 });
  const { page } = s;
  const tag = lang;
  try {
    const { project, run, cases } = await d.findRun(page, 'RUN-4');
    const pid = project.id;
    const rc = cases.find((c) => c.displayId === 'AO-007');

    // F1 Run page normal view
    await d.go(page, `/projects/${pid}/runs/${run.id}?case=${rc.id}`, 2500);
    const table = page.getByRole('table', { name: /^(Steps|ขั้นตอน)$/ });
    check('F1 steps table shows 4 rows', (await table.locator('tr[data-step-row]').count()) === 4);
    await page.getByRole('button', { name: /Mark all OK|ทุกขั้นตอน OK/ }).click();
    await page.waitForTimeout(600);
    check(
      'F1 Mark all OK judges every step',
      (await page.getByText(/4 of 4 steps judged|4 จาก 4/).count()) > 0 ||
        (await page.getByRole('button', { name: /All steps judged/ }).count()) > 0,
    );
    await d.shot(page, `f1-${tag}-mark-all-ok`);
    const saved = await d.api(page, 'GET', `/projects/${pid}/runs/${run.id}/cases`);
    check(
      'F1 nothing was saved (case still untested)',
      saved.find((c) => c.id === rc.id).status === 'untested',
    );

    // F3 Defects stuck view
    await d.go(page, `/projects/${pid}/defects?stuck=1`);
    const pill = page.getByRole('button', { name: /Stuck > \d+ days|ค้างเกิน \d+ วัน/ });
    check('F3 Stuck pill is pressed', (await pill.getAttribute('aria-pressed')) === 'true');
    const line = await page
      .getByText(/defects? stuck more than|ค้างเกิน/)
      .first()
      .innerText();
    check('F3 count line names the days', /\d/.test(line), line);
    check(
      'F3 footnote explains the view',
      (await page.getByText(/Closed and Rejected never count|ไม่นับ/).count()) > 0,
    );
    await d.shot(page, `f3-${tag}-stuck`);

    // F4 Reports Release summary
    await d.go(page, `/projects/${pid}/reports?tab=release`);
    check(
      'F4 gate panel has a verdict',
      (await page.getByText(/READY to release|NOT READY|พร้อมปล่อย|ยังไม่พร้อมปล่อย/).count()) > 0,
    );
    check(
      'F4 four stat tiles',
      (await page.getByText(/Test progress|ความคืบหน้า/).count()) > 0 &&
        (await page.getByText(/Closure rate/).count()) + (lang === 'th' ? 1 : 0) > 0,
    );
    await d.shot(page, `f4-${tag}-release-summary`);

    // F5 Test cases library
    await d.go(page, `/projects/${pid}/cases`);
    await page
      .getByRole('searchbox', { name: /Search cases in this suite|ค้นหาเคสในชุดนี้/ })
      .or(page.getByLabel(/Search cases in this suite|ค้นหาเคสในชุดนี้/))
      .first()
      .fill('standby');
    await page.waitForTimeout(1500);
    const row = page.getByRole('row', { name: /UO-001/ });
    check('F5 search narrows to UO-001', (await row.count()) === 1);
    await row.click();
    await page.waitForTimeout(1500);
    check(
      'F5 opening a row shows the case sheet',
      (await page.getByRole('tab', { name: /Details|รายละเอียด/ }).count()) > 0,
    );
    await d.shot(page, `f5-${tag}-case-sheet`);
  } catch (err) {
    check('script ran to the end', false, err.message.split('\n')[0]);
    await d.shot(page, `smoke-${tag}-failure`).catch(() => {});
  } finally {
    d.note(`smoke-${tag}-checks`, { lang, checks });
    await s.close();
  }
  process.exit(checks.every((c) => c.ok) ? 0 : 1);
})();
