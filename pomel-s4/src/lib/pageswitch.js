// Onglets regroupés dans le Social (déc. 2026) : « Paris & Groupes » partagent un seul onglet,
// on passe de l'un à l'autre avec ces deux boutons en haut de page.
import { icon } from './icons.js';
import { lockedFeatureForRoute, routeAllowed } from './features.js';

// (déc. 2026) Groupes a rejoint son propre onglet : plus de paire Paris & Groupes
const PAIRS = {};

export function pageSwitch(current) {
  const list = (PAIRS[current] || []).filter(([k]) => routeAllowed(k) && !lockedFeatureForRoute(k));
  if (list.length < 2) return '';
  return `<nav class="pills pageswitch" aria-label="Pages">${list.map(([k, l, ic]) => `<a class="pill ${k === current ? 'on' : ''}" href="#/${k}" ${k === current ? 'aria-current="page"' : ''}>${icon(ic)}${l}</a>`).join('')}</nav>`;
}
