// Réécrit pommon-maps.js à partir des cartes figées + personnages ajoutés (même version : rien n'est réinitialisé chez les joueurs)
const fs = require('fs'); const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('http://localhost:4192/'); await p.waitForTimeout(300);
  const F = require('path').join(__dirname, '../legacy/');
  for (const f of ['pommon.js', 'pommon-hd.js', 'pommon-maps.js', 'pommon-s4.js']) await p.addScriptTag({ content: fs.readFileSync(F + f, 'utf8') });
  const r = await p.evaluate(() => ({ v: window.PM_MAPS.v, maps: window.pmS4ExportMaps() }));
  const src = fs.readFileSync(F + 'pommon-maps.js', 'utf8'), head = src.slice(0, src.indexOf('window.PM_MAPS'));
  fs.writeFileSync(F + 'pommon-maps.js', head + 'window.PM_MAPS = ' + JSON.stringify(r) + ';\n');
  console.log('v', r.v, 'écrit');
  await b.close();
})();
