// Decks aléatoires (toutes les cartes) : vérifie que chaque effet s'exécute sans erreur.
import { readFileSync } from 'node:fs';
import { createGame, aiPlayTurn, validateDeck } from '../../src/games/tcg/engine.js';
const ALL = JSON.parse(readFileSync(new URL('../../src/games/tcg/cards.json', import.meta.url), 'utf8'));
const cards = ALL.filter(c => !c.horsBooster);
let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
function randDeck() {
  for (;;) {
    const d = []; let leg = 0; const pers = cards.filter(c => c.type === 'Personnage');
    while (d.length < 8) { const c = pers[Math.floor(r() * pers.length)]; if (d.filter(x => x === c.id).length < 2 && (c.rarete !== 'Légendaire' || !leg)) { d.push(c.id); if (c.rarete === 'Légendaire') leg++; } }
    while (d.length < 20) { const c = cards[Math.floor(r() * cards.length)]; if (d.filter(x => x === c.id).length < 2 && (c.rarete !== 'Légendaire' || !leg)) { d.push(c.id); if (c.rarete === 'Légendaire') leg++; } }
    if (validateDeck(cards, d).ok) return d;
  }
}
const N = +(process.argv[2] || 2000); let err = 0; const seen = {};
for (let g = 0; g < N; g++) {
  const decks = [randDeck(), randDeck()];
  let G;
  try {
    G = createGame({ cards: ALL, decks, seed: g + 1 });
    let k = 0; while (!G.over && k++ < 200) { const before = G.log.length; aiPlayTurn(G); }
    if (!G.over) throw new Error('infinie');
    for (const l of G.log) if (l.kind === 'play') seen[l.msg.replace(/^.*? joue /, '').replace(/\.$/, '')] = 1;
  } catch (e) { err++; if (err <= 10) console.log(e.stack.split('\n').slice(0, 4).join(' | ')); }
}
console.log('parties', N, 'erreurs', err);
console.log('jamais jouées :', cards.filter(c => !seen[c.nom]).map(c => c.nom).join(', '));
