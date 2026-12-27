#!/usr/bin/env node
/* Playwright helper of the review copy. First: source $RR/env.sh
 * CLI:  node shot.cjs <role> <en|th> <1440|1280> <path> <name> [--full]      -> $RR/shots/<name>.png
 *       node shot.cjs api <role> <METHOD> </projects/..> [json]
 * Lib:  const h = require('./shot.cjs'); const s = await h.open({ role:'lead', lang:'th', width:1440 });
 *       await h.go(s.page,'/projects/3/runs'); await h.shot(s.page,'name'); s.problems; await s.close();
 * roles: lead manager tester dev viewer admin (or any username). Size 1440 = 1440x900, 1280 = 1280x720. */
const fs = require('fs'),
  path = require('path');
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const { WEB_URL, RR, SEED_USER_PASSWORD, INITIAL_ADMIN_PASSWORD } = process.env;
if (!RR) {
  console.error('source env.sh first');
  process.exit(2);
}
const USERS = {
  lead: 'demo.lead',
  manager: 'demo.manager',
  tester: 'demo.tester',
  dev: 'demo.dev1',
  viewer: 'demo.viewer',
};
async function login(role) {
  const username = USERS[role] ?? role;
  const r = await fetch(`${WEB_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-requested-with': 'tmt' },
    body: JSON.stringify({
      username,
      password: username === 'admin' ? INITIAL_ADMIN_PASSWORD : SEED_USER_PASSWORD,
    }),
  });
  if (!r.ok) throw new Error(`login ${username}: ${r.status} ${await r.text()}`);
  const [name, value] = r.headers.getSetCookie()[0].split(';')[0].split('=');
  return { name, value };
}
async function api(role, method, p, body) {
  const c = typeof role === 'string' ? await login(role) : role;
  const r = await fetch(`${WEB_URL}/api/v1${p}`, {
    method,
    headers: {
      'content-type': 'application/json',
      'x-requested-with': 'tmt',
      cookie: `${c.name}=${c.value}`,
    },
    body: body && JSON.stringify(body),
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${p}: ${r.status} ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : null;
}
async function open({ role = 'lead', lang = 'en', width = 1440 } = {}) {
  const c = await login(role),
    browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width, height: width === 1280 ? 720 : 900 },
    timezoneId: 'Asia/Bangkok',
    locale: lang === 'th' ? 'th-TH' : 'en-GB',
  });
  await context.addCookies([{ ...c, url: WEB_URL }]);
  await context.addInitScript((l) => localStorage.setItem('tmt.locale', l), lang);
  const page = await context.newPage(),
    problems = [];
  page.on(
    'console',
    (m) => m.type() === 'error' && problems.push(`console: ${m.text().slice(0, 200)}`),
  );
  page.on('pageerror', (e) => problems.push(`page: ${e.message.slice(0, 200)}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  return { page, context, browser, cookie: c, problems, close: () => browser.close() };
}
/** Opens a page and waits until it is settled; returns the milliseconds it took. */
async function go(page, p) {
  const t = Date.now();
  await page.goto(WEB_URL + p);
  await page.waitForLoadState('networkidle');
  await page
    .waitForFunction(() => !document.querySelector('[data-slot=skeleton],.animate-pulse'), null, {
      timeout: 15000,
    })
    .catch(() => console.warn('still loading:', p));
  await page.evaluate(() => document.fonts.ready);
  return Date.now() - t;
}
async function shot(page, name, opts = {}) {
  const f = path.join(RR, 'shots', `${name}.png`);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  await page.screenshot({ path: f, ...opts });
  return f;
}
module.exports = { login, api, open, go, shot };
if (require.main === module)
  (async () => {
    const [a, b, c, d, e, f] = process.argv.slice(2);
    if (a === 'api')
      return console.log(JSON.stringify(await api(b, c, d, e && JSON.parse(e)), null, 1));
    const s = await open({ role: a, lang: b, width: Number(c) });
    const ms = await go(s.page, d);
    console.log(await shot(s.page, e, { fullPage: f === '--full' }), `${ms} ms`, s.problems);
    await s.close();
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
