// Picture compare (F2) opened from a step of a GUI case. The GUI case itself keeps today's order of blocks: the owner designs it (C17).
module.exports = (ui, D, p, mainState) => {
  const { t } = ui;
  const step = (i) => ({
    action: t(`guiA${i}`),
    expected: t(`guiE${i}`),
    status: i === 1 ? 'ok' : 'untested',
  });
  const c = { ...D.hero.cases[57], code: 'UI-021', title: t('guiTitle'), type: 'normal' };
  const base = mainState({
    body:
      p.caseHead(c, { author: 'lead', precondition: t('guiPre') }) +
      p.steps([step(1), step(2), step(3)], { current: 1 }),
  });
  const pane = (title, icon, sub, actions, picture) =>
    `<section class="card" style="overflow:hidden;box-shadow:none;border-radius:12px"><header class="row" style="height:42px;padding:0 10px 0 14px;border-bottom:1px solid var(--border)">${ui.icon(icon, 16)}<b class="nw">${title}</b><span class="xs muted cut">${sub}</span><span class="sp"></span>${actions}</header><div style="display:grid;place-items:center;height:392px;background:repeating-conic-gradient(#f4f5f8 0 25%,#fbfbfd 0 50%) 0 0/20px 20px">${picture}</div></section>`;
  const mark = `<span style="position:relative">${ui.phoneScreen('25', { scale: 1.72 })}<span style="position:absolute;left:14px;top:46px;width:120px;height:68px;border:2.5px solid #c92a2a;border-radius:8px"></span><span class="pill" style="position:absolute;left:142px;top:68px;background:#c92a2a;color:#fff">${t('marker')}</span></span>`;
  const seg = ui.segmented([
    { label: t('sideBySide'), icon: 'Columns2', on: true },
    { label: t('oneByOne'), icon: 'RectangleVertical' },
    { label: t('slider'), icon: 'SquareSplitHorizontal' },
  ]);
  const dialog = `<div class="shade"><div class="dialog" role="dialog" style="max-width:1140px">
    <header style="padding:14px 56px 10px 20px"><div class="row"><span class="no" style="border-color:var(--primary);color:var(--primary)">2</span><div><h2 style="font-size:16px">${t('stepOf', { n: 2, of: 3 })} · ${t('guiA2')}</h2><p class="sm muted">${t('expected')}: <span style="color:var(--foreground)">${t('guiE2')}</span></p></div></div></header><span class="x">${ui.iconButton('X', t('close'))}</span>
    <div class="row" style="padding:8px 20px;background:var(--muted);border:solid var(--border);border-width:1px 0">${seg}<span class="sp"></span>${ui.iconButton('ZoomOut', '-', { kind: 'outline' })}<span class="num sm">100%</span>${ui.iconButton('ZoomIn', '+', { kind: 'outline' })}${ui.button(t('fit'), { size: 's', icon: 'Maximize' })}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;padding:12px 20px">${pane(t('shouldSee'), 'Image', t('fromCase'), '', ui.phoneScreen('25.5', { scale: 1.72 }))}${pane(t('myPicture'), 'Clipboard', t('pastedAt'), ui.button(t('changePicture'), { size: 'xs' }) + ui.button(t('attach'), { size: 'xs', icon: 'Camera' }), mark)}</div>
    <div class="row" style="padding:10px 20px;border-top:1px solid var(--border)"><span class="muted sm">${t('stepResult')}</span>${p.tri({ keys: true, hit: 'ng' })}<span class="sp"></span>${ui.button(t('prevStep'), { size: 's', key: '↑' })}${ui.button(t('nextStepBtn'), { size: 's', key: '↓' })}${ui.button(t('close'), { size: 's', key: 'Esc' })}</div>
    <div style="padding:10px 20px 14px;background:#fff5f5;border-radius:0 0 12px 12px;box-shadow:inset 4px 0 0 #c92a2a"><span class="label">${t('howDifferent')} <span class="danger">*</span> <span class="muted" style="font-weight:400">${t('ngNeeds')}</span></span><div class="row"><span class="input" style="flex:1;border-color:var(--primary)">${t('guiNote')}<span style="border-left:1.5px solid var(--foreground);height:16px"></span></span><span class="row sm nw">${ui.check(true)}${t('addToDefect')}</span>${ui.button(t('makeDefect'), { icon: 'Bug' })}</div></div>
  </div></div>`;
  return { ...base, overlay: dialog };
};
