document.getElementById('sum').innerHTML = `<div class="sumtop"><div style="flex:1;min-width:0">
  <div class="bar"><i style="width:60%;background:#22c55e"></i><i style="width:20%;background:#f59e0b"></i></div>
  <div class="leg"><span><i style="background:#22c55e"></i><b>3</b> OK</span><span><i style="background:#f59e0b"></i><b>1</b> ${t('sBl')}</span><span><i style="background:#e5e7eb"></i><b>1</b> ${t('sUn')}</span></div></div>
  <div class="stat">${t('executed')}<b>4 / 5</b><small>80%</small></div><div class="stat">${t('passrate')}<b>75%</b></div>
  <div class="stat">${t('remaining')}<b>6m</b><small>${t('of1h')}</small></div>
  <div class="stat">${t('judgement')}<b style="font-size:14px;margin-top:4px">${t('pending')}</b><small>${t('suggested')}</small></div></div>
  <div class="envrow">${I.chev}<b>${t('env')}</b><span>${t('envvals')} · Base URL https://acu-demo.local · Unit ACU-01 · FW version 1.0.0-rc2</span></div>`;
