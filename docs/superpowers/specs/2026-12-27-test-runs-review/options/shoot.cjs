// node shoot.cjs [name-part]   writes <name>.html, makes <name>.png (1440x900, factor 2; *-1280 = 1280x720) and reports cut text and sideways overflow
const fs = require('fs'),
  path = require('path'),
  { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const all = {
    ...require('./lists.cjs'),
    ...(fs.existsSync(path.join(__dirname, 'run.cjs')) ? require('./run.cjs') : {}),
  };
  const b = await chromium.launch();
  for (const [name, html] of Object.entries(all)) {
    fs.writeFileSync(path.join(__dirname, name + '.html'), html);
    for (const small of ['list-A', 'run-A'].includes(name) ? [0, 1] : [0]) {
      const out = name + (small ? '-1280' : '');
      if (process.argv[2] && !out.includes(process.argv[2])) continue;
      const p = await b.newPage({
        viewport: small ? { width: 1280, height: 720 } : { width: 1440, height: 900 },
        deviceScaleFactor: 2,
      });
      p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
      await p.goto('file://' + path.join(__dirname, name + '.html'));
      await p.evaluate(() => document.fonts.ready);
      const r = await p.evaluate(() => {
        const H = innerHeight,
          q = (s) => [...document.querySelectorAll(s)],
          bx = (e) => e.getBoundingClientRect();
        const bad = q('main *,.top *')
          .filter((e) => {
            const s = getComputedStyle(e);
            if (e.closest('svg')) return 0;
            const r = bx(e);
            return (
              r.top < H &&
              e.scrollWidth > e.clientWidth + 1 &&
              s.display !== 'inline' &&
              !e.classList.contains('cut') &&
              e.clientWidth
            );
          })
          .slice(0, 8)
          .map(
            (e) =>
              `${e.className}|${e.textContent.trim().slice(0, 30)}|${e.scrollWidth}>${e.clientWidth}`,
          );
        const rows = q('.g.r').map(bx),
          cr = q('.lrow').map(bx),
          w = document.querySelector('.work');
        return {
          fonts: [...document.fonts]
            .filter((f) => f.status === 'loaded')
            .map((f) => f.family)
            .filter((x, i, a) => a.indexOf(x) === i)
            .join(),
          fullRuns: rows.filter((x) => x.bottom <= H).length,
          rowH: rows.map((x) => Math.round(x.height)).sort((a, b) => a - b)[rows.length >> 1],
          firstRun: rows[0] && Math.round(rows[0].top),
          topics: q('.t,.mx:not(.h)').filter((e) => bx(e).bottom <= H).length,
          work: w && [Math.round(bx(w).top), Math.round(bx(w).height)],
          caseRows: cr.filter((x) => w && x.bottom <= bx(document.querySelector('.list')).bottom)
            .length,
          cut: q('.cut').filter((e) => e.scrollWidth > e.clientWidth + 1 && bx(e).top < H).length,
          bad,
        };
      });
      await p.screenshot({ path: path.join(__dirname, out + '.png') });
      console.log(out, JSON.stringify(r));
      await p.close();
    }
  }
  await b.close();
})();
