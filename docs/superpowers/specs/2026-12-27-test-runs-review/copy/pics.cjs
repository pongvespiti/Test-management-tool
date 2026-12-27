const h = require('../shot.cjs');
(async () => {
  const c = await h.login('tester');
  const s = await h.open({ role: 'tester' });
  for (const [ent, id, step, col, role] of [
    ['test_case', 1340, 6, '#dbeafe', 'expected_screen'],
    ['run_case', 39380, null, '#fee2e2', null],
    ['run_case', 39380, 2, '#fef3c7', null],
  ]) {
    await s.page.setViewportSize({ width: 390, height: 700 });
    await s.page.setContent(
      `<body style="margin:0;background:${col};font:24px sans-serif;padding:24px">Phone screen (made up)<h1>25.5 °C</h1>cool, fan auto</body>`,
    );
    const buf = await s.page.screenshot();
    const f = new FormData();
    f.set('entityType', ent);
    f.set('entityId', String(id));
    if (step !== null && ent === 'run_case') f.set('stepIndex', String(step));
    f.set('file', new Blob([buf], { type: 'image/png' }), `${ent}-${id}-${step ?? 'case'}.png`);
    const r = await fetch(`${process.env.WEB_URL}/api/v1/projects/3/attachments`, {
      method: 'POST',
      headers: { 'x-requested-with': 'tmt', cookie: `${c.name}=${c.value}` },
      body: f,
    });
    console.log(r.status, (await r.text()).slice(0, 150));
  }
  await s.close();
})();
