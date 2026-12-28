// node render.cjs <page> [part of a picture name]
// Reads pages/<page>.cjs, writes src/html/<page>-<state>-<lang>.html and ../<page>-<state>-<lang>-<width>.png, and reports what a person
// would trip over: cut text without a title, things outside the window, sideways scrolling, fonts that did not load.
// Page contract: { name, tag, words?, states: { main: (ui, D, helpers) => screen, ... }, shots? } ; see ../README.md.
const fs = require('fs');
const path = require('path');
const parts = require('./parts/index.cjs');
const D = require('./data.cjs');
require('./check.cjs');
const { chromium } = (() => {
  try {
    return require('playwright');
  } catch {
    return require('/opt/node-tools/node_modules/playwright');
  }
})();
const HEIGHT = { 1440: 900, 1280: 720, 768: 1024, 390: 844 };

/** Every state in Thai at 1440; the first state also in English and at 1280. A page may give its own list. */
const defaultShots = (page) => {
  const states = Object.keys(page.states);
  return [
    ...states.map((state) => ({ state, lang: 'th', width: 1440 })),
    { state: states[0], lang: 'en', width: 1440 },
    { state: states[0], lang: 'th', width: 1280 },
  ];
};

const inspect = () => {
  const H = innerHeight;
  const seen = (e) => {
    const r = e.getBoundingClientRect();
    return r.width && r.height && r.top < H && r.bottom > 0;
  };
  const all = [...document.querySelectorAll('body *')].filter(
    (e) => !e.closest('svg') && !e.closest('.sidebar') && seen(e),
  );
  const text = (e) => e.textContent.trim().slice(0, 40);
  const cut = all
    .filter((e) => e.matches('.cut') && e.scrollWidth > e.clientWidth + 1 && !e.closest('[title]'))
    .map(text);
  const spill = all
    .filter(
      (e) =>
        // a tick box carries a larger invisible press area, which counts as overflow of it and of its holder
        !e.matches('.cut, .cut2, .bar, .phone *, .check') &&
        !e.querySelector(':scope > .check') &&
        getComputedStyle(e).display !== 'inline' &&
        e.clientWidth &&
        e.scrollWidth > e.clientWidth + 1 &&
        getComputedStyle(e).overflowX === 'visible',
    )
    .map((e) => `${e.className || e.tagName}: ${text(e)} ${e.scrollWidth}>${e.clientWidth}`);
  return {
    sideways:
      document.documentElement.scrollWidth > innerWidth + 1
        ? document.documentElement.scrollWidth
        : 0,
    height: document.documentElement.scrollHeight,
    fullRows: [...document.querySelectorAll('tbody tr')].filter(
      (e) => e.getBoundingClientRect().bottom <= H && seen(e),
    ).length,
    cutWithoutTitle: [...new Set(cut)].slice(0, 8),
    spill: [...new Set(spill)].slice(0, 8),
    fonts: [
      ...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family)),
    ].length,
  };
};

(async () => {
  const [name, only = ''] = process.argv.slice(2);
  const page = require(path.join(__dirname, 'pages', `${name}.cjs`));
  const browser = await chromium.launch();
  fs.mkdirSync(path.join(__dirname, 'html'), { recursive: true });
  for (const {
    state,
    lang,
    width,
    height = HEIGHT[width] ?? 900,
    scroll = 0,
    full = false,
  } of page.shots ?? defaultShots(page)) {
    const id = `${page.name}-${state}-${lang}`;
    if (!`${id}-${width}`.includes(only)) continue;
    const ui = parts(lang, page.words);
    const screen = page.states[state](ui, D);
    const html = ui.page(screen, page.tag ?? page.name);
    if (/undefined|NaN|\[object/.test(html))
      throw new Error(`${id}: undefined, NaN or [object in the page`);
    const file = path.join(__dirname, 'html', `${id}.html`);
    fs.writeFileSync(file, html);
    const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    tab.on('pageerror', (e) => console.log(id, e.message));
    tab.on('requestfailed', (r) => console.log(id, 'not loaded', r.url()));
    await tab.goto(`file://${file}`);
    await tab.evaluate(() => document.fonts.ready);
    // a toast stands above the bottom bar, however high the bar is
    await tab.evaluate(() => {
      const bar = document.querySelector('.bottom.fixed');
      if (bar) document.documentElement.style.setProperty('--bottom', `${bar.offsetHeight}px`);
    });
    if (scroll) await tab.evaluate((y) => window.scrollTo(0, y), scroll);
    console.log(`${id}-${width}`, JSON.stringify(await tab.evaluate(inspect)));
    const target = screen.bare && screen.shoot ? tab.locator(screen.shoot) : tab;
    await target.screenshot({
      path: path.join(__dirname, '..', `${id}-${width}.png`),
      ...(target === tab && full ? { fullPage: true } : {}),
    });
    await tab.close();
  }
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
