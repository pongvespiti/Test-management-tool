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
/** A run with every case tested offers the judgement first; this brings the result buttons back. */
const editResult = async (p) => {
  const edit = p.getByRole('button', { name: 'แก้ผลเคสนี้' });
  await p.locator('[id^="actual-"]').waitFor({ timeout: 30000 });
  if (await edit.isVisible()) await edit.click();
};
const fill = async (p, status, text) => {
  await editResult(p);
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
/** The window of "Set result": the result, "replace" when it has to be picked, and the confirm. */
const bulkWindow = (p) => p.getByRole('dialog', { name: 'ตั้งผล' });
const confirmBulk = (p) => bulkWindow(p).locator('button[type="submit"]').click();
const openBulk = async (p, status) => {
  await p.getByRole('button', { name: 'ตั้งผล' }).click();
  await bulkWindow(p).getByRole('button', { name: status }).click();
  const replace = bulkWindow(p).getByRole('radio', { name: /^แทนผล/ });
  const onlyUntested = bulkWindow(p).getByRole('radio', { name: /^เฉพาะ/ });
  if ((await replace.count()) && !(await onlyUntested.count())) await replace.click();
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
  await openBulk(p, /Blocked|บล็อก/i);
  await confirmBulk(p);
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
// 10. A bulk save that loses its reply, then a colleague records on top and the writer presses again.
const bulkRetry = async ({ run, first, second, reconnect }) => {
  const a = await open('lead');
  const b = await open('tester');
  const p = a.page;
  const rows = async (id) => history(b.page, run, id);
  await d.go(p, url(run, first));
  await d.go(b.page, `/projects/${project}/runs`);
  const before = [(await rows(first)).length, (await rows(second)).length];
  const sent = [];
  p.on('request', (r) => {
    if (r.url().endsWith('/results/bulk')) sent.push(r.postDataJSON());
  });
  const pattern = `**/runs/${runId(run)}/results/bulk`;
  // The server gets the request and saves; the browser never hears the answer.
  let landed;
  const done = new Promise((ok) => (landed = ok));
  await p.route(pattern, async (r) => {
    const answer = await r.fetch();
    await r.abort();
    landed(answer.status());
  });
  for (const id of [first, second]) await p.getByRole('checkbox', { name: `เลือก ${id}` }).click();
  const setBlocked = async () => {
    // A save without an answer leaves the window open: confirming again is the retry.
    if (!(await bulkWindow(p).isVisible())) await openBulk(p, /Blocked|บล็อก/i);
    await confirmBulk(p);
    await settle(p, 2000);
  };
  await setBlocked();
  const status = await done;
  await p.unroute(pattern);
  const label = reconnect ? 'bulk, connection lost and back' : 'bulk, reply lost';
  check(
    `${label}: the server had saved both`,
    status === 200 && (await rows(first))[0].status === 'blocked',
    String(status),
  );
  if (reconnect) await a.ctx.setOffline(true);
  await record(b.page, run, first, {
    status: 'ng',
    actualResult: 'Recorded by the colleague on top',
  });
  if (reconnect) {
    // Longer than the cache counts as fresh, so coming back online reads the list again.
    await settle(p, 16000);
    await a.ctx.setOffline(false);
    await settle(p, 3000);
  }
  await setBlocked();
  await shot(p, reconnect ? '19-bulk-connection-back' : '18-bulk-reply-lost-retried');
  check(
    `${label}: the retry carries the same save key`,
    sent.length === 2 && sent[1].clientKey === sent[0].clientKey,
    JSON.stringify(sent.map((x) => x.clientKey.slice(0, 6))),
  );
  const [one, two] = [await rows(first), await rows(second)];
  check(
    `${label}: the colleague's result stays on top, no question`,
    one[0].status === 'ng' && !(await p.getByRole('alertdialog').isVisible()),
    one[0].status,
  );
  check(
    `${label}: each case was written once by the bulk save`,
    one.length === before[0] + 2 && two.length === before[1] + 1,
    `${one.length - before[0]} and ${two.length - before[1]} new rows`,
  );
  await a.close();
  await b.close();
};
scenarios.bulkLost = () => bulkRetry({ run: 'RUN-8', first: 'AP-001', second: 'AP-002' });
scenarios.bulkReconnect = () =>
  bulkRetry({ run: 'RUN-8', first: 'AP-003', second: 'AP-004', reconnect: true });

// 11. A person without the right signs in on the writer's computer, then the writer again.
scenarios.noRight = async () => {
  const s = await open('lead');
  const p = s.page;
  const reader = await open('lead');
  const read = (run, id) => history(reader.page, run, id);
  const typed = 'Typed by the lead before the viewer came';
  await d.go(p, url('RUN-3', 'MB-004'));
  // For the whole browser: a second tab of the writer would send the waiting result at once.
  await s.ctx.route(resultPath('RUN-3', 'MB-004'), (r) => r.abort());
  await fill(p, 'OK', typed);
  await saveBtn(p).click();
  await line(p, /ยังไม่ได้บันทึก 1/).waitFor({ timeout: 8000 });
  // Another tab of the same browser: the lead signs out there and the viewer signs in.
  const other = await s.ctx.newPage();
  await d.go(other, `/projects/${project}/runs`);
  await d.api(other, 'POST', '/auth/logout');
  await other.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
  await login(other, 'demo.viewer');
  const answers = [];
  p.on('response', (r) => {
    if (r.url().endsWith('/result')) answers.push(r.status());
  });
  await s.ctx.unroute(resultPath('RUN-3', 'MB-004'));
  // The timer may have sent it already; pressing "Try again" sends it either way.
  await p
    .getByRole('button', { name: 'ลองอีกครั้ง' })
    .click({ timeout: 5000 })
    .catch(() => {});
  await settle(p, 2000);
  await shot(p, '20-viewer-signed-in-writer-tab');
  check(
    'no right: the server refuses the send under the viewer',
    answers.includes(403),
    JSON.stringify(answers),
  );
  check(
    'no right: the result still waits, it is not "cannot be saved"',
    (await line(p, /ยังไม่ได้บันทึก 1/).isVisible()) &&
      !(await line(p, /บันทึกไม่ได้/).isVisible()),
  );
  check('no right: nothing was written', (await read('RUN-3', 'MB-004')).length === 0);
  await d.api(other, 'POST', '/auth/logout');
  await other.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
  await login(other, 'demo.lead');
  await settle(other, 2000);
  const h = await read('RUN-3', 'MB-004');
  check(
    'no right: the writer signs in again, saved once with the typed text',
    h.length === 1 && h[0].actualResult === typed && h[0].executedBy.username === 'demo.lead',
    JSON.stringify(h.map((x) => [x.executedBy.username, x.status])),
  );
  await p.reload({ waitUntil: 'networkidle' });
  await settle(p);
  check(
    'no right: the writer tab has nothing left waiting',
    !(await line(p, /ยังไม่ได้บันทึก \d/).isVisible()),
  );
  await s.close();

  // The same with an ended session and the sign-in page (nothing is sent under the viewer).
  const t = await open('lead');
  const q = t.page;
  const sent = [];
  await d.go(q, url('RUN-6', 'AO-005'));
  await fill(q, 'NG', 'Typed before the session ended, viewer next');
  await t.ctx.clearCookies();
  await saveBtn(q).click();
  await q.waitForURL(/\/login/, { timeout: 15000 });
  await settle(q);
  q.on('request', (r) => {
    if (r.method() === 'PUT' && r.url().endsWith('/result')) sent.push(r.url());
  });
  await login(q, 'demo.viewer');
  check(
    'no right: the viewer sends nothing from the sign-in page',
    sent.length === 0 && (await read('RUN-6', 'AO-005')).length === 0,
  );
  await t.ctx.clearCookies();
  await q.goto(`${WEB}/login`, { waitUntil: 'networkidle' });
  await login(q, 'demo.lead');
  const after = await read('RUN-6', 'AO-005');
  check(
    'no right: then the writer signs in and it is saved once',
    after.length === 1 && after[0].status === 'ng' && after[0].executedBy.username === 'demo.lead',
    JSON.stringify(after.map((x) => [x.executedBy.username, x.status])),
  );
  await t.close();
  await reader.close();
};

// 12. "Use my result" after a conflict: nothing of the colleague's stays in the saved data.
const useMine = async ({ run, touchStep }) => {
  const id = 'AO-007';
  const a = await open('lead');
  const b = await open('tester');
  const p = a.page;
  const detail = () => d.api(b.page, 'GET', casePath(run, id));
  await d.go(p, url(run, id));
  await d.go(b.page, `/projects/${project}/runs`);
  const before = (await detail()).history.length;
  await record(b.page, run, id, {
    status: 'ng',
    actualResult: 'Theirs actual',
    remark: 'Theirs remark',
    elapsedSec: 900,
    waitingSec: 300,
    stepResults: [1, 2, 3, 4].map((n) => ({ status: 'ng', actual: `Theirs step ${n}` })),
  });
  if (touchStep)
    await p
      .locator('[data-step-row]')
      .first()
      .getByRole('button', { name: 'OK', exact: true })
      .click();
  await fill(p, 'OK', 'Mine actual');
  await saveBtn(p).click();
  const dialog = p.getByRole('dialog');
  await dialog.waitFor({ timeout: 8000 });
  await shot(p, `21-use-mine-question-${run}`);
  await dialog.getByRole('button', { name: /ใช้ผล OK/ }).click();
  await settle(p, 2500);
  const now = await detail();
  const [mine, theirs] = now.history;
  const label = touchStep ? 'use mine, one step entered' : 'use mine, no step entered';
  const steps = (r) => (r.stepResults ?? []).map((s) => `${s.status}:${s.actual}`).join(',');
  const wanted = touchStep ? 'ok:,untested:,untested:,untested:' : '';
  for (const [where, r, remark, by] of [
    ['run case', now, now.resultRemark, now.executedBy],
    ['history', mine, mine.remark, mine.executedBy],
  ]) {
    check(
      `${label}: the ${where} holds only the writer's values`,
      r.status === 'ok' &&
        r.actualResult === 'Mine actual' &&
        !remark &&
        steps(r) === wanted &&
        (r.elapsedSec ?? 0) < 900 &&
        !r.waitingSec &&
        by.username === 'demo.lead',
      JSON.stringify([
        r.status,
        r.actualResult,
        remark,
        steps(r),
        r.elapsedSec,
        r.waitingSec,
        by.username,
      ]),
    );
  }
  check(
    `${label}: the colleague's result is intact below`,
    now.history.length === before + 2 &&
      theirs.status === 'ng' &&
      theirs.actualResult === 'Theirs actual' &&
      theirs.remark === 'Theirs remark' &&
      theirs.elapsedSec === 900 &&
      theirs.waitingSec === 300 &&
      steps(theirs) === [1, 2, 3, 4].map((n) => `ng:Theirs step ${n}`).join(','),
    `${now.history.length - before} new rows`,
  );
  await a.close();
  await b.close();
};
scenarios.useMine = async () => {
  await useMine({ run: 'RUN-4', touchStep: false });
  await useMine({ run: 'RUN-6', touchStep: true });
};
// 12. Undo and the scope of a bulk result. Uses cases still untested when it runs.
const untested = async (p, count) => {
  for (const code of Object.keys(runs)) {
    const cases = await d.api(p, 'GET', `/projects/${project}/runs/${runId(code)}/cases`);
    const free = cases.filter((c) => c.status === 'untested').map((c) => c.displayId);
    if (free.length >= count) return { code, ids: free.slice(0, count) };
  }
  throw new Error(`no run has ${count} untested cases left`);
};
const caseNow = async (p, code, displayId) => d.api(p, 'GET', casePath(code, displayId));
const undoBtn = (p) => p.getByRole('button', { name: 'เลิกทำ', exact: true });

scenarios.undo = async () => {
  const s = await open('lead');
  const p = s.page;
  const { code, ids } = await untested(p, 1);
  const [id] = ids;
  await d.go(p, url(code, id));
  await fill(p, 'OK', 'Undo me');
  await nextBtn(p).click();
  await undoBtn(p).click({ timeout: 8000 });
  await settle(p, 2000);
  let now = await caseNow(p, code, id);
  check(
    'undo: the result is taken back and the history keeps it, marked',
    now.status === 'untested' && now.history.length === 1 && !!now.history[0].undoneAt,
    `${now.status}, ${now.history.length} rows`,
  );
  check(
    'undo: the case is open again with what was typed',
    onCase(p, code, id) && (await actual(p).inputValue()) === 'Undo me',
  );
  await shot(p, '21-undone');
  await saveBtn(p).click();
  await settle(p, 2000);
  now = await caseNow(p, code, id);
  check(
    'undo: saving again asks nothing and is written',
    now.status === 'ok' && !(await p.getByRole('dialog').isVisible()),
    now.status,
  );
  await s.close();
};
scenarios.undoNoAnswer = async () => {
  const s = await open('lead');
  const p = s.page;
  const { code, ids } = await untested(p, 1);
  const [id] = ids;
  await d.go(p, url(code, id));
  // The server saves; the browser never hears it.
  await p.route(resultPath(code, id), async (r) => {
    await r.fetch();
    await r.abort();
  });
  await fill(p, 'OK', 'Undo before the answer');
  await nextBtn(p).click();
  await undoBtn(p).click({ timeout: 8000 });
  await settle(p, 1000);
  await p.unroute(resultPath(code, id));
  await p.reload({ waitUntil: 'networkidle' });
  await settle(p, 3000);
  const now = await caseNow(p, code, id);
  check(
    'undo before the answer, after a reload: one history row, undone, case untested',
    now.status === 'untested' && now.history.length === 1 && !!now.history[0].undoneAt,
    `${now.status}, ${now.history.length} rows`,
  );
  await d.go(p, url(code, id));
  await settle(p, 1500);
  const typed = await actual(p).inputValue();
  check(
    'undo before the answer: what was typed is still in the form',
    typed === 'Undo before the answer',
    JSON.stringify(typed),
  );
  await s.close();
};
scenarios.undoOverColleague = async () => {
  const a = await open('lead');
  const b = await open('tester');
  const p = a.page;
  const [code, id] = ['RUN-5', 'AO-007'];
  await d.go(b.page, `/projects/${project}/runs`);
  await record(b.page, code, id, { status: 'ok', actualResult: 'Colleague first' });
  await d.go(p, url(code, id));
  await fill(p, /Blocked|บล็อก/, 'Mine on top');
  await nextBtn(p).click();
  await undoBtn(p).click({ timeout: 8000 });
  await settle(p, 2000);
  await actual(p).fill('Mine, changed');
  await saveBtn(p).click();
  await settle(p, 2000);
  const now = await caseNow(p, code, id);
  const kept = now.history.find((h) => h.actualResult === 'Colleague first');
  check(
    'undo over a colleague: saving again asks nothing, the colleague row stays below',
    now.actualResult === 'Mine, changed' &&
      !(await p.getByRole('dialog').isVisible()) &&
      !!kept &&
      !kept.undoneAt,
    `${now.status} ${now.actualResult}`,
  );
  await a.close();
  await b.close();
};
scenarios.bulkScope = async () => {
  const a = await open('lead');
  const b = await open('tester');
  const p = a.page;
  await d.go(p, `/projects/${project}/runs`);
  // Two cases of a run, put back to untested first.
  const [code, mine, theirs] = ['RUN-5', 'AO-001', 'AO-003'];
  for (const id of [mine, theirs]) await record(p, code, id, { status: 'untested' });
  const ids = [mine, theirs];
  await d.go(p, url(code, mine));
  await d.go(b.page, `/projects/${project}/runs`);
  await d.go(p, url(code, mine));
  for (const id of ids) await p.getByRole('checkbox', { name: `เลือก ${id}` }).click();
  await openBulk(p, /Blocked|บล็อก/i);
  await record(b.page, code, theirs, { status: 'ok', actualResult: 'Colleague, meanwhile' });
  await confirmBulk(p);
  await line(p, /ข้าม/).waitFor({ timeout: 8000 });
  await shot(p, '22-bulk-untested-only');
  check(
    'bulk, untested only: a result recorded meanwhile stays, the other is set',
    (await caseNow(p, code, theirs)).status === 'ok' &&
      (await caseNow(p, code, mine)).status === 'blocked',
  );
  await undoBtn(p).click();
  await settle(p, 2000);
  check(
    'bulk undo: only the case it set goes back',
    (await caseNow(p, code, mine)).status === 'untested' &&
      (await caseNow(p, code, theirs)).status === 'ok',
  );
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
