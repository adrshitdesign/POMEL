// Course en direct : le salon où l'on s'attend, puis l'échange des positions. Aucune écriture en base (api.room).
// Le « meneur » est simplement le plus ancien du salon : il donne le départ, puis calcule les pilotes du jeu. S'il part, le suivant prend le relais.
import { CARS } from '../cars.js';
import { MOTIF_IDS } from '../livery.js';
import { cleanKit } from '../kit.js';
import { ARC, cleanExtras } from '../extras.js';
import { cleanStickers } from '../stickers.js';
import { SIZE } from './field.js';

export const WAIT = 12, CALL = 45, LEAD_IN = 6200; // attente seul (s), attente après un appel (s), survol + compte à rebours (ms)
const HEX = /^#[0-9a-f]{6}$/i, hex = (x) => (HEX.test(x || '') ? x : null);
// Tout ce qui vient du réseau est filtré avant d'être affiché
export function cleanLook(l) {
  const d = l?.d || {}, t = d.team;
  return {
    n: String(l?.n || 'Pilote').slice(0, 24), c: CARS.some((c) => c.id === l?.c) ? l.c : CARS[0].id, p: hex(l?.p), g: String(l?.g || '').slice(0, 30), b: l?.b > 20 && l.b < 300 ? +l.b : 0,
    d: { ...cleanExtras(d), stk: cleanStickers(d.stk), fumee: d.fumee === ARC ? ARC : hex(d.fumee), kit: cleanKit(d.kit), motif: MOTIF_IDS.includes(d.motif) && d.motif !== 'service' && d.motif !== 'equipe' ? d.motif : null, c2: hex(d.c2) || undefined, num: Number.isInteger(d.num) && d.num >= 0 && d.num < 100 ? d.num : null, jantes: hex(d.jantes), neon: d.neon === ARC ? ARC : hex(d.neon), team: t && hex(t.c1) && hex(t.c2) ? { c1: t.c1, c2: t.c2, motif: ['diagonale', 'bandes', 'damier'].includes(t.motif) ? t.motif : 'diagonale' } : null },
  };
}
// on : { list(pilotes, reste, meneur), go(départ), row(ligne, t), bye(u), busy(n), item(évènement, auteur, il est meneur) }
// name : un salon par mode
export function createSalon({ room, look, on, name = 'drive-course' }) {
  const uid = Date.now().toString(36).padStart(9, '0') + Math.random().toString(36).slice(2, 7), peers = new Map(), now = () => performance.now();
  let state = 'veille', left = WAIT, race = null, timer = 0, last = now(), hiT = 0, busyT = 0, closed = false, posT = 0;
  const alive = () => [...peers.values()].filter((p) => now() - p.at < 4200);
  const all = () => [{ u: uid, look: look() }, ...alive()].sort((a, b) => (a.u < b.u ? -1 : 1));
  const host = () => all()[0].u;
  const io = room(name, (m) => {
    if (closed || !m || typeof m.u !== 'string' || m.u === uid) return;
    const u = m.u.slice(0, 20);
    if (m.k === 'hi') {
      const neu = !peers.has(u); peers.set(u, { u, look: cleanLook(m.look), at: now() });
      if (state === 'salon') { if (neu) { if (host() === uid && left < 7) left = 7; hiT = 0; on.join?.(peers.get(u).look.n); } if (u === host() && m.left > 0) left = Math.min(CALL, +m.left); show(); }
      else on.busy?.(alive().length);
    } else if (m.k === 'bye') { peers.delete(u); if (race) on.bye?.(u); if (state === 'salon') show(); else on.busy?.(alive().length); }
    else if (m.k === 'h' && race && m.r === race.r) { const t = now(), p = race.honks ||= new Map(); if (t - (p.get(u) || -9e9) > 900) { p.set(u, t); on.honk?.(u); } } // klaxon : un par seconde au plus
    else if (m.k === 'i' && race && m.r === race.r) on.item?.(m.e, u, u === owner());
    else if (m.k === 'go') {
      peers.clear(); on.busy?.(0);
      if (state === 'salon' && Array.isArray(m.grid) && m.grid.some((g) => g?.u === uid)) enter(m);
      else if (race && m.r === race.r) race.t0 = Math.min(race.t0, now() + +m.in); // message arrivé plus vite : départ mieux calé
    } else if (m.k === 'p' && race && m.r === race.r && Array.isArray(m.c)) { race.seen.set(u, now()); for (const row of m.c.slice(0, SIZE)) { const id = row?.[0]; if (id === u || (String(id).startsWith('bot') && u === owner())) on.row(row, +m.t); } }
  }, () => { if (state === 'salon') hiT = 0; });
  const show = () => on.list(all().slice(0, SIZE), Math.max(0, left), host() === uid);
  function enter(m) { state = 'course'; race = { r: String(m.r), t0: now() + Math.max(0, Math.min(9000, +m.in || 0)), humans: m.grid.filter((g) => !String(g.u).startsWith('bot')).map((g) => String(g.u)), seen: new Map() }; race.humans.forEach((u) => race.seen.set(u, now() + 8000)); on.go({ ...m, grid: m.grid.slice(0, SIZE), t0: race.t0 }); }
  const owner = () => race?.humans.find((u) => u === uid || now() - (race.seen.get(u) || 0) < 2500) || uid;
  function launch() {
    const L = all().slice(0, SIZE), msg = on.make(L); Object.assign(msg, { k: 'go', u: uid, r: uid + Math.round(now()).toString(36), in: LEAD_IN });
    const t0 = now(); io.send(msg); for (const d of [350, 900, 1800]) setTimeout(() => { if (!closed && race?.r === msg.r) io.send({ ...msg, in: LEAD_IN - (now() - t0) }); }, d);
    peers.clear(); enter(msg);
  }
  timer = setInterval(() => {
    const t = now(), dt = (t - last) / 1000; last = t;
    if (state === 'salon') {
      const n = all().length; left -= dt; if (n >= SIZE && left > 3) left = 3;
      if ((hiT -= dt) <= 0) { hiT = 1; io.send({ k: 'hi', u: uid, look: look(), left: host() === uid ? Math.max(0.1, left) : 0 }); }
      if (left <= 0) { if (host() === uid) return launch(); if (left < -4) left = 3; } // le meneur a disparu : on repart à trois secondes
      show();
    } else if ((busyT -= dt) <= 0) { busyT = 2; if (state === 'veille') on.busy?.(alive().length); }
  }, 250);
  return {
    uid, get state() { return state; }, get race() { return race; }, owner: () => owner() === uid,
    join() { state = 'salon'; race = null; left = WAIT; hiT = 0; last = now(); const h = alive(); if (h.length) left = 7; show(); },
    now: () => { left = Math.min(left, 0.2); }, wait: () => { left = CALL; hiT = 0; show(); }, // meneur seulement
    // positions : 6 envois par seconde à deux ou trois, 4 au-delà, aucun si je suis le seul joueur
    send(dt, t, rows) { if (!race || race.humans.length < 2) return; if ((posT -= dt) > 0) return; posT = race.humans.length > 3 ? 0.25 : 0.165; io.send({ k: 'p', u: uid, r: race.r, t: Math.round(t * 1000) / 1000, c: rows() }); },
    // objet ramassé, lancé, reçu : envoyé tout de suite, puis répété (un message peut se perdre ; l'identifiant évite les doublons)
    item(e) { if (!race || race.humans.length < 2) return; const r = race.r, go = () => { if (!closed && race?.r === r) io.send({ k: 'i', u: uid, r, e }); }; go(); setTimeout(go, 300); setTimeout(go, 1000); },
    honk() { if (race && race.humans.length > 1) io.send({ k: 'h', u: uid, r: race.r }); },
    lost: (u) => !!race && u !== uid && now() - (race.seen.get(u) || 0) > 6000,
    leave() { if (state !== 'veille') io.send({ k: 'bye', u: uid }); state = 'veille'; race = null; },
    close() { if (state !== 'veille') io.send({ k: 'bye', u: uid }); closed = true; clearInterval(timer); setTimeout(() => io.close(), 50); },
  };
}
