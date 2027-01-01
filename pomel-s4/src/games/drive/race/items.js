// La Course aux Pomelos : cagettes et objets. Sans Three.js : le jeu et les tests s'en servent.
// Chacun décide pour sa propre voiture (le meneur, pour les pilotes du jeu) : ramasser, lancer, être touché. Tout passe par
// des évènements courts, appliqués ici puis envoyés aux autres ; chez eux, le même évènement donne le même résultat.
// Aucun objet n'accélère une voiture : ils ralentissent, font glisser, gênent ou protègent.
import { bump, HWC, AX } from '../chase/brain.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ITEMS = {
  peau: { name: 'Peau de pomelo', hit: 'GLISSADE SUR UNE PEAU' }, pepin: { name: 'Pépin', hit: 'PÉPIN DANS LA CARROSSERIE' }, jus: { name: 'Jus renversé', hit: 'DU JUS PARTOUT, ÇA GLISSE' },
  mail: { name: 'Mail à tous', hit: 'TU ES EN COPIE' }, badge: { name: 'Badge d’accès' }, controle: { name: 'Contrôle surprise', hit: 'DANS LE BARRAGE' }, reunion: { name: 'Réunion de dernière minute', hit: 'RÉUNION DE DERNIÈRE MINUTE' },
};
export const KINDS = Object.keys(ITEMS);
export const ROWS = 6, DRAW = 0.9, MAIL = 3, MEET = 2.6, SHIELD = 20, SAFE = 1.8, BACK = 3; // rangées de cagettes, tirage (s), durées des effets, du badge, répit après un choc, retour d'une cagette
const LANES = [-4.6, -1.55, 1.55, 4.6], PUDDLE = 2.3, LIFE = { jus: 16, pepin: 3.4, peau: 1e9 };
// Tirage : plus on est loin derrière, plus l'objet est fort. k : 0 en tête, 1 dernier.
export function weights(place, n) {
  const k = n > 1 ? (place - 1) / (n - 1) : 0, last = place === n && n > 1;
  return { peau: 5 - 3.6 * k, jus: 2.6 - 1.2 * k, badge: 2.8 - 1.8 * k, pepin: place === 1 ? 0 : 3.2, mail: place === 1 ? 0 : 0.6 + 2 * k, controle: k < 0.4 ? 0 : 2.4 * k, reunion: last ? 1.5 : 0 };
}
export function draw(place, n, rnd = Math.random, no = []) { const w = Object.entries(weights(place, n)).filter(([k]) => !no.includes(k)); let x = rnd() * w.reduce((a, [, v]) => a + v, 0); for (const [k, v] of w) if ((x -= v) <= 0 && v > 0) return k; return 'peau'; }
// Ce qui vient du réseau : formes et valeurs attendues seulement
const num = (x, a, b) => (Number.isFinite(x) && x >= a && x <= b ? x : null), id = (x) => (typeof x === 'string' && x.length < 40 ? x : null);
export function cleanEvent(e) {
  if (!e || !id(e.id) || !id(e.u)) return null; const o = { id: e.id, u: e.u, e: e.e, t: num(e.t, -5, 400) }; if (o.t == null) return null;
  const list = (l) => (Array.isArray(l) ? l.slice(0, 6).filter(id) : []);
  switch (e.e) {
    case 'take': o.c = num(e.c, 0, ROWS * LANES.length - 1); o.k = KINDS.includes(e.k) ? e.k : null; return o.c == null || !o.k ? null : o;
    case 'put': o.k = LIFE[e.k] ? e.k : null; o.s = num(e.s, -200, 1e4); o.off = num(e.off, -HWC - 1, HWC + 1); o.v = num(e.v ?? 0, 0, 120); return !o.k || o.s == null || o.off == null || o.v == null ? null : o;
    case 'badge': return o;
    case 'mail': case 'reunion': o.to = list(e.to); return o;
    case 'block': o.to = list(e.to); o.s = num(e.s, 0, 1e4); o.gap = num(e.gap, -6, 6); return o.s == null || o.gap == null ? null : o;
    case 'hit': o.k = KINDS.includes(e.k) ? e.k : null; o.by = id(e.by); o.of = id(e.of); o.sh = e.sh ? 1 : 0; return o.k ? o : null;
    default: return null;
  }
}
const GAPW = 5.8; // largeur du passage dans un barrage
// F : le peloton (field.js). emit(évènement) : à envoyer aux autres. on(évènement) : ce que le jeu doit montrer.
export function createItems(track, F, { rnd = Math.random, emit = () => {}, on = () => {} } = {}) {
  const { P, T, NR } = track, { N, ds, cars, me, END } = F, at = (s) => ((Math.round(s) % N) + N) % N;
  const spot = (s, off) => { const f0 = Math.floor(s), i = ((f0 % N) + N) % N, j = (i + 1) % N, f = s - f0; return { idx: i, x: P[i].x + (P[j].x - P[i].x) * f + NR[i].x * off, z: P[i].z + (P[j].z - P[i].z) * f + NR[i].z * off }; };
  // rangées de cagettes : réparties sur le tour, chacune sur le bout le plus droit des environs
  const bend = (s) => { let a = 0; for (let q = -12; q < 12; q += 4) { const A = T[at(s + q)], B = T[at(s + q + 4)]; a += Math.abs(Math.atan2(A.x * B.z - A.z * B.x, A.x * B.x + A.z * B.z)); } return a; };
  const crates = [];
  for (let r = 0; r < ROWS; r++) { const mid = ((r + 0.62) / (ROWS + 0.35)) * N; let best = mid, b = 9; for (let q = -45; q <= 45; q += 5) { const c = bend(mid + q) + Math.abs(q) * 0.0008; if (c < b) { b = c; best = mid + q; } } LANES.forEach((off, k) => crates.push({ id: r * LANES.length + k, row: r, s: Math.round(best), off, back: 0, ...spot(Math.round(best), off) })); }
  const R = { crates, things: new Map(), blocks: [], hold: new Map(), shield: new Map(), t: 0, touched: 0, parried: 0, mailT: 0 }, seen = new Set(), by = new Map(cars.map((c) => [c.u, c])); let seq = 0;
  const mine = (c, own) => c && !c.gone && (c === me || (own && c.kind === 'bot'));
  let owner = false;
  const say = (u, e, x = {}) => { const ev = { id: `${u}:${me?.u?.slice(-5) || ''}${++seq}`, u, e, t: Math.round(R.t * 1000) / 1000, ...x }; apply(ev); emit(ev); return ev; };
  const r2 = (x) => Math.round(x * 100) / 100;

  // un objet touche une voiture dont je décide : le badge l'arrête, sinon il fait son effet
  function strike(c, k, from, of = null) {
    if (c.fin || (c.safe || 0) > R.t) return; const sh = (R.shield.get(c.u) || 0) > R.t;
    say(c.u, 'hit', { k, by: from, of, sh: sh ? 1 : 0 });
  }
  const TWIRL = { peau: { dur: 1.05, turns: 1 }, pepin: { dur: 0.8, turns: 0 }, controle: { dur: 0.7, turns: 0 }, jus: { dur: 0.9, turns: 0 } };
  function apply(ev) {
    if (seen.has(ev.id)) return false; seen.add(ev.id); const c = by.get(ev.u); if (!c) return false;
    if (ev.e === 'take') { const b = crates[ev.c]; if (b) b.back = R.t + BACK; R.hold.set(ev.u, { k: ev.k, at: R.t + DRAW, use: R.t + DRAW + 1.2 + rnd() * 4.5 }); }
    else if (ev.e === 'put') { R.hold.delete(ev.u); R.things.set(ev.id, { id: ev.id, k: ev.k, s: ev.s, s0: ev.s, off: ev.off, v: ev.v, t: ev.t, u: ev.u, ...spot(ev.s, ev.off) }); }
    else if (ev.e === 'badge') { R.hold.delete(ev.u); R.shield.set(ev.u, ev.t + SHIELD); }
    else if (ev.e === 'mail' || ev.e === 'reunion') { R.hold.delete(ev.u); for (const u of ev.to) { const v = by.get(u); if (mine(v, owner)) strike(v, ev.e, ev.u); } }
    else if (ev.e === 'block') { R.hold.delete(ev.u); R.blocks = [wall(ev)]; }
    else if (ev.e === 'hit') {
      if (ev.of && R.things.get(ev.of)?.k !== 'jus') R.things.delete(ev.of);
      if (ev.sh) { R.shield.delete(ev.u); c.safe = R.t + 1; if (c === me) R.parried++; }
      else {
        c.safe = R.t + (ev.k === 'jus' ? 1.4 : SAFE); if (ev.by === me?.u && ev.u !== me.u) R.touched++;
        if (TWIRL[ev.k]) c.tw = { t: 0, ...TWIRL[ev.k], dir: ev.id.charCodeAt(ev.id.length - 1) % 2 ? 1 : -1 };
        if (ev.k === 'mail') c.mail = R.t + MAIL; if (ev.k === 'reunion') c.meet = R.t + MEET;
        if (c.kind === 'bot' && owner) { if (ev.k === 'peau') { c.v *= 0.5; c.stun = 1.1; } else if (ev.k === 'pepin') { c.v *= 0.62; c.stun = 0.8; } else if (ev.k === 'jus') { c.voff += (rnd() < 0.5 ? -1 : 1) * 2.6; c.stun = 0.7; } else if (ev.k === 'controle') { c.v *= 0.35; c.stun = 1; } }
      }
    }
    on(ev); return true;
  }
  // barrage de la Brigade : deux ou trois voitures en travers, toujours un passage (même forme que dans chase/brain.js)
  function wall(ev) {
    const i = at(ev.s), gap = ev.gap, parked = [], put = (a, b) => { const n = Math.round((b - a) / 4.8); for (let k = 0; k < n; k++) parked.push({ off: a + (k + 0.5) * ((b - a) / n), rot: (Math.PI / 2) * (k % 2 ? 1 : -1) + 0.08, vx: 0, vz: 0, w: 0 }); };
    if (gap - GAPW / 2 > -4) put(-7.4, gap - GAPW / 2); if (gap + GAPW / 2 < 4) put(gap + GAPW / 2, 7.4);
    for (const c of parked) { c.x = P[i].x + NR[i].x * c.off; c.z = P[i].z + NR[i].z * c.off; c.head = Math.atan2(T[i].x, T[i].z) + c.rot; }
    return { id: ev.id, u: ev.u, to: ev.to[0], s: ev.s, idx: i, gap, w: GAPW, side: Math.sign(Math.round(gap)), parked, jump: 0, t: ev.t };
  }
  const active = () => cars.filter((c) => !c.gone && !c.fin);
  // lancer l'objet tenu. Renvoie false si on n'a rien (ou si le tirage n'est pas fini).
  function use(c) {
    const h = R.hold.get(c.u); if (!h || R.t < h.at || c.fin || c.gone) return false; const others = active().filter((x) => x !== c);
    if (h.k === 'peau') say(c.u, 'put', { k: 'peau', s: r2(c.s - 3.9 / ds), off: r2(c.off), v: 0 });
    else if (h.k === 'jus') say(c.u, 'put', { k: 'jus', s: r2(c.s - 5.4 / ds), off: r2(clamp(c.off, -4.6, 4.6)), v: 0 });
    else if (h.k === 'pepin') say(c.u, 'put', { k: 'pepin', s: r2(c.s + 3.8 / ds), off: r2(c.off), v: r2(Math.max(14, c.v) + 24) });
    else if (h.k === 'badge') say(c.u, 'badge');
    else if (h.k === 'mail') say(c.u, 'mail', { to: others.map((x) => x.u) });
    else if (h.k === 'reunion') say(c.u, 'reunion', { to: others.filter((x) => x.s > c.s).map((x) => x.u) });
    else { // la Brigade attend le premier, sur un bout droit, assez loin pour qu'il ait le temps de viser le passage
      const top = others.sort((a, b) => b.s - a.s)[0]; if (!top) return false; const far = Math.max(85, top.v * 2.9); let s = top.s + far / ds, b = 9;
      for (let m = far; m < far + 70; m += 7) { const q = bend(top.s + m / ds); if (q < b) { b = q; s = top.s + m / ds; } }
      if (s > END - 8 / ds) { R.hold.set(c.u, { ...h, k: 'pepin' }); return use(c); } // trop près de l'arrivée : un pépin à la place
      say(c.u, 'block', { to: [top.u], s: Math.round(s), gap: r2((Math.floor(rnd() * 3) - 1) * (7.5 - GAPW / 2)) });
    }
    return true;
  }
  R.use = () => (me ? use(me) : false);
  R.ready = (u) => { const h = R.hold.get(u); return h ? { k: h.k, on: R.t >= h.at } : null; };
  // un évènement reçu : son auteur ne parle que pour lui, ou pour les pilotes du jeu s'il est meneur
  R.receive = (raw, from, isOwner) => { const e = cleanEvent(raw); if (!e || (e.u !== from && !(e.u.startsWith('bot') && isOwner))) return false; return apply(e); };

  // ce que les pilotes du jeu regardent : une cagette s'ils n'ont rien, les pièges, le passage du barrage (appelé par field.js)
  R.aim = (a, off, v) => {
    if (a.fin) return [off, v];
    if (!R.hold.has(a.u)) { let c = null; for (const b of crates) { const m = (b.s - a.s) * ds; if (b.back <= R.t && m > 2 && m < 60 && (!c || m < c.m - 3 || (Math.abs(m - c.m) <= 3 && Math.abs(b.off - a.off + a.bias) < Math.abs(c.off - a.off + a.bias)))) c = { m, off: b.off }; } if (c) off += (c.off - off) * clamp(1.5 - c.m / 50, 0, 1); }
    for (const q of R.things.values()) { const m = (q.s - a.s) * ds; if (q.k === 'pepin' || m < 0 || m > 34) continue; const see = (a.wob * 7.3 + q.id.length * 3.1 + q.id.charCodeAt(q.id.length - 1)) % 1 < 0.72, r = q.k === 'jus' ? PUDDLE + 1.4 : 2; if (see && Math.abs(off - q.off) < r) off = clamp(q.off + ((off - q.off || a.slot % 2 - 0.5) > 0 ? r : -r), -5.6, 5.6); }
    for (const b of R.blocks) { const m = (b.s - a.s) * ds; if (m > -5 && m < 75) { off = b.gap; if (m > 0) v = Math.min(v, 17 + m * 0.35); } }
    if ((a.mail || 0) > R.t) { off += Math.sin(R.t * 5 + a.wob) * 1.6; v *= 0.84; } if ((a.meet || 0) > R.t) v = Math.min(v, Math.max(11, v * 0.5));
    return [off, v];
  };
  // dt, temps de course, o : ma voiture (null si j'ai fini), own : je calcule les pilotes du jeu
  R.step = (dt, t, o, own) => {
    R.t = t; owner = own; const ev = [];
    for (const c of cars) if (c.tw && (c.tw.t += dt) >= c.tw.dur) c.tw = null;
    for (const q of R.things.values()) { const age = t - q.t; if (age > LIFE[q.k] || q.s > END + 20) { R.things.delete(q.id); continue; } if (q.v) { q.s = q.s0 + (q.v * Math.max(0, age)) / ds; Object.assign(q, spot(q.s, q.off)); } }
    if (t <= 0) return ev;
    const L = F.order(), n = L.length;
    for (const c of cars) {
      if (!mine(c, own) || c.fin || (c === me && !o)) continue;
      if (!R.hold.has(c.u)) for (const b of crates) if (b.back <= t && Math.abs((b.s - c.s) * ds) < 2.1 && Math.abs(b.off - c.off) < 1.6) { const p = L.indexOf(c) + 1; say(c.u, 'take', { c: b.id, k: (import.meta.env?.DEV && globalThis.__itemForce && c === me && globalThis.__itemForce) || draw(p, n, rnd, R.blocks.length ? ['controle'] : []) }); break; }
      for (const q of [...R.things.values()]) {
        const age = t - q.t, m = (q.s - c.s) * ds, d = Math.abs(q.off - c.off); if (q.u === c.u && (q.k === 'pepin' || age < 0.8)) continue;
        if (q.k === 'jus' ? Math.abs(m) < PUDDLE + 0.9 && d < PUDDLE + 0.3 : Math.abs(m) < (q.k === 'pepin' ? 2.9 : 2.3) && d < 1.4) strike(c, q.k, q.u, q.id);
      }
      if (c.kind === 'bot') {
        for (const b of R.blocks) if (Math.abs((b.s - c.s) * ds) < 1.6 && Math.abs(c.off - b.gap) > GAPW / 2 - 0.9) strike(c, 'controle', b.u);
        const h = R.hold.get(c.u); if (h && t >= h.at) { const near = (f) => active().some((x) => x !== c && f((x.s - c.s) * ds, Math.abs(x.off - c.off))), late = t > h.use; if (h.k === 'peau' || h.k === 'jus' ? (late && near((m) => m < -5 && m > -45)) || t > h.use + 7 : h.k === 'pepin' ? (near((m, d) => m > 6 && m < 42 && d < 1.3) && t > h.at + 0.6) || t > h.use + 9 : late) use(c); }
      }
    }
    // barrage : il disparaît quand celui qu'il visait est passé ; ma voiture rebondit sur les voitures de service
    for (const b of R.blocks) {
      const c = by.get(b.to), m = c ? (b.s - c.s) * ds : 0; if (!b.jump && cars.some((x) => !x.gone && (b.s - x.s) * ds < 42 && (b.s - x.s) * ds > 0)) b.jump = 1e-3; if (b.jump) b.jump += dt;
      if (!c || c.gone || c.fin || m < -30 || t - b.t > 14) b.end = true;
      if (o) for (const k of b.parked) {
        if (Math.hypot(k.x - o.x, k.z - o.z) < 7) { const fx = Math.sin(k.head), fz = Math.cos(k.head), px = Math.sin(o.head), pz = Math.cos(o.head); for (const e of [1, -1]) for (const f of [1.35, 0, -1.35]) { o.cx = px * AX * e; o.cz = pz * AX * e; const h = bump(o, k.x + fx * f, k.z + fz * f, k.vx, k.vz, 0.6); if (!h) continue; k.vx -= h.nx * h.vn * 0.55; k.vz -= h.nz * h.vn * 0.55; k.w += clamp((fx * f * h.nz - fz * f * h.nx) * h.vn * 0.05, -1.5, 1.5); if (h.vn > 2 && !k.hit) { k.hit = true; ev.push({ type: 'crash', v: h.vn, x: k.x, z: k.z }); } } }
        if (k.vx || k.vz || k.w) { k.x += k.vx * dt; k.z += k.vz * dt; k.head += k.w * dt; const f = Math.exp(-3.2 * dt); k.vx *= f; k.vz *= f; k.w *= f; }
      }
    }
    if (R.blocks.some((b) => b.end)) R.blocks = R.blocks.filter((b) => !b.end);
    return ev;
  };
  return R;
}
// Angle affiché pendant une glissade : un tour complet sur une peau, un coup de raquette pour le reste
export function twirl(tw, soft = false) { if (!tw) return 0; const k = clamp(tw.t / tw.dur, 0, 1); return tw.dir * (tw.turns && !soft ? Math.PI * 2 * tw.turns * (1 - (1 - k) ** 2) : Math.sin(k * Math.PI * 2) * (1 - k) * (soft ? 0.22 : 0.75)); }
// Points : la place, les collègues battus, les adversaires touchés. Pas de chrono dans ce mode.
export const PLACE = [6000, 4800, 3800, 3000, 2300, 1700];
export const itemPoints = ({ place, beaten, touched }) => { const p = PLACE[place - 1] || 1200, duel = Math.min(5, beaten) * 600, hits = Math.min(10, touched) * 150; return { place: p, duel, hits, total: p + duel + hits }; };
