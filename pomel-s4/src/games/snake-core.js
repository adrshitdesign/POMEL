// Règles du Serpent, sans dessin : utilisées par le jeu, par le serveur démo et (recopiées en SQL) par
// le serveur Supabase, qui rejoue chaque partie pour compter lui-même les fruits.
// ⚠ Toute modification ici doit être reportée dans _snake_replay (supabase/parts/02_functions.sql).
//
// Une partie = une graine (donnée par le serveur au lancement, elle décide où tombent les fruits)
// + la liste des virages : chaque virage est codé pas × 4 + direction (0 haut, 1 droite, 2 bas, 3 gauche).

export const N = 20;
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const MAX_STEPS = 60000;

// Générateur de Park-Miller : mêmes nombres en JavaScript et en SQL (calcul exact sur entiers)
export function rng(seed) {
  let s = Math.abs(Math.floor(seed)) % 2147483647;
  if (s === 0) s = 1;
  return () => (s = (s * 48271) % 2147483647);
}

export function createSnake(seed) {
  const next = rng(seed);
  const g = {
    body: [{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }], dir: 1, fruit: null,
    score: 0, speed: 0.13, dead: false, why: null, steps: 0, moves: [], minT: 0,
  };
  g.place = () => {
    if (g.body.length >= N * N) { g.fruit = { x: -1, y: -1 }; return; }
    let p;
    do { p = next() % (N * N); } while (g.body.some((b) => b.x === p % N && b.y === Math.floor(p / N)));
    g.fruit = { x: p % N, y: Math.floor(p / N) };
  };
  // Un pas : d = nouvelle direction (ou null). Renvoie 'dead', 'eat' ou 'move'.
  g.advance = (d = null) => {
    if (d != null && d !== g.dir && (d + 2) % 4 !== g.dir) { g.dir = d; g.moves.push(g.steps * 4 + d); }
    g.minT += g.speed; g.steps++;
    const h = g.body[0], n = { x: h.x + DIRS[g.dir][0], y: h.y + DIRS[g.dir][1] };
    if (n.x < 0 || n.y < 0 || n.x >= N || n.y >= N) { g.dead = true; g.why = 'mur'; return 'dead'; }
    // la queue avance en même temps que la tête : sa dernière case ne compte pas
    if (g.body.slice(0, -1).some((b) => b.x === n.x && b.y === n.y)) { g.dead = true; g.why = 'queue'; return 'dead'; }
    g.body.unshift(n);
    if (n.x === g.fruit.x && n.y === g.fruit.y) {
      g.score++; g.speed = Math.max(0.055, 0.13 - g.score * 0.0028); g.place();
      return 'eat';
    }
    g.body.pop();
    return 'move';
  };
  g.place();
  return g;
}

// Rejoue une partie : { s: nombre de pas, m: virages }. Renvoie le score, la durée minimale possible
// (somme des vitesses), ou une erreur si la partie est impossible.
export function replay(seed, run) {
  const s = Number(run?.s), m = Array.isArray(run?.m) ? run.m : null;
  if (!Number.isInteger(s) || s < 1 || s > MAX_STEPS || !m || m.length > MAX_STEPS) return { error: 'relevé illisible' };
  const g = createSnake(seed);
  let mi = 0;
  for (let i = 0; i < s; i++) {
    if (g.dead) return { error: 'la partie continue après la fin' };
    let d = null;
    if (mi < m.length) {
      const v = m[mi];
      if (!Number.isInteger(v) || v < 0) return { error: 'virage illisible' };
      const at = Math.floor(v / 4);
      if (at < i) return { error: 'virages dans le désordre' };
      if (at === i) {
        d = v % 4;
        if (d === g.dir || (d + 2) % 4 === g.dir) return { error: 'virage impossible' };
        mi++;
      }
    }
    g.advance(d);
  }
  if (mi < m.length) return { error: 'virages après la fin' };
  return { score: g.score, minT: g.minT, dead: g.dead };
}
