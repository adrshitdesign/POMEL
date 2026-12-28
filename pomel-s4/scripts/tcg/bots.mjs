// Fait jouer des bots entre eux pour vérifier que le moteur ne plante jamais et mesurer l'équilibre.
// Usage : node tests/bots.mjs [parties]
import { readFileSync } from 'node:fs';
import { createGame, aiPlayTurn, autoDeck, validateDeck } from '../../src/games/tcg/engine.js';
const cards = JSON.parse(readFileSync(new URL('../../src/games/tcg/cards.json', import.meta.url), 'utf8'));
const FACS = ['Prod', 'SSI/Dev', 'Projet', 'Conformité', 'Créa', 'Formation', 'RSE', 'Légendes'];
const decks = Object.fromEntries(FACS.map(f => [f, autoDeck(cards, f)]));
for (const f of FACS) { const v = validateDeck(cards, decks[f]); if (!v.ok) console.log('deck', f, v.reason); }
const N = +(process.argv[2] || 40);
const W = Object.fromEntries(FACS.map(f => [f, [0, 0, 0]]));
let firstWins = 0, decided = 0, errors = 0, ends = {}, turns = 0, played = new Set();
for (const a of FACS) for (const b of FACS) {
  if (a >= b) continue;
  for (let g = 0; g < N; g++) {
    let G;
    try {
      G = createGame({ cards, decks: [decks[a], decks[b]], seed: 1000 + g * 7 + a.length * 31 + b.length, first: g % 2 });
      let steps = 0;
      while (!G.over && steps++ < 200) { aiPlayTurn(G); for (const l of G.log) if (l.kind === 'play') played.add(l.msg.replace(/^.*? joue /, '').replace(/\.$/, '')); }
      if (!G.over) throw new Error('partie infinie');
    } catch (e) { errors++; if (errors <= 8) console.log('ERREUR', a, b, e.stack.split('\n').slice(0, 3).join(' | ')); continue; }
    ends[G.endReason] = (ends[G.endReason] || 0) + 1; turns += Math.max(G.p[0].turn, G.p[1].turn);
    if (G.winner === null) { W[a][2]++; W[b][2]++; continue; }
    const [w, l] = G.winner === 0 ? [a, b] : [b, a]; W[w][0]++; W[l][1]++;
    decided++; if (G.winner === G.first) firstWins++;
  }
}
console.log('erreurs :', errors);
for (const f of FACS) { const [g, p, n] = W[f]; console.log(f.padEnd(11), (100 * g / (g + p + n)).toFixed(1) + ' %'); }
console.log('fins', ends, '1er joueur', (100 * firstWins / decided).toFixed(1) + ' %', 'tours moy.', (turns / (decided + (ends['17h58'] || 0) - decided + (ends.moral || 0) - 0) ).toFixed(1));
const ids = new Set(cards.map(c => c.nom)); console.log('cartes jamais jouées par les bots :', [...ids].filter(n => !played.has(n)).length);
