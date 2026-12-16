// usage: node render.cjs <RW dir> [normal|full|all]
const { chromium } = require('playwright');
(async () => {
  const D = process.argv[2];
  const which = process.argv[3] || 'all';
  const pages = [];
  if (which !== 'full') pages.push(['normal-v5.html', 'Run-normal-v5']);
  if (which !== 'normal') pages.push(['fullscreen-v7.html', 'Run-fullscreen-v7']);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  for (const [file, out] of pages) for (const s of [1, 2]) for (const l of ['en', 'th']) {
    await p.goto(`file://${D}/${file}?state=${s}&lang=${l}`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(300);
    const fonts = await p.evaluate(() => ['Inter', 'IBM Plex Sans Thai', 'JetBrains Mono'].map(f => f + ':' + document.fonts.check(`14px "${f}"`)).join(' '));
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    await p.screenshot({ path: `${D}/${out}-state${s}-${l.toUpperCase()}.png`, fullPage: true });
    console.log(out, s, l, fonts, 'scrollWidth', sw);
  }
  console.log('errors', errs);
  await b.close();
})();
