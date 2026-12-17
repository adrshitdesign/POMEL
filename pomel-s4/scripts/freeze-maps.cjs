// Photo des cartes PokePom → legacy/pommon-maps.js (window.PM_MAPS)
// Usage : lancer le site (npx vite preview, ou npm run dev), puis
//   node scripts/freeze-maps.cjs http://localhost:4173/ [--bump]
// --bump : augmente la version (à faire dès qu'une carte change pour des joueurs qui ont déjà joué).
// Demande Playwright (npm i -D playwright) : l'outil ne sert qu'à produire la photo, pas au site.
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
(async () => {
  const url = process.argv[2] || 'http://localhost:4173/';
  const out = path.join(__dirname, '..', 'legacy', 'pommon-maps.js');
  let v = 1;
  try { const old = fs.readFileSync(out, 'utf8').match(/"v":(\d+)/); if (old) v = +old[1] + (process.argv.includes('--bump') ? 1 : 0); } catch (e) {}
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto(url); await p.waitForTimeout(300);
  await p.evaluate(() => { document.body.innerHTML = ''; });
  for (const f of ['pommon.js', 'pommon-hd.js', 'pommon-s4.js']) await p.addScriptTag({ content: fs.readFileSync(path.join(__dirname, '..', 'legacy', f), 'utf8') });
  const maps = await p.evaluate(() => window.pmS4ExportMaps());
  await b.close();
  const txt = '/* Cartes PokePom figées — fichier généré par scripts/freeze-maps.cjs, ne pas modifier à la main. */\nwindow.PM_MAPS = ' + JSON.stringify({ v, maps }) + ';\n';
  fs.writeFileSync(out, txt);
  console.log('legacy/pommon-maps.js écrit : version', v, '·', Math.round(txt.length / 1024), 'Ko');
})();
