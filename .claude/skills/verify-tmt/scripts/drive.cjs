#!/usr/bin/env node
/**
 * Small Playwright library for driving the verified TMT web UI (and its API through the same
 * session). Settings come from the VERIFY_* variables of env.sh: run `source scripts/env.sh` first.
 *
 * As a library (from a recipe script next to it):
 *   const d = require('./drive.cjs');
 *   const s = await d.open({ role: 'lead', lang: 'en', width: 1440 });   // signed in, locale set
 *   await d.go(s.page, '/projects/1/defects?stuck=1');                    // waits until settled
 *   await d.shot(s.page, 'defects-stuck');                                // -> $VERIFY_EVIDENCE_DIR
 *   const rows = await d.api(s.page, 'GET', '/projects/1/defects');       // JSON with the session
 *   await s.close();
 *
 * As a CLI (one-off look):
 *   node drive.cjs shot <role> <en|th> <path> <name> [width]   screenshot of a page
 *   node drive.cjs text <role> <en|th> <path> [selector]       visible text of the page
 *   node drive.cjs api  <role> <METHOD> <apiPath> [jsonBody]   call the API as that user
 * Roles: lead, manager, tester, dev1, dev2, viewer, admin.
 */
const fs = require('fs');
const path = require('path');
const e = process.env;

/** Every setting comes from env.sh (`source scripts/env.sh` in this shell); no defaults live here. */
function need(name) {
  if (!e[name]) {
    console.error(
      `drive.cjs: ${name} is not set. Run \`source scripts/env.sh\` (same VERIFY_* values as launch.sh) in this shell first.`,
    );
    process.exit(2);
  }
  return e[name];
}

/** Evidence folder: VERIFY_EVIDENCE_DIR, else the folder the last launch.sh wrote, else ad hoc. */
function evidenceDir() {
  if (e.VERIFY_EVIDENCE_DIR) return e.VERIFY_EVIDENCE_DIR;
  try {
    return fs.readFileSync(path.join(need('VERIFY_STATE_DIR'), 'evidence-dir'), 'utf8').trim();
  } catch {
    return path.join(need('VERIFY_RUN_ROOT'), 'adhoc');
  }
}

const cfg = {
  web: need('VERIFY_WEB_URL'),
  evidence: evidenceDir(),
  playwright: need('VERIFY_PLAYWRIGHT'),
  userPassword: need('VERIFY_USER_PASSWORD'),
  adminPassword: need('VERIFY_ADMIN_PASSWORD'),
};
const CSRF = { 'x-requested-with': 'tmt' };
const USERS = {
  lead: ['demo.lead', 'user'],
  manager: ['demo.manager', 'user'],
  tester: ['demo.tester', 'user'],
  dev1: ['demo.dev1', 'user'],
  dev2: ['demo.dev2', 'user'],
  viewer: ['demo.viewer', 'user'],
  admin: ['admin', 'admin'],
};

/** Signed-in browser context and page; `lang` sets the app locale before any page script runs. */
async function open({ role = 'lead', lang = 'en', width = 1440, height = 1000 } = {}) {
  const { chromium } = require(cfg.playwright);
  const [username, kind] = USERS[role] || [];
  if (!username) throw new Error(`unknown role ${role}`);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width, height } });
  await ctx.addInitScript((l) => localStorage.setItem('tmt.locale', l), lang.toLowerCase());
  const page = await ctx.newPage();
  const password = kind === 'admin' ? cfg.adminPassword : cfg.userPassword;
  const r = await page.request.post(`${cfg.web}/api/v1/auth/login`, {
    headers: { ...CSRF, 'content-type': 'application/json' },
    data: { username, password },
  });
  if (!r.ok()) {
    await browser.close();
    throw new Error(`login as ${username} failed: HTTP ${r.status()}`);
  }
  fs.mkdirSync(cfg.evidence, { recursive: true });
  return { browser, ctx, page, role, lang, width, close: () => browser.close() };
}

/** Open an app path and wait until the network is quiet and the page has settled. */
async function go(page, route, settleMs = 1500) {
  await page.goto(cfg.web + route, { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForTimeout(settleMs);
}

/** Screenshot into the evidence folder as <name>.png (name should carry feature id and language). */
async function shot(page, name, { fullPage = false } = {}) {
  const file = path.join(cfg.evidence, `${name}.png`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, fullPage });
  return file;
}

/** Visible text of the page (or of one selector). */
async function text(page, selector = 'body') {
  return (await page.locator(selector).first().innerText()).replace(/\n{3,}/g, '\n\n');
}

/** Call the API (path after /api/v1) with the browser session; returns parsed JSON (or null). */
async function api(page, method, apiPath, body) {
  const res = await page.request.fetch(`${cfg.web}/api/v1${apiPath}`, {
    method,
    headers: { ...CSRF, 'content-type': 'application/json' },
    data: body === undefined ? undefined : JSON.stringify(body),
  });
  const raw = await res.text();
  if (!res.ok()) throw new Error(`${method} ${apiPath} -> ${res.status()} ${raw.slice(0, 300)}`);
  return raw ? JSON.parse(raw) : null;
}

/**
 * Multipart upload the way the web app does it. entityType: run_case | test_case | ...;
 * stepIndex (0-based) only for run_case files tied to a step, else null.
 */
async function uploadFile(page, projectId, entityType, entityId, stepIndex, file) {
  const multipart = {
    entityType,
    entityId: String(entityId),
    file: { name: file.name, mimeType: file.mimeType, buffer: file.buffer },
  };
  if (stepIndex !== null) multipart.stepIndex = String(stepIndex);
  const res = await page.request.post(`${cfg.web}/upload/projects/${projectId}/attachments`, {
    headers: CSRF,
    multipart,
  });
  if (!res.ok()) throw new Error(`upload -> ${res.status()} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

/** A tiny valid PNG (solid colour) for upload recipes, so no binary fixture has to ship. */
function tinyPng(rgb = [200, 60, 60], size = 64) {
  const zlib = require('zlib');
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array(size).fill(rgb).flat())]);
  const raw = Buffer.concat(Array(size).fill(row));
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** The first project, a run by its code (e.g. RUN-4) and its cases, via the API. */
async function findRun(page, code) {
  const projects = await api(page, 'GET', '/projects');
  const project = projects[0];
  let runs = await api(page, 'GET', `/projects/${project.id}/runs?pageSize=100`);
  runs = runs.items || runs;
  const run = runs.find((r) => r.code === code);
  if (!run) throw new Error(`run ${code} not found in project ${project.key}`);
  const cases = await api(page, 'GET', `/projects/${project.id}/runs/${run.id}/cases`);
  return { project, run, cases };
}

/** Save a JSON note next to the screenshots (what was done, what was read back). */
function note(name, data) {
  const file = path.join(cfg.evidence, `${name}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
  return file;
}

module.exports = { cfg, open, go, shot, text, api, uploadFile, tinyPng, findRun, note };

if (require.main === module) {
  (async () => {
    const [cmd, ...a] = process.argv.slice(2);
    if (cmd === 'shot') {
      const [role, lang, route, name, width] = a;
      const s = await open({ role, lang, width: Number(width) || 1440 });
      await go(s.page, route);
      console.log(await shot(s.page, name));
      await s.close();
    } else if (cmd === 'text') {
      const [role, lang, route, selector] = a;
      const s = await open({ role, lang });
      await go(s.page, route);
      console.log(await text(s.page, selector));
      await s.close();
    } else if (cmd === 'api') {
      const [role, method, apiPath, body] = a;
      const s = await open({ role });
      console.log(
        JSON.stringify(await api(s.page, method, apiPath, body && JSON.parse(body)), null, 2),
      );
      await s.close();
    } else {
      console.error('usage: drive.cjs shot|text|api ... (see the header of this file)');
      process.exit(2);
    }
  })().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
