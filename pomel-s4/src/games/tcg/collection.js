// TCG Pomel — boosters, collection, Déchiqueteuse, fabrication, decks (doc de référence §5).
// Pur JavaScript, sans DOM : le même code peut tourner côté serveur pour tirer les boosters (recommandé, anti-triche).

export const ECONOMY = {
  boosterPrice: 3000,          // Pomels
  boxPrice: 13500,             // coffret de 5
  boxSize: 5,
  freePerWeek: 1,              // booster gratuit hebdomadaire
  pity: 30,                    // une Légendaire au plus tard tous les 30 boosters
  holoChance: 0.02,            // par carte
  slots: ['Commune', 'Commune', 'Peu commune', 'Peu commune', 'RARE+'],
  rareSlot: [['Rare', 0.75], ['Épique', 0.20], ['Légendaire', 0.05]],
  shred: { 'Commune': 1, 'Peu commune': 2, 'Rare': 5, 'Épique': 20, 'Légendaire': 75 },
  craft: { 'Commune': 5, 'Peu commune': 10, 'Rare': 20, 'Épique': 80, 'Légendaire': 300 },
  botWinConfettis: 5,          // amélioration : petite récompense pour les victoires contre le bot
  botWinDailyCap: 3,
};
export const RARITIES = ['Commune', 'Peu commune', 'Rare', 'Épique', 'Légendaire'];
export const FACTIONS = ['Prod', 'SSI/Dev', 'Projet', 'Conformité', 'Créa', 'Formation', 'RSE', 'Légendes'];
export const TITLES = { 'Prod': 'Toute la Prod', 'SSI/Dev': 'Root du SSI', 'Projet': 'Maître du Gantt', 'Conformité': 'Gardien du Règlement',
  'Créa': 'Directeur de Création', 'Formation': 'Formateur Certifié', 'RSE': 'Service à Lui Seul', 'Légendes': 'Légende de la Maison' };

export function newState() {
  return { v: 1, owned: {}, holo: {}, confettis: 0, pityCount: 0, opened: 0, lastFreeWeek: null,
    decks: [], stats: { wins: 0, losses: 0, draws: 0 }, botWins: { day: null, n: 0 }, titles: [], seen: {} };
}
export function weekKey(d = new Date()) { // semaine ISO : « 2026-W52 »
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}
export const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);

// ---------------------------------------------------------------- tirage
// rng : fonction () => [0,1[ ; côté serveur, utiliser crypto.getRandomValues
export function drawBooster(cards, state, rng = Math.random) {
  const pool = {}; for (const r of RARITIES) pool[r] = cards.filter(c => c.rarete === r && !c.horsBooster);
  state.pityCount = (state.pityCount || 0) + 1;
  const out = [];
  for (const slot of ECONOMY.slots) {
    let r = slot;
    if (slot === 'RARE+') {
      if (state.pityCount >= ECONOMY.pity) r = 'Légendaire';
      else { const x = rng(); let acc = 0; r = 'Rare'; for (const [name, p] of ECONOMY.rareSlot) { acc += p; if (x < acc) { r = name; break; } } }
      if (r === 'Légendaire') state.pityCount = 0;
    }
    const c = pool[r][Math.floor(rng() * pool[r].length)];
    out.push({ id: c.id, rarete: r, holo: rng() < ECONOMY.holoChance });
  }
  state.opened = (state.opened || 0) + 1;
  return out;
}
// ajoute les cartes à la collection ; renvoie pour chacune si elle est nouvelle
export function addCards(state, drawn) {
  return drawn.map(d => {
    const isNew = !state.owned[d.id];
    state.owned[d.id] = (state.owned[d.id] || 0) + 1;
    if (d.holo) state.holo[d.id] = (state.holo[d.id] || 0) + 1;
    return { ...d, isNew };
  });
}

// ---------------------------------------------------------------- Déchiqueteuse et fabrication
// un exemplaire est « en trop » au-delà de 2 (le maximum utile dans un deck) ; on garde toujours les holos
export function spareCount(state, id, keep = 2) {
  const n = state.owned[id] || 0, h = state.holo[id] || 0;
  return Math.max(0, Math.min(n - keep, n - h));
}
export function shred(cards, state, id, n = 1) {
  const c = cards.find(x => x.id === id), own = state.owned[id] || 0, h = state.holo[id] || 0;
  const can = Math.min(n, Math.max(0, Math.min(own - 1, own - h))); // on garde toujours 1 exemplaire et les holos
  if (can <= 0) return 0;
  state.owned[id] -= can; state.confettis += can * ECONOMY.shred[c.rarete];
  return can * ECONOMY.shred[c.rarete];
}
export function shredAllSpares(cards, state, keep = 2) {
  let total = 0, n = 0;
  for (const c of cards) { const k = spareCount(state, c.id, keep); if (k > 0) { state.owned[c.id] -= k; total += k * ECONOMY.shred[c.rarete]; n += k; } }
  state.confettis += total;
  return { cards: n, confettis: total };
}
export function craft(cards, state, id) {
  const c = cards.find(x => x.id === id);
  if (!c || c.horsBooster) return { ok: false, reason: 'Cette carte ne se fabrique pas.' };
  const price = ECONOMY.craft[c.rarete];
  if (state.confettis < price) return { ok: false, reason: `Il faut ${price} Confettis.` };
  state.confettis -= price; state.owned[id] = (state.owned[id] || 0) + 1;
  return { ok: true, price };
}

// ---------------------------------------------------------------- album
export function completion(cards, state) {
  const res = {};
  for (const f of FACTIONS) {
    const all = cards.filter(c => c.faction === f && !c.horsBooster);
    const have = all.filter(c => state.owned[c.id] > 0).length;
    res[f] = { have, total: all.length, pct: Math.round(100 * have / all.length) };
  }
  const all = cards.filter(c => !c.horsBooster);
  res.total = { have: all.filter(c => state.owned[c.id] > 0).length, total: all.length };
  res.total.pct = Math.round(100 * res.total.have / res.total.total);
  return res;
}
export function newTitles(cards, state) {
  const comp = completion(cards, state), got = [];
  for (const f of FACTIONS) if (comp[f].pct === 100 && !state.titles.includes(TITLES[f])) { state.titles.push(TITLES[f]); got.push(TITLES[f]); }
  return got;
}

// ---------------------------------------------------------------- récompense bot
export function rewardBotWin(state, today = dayKey()) {
  if (state.botWins.day !== today) state.botWins = { day: today, n: 0 };
  if (state.botWins.n >= ECONOMY.botWinDailyCap) return 0;
  state.botWins.n += 1; state.confettis += ECONOMY.botWinConfettis;
  return ECONOMY.botWinConfettis;
}
