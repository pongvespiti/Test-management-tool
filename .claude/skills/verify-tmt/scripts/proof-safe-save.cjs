#!/usr/bin/env node
/**
 * Regression of safe saving of results (PENDING A38: C1-C4 and the two reviews) in a real browser:
 * Thai keys, save bar messages, server error, lost reply, expired session, offline, two people,
 * refused saves, bulk set. It WRITES results and expects the untouched demo data: run it once on a
 * fresh launch (`launch.sh`). Thai UI. Network faults are injected in the browser.
 *
 * Usage: source scripts/env.sh; node scripts/proof-safe-save.cjs [scenario ...]   (none = all)
 * Exit 0 only when every check passed. Screenshots `safe-*.png` and `safe-save.json` go to the
 * evidence folder.
 */
const d = require('./drive.cjs');
const WEB = d.cfg.web;
const results = [];
const check = (name, ok, extra) => {
  results.push({ ok: !!ok, name, extra: extra ?? '' });
  console.log(ok ? 'PASS' : 'FAIL', name, extra ?? '');
};
const shot = (p, n) => d.shot(p, `safe-${n}`);
const open = (role) => d.open({ role, lang: 'th', width: 1440, height: 900 });
/** Project id and, per run code, the run id and case ids by display id (filled before the scenarios). */
let project = 0;
const runs = {};
const runId = (code) => runs[code].id;
const caseId = (code, displayId) => runs[code].cases[displayId];
const url = (code, displayId) =>
  `/projects/${project}/runs/${runId(code)}?case=${caseId(code, displayId)}`;
const casePath = (code, displayId) => `/projects/${project}/run-cases/${caseId(code, displayId)}`;
const resultPath = (code, displayId) => `**/run-cases/${caseId(code, displayId)}/result`;
const onCase = (page, code, displayId) => page.url().includes(`case=${caseId(code, displayId)}`);
const history = async (p, code, displayId) =>
  (await d.api(p, 'GET', casePath(code, displayId))).history;
const record = (p, code, displayId, body) =>
  d.api(p, 'PUT', `${casePath(code, displayId)}/result`, body);
const line = (p, re) => p.getByText(re).first();
const settle = (p, ms = 1200) => p.waitForTimeout(ms);
const actual = (p) => p.locator('[id^="actual-"]');
const saveBtn = (p) => p.getByRole('button', { name: 'บันทึก', exact: true });
const nextBtn = (p) => p.getByRole('button', { name: /บันทึก.*ถัดไป/ });
const resultBtn = (p, name) =>
  p.getByRole('group', { name: 'ผล', exact: true }).getByRole('button', { name, exact: true });
const thaiKey = async (p, key, code, vk) => {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key,
    code,
    text: key,
    windowsVirtualKeyCode: vk,
  });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk });
  await cdp.detach();
};
const fill = async (p, status, text) => {
  await resultBtn(p, status).click();
  await actual(p).fill(text);
};
const login = async (p, username) => {
  await p.getByLabel('ชื่อผู้ใช้').fill(username);
  await p.locator('input[type="password"]').fill(d.cfg.userPassword);
  await p.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
  await p.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });
  await settle(p, 2500);
};
const scenarios = {};

// 1. Thai keys and the messages of the save bar (run 9).
scenarios.keys = async () => {
  const s = await open('lead');
  const p = s.page;
  await d.go(p, url('RUN-9', 'AO-007'));
  await p.locator('body').click({ position: { x: 5, y: 890 } });
  await thaiKey(p, '\u0e37', 'KeyN', 78);
  check(
    'Thai key with code KeyN chooses NG',
    (await resultBtn(p, 'NG').getAttribute('aria-pressed')) === 'true',
  );
  await thaiKey(p, '\u0e19', 'KeyO', 79);
  check(
    'Thai key with code KeyO chooses OK',
    (await resultBtn(p, 'OK').getAttribute('aria-pressed')) === 'true',
  );
  await thaiKey(p, '\u0e48', 'KeyJ', 74);
  await settle(p, 800);
  check('Thai key with code KeyJ moves down', onCase(p, 'RUN-9', 'AO-001'), p.url());
  await thaiKey(p, '\u0e32', 'KeyK', 75);
  await settle(p, 800);
  check('Thai key with code KeyK moves up', onCase(p, 'RUN-9', 'AO-007'), p.url());
  await d.go(p, url('RUN-9', 'AO-001'));
  await p.locator('body').click({ position: { x: 5, y: 890 } });
  await thaiKey(p, '\u0e48', 'KeyJ', 74);
  await thaiKey(p, '\u0e37', 'KeyN', 78);
  await settle(p, 1500);
  check(
    'a key pressed right after J lands on the next case',
    onCase(p, 'RUN-9', 'AO-002') &&
      (await resultBtn(p, 'NG').getAttribute('aria-pressed')) === 'true',
    p.url(),
  );
  await resultBtn(p, 'NG').waitFor();
  await d.go(p, url('RUN-9', 'AO-001'));
  await p.locator('body').click({ position: { x: 5, y: 890 } });
  await p.keyboard.press('Enter');
  await line(p, /เลือกผลก่อนบันทึก/).waitFor({ timeout: 5000 });
  check(
    'Enter without a result stays and says so',
    onCase(p, 'RUN-9', 'AO-001') && (await history(p, 'RUN-9', 'AO-001')).length === 0,
  );
  await shot(p, '01-enter-without-result');
  await s.close();
};
scenarios.suggest = async () => {
  const s = await open('lead');
  const p = s.page;
  await d.go(p, url('RUN-9', 'AO-007'));
  const step1 = p.locator('[data-step-row]').first();
  await step1.getByRole('button', { name: 'NG', exact: true }).click();
  await settle(p, 500);
  await shot(p, '02-suggested-ng-steps-open');
  await p.getByRole('button', { name: /บันทึกเป็น NG และถัดไป/ }).click();
  await settle(p, 800);
  check(
    'NG step without a note: stays on the case, nothing sent',
    onCase(p, 'RUN-9', 'AO-007') && (await history(p, 'RUN-9', 'AO-007')).length === 0,
  );
  await shot(p, '17-ng-step-needs-a-note');
  check(
    'NG suggested at once, open steps counted',
    (await line(p, /ยังไม่ตัดสิน/).isVisible()) &&
      (await p.getByRole('button', { name: /บันทึกเป็น NG และถัดไป/ }).isVisible()),
  );
  await resultBtn(p, 'OK').click();
  await settle(p, 500);
  await shot(p, '03-chosen-differs-from-steps');
  check(
    'a chosen result wins and the difference is said',
    await line(p, /แต่ผลเคสเป็น OK/).isVisible(),
  );
  await s.close();
};
// 2. Server error.
scenarios.server = async () => {
  const s = await open('lead');
  const p = s.page;
  await d.go(p, url('RUN-9', 'AO-001'));
  await p.route(resultPath('RUN-9', 'AO-001'), (r) =>
    r.fulfill({
      status: 500,
      contentType: 'application/json',
      body: '{"error":{"code":"INTERNAL","message":"x"}}',
    }),
  );
  await fill(p, 'OK', 'Server error case');
  await saveBtn(p).click();
  await line(p, /ยังไม่ได้บันทึก 1/).waitFor({ timeout: 8000 });
  check(
    'server error: the text stays on screen',
    (await actual(p).inputValue()) === 'Server error case',
  );
  await p
    .getByRole('button', { name: 'แสดง' })
    .click()
    .catch(() => {});
  await shot(p, '04-server-error-not-saved');
  await p.unroute(resultPath('RUN-9', 'AO-001'));
  await p.getByRole('button', { name: 'ลองอีกครั้ง' }).click();
  await line(p, /บันทึก \S+ แล้ว/).waitFor({ timeout: 8000 });
  await shot(p, '05-saved-after-retry');
  const h = await history(p, 'RUN-9', 'AO-001');
  check(
    'server error: saved once after retry',
    h.length === 1 && h[0].actualResult === 'Server error case',
    JSON.stringify(h.map((x) => x.status)),
  );
  await s.close();
};
// 3. Lost reply: the server saved, the browser never heard.
scenarios.lost = async () => {
  const s = await open('lead');
  const p = s.page;
  await d.go(p, url('RUN-9', 'AO-002'));
  await p.route(resultPath('RUN-9', 'AO-002'), async (r) => {
    await r.fetch();
    await r.abort();
  });
  await fill(p, 'NG', 'Reply lost');
  await saveBtn(p).click();
  await line(p, /ยังไม่ได้บันทึก 1/).waitFor({ timeout: 8000 });
  await p.unroute(resultPath('RUN-9', 'AO-002'));
  await p.getByRole('button', { name: 'ลองอีกครั้ง' }).click();
  await line(p, /บันทึก \S+ แล้ว/).waitFor({ timeout: 8000 });
  const h = await history(p, 'RUN-9', 'AO-002');
  check(
    'lost reply: one history row, no conflict',
    h.length === 1 && !(await p.getByRole('dialog').isVisible()),
    String(h.length),
  );
  await s.close();
};
// 4. Expired session, another person signs in, then the writer.
scenarios.session = async () => {
  const s = await open('lead');
  const p = s.page;
  await d.go(p, url('RUN-9', 'AO-003'));
  await fill(p, 'OK', 'Typed before the session ended');
  await s.ctx.clearCookies();
  await saveBtn(p).click();
  await p.waitForURL(/\/login/, { timeout: 15000 });
  await settle(p);
  await shot(p, '06-login-results-waiting');
  check(
    'expired session: login page says results wait',
    await line(p, /ยังไม่ได้บันทึก/).isVisible(),
  );
  const sent = [];
  p.on('request', (r) => {
    if (r.method() === 'PUT' && r.url().includes('/result')) sent.push(r.url());
  });
  await login(p, 'demo.tester');
  await d.go(p, url('RUN-9', 'AO-003'));
  check(
    'another person neither sends nor sees it',
    sent.length === 0 &&
      (await actual(p).inputValue()) === '' &&
      (await history(p, 'RUN-9', 'AO-003')).length === 0,
  );
  await s.ctx.clearCookies();
  await p.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
  await login(p, 'demo.lead');
  const h = await history(p, 'RUN-9', 'AO-003');
  check(
    'signed in again: sent once, under the writer',
    h.length === 1 &&
      h[0].actualResult === 'Typed before the session ended' &&
      h[0].executedBy.username === 'demo.lead',
    JSON.stringify(h.map((x) => x.executedBy.username)),
  );
  await s.close();
};
// 5. Offline, tab closed, opened again.
scenarios.offline = async () => {
  const s = await open('lead');
  let p = s.page;
  await d.go(p, url('RUN-9', 'AO-004'));
  await s.ctx.setOffline(true);
  await fill(p, 'OK', 'Typed offline');
  await saveBtn(p).click();
  await line(p, /ยังไม่ได้บันทึก 1/).waitFor({ timeout: 10000 });
  await shot(p, '07-offline-not-saved');
  await p.close();
  await s.ctx.setOffline(false);
  p = await s.ctx.newPage();
  await d.go(p, `/projects/${project}/runs`, 3000);
  const h = await history(p, 'RUN-9', 'AO-004');
  check(
    'offline and tab closed: sent after opening again (any page)',
    h.length === 1 && h[0].actualResult === 'Typed offline',
    String(h.length),
  );
  await s.close();
};
// 6. Two people: keep theirs, use the draft; then the held question after save and next.
scenarios.two = async () => {
  const a = await open('lead');
  const b = await open('tester');
  const p = a.page;
  await d.go(p, url('RUN-9', 'AO-005'));
  await d.go(b.page, `/projects/${project}/runs`);
  await record(b.page, 'RUN-9', 'AO-005', { status: 'ng', actualResult: 'Stays at 25.0' });
  await fill(p, 'OK', 'Changes to 24.0');
  await saveBtn(p).click();
  const dialog = p.getByRole('dialog');
  await dialog.waitFor({ timeout: 8000 });
  await settle(p, 500);
  await shot(p, '08-conflict-question');
  check(
    'two people: refused and asked, nothing written',
    (await history(p, 'RUN-9', 'AO-005')).length === 1,
  );
  await dialog.getByRole('button', { name: /เก็บผล NG/ }).click();
  await settle(p);
  await shot(p, '09-draft-kept-on-computer');
  check(
    'keep theirs: still one row, draft offered',
    (await history(p, 'RUN-9', 'AO-005')).length === 1 &&
      (await line(p, /มีร่างในเครื่องนี้/).isVisible()),
  );
  await p.getByRole('button', { name: 'ใช้ร่าง' }).click();
  await saveBtn(p).click();
  await settle(p, 2500);
  let h = await history(p, 'RUN-9', 'AO-005');
  check(
    'use the draft then save: mine on top, theirs in history',
    h.length === 2 && h[0].status === 'ok' && h[1].status === 'ng',
    JSON.stringify(h.map((x) => x.status)),
  );

  await d.go(p, url('RUN-9', 'AO-006'));
  await record(b.page, 'RUN-9', 'AO-006', { status: 'blocked' });
  await resultBtn(p, 'OK').click();
  await nextBtn(p).click();
  await settle(p, 2500);
  check(
    'save and next conflict: no dialog over another case',
    !(await p.getByRole('dialog').isVisible()),
  );
  await shot(p, '10-needs-your-choice');
  await p.getByRole('button', { name: 'เลือก', exact: true }).click();
  await p.getByRole('button', { name: /ใช้ผล OK/ }).click();
  await settle(p, 2500);
  h = await history(p, 'RUN-9', 'AO-006');
  check(
    'use mine: saved on top',
    h.length === 2 && h[0].status === 'ok',
    JSON.stringify(h.map((x) => x.status)),
  );
  await a.close();
  await b.close();
};
// 7. Plan no longer takes it (the answer is simulated), and the My work note.
scenarios.refused = async () => {
  const s = await open('lead');
  const p = s.page;
  await d.go(p, url('RUN-1', 'UO-010'));
  await p.route(resultPath('RUN-1', 'UO-010'), (r) =>
    r.fulfill({
      status: 409,
      contentType: 'application/json',
      body: '{"error":{"code":"PLAN_LOCKED","message":"The test plan is completed"}}',
    }),
  );
  await fill(p, 'OK', 'Too late');
  await saveBtn(p).click();
  await line(p, /บันทึกไม่ได้/).waitFor({ timeout: 8000 });
  await shot(p, '11-cannot-be-saved');
  check(
    'refused for good: text kept, copy and delete offered',
    await p.getByRole('button', { name: 'คัดลอกที่พิมพ์ไว้' }).isVisible(),
  );
  await p.getByRole('button', { name: 'ลบ', exact: true }).last().click();
  await p.getByRole('alertdialog').getByRole('button', { name: 'ลบ' }).click();
  await p.unroute(resultPath('RUN-1', 'UO-010'));
  await p.route('**/run-cases/*/result', (r) =>
    r.fulfill({
      status: 500,
      contentType: 'application/json',
      body: '{"error":{"code":"INTERNAL","message":"x"}}',
    }),
  );
  await d.go(p, url('RUN-7', 'AP-003'));
  await fill(p, 'OK', 'Waiting');
  await saveBtn(p).click();
  await line(p, /ยังไม่ได้บันทึก 1/).waitFor({ timeout: 8000 });
  await d.go(p, `/projects/${project}/my-work`);
  await shot(p, '12-my-work-note');
  check('My work says a result is not saved', await line(p, /ยังไม่ได้บันทึก/).isVisible());
  await s.close();
};
// 8. Bulk with a case recorded meanwhile.
scenarios.bulk = async () => {
  const a = await open('lead');
  const b = await open('tester');
  const p = a.page;
  await d.go(p, url('RUN-4', 'AO-001'));
  await d.go(b.page, `/projects/${project}/runs`);
  await record(b.page, 'RUN-4', 'AO-002', { status: 'ng', actualResult: 'Seen by another tester' });
  for (const id of ['AO-001', 'AO-002'])
    await p.getByRole('checkbox', { name: `เลือก ${id}` }).click();
  await settle(p, 500);
  await p.getByRole('button', { name: 'ตั้งผล' }).click();
  await p
    .getByRole('menuitem')
    .filter({ hasText: /Blocked|บล็อก/i })
    .click();
  const confirm = p.getByRole('alertdialog');
  for (let i = 0; i < 2; i++) {
    await confirm.waitFor({ timeout: 8000 });
    await settle(p, 500);
    const text = await confirm.innerText();
    if (/มีคนบันทึก/.test(text)) break;
    await confirm.getByRole('button').last().click();
    await settle(p, 800);
  }
  await shot(p, '13-bulk-recorded-by-somebody-else');
  check(
    'bulk: the changed case is left and asked about',
    (await history(p, 'RUN-4', 'AO-002'))[0].status === 'ng' &&
      (await history(p, 'RUN-4', 'AO-001'))[0].status === 'blocked',
  );
  await a.close();
  await b.close();
};
// 9. The remaining messages: Enter without a result (page at the top), saving, the same answer, a full disk.
scenarios.rest = async () => {
  const a = await open('lead');
  const b = await open('tester');
  const p = a.page;
  await d.go(p, url('RUN-2', 'UO-007'));
  await p.locator('body').click({ position: { x: 5, y: 890 } });
  await p.keyboard.press('Enter');
  const alert = line(p, /เลือกผลก่อนบันทึก/);
  await alert.waitFor({ timeout: 5000 });
  await settle(p, 600);
  const box = await alert.boundingBox();
  check(
    'Enter at the top of the page: the message is in the window',
    !!box && box.y + box.height <= 900,
    JSON.stringify(box && { y: Math.round(box.y) }),
  );
  await shot(p, '01-enter-without-result');
  await p.route(resultPath('RUN-2', 'UO-007'), async (r) => {
    await new Promise((ok) => setTimeout(ok, 4000));
    await r.continue();
  });
  await fill(p, 'OK', 'Slow network');
  await saveBtn(p).click();
  await settle(p, 800);
  await shot(p, '14-saving');
  check('saving is said', await line(p, /กำลังบันทึก/).isVisible());
  await line(p, /บันทึก UO-007 แล้ว/).waitFor({ timeout: 10000 });
  await d.go(p, url('RUN-7', 'AP-003'));
  await d.go(b.page, `/projects/${project}/runs`);
  await record(b.page, 'RUN-7', 'AP-003', { status: 'ok' });
  await resultBtn(p, 'OK').click();
  await saveBtn(p).click();
  await line(p, /บันทึก .*ไว้แล้ว/).waitFor({ timeout: 8000 });
  await settle(p, 700);
  await shot(p, '15-same-answer-already-recorded');
  check(
    'the same answer: no question, nothing more written',
    (await history(p, 'RUN-7', 'AP-003')).length === 1 &&
      !(await p.getByRole('dialog').isVisible()),
  );
  await d.go(p, url('RUN-1', 'UO-010'));
  await p.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.startsWith('tmt:unsent:')) throw new Error('full');
      return set.call(this, k, v);
    };
  });
  await p.route(resultPath('RUN-1', 'UO-010'), (r) =>
    r.fulfill({
      status: 500,
      contentType: 'application/json',
      body: '{"error":{"code":"INTERNAL","message":"x"}}',
    }),
  );
  await fill(p, 'OK', 'No room');
  await saveBtn(p).click();
  await line(p, /เก็บผลไว้ไม่ได้/).waitFor({ timeout: 8000 });
  await shot(p, '16-could-not-keep');
  check('a full browser store is said', true);
  await a.close();
  await b.close();
};
(async () => {
  const s = await open('lead');
  const found = await d.api(s.page, 'GET', '/projects');
  project = found[0].id;
  const list = await d.api(s.page, 'GET', `/projects/${project}/runs?pageSize=100`);
  for (const run of list.items || list) {
    const cases = await d.api(s.page, 'GET', `/projects/${project}/runs/${run.id}/cases`);
    runs[run.code] = {
      id: run.id,
      cases: Object.fromEntries(cases.map((c) => [c.displayId, c.id])),
    };
  }
  await s.close();
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(scenarios);
  for (const name of names) {
    try {
      if (!scenarios[name])
        throw new Error(`unknown scenario (${Object.keys(scenarios).join(', ')})`);
      await scenarios[name]();
    } catch (e) {
      check(`${name} crashed`, false, String(e.message).slice(0, 400));
    }
  }
  d.note('safe-save', results);
  const failed = results.filter((r) => !r.ok).length;
  console.log(`${results.length - failed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
