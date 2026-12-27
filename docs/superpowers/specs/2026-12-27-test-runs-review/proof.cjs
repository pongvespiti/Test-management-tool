/* Proof that list, groups, filter counts and run pages answer for every role in the three projects. */
const h = require('./shot.cjs');
(async () => {
  const RUN = { 1: 4, 2: Number(process.argv[2]), 3: Number(process.argv[3]) };
  for (const role of ['lead', 'manager', 'tester', 'dev', 'viewer', 'admin']) {
    const c = await h.login(role),
      out = [];
    for (const id of [1, 2, 3]) {
      const p = await h.api(c, 'GET', `/projects/${id}`),
        r = await h.api(c, 'GET', `/projects/${id}/runs`),
        g = await h.api(c, 'GET', `/projects/${id}/runs/groups`),
        f = await h.api(c, 'GET', `/projects/${id}/runs/facets`);
      const run = await h.api(c, 'GET', `/projects/${id}/runs/${RUN[id]}`);
      const sum = Array.isArray(f.planStatus)
        ? f.planStatus.reduce((a, x) => a + x.count, 0)
        : JSON.stringify(f.planStatus);
      out.push(
        `${p.key} runs ${r.total ?? r.meta?.total ?? Object.keys(r)} groups ${g.total} facets ${sum} run ${run.code}`,
      );
    }
    console.log(role, '|', out.join(' | '));
  }
  for (const lang of ['en', 'th'])
    for (const width of [1440, 1280]) {
      const s = await h.open({ role: lang === 'en' ? 'lead' : 'tester', lang, width });
      for (const id of [1, 2, 3])
        for (const [n, p] of [
          ['list', `/projects/${id}/runs`],
          ['run', `/projects/${id}/runs/${RUN[id]}`],
        ]) {
          const ms = await h.go(s.page, p);
          await h.shot(s.page, `proof/${n}-p${id}-${lang}-${width}`);
          console.log(
            lang,
            width,
            p,
            `${ms} ms`,
            await s.page
              .locator('h1')
              .first()
              .innerText()
              .catch(() => 'no h1'),
            s.problems.splice(0),
          );
        }
      await s.close();
    }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
