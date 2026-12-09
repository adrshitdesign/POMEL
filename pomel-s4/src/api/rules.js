// Règles partagées (temps, tirages) utilisées par le serveur démo.
// Le serveur Supabase applique les mêmes règles en SQL.
import { ROULETTE_PRIZES, ROULETTE_OPEN, BP_GAMES } from '../data/catalog.js';
import { dayKey, parisHM, weekKey } from '../lib/fmt.js';

export { dayKey, weekKey };

export function rouletteOpenNow(d = new Date()) {
  const { h, m } = parisHM(d);
  return h > ROULETTE_OPEN.h || (h === ROULETTE_OPEN.h && m >= ROULETTE_OPEN.m);
}

export function rollPrize(rand = Math.random) {
  const total = ROULETTE_PRIZES.reduce((a, p) => a + p.w, 0);
  let r = rand() * total;
  for (let i = 0; i < ROULETTE_PRIZES.length; i++) { r -= ROULETTE_PRIZES[i].w; if (r < 0) return i; }
  return ROULETTE_PRIZES.length - 1;
}

export function daysBetween(a, b) {
  return Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 86400000);
}

// Générateur pseudo-aléatoire déterministe (graine texte)
export function seeded(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function bpGameFor(userId, day, rerolls = 0) {
  const r = seeded(`${userId}|${day}|${rerolls}`);
  return BP_GAMES[Math.floor(r() * BP_GAMES.length)];
}
