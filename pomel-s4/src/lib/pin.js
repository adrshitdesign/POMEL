// Objet épinglé depuis la boutique : l'envie du moment, rappelée à l'accueil et en fin de partie (retenu sur l'appareil)
import { icon } from './icons.js';
import { esc } from './dom.js';
import { nf } from './fmt.js';
import { store } from './store.js';
import { features } from './features.js';
import { SHOP_BY_ID, GAMES, shopExpired } from '../data/catalog.js';

export const basePrice = (i) => Math.ceil((i.price * (features.state?.eco?.shop || 1)) / 50) * 50;
const key = () => 'pomel-epingle-' + store.me?.id;
export function pinned() {
  let id = null; try { id = localStorage.getItem(key()); } catch {}
  const it = id && SHOP_BY_ID[id];
  return it && !store.me.owned.includes(id) && !shopExpired(it) ? it : null;
}
export function setPin(id) { try { if (id) localStorage.setItem(key(), id); else localStorage.removeItem(key()); } catch {} }
// Gain moyen d'une partie, d'après l'historique (sans ceux qui n'ont rien rapporté)
export function avgGain(hist) {
  const g = (hist || []).filter((h) => GAMES[h.type] && h.amount > 0).slice(0, 20);
  return g.length ? g.reduce((a, h) => a + h.amount, 0) / g.length : 0;
}
export function pinHtml(perGame = 0, cls = '') {
  const it = pinned(); if (!it) return '';
  const price = basePrice(it), left = price - store.me.balance, n = perGame > 0 ? Math.ceil(left / perGame) : 0;
  return `<a class="pin-line ${cls}" href="#/boutique">${icon(left > 0 ? 'target' : 'bag')}<span class="grow"><b>${esc(it.name)}</b> <span class="muted">${left > 0 ? `encore ${nf(left)} Pomels${n && n <= 200 ? `, environ ${n} partie${n > 1 ? 's' : ''}` : ''}` : 'c’est dans tes moyens !'}</span><i class="pin-bar"><i style="width:${Math.min(100, (store.me.balance / price) * 100)}%"></i></i></span></a>`;
}
