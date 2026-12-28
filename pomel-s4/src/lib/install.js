// Proposition d'installer l'appli, à partir de la deuxième visite. Une seule fois si on dit non.
import { icon } from './icons.js';
import { modal } from './ui.js';
import { installReady, promptInstall } from './inbox.js';

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const iOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// Une visite = un passage par jour
export function countVisit() { const d = new Date().toDateString(); if (get('pomel-visite-jour') !== d) { set('pomel-visite-jour', d); set('pomel-visites', String((+get('pomel-visites') || 0) + 1)); } }

export function installHtml() {
  if (standalone() || get('pomel-appli-non') || (+get('pomel-visites') || 0) < 2) return '';
  if (!iOS() && !installReady()) return '';
  return `<div class="card arr arr-app"><img src="./icons/icon-192.png" alt="" width="48" height="48"><div class="stack grow" style="--gap:4px"><b class="arr-t">Mets Pomel sur ton écran d’accueil</b><span class="muted small">Vrai plein écran, ouverture en un geste.</span></div><div class="row"><button class="btn btn-primary" data-app="yes">${icon('download')}Installer</button><button class="btn btn-quiet btn-sm" data-app="no">Non merci</button></div></div>`;
}
export async function installClick(k) {
  if (k === 'no') { set('pomel-appli-non', '1'); return; }
  if (!iOS()) { if (await promptInstall()) set('pomel-appli-non', '1'); return; }
  modal({ title: 'Installer sur <b>iPhone</b>', body: `<ol class="app-steps">
    <li><i>1</i><span>Ouvre Pomel dans <b>Safari</b>.</span></li>
    <li><i>2</i><span>Touche <b>Partager</b> <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg>, en bas de l’écran.</span></li>
    <li><i>3</i><span>Choisis <b>Sur l’écran d’accueil</b>, puis <b>Ajouter</b>.</span></li></ol><p class="muted small">Ouvre ensuite Pomel depuis son icône : le plein écran marche dans tous les jeux.</p>` });
}
