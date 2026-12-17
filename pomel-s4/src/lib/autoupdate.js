// Mise à jour automatique (déc. 2026) : l'appli installée sur téléphone reste souvent ouverte en arrière-plan
// pendant des jours avec une ancienne version. On compare régulièrement le numéro de build avec version.json :
// - au retour sur l'appli (ou au changement de page), hors partie en cours : on recharge tout de suite ;
// - sinon, une pastille « Nouvelle version » propose de recharger.
import { icon } from './icons.js';

const CUR = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev';
let fresh = null, pill = null, last = 0;

const playing = () => !!document.querySelector('.game-overlay.hidden, .game-stage.fs, #pm-map-canvas, .pm-battle-arena, [data-game] [data-corps]');
async function check(throttle = 0) {
  if (CUR === 'dev' || fresh) return !!fresh;
  if (Date.now() - last < throttle) return false;
  last = Date.now();
  try {
    const r = await fetch('./version.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return false;
    const { v } = await r.json();
    if (v && v !== CUR) fresh = v;
  } catch {}
  return !!fresh;
}
function reload() {
  try { navigator.serviceWorker?.getRegistration?.().then((reg) => reg?.update?.()).catch(() => {}); } catch {}
  location.reload();
}
function showPill() {
  if (pill) return;
  pill = document.createElement('button');
  pill.className = 'update-pill';
  pill.innerHTML = `${icon('refresh')}Nouvelle version · <b>mettre à jour</b>`;
  pill.onclick = reload;
  document.body.appendChild(pill);
}
async function maybe(safe, throttle = 0) {
  if (!(await check(throttle))) return;
  if (safe && !playing()) reload(); else showPill();
}

export function setupAutoUpdate() {
  if (CUR === 'dev') return;
  document.addEventListener('visibilitychange', () => { if (!document.hidden) maybe(true); });
  // au changement de page (vérifié au plus toutes les 10 s) : la page qu'on quitte n'est plus une partie en cours
  addEventListener('hashchange', () => maybe(true, 10000));
  setInterval(() => maybe(false), 5 * 60 * 1000);
  setTimeout(() => maybe(false), 20000);
}
