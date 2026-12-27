#!/usr/bin/env node
/**
 * Feature 2 (features/log-defect-from-ng-step.md) end to end on RUN-4 / AO-007, in one language.
 * Usage: node proof-log-defect.cjs [en|th]        (instance from launch.sh must be up)
 * Evidence: screenshots and a JSON note in $VERIFY_EVIDENCE_DIR (names start with f2-<lang>).
 * Exit 0 only when every check passed; failed checks are printed and saved in the note.
 */
const d = require('./drive.cjs');
const lang = (process.argv[2] || 'en').toLowerCase();
const L = {
  en: {
    result: 'Result of step 2',
    ng: /NG/,
    logDefect: /^Log defect 2/,
    stepTag: 'Step 2 (NG)',
    expected: 'Expected screen',
    actual: 'Actual screen',
    attach: /Attachments \(\d+ selected\)/,
    title: 'Title',
    severity: 'Severity',
    create: /Create defect/,
    cancel: /^Cancel$/,
    remove: /^Remove$/,
    addFile: 'Add file',
    note: /What was different\?/,
  },
  th: {
    result: 'ผลของขั้นตอนที่ 2',
    ng: /NG/,
    logDefect: /^แจ้ง defect 2/,
    stepTag: 'ขั้นตอนที่ 2 (NG)',
    expected: 'หน้าจอที่คาดหวัง',
    actual: 'หน้าจอจริง',
    attach: /ไฟล์แนบ \(เลือก \d+\)/,
    title: 'ชื่อเรื่อง',
    severity: 'ความรุนแรง',
    create: /แจ้ง defect/,
    cancel: /^ยกเลิก$/,
    remove: /เอาออก/,
    addFile: 'เพิ่มไฟล์',
    note: /ต่างจากที่คาดไว้|What was different/,
  },
}[lang];
const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' - ' + detail : ''}`);
};

(async () => {
  const s = await d.open({ role: 'lead', lang, width: 1440, height: 1100 });
  const { page } = s;
  const tag = `f2-${lang}`;
  const { project, run, cases } = await d.findRun(page, 'RUN-4');
  const rc = cases.find((c) => c.displayId === 'AO-007');
  const pid = project.id;
  const files = `/projects/${pid}/attachments`;
  try {
    // Preconditions the seed lacks: a reference picture on the library case (the expected screen)
    // and a screenshot on step 2 of the run case (the actual screen).
    const q = (type, id) => d.api(page, 'GET', `${files}?entityType=${type}&entityId=${id}`);
    for (const a of (await q('run_case', rc.id)).filter((x) => x.stepIndex === 1))
      await d.api(page, 'DELETE', `${files}/${a.id}`);
    if ((await q('test_case', rc.testCaseId)).length === 0)
      await d.uploadFile(page, pid, 'test_case', rc.testCaseId, null, {
        name: 'expected.png',
        mimeType: 'image/png',
        buffer: d.tinyPng([60, 160, 80]),
      });
    await d.uploadFile(page, pid, 'run_case', rc.id, 1, {
      name: 'step2-actual.png',
      mimeType: 'image/png',
      buffer: d.tinyPng([200, 60, 60]),
    });
    const sourceIds = new Set(
      [...(await q('test_case', rc.testCaseId)), ...(await q('run_case', rc.id))].map((a) => a.id),
    );

    await d.go(page, `/projects/${pid}/runs/${run.id}?case=${rc.id}`, 2500);
    await d.shot(page, `${tag}-1-run-before`);
    // Judge step 2 as NG with a note (the real controls: result group of step 2, note box).
    await page
      .getByRole('group', { name: L.result })
      .getByRole('button', { name: L.ng })
      .click();
    const note = `Unit missing from the list ${Date.now()}`;
    await page.locator('#step-note-1').fill(note);
    await d.shot(page, `${tag}-2-step2-ng`);
    const logBtn = page.getByRole('button', { name: L.logDefect });
    check('Log defect button shows on the NG step', await logBtn.isVisible());
    await logBtn.click();
    const dialog = page.getByRole('dialog').first();
    await dialog.getByText(L.attach).waitFor();
    await page.waitForTimeout(2000);
    check('dialog names the failing step', await dialog.getByText(L.stepTag).first().isVisible());
    check(
      'role tag: expected screen',
      await dialog.getByText(L.expected, { exact: true }).first().isVisible(),
    );
    check(
      'role tag: actual screen',
      await dialog.getByText(L.actual, { exact: true }).first().isVisible(),
    );
    const box = await dialog.boundingBox();
    const titleBox = await dialog.getByLabel(new RegExp(L.title)).first().boundingBox();
    const sevBox = await dialog.getByText(L.severity, { exact: true }).first().boundingBox();
    check(
      'two columns (title and attachments left, severity and team right)',
      sevBox && titleBox && sevBox.x > titleBox.x + titleBox.width,
      `dialog ${Math.round(box.width)}px wide`,
    );
    await d.shot(page, `${tag}-3-dialog`);
    const title = `[AO-007] Unit missing after pairing ${Date.now()}`;
    await dialog.getByLabel(new RegExp(L.title)).first().fill(title);
    await dialog.getByRole('button', { name: L.create }).click();
    await dialog.waitFor({ state: 'hidden', timeout: 20000 });
    await d.shot(page, `${tag}-4-after-create`);

    // Read-only second view: the stored defect.
    const list = await d.api(
      page,
      'GET',
      `/projects/${pid}/defects?q=${encodeURIComponent(title)}`,
    );
    const item = (list.items || list).find((x) => x.title === title);
    check('defect exists in the API', item);
    if (item) {
      const def = await d.api(page, 'GET', `/projects/${pid}/defects/${item.id}`);
      check(
        'defect links the run case',
        def.links.some((l) => l.runCaseId === rc.id),
        def.key,
      );
      check('source step is 2 (index 1)', def.sourceStepIndex === 1);
      const roles = def.attachments.map((a) => a.role).sort();
      check(
        'copied files carry roles expected_screen + actual_screen',
        roles.includes('expected_screen') && roles.includes('actual_screen'),
        roles.join(','),
      );
      check(
        'copies are new attachments (ids differ from the sources)',
        def.attachments.length >= 2 && def.attachments.every((a) => !sourceIds.has(a.id)),
      );
      d.note(`${tag}-defect`, def);
    }

    // Keep/remove prompt: add a file in the dialog, cancel, remove it.
    await d.go(page, `/projects/${pid}/runs/${run.id}?case=${rc.id}`, 2000);
    await page.getByRole('button', { name: L.logDefect }).click();
    const dlg2 = page.getByRole('dialog').first();
    await dlg2.getByText(L.attach).waitFor();
    const before = (await q('run_case', rc.id)).filter((x) => x.stepIndex === 1).length;
    await dlg2
      .getByLabel(L.addFile)
      .setInputFiles({
        name: 'extra.png',
        mimeType: 'image/png',
        buffer: d.tinyPng([40, 40, 200]),
      });
    await page.waitForTimeout(2500);
    check(
      'added file is saved as step evidence at once',
      (await q('run_case', rc.id)).filter((x) => x.stepIndex === 1).length === before + 1,
    );
    await dlg2.getByRole('button', { name: L.cancel }).click();
    const prompt = page.getByRole('alertdialog');
    await prompt.waitFor();
    check('keep/remove prompt appears on cancel', await prompt.isVisible());
    await d.shot(page, `${tag}-5-keep-prompt`);
    await prompt.getByRole('button', { name: L.remove }).click();
    await page.waitForTimeout(2000);
    check(
      'Remove deletes the file again',
      (await q('run_case', rc.id)).filter((x) => x.stepIndex === 1).length === before,
    );
    await d.shot(page, `${tag}-6-after-remove`);
  } catch (err) {
    check('script ran to the end', false, err.message.split('\n')[0]);
    await d.shot(page, `${tag}-failure`).catch(() => {});
  } finally {
    d.note(`${tag}-checks`, { lang, run: run.code, case: 'AO-007', checks });
    await s.close();
  }
  process.exit(checks.every((c) => c.ok) ? 0 : 1);
})();
