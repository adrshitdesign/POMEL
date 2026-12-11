// Compteur des gains du jour par jeu : combien il reste à gagner avant le plafond
import { api } from '../api/index.js';
import { nf } from './fmt.js';

let cache = null, at = 0;
export async function earnStatus(force = false) {
  if (!force && cache && Date.now() - at < 15000) return cache;
  try { cache = await api.call('earn_status'); at = Date.now(); } catch { /* garde l'ancien */ }
  return cache;
}

// Petite jauge : « encore 3 750 Pomels aujourd'hui » (ou « plafond atteint »)
export function meterHtml(st, game, { compact = false } = {}) {
  const g = st?.games?.[game];
  if (!g || !g.cap) return '';
  const left = Math.max(0, g.cap - g.earned), pct = Math.min(100, Math.round((g.earned / g.cap) * 100));
  const txt = left > 0
    ? `${compact ? 'Encore' : 'Encore'} <b>${nf(left)}</b> Pomels à gagner aujourd’hui${g.double ? ' · <span class="zest">gains doublés</span>' : ''}`
    : `<b>Plafond du jour atteint</b> · ça repart demain`;
  return `<div class="earn-meter ${left > 0 ? '' : 'full'} ${compact ? 'compact' : ''}">
    <div class="em-bar" role="progressbar" aria-label="Pomels gagnés aujourd’hui" aria-valuenow="${g.earned}" aria-valuemin="0" aria-valuemax="${g.cap}"><i style="width:${pct}%"></i></div>
    <span class="em-txt">${txt}</span>${compact ? '' : `<span class="em-num mono">${nf(g.earned)} / ${nf(g.cap)}</span>`}</div>`;
}
