// TCG Pomel — moteur de duel (règles V2, doc de référence §6).
// Pur JavaScript, sans DOM : il tourne aussi bien dans le navigateur que sur un serveur (Node, Deno, Edge Function).
// L'état d'une partie est un objet JSON sérialisable ; tout le hasard passe par un générateur à graine.
//
// API :
//   createGame({ cards, decks:[ids[], ids[]], names, seed, first }) -> G
//   targetsFor(G, i, handIndex)            -> liste de cibles valides [{side, desk}] (ou [] si la carte n'en a pas besoin)
//   canPlay(G, i, handIndex)               -> { ok, cost, needsTarget, reason }
//   act(G, action)                         -> applique une action du joueur actif (voir ACTIONS plus bas)
//   aiPlayTurn(G)                          -> fait jouer le bot (joueur actif) jusqu'à la fin de son tour
//
// ACTIONS : { type:'play', hand, target? } · { type:'evolve', hand, desk } · { type:'treat', desk, tunnel }
//           { type:'puff', desk } · { type:'quadri', hand } · { type:'frigo' } · { type:'end' }

export const MORAL = 15, MAX_CAFE = 5, TURNS = 10, HAND_START = 4, HAND_BONUS_2ND = 1, LIMIT_NONE = 99;
export const ADV = { 'Conformité': 'Projet', 'Projet': 'Prod', 'Prod': 'Créa', 'Créa': 'SSI/Dev', 'SSI/Dev': 'Conformité' };

export const EVOLVES = { // carte évoluée -> Personnage de base
  'l-expert-pomdoc': 'l-operateur-production', 'le-chef-de-projet-international': 'le-chef-de-projet',
  'le-lead-dev': 'le-developpeur', 'le-directeur-artistique': 'le-graphiste',
  'le-responsable-conformite': 'le-charge-de-conformite', 'la-responsable-rse-service-a-elle-seule': 'le-service-rse',
};
const TASK_COST = {
  'la-file-d-attente-pomdoc': 2, 'le-doc-bollore-a-caler': 2, 'ticket-freshdesk': 2, 'ticket-plus-de-souris': 2,
  'ticket-ecran-noir': 3, 'le-tunnel-prioritaire': 3, 'tunnel': 2, 'le-formulaire-en-3-exemplaires': 3, 'l-odeur-de-moquette': 2,
};
const NO_TURNOVER = new Set(['l-ancien-de-la-prod', 'l-expert-pomdoc', 'la-periode-d-essai']);

// ---------------------------------------------------------------- hasard
function rand(G) { // mulberry32, état dans G.rng
  let t = (G.rng = (G.rng + 0x6D2B79F5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (G, a) => a[Math.floor(rand(G) * a.length)];
function shuffle(G, a) { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(rand(G) * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; }

// ---------------------------------------------------------------- création
export function createGame({ cards, decks, names = ['Toi', 'Bot'], seed = Date.now() % 2147483647, first = null }) {
  const C = {}; for (const c of cards) C[c.id] = c;
  const G = {
    C, rng: seed | 0, seed, active: 0, first: 0, lieu: null, log: [], over: false, winner: null, endReason: null,
    uid: 1, half: 0, noCombat: false, events: [],
    p: [0, 1].map(k => ({
      name: names[k], deck: decks[k].slice(), hand: [], discard: [], moral: MORAL, desk: [null, null, null], cafe: 0, turn: 0,
      traps: [], away: [], objs: [], played: 0, limit: LIMIT_NONE, f: {}, seen: [], deckFactions: [],
    })),
  };
  G.first = first ?? (rand(G) < 0.5 ? 0 : 1);
  for (const k of [0, 1]) {
    const P = G.p[k];
    shuffle(G, P.deck);
    P.deckFactions = [...new Set(P.deck.map(id => C[id].faction))];
    draw(G, k, HAND_START + (k === G.first ? 0 : HAND_BONUS_2ND));
  }
  G.active = G.first;
  log(G, `${G.p[G.first].name} commence. ${G.p[1 - G.first].name} reçoit une carte de plus.`);
  startTurn(G, G.first);
  return G;
}

// ---------------------------------------------------------------- utilitaires
function log(G, msg, kind = 'info') { G.log.push({ t: G.half, msg, kind }); if (G.log.length > 300) G.log.shift(); }
function fx(G, e) { G.events.push(e); } // pour les animations de l'interface
const card = (G, id) => G.C[id];
const opp = i => 1 - i;
export const persos = (G, i) => G.p[i].desk.filter(Boolean);
function draw(G, i, n = 1) {
  const P = G.p[i];
  for (let k = 0; k < n; k++) { if (!P.deck.length) { log(G, `${P.name} n'a plus de cartes à piocher.`); return; } P.hand.push(P.deck.pop()); }
}
export function mkPerso(G, id, owner) {
  const c = card(G, id);
  return { uid: G.uid++, id, owner, atk: c.atk, maxd: c.def, hp: c.def, age: 0, sick: true, tmp: 0, skip: 0,
    tunnels: [], objs: [], f: {}, evolved: false, plan: 0, puff: false };
}
// effet passif actif ? (une carte « muette » via La Coquille perd son effet ce tour)
const live = p => p && !p.f.muted;
const hasLive = (G, i, id) => persos(G, i).some(p => p.id === id && live(p));
const lieuIs = (G, id, owner = null) => G.lieu && G.lieu.id === id && !G.lieu.off && (owner === null || G.lieu.owner === owner);
export const power = (G, p) => {
  let a = p.atk + p.tmp;
  const i = p.owner, o = opp(i);
  if (p.f.weak2) a -= 2;
  if (p.f.voisine) a -= 1;
  if (p.id !== 'l-expert-pomdoc' && card(G, p.id).faction === 'Prod' && hasLive(G, i, 'l-expert-pomdoc')) a += 1;
  if (p.id !== 'le-directeur-artistique' && card(G, p.id).faction === 'Créa' && hasLive(G, i, 'le-directeur-artistique')) a += 1;
  if (card(G, p.id).faction === 'Créa' && lieuIs(G, 'imprime-en-quadri', i)) a += 1;
  if (p.id === 'la-voisine-de-la-terrasse' && lieuIs(G, 'la-terrasse-interdite')) a += 1;
  if (lieuIs(G, 'salle-expresso', i) && G.p[i].desk[0] === p) a += 2;
  if (G.p[o].f.danse && persos(G, o).length >= 3) a -= 2;
  return Math.max(0, a);
};
const maxDef = (G, p) => p.maxd + (card(G, p.id).faction === 'Créa' && lieuIs(G, 'imprime-en-quadri', p.owner) ? 1 : 0);
const value = (G, p) => power(G, p) * 2 + p.hp + (card(G, p.id).rarete === 'Légendaire' ? 5 : 0) + p.objs.length;
const canHeal = (G, p) => !lieuIs(G, 'la-terrasse-interdite') && !p.f.carence;
function heal(G, p, n = 99) { if (canHeal(G, p)) p.hp = Math.min(maxDef(G, p), p.hp + n); }
function where(G, p) { const k = G.p[p.owner].desk.indexOf(p); return k; }
const rcImmune = p => p.f.rcImmune || p.f.elu || p.objs.includes('l-attestation-de-formation') || p.objs.includes('le-pomelo-d-or');

// ciblable par un effet de l'adversaire de son propriétaire ?
function targetable(G, p, byEvent) {
  const i = p.owner;
  if (p.f.untarget || p.f.away) return false;
  if (p.id === 'olivier-de-la-cgt' && live(p)) return false;
  if (p.id === 'le-teletravailleur-fantome' && live(p) && !lieuIs(G, 'le-pointage') && G.p[i].turn % 2 === 1) return false;
  if (byEvent && card(G, p.id).faction === 'Créa' && hasLive(G, i, 'le-valideur-absent') && !p.f.logo) return false;
  return true;
}
// Paratonnerre du Responsable Conformité : les Événements adverses qui visent un de ses alliés le visent à sa place
function redirect(G, p, byEvent) {
  if (!byEvent) return p;
  const r = persos(G, p.owner).find(q => q.id === 'le-responsable-conformite' && live(q) && targetable(G, q, true));
  return r || p;
}

function removePerso(G, p, to = 'discard') {
  const i = p.owner, P = G.p[i], k = P.desk.indexOf(p);
  if (k < 0) return;
  P.desk[k] = null;
  fx(G, { kind: 'leave', side: i, desk: k, id: p.id });
  for (const o of p.objs) (o === 'la-gourde-reutilisable' || o === 'le-mug-a-son-nom' ? P.hand : P.discard).push(o);
  const back = p.id === 'operateur-forme' ? 'le-nouvel-arrivant' : p.id;
  if (p.id === 'le-bat-final-v14' && !p.f.corrige && to === 'discard') { P.hand.push(back); P.f.batCorrige = true; log(G, `Le BAT Final V14 revient en main, version « corrigée ».`); }
  else if (to === 'hand') P.hand.push(back);
  else if (to === 'discard') P.discard.push(back);
  // to === 'exile' : retiré du jeu
  if (p.id === 'operateur-debutant') draw(G, i);
  if (P.f.potDepart && card(G, p.id).faction === 'Prod') { P.moral = Math.min(MORAL, P.moral + 2); log(G, `Pot de départ : ${P.name} récupère 2 Moral.`); }
}
function destroy(G, p, to = 'discard') { // destruction « par dégâts ou effet » : Le Fond Perdu peut sauver
  const fp = p.objs.indexOf('le-fond-perdu');
  if (fp >= 0 && to === 'discard') { p.objs.splice(fp, 1); G.p[p.owner].discard.push('le-fond-perdu'); p.hp = Math.max(1, p.hp); log(G, `Le Fond Perdu est détruit à la place de ${card(G, p.id).nom}.`); return false; }
  removePerso(G, p, to); return true;
}

// ---------------------------------------------------------------- Tunnels
const isTicket = id => id.startsWith('ticket');
function canReceiveTask(G, p, id) {
  if (p.f.noTunnel || (p.id === 'le-charge-de-conformite' && live(p))) return false;
  if (isTicket(id) && G.p[p.owner].objs.includes('la-charte-informatique')) return false;
  return true;
}
function putTask(G, i, id, target = null, cost = null) {
  const o = opp(i);
  let p = target;
  if (!p) {
    const c = persos(G, o).filter(q => canReceiveTask(G, q, id) && !q.f.away);
    if (!c.length) return false;
    p = c.reduce((a, b) => ((b.tunnels.length === 0) - (a.tunnels.length === 0) || power(G, b) - power(G, a)) > 0 ? b : a);
  }
  let c = cost ?? TASK_COST[id] ?? 2;
  if (G.p[i].objs.includes('le-diagramme-de-gantt')) c += 1;
  p.tunnels.push({ id, cost: c, age: 0, from: i });
  fx(G, { kind: 'tunnel', side: o, desk: where(G, p) });
  log(G, `${card(G, id).nom} se pose sur ${card(G, p.id).nom}.`);
  if (id === 'ticket-ecran-noir') resolveEcranNoir(G, o);
  return true;
}
function resolveEcranNoir(G, i) {
  if (!persos(G, i).some(p => card(G, p.id).faction === 'SSI/Dev')) return;
  for (const p of persos(G, i)) p.tunnels = p.tunnels.filter(t => t.id !== 'ticket-ecran-noir');
}
export function treatCost(G, i, p, t) {
  let c = t.cost;
  const mine = persos(G, i);
  if (t.id === 'la-file-d-attente-pomdoc' && mine.some(q => card(G, q.id).faction === 'Prod')) c = 0;
  if (t.id === 'l-odeur-de-moquette' && mine.some(q => q.id === 'le-stagiaire')) c = 0;
  return c;
}
function removeOneTunnel(G, p, pred = () => true) {
  const k = p.tunnels.findIndex(pred);
  if (k < 0) return null;
  return p.tunnels.splice(k, 1)[0];
}
const tunnelCount = (G, i) => persos(G, i).reduce((s, p) => s + p.tunnels.length, 0);

// ---------------------------------------------------------------- coûts
export function costOf(G, i, id) {
  const c = card(G, id), P = G.p[i], O = G.p[opp(i)];
  let k = c.cafe;
  if (c.type === 'Objet') {
    if (hasLive(G, i, 'la-responsable-rse-service-a-elle-seule') || P.f.freeObj) k = 0;
    else if (hasLive(G, i, 'le-service-rse')) k -= 1;
  }
  if (c.type === 'Personnage' && c.faction === 'Projet' && P.f.kickoff) k -= 1;
  if (c.type === 'Personnage' && P.f.arrivee) k -= 1;
  if (c.type === 'Piège' && lieuIs(G, 'le-reglement-interieur', i)) k = 0;
  if (c.type === 'Événement' && lieuIs(G, 'le-protocole-preelectoral')) k += 1;
  if (c.type === 'Tâche' && isTicket(id) && hasLive(G, opp(i), 'l-admin-reseau')) k += 1;
  if (P.f.note && c.cafe === 1) k = Math.max(k, 2);
  return Math.max(0, k);
}

// ---------------------------------------------------------------- cibles
const enemies = (G, i, ev = true) => persos(G, opp(i)).filter(p => targetable(G, p, ev));
const allies = (G, i) => persos(G, i).filter(p => !p.f.away);
function tgtList(G, list) { return list.map(p => ({ side: p.owner, desk: G.p[p.owner].desk.indexOf(p) })); }

// Définition des cartes jouables depuis la main.
// target : fonction (G,i) -> liste de Personnages ciblables (absente = pas de cible)
// ok     : (G,i) -> la carte est-elle jouable / utile (le bot s'en sert, l'interface aussi)
// run    : (G,i,p) -> effet
const D = {};
const def = (ids, o) => { for (const id of [].concat(ids)) D[id] = o; };

// --- Tâches (posées sur un Personnage adverse au choix)
def(Object.keys(TASK_COST), {
  target: (G, i, id) => persos(G, opp(i)).filter(p => canReceiveTask(G, p, id) && !p.f.away),
  run: (G, i, p, id) => putTask(G, i, id, p),
});
// --- Événements
def('la-table-des-matieres-qui-saute', { target: (G, i) => enemies(G, i).filter(p => p.objs.length),
  run: (G, i, p) => { const ob = p.objs.pop(); unequip(G, p, ob); G.p[p.owner].hand.push(ob); log(G, `${card(G, ob).nom} retourne dans la main adverse.`); } });
def('le-fichier-corrompu', { target: (G, i) => enemies(G, i).filter(p => p.objs.length),
  run: (G, i, p) => { const ob = p.objs.pop(); unequip(G, p, ob); G.p[p.owner].discard.push(ob); log(G, `${card(G, ob).nom} est détruit.`); } });
def('le-pot-de-depart', { ok: (G, i) => persos(G, i).some(p => card(G, p.id).faction === 'Prod'), run: (G, i) => { G.p[i].f.potDepart = true; } });
def('le-pic-de-charge', { ok: (G, i) => persos(G, i).some(p => card(G, p.id).faction === 'Prod' && !p.sick),
  run: (G, i) => persos(G, i).forEach(p => { if (card(G, p.id).faction === 'Prod') { p.tmp += 2; p.age += 1; } }) });
def('le-depot-de-8-h', { ok: (G, i) => persos(G, i).some(p => card(G, p.id).faction === 'Prod' && !p.sick),
  run: (G, i) => persos(G, i).forEach(p => { if (card(G, p.id).faction === 'Prod') { p.tmp += 2; p.f.untarget = true; p.f.leaveEot = true; } }) });
def('le-burn-out-silencieux', { target: (G, i) => enemies(G, i).filter(p => p.tunnels.length >= 2),
  run: (G, i, p) => { log(G, `${card(G, p.id).nom} fait un burn-out et quitte la partie.`); removePerso(G, p, 'exile'); } });
def('le-redemarrage', { target: (G, i) => allies(G, i),
  run: (G, i, p) => { const c = card(G, p.id); p.atk = c.atk; p.maxd = c.def; p.hp = c.def; p.tunnels = []; p.f.weak2 = p.f.voisine = p.f.carence = false; p.skip = 0; } });
def('la-mise-a-jour-forcee', { target: (G, i) => enemies(G, i), run: (G, i, p) => { p.skip = Math.max(p.skip, 1); log(G, `${card(G, p.id).nom} saute son prochain tour.`); } });
def('le-mot-de-passe-expire', { ok: (G, i) => G.p[opp(i)].traps.length > 0,
  run: (G, i) => { const t = G.p[opp(i)].traps.shift(); G.p[opp(i)].discard.push(t); log(G, `Piège révélé et défaussé : ${card(G, t).nom}.`); } });
def('le-ticket-resolu-mais-pas-vraiment', { target: (G, i) => allies(G, i).filter(p => p.tunnels.some(t => isTicket(t.id))),
  run: (G, i, p) => { const t = removeOneTunnel(G, p, t => isTicket(t.id)); G.p[opp(i)].hand.push(t.id); } });
def('interdiction-du-six-seven', { run: (G, i) => { G.p[opp(i)].f.noEventNext = true; } });
def('la-reunion-de-lancement-du-lancement', { run: (G, i) => { G.p[opp(i)].f.noAttackNext = true; } });
def('le-kick-off', { ok: (G, i) => G.p[i].hand.some(id => card(G, id).type === 'Personnage' && card(G, id).faction === 'Projet'), run: (G, i) => { G.p[i].f.kickoff = true; } });
def('le-point-d-avancement', { ok: (G, i) => tunnelCount(G, 0) + tunnelCount(G, 1) > 0,
  run: (G, i) => { // le plus ancien Tunnel en jeu est défaussé
    let best = null;
    for (const s of [0, 1]) for (const p of persos(G, s)) for (const t of p.tunnels) if (!best || t.age > best.t.age || (t.age === best.t.age && s === i)) best = { p, t };
    if (best) { best.p.tunnels.splice(best.p.tunnels.indexOf(best.t), 1); log(G, `Le plus ancien Tunnel est défaussé.`); } } });
def('la-deadline', { ok: (G, i) => tunnelCount(G, opp(i)) >= 1,
  run: (G, i) => { const n = Math.min(3, tunnelCount(G, opp(i))); hurt(G, opp(i), n, 'Deadline'); } });
def('le-planning-qui-glisse', { target: (G, i) => allies(G, i).filter(p => p.tunnels.length),
  run: (G, i, p) => { const t = p.tunnels.shift(); putTask(G, i, t.id, null, t.cost); } });
def('le-retroplanning', { ok: (G, i) => G.p[i].discard.some(id => card(G, id).type === 'Événement' && id !== 'le-retroplanning'),
  run: (G, i) => { const P = G.p[i]; const ev = P.discard.filter(id => card(G, id).type === 'Événement' && id !== 'le-retroplanning');
    const c = ev.reduce((a, b) => card(G, b).cafe > card(G, a).cafe ? b : a); P.discard.splice(P.discard.indexOf(c), 1); P.hand.push(c); log(G, `${card(G, c).nom} revient en main.`); } });
def('le-badge-oublie', { target: (G, i) => enemies(G, i).filter(p => card(G, p.id).cafe <= 2), run: (G, i, p) => { log(G, `${card(G, p.id).nom} a oublié son badge : retour en main.`); removePerso(G, p, 'hand'); } });
def('surcharge-de-travail', { ok: (G, i) => persos(G, opp(i)).length > 0,
  run: (G, i) => persos(G, opp(i)).forEach(p => { if (canReceiveTask(G, p, 'tunnel')) p.tunnels.push({ id: 'tunnel', cost: 2 + (G.p[i].objs.includes('le-diagramme-de-gantt') ? 1 : 0), age: 0, from: i }); }) });
def('la-direction-qui-tombe-dessus', { target: (G, i) => enemies(G, i),
  run: (G, i, p) => { p.skip = Math.max(p.skip, 1); log(G, `${card(G, p.id).nom} est convoqué par la Direction.`); if (persos(G, i).some(q => card(G, q.id).faction === 'Conformité')) draw(G, i); } });
def('la-note-de-service', { run: (G, i) => { G.p[opp(i)].f.note = true; } });
def('la-proposition-de-rc', { ok: (G, i) => true,
  run: (G, i) => { const o = opp(i), c = enemies(G, i).filter(p => !rcImmune(p));
    const p = c.length ? c.reduce((a, b) => value(G, b) > value(G, a) ? b : a) : null;
    // l'adversaire choisit (décision automatique) : il garde un bon Personnage s'il a du Moral
    if (p && !(value(G, p) >= 8 && G.p[o].moral > 6)) { log(G, `${G.p[o].name} accepte la RC : ${card(G, p.id).nom} part.`); destroy(G, p); }
    else hurt(G, o, 3, 'Proposition de RC refusée'); } });
def('le-jour-de-carence', { target: (G, i) => enemies(G, i).filter(p => !p.objs.includes('l-anciennete-d-un-an')), run: (G, i, p) => { p.f.carence = 1; } });
def('l-entretien-de-la-rc', { target: (G, i) => enemies(G, i).filter(p => !rcImmune(p)),
  run: (G, i, p) => { p.f.leaveNext = true; G.p[i].cafe += 1; log(G, `${card(G, p.id).nom} est convoqué à un entretien.`); } });
def('l-audit', { ok: (G, i) => G.p[opp(i)].hand.length > 0,
  run: (G, i) => { const O = G.p[opp(i)]; G.p[i].seen = O.hand.slice(); const c = O.hand.reduce((a, b) => card(G, b).cafe > card(G, a).cafe ? b : a);
    O.hand.splice(O.hand.indexOf(c), 1); O.discard.push(c); log(G, `Audit : ${card(G, c).nom} est défaussé.`); } });
def('la-rc-rupture-conventionnelle', { target: (G, i) => enemies(G, i).filter(p => !rcImmune(p)),
  run: (G, i, p) => { log(G, `Rupture conventionnelle : ${card(G, p.id).nom} quitte l'entreprise.`); removePerso(G, p, 'exile'); } });
def('la-coquille', { target: (G, i) => enemies(G, i), run: (G, i, p) => { p.f.muted = true; log(G, `${card(G, p.id).nom} perd son effet ce tour.`); } });
def('le-reperage-parfait', { run: (G, i) => { const P = G.p[i]; const top = P.deck.splice(-3); const cafe = Math.min(MAX_CAFE, P.turn + 1);
  top.sort((a, b) => (card(G, a).cafe <= cafe) - (card(G, b).cafe <= cafe) || card(G, a).cafe - card(G, b).cafe); P.deck.push(...top); } });
def('la-retouche-miracle', { run: (G, i) => { const p = allies(G, i).find(q => q.tunnels.length || q.skip || q.f.weak2 || q.f.carence || q.f.voisine);
  if (p) { if (p.tunnels.length) p.tunnels.shift(); else { p.skip = 0; p.f.weak2 = p.f.carence = p.f.voisine = false; } } draw(G, i); } });
def('le-pantone-introuvable', { run: (G, i) => { const O = G.p[opp(i)]; const f = {}; for (const id of [...O.discard, ...persos(G, opp(i)).map(p => p.id)]) f[card(G, id).faction] = (f[card(G, id).faction] || 0) + 1;
  const fac = Object.keys(f).sort((a, b) => f[b] - f[a])[0] || O.deckFactions[0]; O.f.banFaction = fac; log(G, `${O.name} ne peut pas jouer de carte ${fac} au prochain tour.`); } });
def('le-feedback-de-17h', { ok: (G, i) => G.p[opp(i)].hand.length > 0,
  run: (G, i) => { const O = G.p[opp(i)]; const c = pick(G, O.hand); O.hand.splice(O.hand.indexOf(c), 1); O.discard.push(c); draw(G, opp(i)); } });
def('le-webinaire', { run: (G, i) => draw(G, i, G.p[i].hand.length < G.p[opp(i)].hand.length ? 2 : 1) });
def('le-quiz-de-fin-de-session', { ok: (G, i) => G.p[opp(i)].hand.length > 0,
  run: (G, i) => { const O = G.p[opp(i)], c = pick(G, O.hand); G.p[i].seen = [c]; log(G, `Quiz : ${O.name} montre ${card(G, c).nom}.`);
    if (G.p[i].deckFactions.includes(card(G, c).faction)) draw(G, i); } });
def('la-formation-obligatoire', { ok: (G, i) => persos(G, opp(i)).length > 0,
  run: (G, i) => { for (const s of [i, opp(i)]) { const c = persos(G, s); if (c.length) removePerso(G, c.reduce((a, b) => value(G, b) < value(G, a) ? b : a), 'hand'); } } });
def('le-seminaire-de-cohesion', { ok: (G, i) => persos(G, i).length >= 2,
  run: (G, i) => persos(G, i).forEach(p => { p.atk += 1; p.maxd += 1; p.hp += 1; p.f.untarget = true; }) });
def('la-demission-de-l-alternante', { target: (G, i) => allies(G, i),
  run: (G, i, p) => { if (p.id === 'l-alternante-rse') G.p[i].f.freeObj = true; removePerso(G, p); draw(G, i, 2); } });
def('le-bilan-carbone', { ok: (G, i) => persos(G, opp(i)).some(p => p.objs.length),
  run: (G, i) => { for (const s of [i, opp(i)]) { const c = persos(G, s).filter(p => p.objs.length);
    if (c.length) { const p = c[0]; const ob = p.objs.pop(); unequip(G, p, ob); G.p[s].discard.push(ob); } } } });
def('le-rapport-rse', { run: (G, i) => { const p = allies(G, i).find(q => q.tunnels.length); if (p) p.tunnels.shift(); draw(G, i); } });
def('l-arrivee-de-9-h-30', { ok: (G, i) => G.p[i].hand.some(id => card(G, id).type === 'Personnage'), run: (G, i) => { G.p[i].f.arrivee = true; } });
def('la-pause-clope-en-bas', { target: (G, i) => allies(G, i),
  run: (G, i, p) => { p.f.away = true; p.f.clope = true; } });
def('la-reunion-inutile', { run: (G, i) => { G.p[opp(i)].f.limitNext = 1; } });
def('le-bowl-du-cote-fresh', { target: (G, i) => allies(G, i).filter(p => !p.sick),
  run: (G, i, p) => { const up = rand(G) < 0.5; p.tmp += up ? 2 : -2; log(G, `Bowl du Côté Fresh : ${up ? 'délicieux, +2 ATK' : 'raté, −2 ATK'}.`); } });
def('le-cafe-renverse', { target: (G, i) => enemies(G, i), run: (G, i, p) => { p.f.weak2 = 1; } });
def('le-retour-de-14-h', { target: (G, i) => enemies(G, i), run: (G, i, p) => { p.skip = Math.max(p.skip, 1); } });
def('le-plat-du-monop', { target: (G, i) => allies(G, i), run: (G, i, p) => { heal(G, p); draw(G, i); } });
def('rer-c-voyageur-impacte', { run: (G, i) => { G.p[opp(i)].f.skipStart = true; } });
def('la-promo-du-mardi', { ok: (G, i) => persos(G, i).length >= 1, run: (G, i) => persos(G, i).forEach(p => { p.tmp += 1; p.hp += 1; p.f.tmpDef = true; }) });
def('le-periple-jusqu-au-lidl', { target: (G, i) => allies(G, i), run: (G, i, p) => { p.f.away = true; p.f.lidl = true; } });
def('train-supprime', { run: (G, i) => { G.p[opp(i)].f.train = true; } });
def('la-journee-courte', { run: (G, i) => { G.noCombat = true; draw(G, i, 2); } });
def('le-teambuilding-dans-les-rues-de-versailles', { ok: (G, i) => persos(G, i).length >= 2,
  run: (G, i) => { const c = persos(G, i); c.forEach(p => { p.atk += 1; p.maxd += 1; p.hp += 1; }); const lost = pick(G, c); log(G, `${card(G, lost.id).nom} s'est perdu dans Versailles.`); removePerso(G, lost, 'hand'); } });
def('les-elections-du-cse', { run: (G, i) => { for (const s of [0, 1]) { const c = persos(G, s); if (c.length) c.reduce((a, b) => value(G, b) > value(G, a) ? b : a).f.elu = true; } } });
def('repondre-a-tous', { run: (G, i) => { draw(G, i); draw(G, opp(i)); } });
def('la-danse-de-la-secte', { ok: (G, i) => persos(G, i).length >= 2, run: (G, i) => { G.p[i].f.danse = true; } });
def('le-repas-de-noel', { run: (G, i) => { persos(G, i).forEach(p => heal(G, p)); draw(G, i); draw(G, opp(i)); G.p[opp(i)].f.noAttackNext = true; } });
def('le-vendredi-apres-midi', { run: (G, i) => { for (const s of [0, 1]) persos(G, s).forEach(p => heal(G, p)); G.p[opp(i)].f.noAttackNext = true; } });

// --- Objets (sur un allié, sauf Objets « globaux »)
const GLOBAL_OBJ = new Set(['le-diagramme-de-gantt', 'la-charte-informatique', 'le-plan-de-developpement-des-competences']);
def([...GLOBAL_OBJ], { run: (G, i, p, id) => { G.p[i].objs.push(id); } });
def('le-support-de-120-slides', { run: (G, i, p, id) => { G.p[i].f.slides = true; G.p[i].discard.push(id); } });
def('le-secret-santa-a-10', { run: (G, i, p, id) => {
  const P = G.p[i]; const objs = P.deck.filter(c => card(G, c).type === 'Objet' && c !== id); P.discard.push(id);
  if (!objs.length) { draw(G, i); return; }
  const c = pick(G, objs); P.deck.splice(P.deck.indexOf(c), 1);
  const d = D[c]; const tg = d.target ? d.target(G, i, c) : null;
  if (tg && !tg.length) { P.hand.push(c); return; }
  log(G, `Secret Santa : ${card(G, c).nom} !`); d.run(G, i, tg ? tg.reduce((a, b) => value(G, b) > value(G, a) ? b : a) : null, c);
} });
const equip = (fn) => ({ target: (G, i) => allies(G, i), run: (G, i, p, id) => { p.objs.push(id); fn && fn(G, i, p); } });
def('le-badge-de-competence', equip((G, i, p) => { p.atk += p.evolved ? 2 : 1; }));
def(['la-gourde-reutilisable', 'le-mug-a-son-nom'], equip((G, i, p) => { p.maxd += 1; p.hp += 1; }));
def(['le-fond-perdu', 'l-anciennete-d-un-an'], equip((G, i, p) => { p.maxd += 2; p.hp += 2; }));
def('l-attestation-de-formation', equip());
def('le-pomelo-d-or', equip((G, i, p) => { p.atk += 3; p.maxd += 3; p.hp += 3; }));
def('la-canette-de-kongstrong', equip((G, i, p) => { p.f.double = true; p.f.skipAfter = true; }));
def('l-heure-de-delegation', equip((G, i, p) => { p.f.noTunnel = true; p.f.noAttackThis = true; }));
def('la-puff', equip());
function unequip(G, p, ob) {
  if (ob === 'le-badge-de-competence') p.atk -= p.evolved ? 2 : 1;
  if (ob === 'la-gourde-reutilisable' || ob === 'le-mug-a-son-nom') { p.maxd -= 1; p.hp = Math.min(p.hp, p.maxd); }
  if (ob === 'le-fond-perdu' || ob === 'l-anciennete-d-un-an') { p.maxd -= 2; p.hp = Math.min(p.hp, p.maxd); }
  if (ob === 'le-pomelo-d-or') { p.atk -= 3; p.maxd -= 3; p.hp = Math.min(p.hp, p.maxd); }
  if (ob === 'l-heure-de-delegation') p.f.noTunnel = false;
  if (p.hp <= 0) destroy(G, p);
}

// --- Pièges (posés face cachée)
def(['le-tt-cache', 'le-vpn-qui-saute', 'le-controle-surprise', 'le-tuto-obsolete'], { ok: (G, i, id) => !G.p[i].traps.includes(id), run: (G, i, p, id) => { G.p[i].traps.push(id); } });

// --- Lieux
def(['salle-latte', 'la-pause-de-12-h-30', 'la-terrasse-interdite', 'le-protocole-preelectoral', 'salle-expresso', 'la-machine-a-cafe',
  'le-pointage', 'le-reglement-interieur', 'imprime-en-quadri', 'terminus-versailles-chateau'], { ok: (G, i) => !(G.lieu && G.lieu.owner === i && !G.lieu.off), run: (G, i, p, id) => placeLieu(G, i, id) });
def('salle-cappuccino', { ok: (G, i) => !(G.lieu && G.lieu.owner === i), run: (G, i, p, id) => { placeLieu(G, i, id); draw(G, i, 2); G.p[i].f.noAttackThis = true; } });
def('le-frigo-commun', { ok: (G, i) => !(G.lieu && G.lieu.owner === i), run: (G, i, p, id) => { placeLieu(G, i, id); G.lieu.frigo = G.p[i].deck.pop() || null; } });
def('l-imprimante-maudite', { target: (G, i) => enemies(G, i), ok: (G, i) => !(G.lieu && G.lieu.owner === i),
  run: (G, i, p, id) => { placeLieu(G, i, id); if (p) { log(G, `L'Imprimante Maudite détruit ${card(G, p.id).nom}.`); destroy(G, p); } } });
function placeLieu(G, i, id) {
  if (G.lieu) G.p[G.lieu.owner].discard.push(G.lieu.id);
  G.lieu = { id, owner: i, off: false, frigo: null };
  fx(G, { kind: 'lieu', id });
}

// --- Personnages : effets à l'entrée (ciblage automatique, au mieux pour leur propriétaire)
const ENTER = {
  'le-developpeur': (G, i) => { const p = allies(G, i).find(q => q.tunnels.length); if (p) p.tunnels.shift(); },
  'le-lead-dev': (G, i) => persos(G, i).forEach(p => { p.tunnels = []; }),
  'le-chef-de-projet': (G, i) => putTask(G, i, 'tunnel'),
  'le-controleur-en-vadrouille': (G, i) => { const c = enemies(G, i, false); if (c.length) { const p = c.reduce((a, b) => power(G, b) > power(G, a) ? b : a); p.skip = Math.max(p.skip, 1); log(G, `Le Contrôleur passe discuter avec ${card(G, p.id).nom}.`); } },
  'le-dev-qui-pousse-en-prod-le-vendredi': (G, i) => { for (const s of [0, 1]) persos(G, s).forEach(p => { p.tunnels = []; }); log(G, `Mise en prod un vendredi : toutes les Tâches sautent.`); },
  'olivier-de-la-cgt': (G, i) => { for (const s of [0, 1]) persos(G, s).forEach(p => { p.tunnels = []; }); },
  'mapysse': (G, i, p) => { persos(G, i).forEach(q => { q.tunnels = []; }); p.f.rcImmune = true; },
  'le-criminel-des-wc': (G, i) => { const c = enemies(G, i, false); if (c.length) { const p = pick(G, c); log(G, `Le Criminel des WC frappe : ${card(G, p.id).nom} est détruit.`); destroy(G, p); } hurt(G, opp(i), 1, 'Une Trace'); },
  'le-gnome-des-moquettes': (G, i) => { if (G.lieu && G.lieu.owner !== i) { G.lieu.off = true; log(G, `Le Gnome sabote le Lieu adverse.`); } },
  'le-chien-de-la-voisine': (G, i) => { if (G.lieu && G.lieu.owner !== i) G.lieu.off = true; putTask(G, i, 'l-odeur-de-moquette'); },
  'le-client-qui-veut-le-logo-plus-grand': (G, i, p) => { const al = persos(G, i).filter(q => q !== p); const t = al.length ? al.reduce((a, b) => b.atk > a.atk ? b : a) : p; t.atk += 2; t.f.logo = true; t.f.untarget = false; },
  'l-alternante-rse': (G, i, p) => { const P = G.p[i], k = P.deck.indexOf('la-gourde-reutilisable'); if (k >= 0) { P.deck.splice(k, 1); p.objs.push('la-gourde-reutilisable'); p.maxd += 1; p.hp += 1; } },
};

// ---------------------------------------------------------------- jouer une carte
export function targetsFor(G, i, h) {
  const id = G.p[i].hand[h], d = D[id];
  if (!d || !d.target) return [];
  return tgtList(G, d.target(G, i, id));
}
export function needsTarget(G, i, h) { const d = D[G.p[i].hand[h]]; return !!(d && d.target); }
export function canPlay(G, i, h) {
  const P = G.p[i], id = P.hand[h], c = card(G, id);
  if (G.over || G.active !== i) return { ok: false, reason: "Ce n'est pas ton tour." };
  const cost = costOf(G, i, id);
  if (P.played >= P.limit) return { ok: false, cost, reason: 'Tu as atteint la limite de cartes ce tour.' };
  if (cost > P.cafe) return { ok: false, cost, reason: 'Pas assez de Café.' };
  if (P.f.banFaction && c.faction === P.f.banFaction) return { ok: false, cost, reason: `Pantone Introuvable : pas de carte ${c.faction} ce tour.` };
  if (P.f.noEvent && c.type === 'Événement') return { ok: false, cost, reason: 'Interdiction du Six Seven : pas d’Événement ce tour.' };
  if (c.type === 'Personnage') {
    if (!P.desk.includes(null) && !P.f.train) return { ok: false, cost, reason: 'Tes 3 bureaux sont occupés.' };
    return { ok: true, cost, needsTarget: false };
  }
  const d = D[id];
  if (!d) return { ok: false, cost, reason: 'Carte non jouable.' };
  if (d.ok && !d.ok(G, i, id)) return { ok: false, cost, reason: 'Aucun effet possible pour l’instant.' };
  if (d.target && !d.target(G, i, id).length) return { ok: false, cost, reason: 'Aucune cible valide.' };
  return { ok: true, cost, needsTarget: !!d.target };
}
function resolveTarget(G, t) { return t ? G.p[t.side].desk[t.desk] : null; }

function playCard(G, i, h, target) {
  const P = G.p[i], O = G.p[opp(i)], id = P.hand[h], c = card(G, id);
  const chk = canPlay(G, i, h);
  if (!chk.ok) throw new Error(chk.reason);
  let tp = null;
  if (chk.needsTarget) {
    tp = resolveTarget(G, target);
    const valid = D[id].target(G, i, id);
    if (!tp || !valid.includes(tp)) throw new Error('Cible invalide.');
  }
  P.cafe -= chk.cost; P.hand.splice(h, 1); P.played += 1;
  if (c.type === 'Objet') P.f.freeObj = P.f.freeObj && false;
  log(G, `${P.name} joue ${c.nom}.`, 'play');
  fx(G, { kind: 'play', side: i, id });
  // réactions adverses
  if (c.type === 'Événement') {
    for (const q of persos(G, opp(i))) if (q.id === 'le-chasseur-de-coquilles' && live(q)) draw(G, opp(i));
    if (c.faction === 'Créa') for (const q of persos(G, i)) if (q.id === 'le-calque-47' && live(q)) { q.atk += 1; q.maxd += 1; q.hp += 1; }
    if (O.f.ouh && (tp ? tp.owner === opp(i) : true) && c.type === 'Événement') { O.f.ouh = false; P.discard.push(id); log(G, `« Ouh ! » — Les Bruits de Mickey annulent ${c.nom}.`); return; }
  }
  if (c.type === 'Personnage') {
    if (c.cafe === 1 && O.traps.includes('le-controle-surprise')) {
      O.traps.splice(O.traps.indexOf('le-controle-surprise'), 1); O.discard.push('le-controle-surprise'); P.hand.push(id);
      log(G, `Piège ! Contrôle Surprise : ${c.nom} retourne en main.`, 'trap'); fx(G, { kind: 'trap', side: opp(i), id: 'le-controle-surprise' }); return;
    }
    if (c.faction === 'Projet' && P.f.kickoff) P.f.kickoff = false;
    const arrivee = P.f.arrivee; P.f.arrivee = false;
    const p = mkPerso(G, id, i);
    if (P.f.batCorrige && id === 'le-bat-final-v14') { p.f.corrige = true; p.atk += 1; p.maxd += 1; p.hp += 1; P.f.batCorrige = false; }
    if (P.f.slides) { p.atk += 1; p.maxd += 1; p.hp += 1; P.f.slides = false; }
    if (hasLive(G, i, 'le-mentor')) { p.atk += 1; p.maxd += 1; p.hp += 1; }
    if (hasLive(G, opp(i), 'la-voisine-de-la-terrasse')) p.f.voisine = 2;
    if (arrivee) p.f.noAttackThis = true;
    if (P.f.train) { P.f.train = false; p.f.away = true; p.f.train = true; P.away.push(p); log(G, `Train supprimé : ${c.nom} n'arrivera qu'au prochain tour.`); return; }
    const free = [0, 1, 2].filter(k => !P.desk[k]);
    let k = free.find(k => !O.desk[k]); if (k === undefined) k = free[0];
    P.desk[k] = p;
    fx(G, { kind: 'enter', side: i, desk: k, id });
    if (ENTER[id]) ENTER[id](G, i, p);
    return;
  }
  if (tp && c.type === 'Événement' && tp.owner !== i) { const r = redirect(G, tp, true); if (r !== tp && D[id].target(G, i, id).includes(r)) { log(G, `Paratonnerre : ${card(G, r.id).nom} prend l'effet à la place.`); tp = r; } }
  D[id].run(G, i, tp, id);
  if (c.type === 'Événement') P.discard.push(id);
}

// ---------------------------------------------------------------- évolution
export function evolveTargets(G, i, h) {
  const id = G.p[i].hand[h], base = EVOLVES[id];
  if (!base) return [];
  return G.p[i].desk.map((p, k) => (p && p.id === base && p.age >= 1 && !p.f.away ? k : -1)).filter(k => k >= 0);
}
export function evolveCost(G, i, id) {
  if (G.p[i].f.formateurFree && hasLive(G, i, 'le-formateur-patient')) return 0;
  return Math.max(1, card(G, id).cafe - card(G, EVOLVES[id]).cafe);
}
function evolve(G, i, h, k) {
  const P = G.p[i], O = G.p[opp(i)], id = P.hand[h];
  if (!evolveTargets(G, i, h).includes(k)) throw new Error('Évolution impossible ici.');
  const cost = evolveCost(G, i, id);
  if (cost > P.cafe) throw new Error('Pas assez de Café.');
  if (P.played >= P.limit) throw new Error('Limite de cartes atteinte.');
  P.cafe -= cost; P.hand.splice(h, 1); P.played += 1;
  if (cost === 0) P.f.formateurFree = false;
  if (O.traps.includes('le-tuto-obsolete')) { O.traps.splice(O.traps.indexOf('le-tuto-obsolete'), 1); O.discard.push('le-tuto-obsolete'); P.discard.push(id); log(G, `Piège ! Le Tuto Obsolète annule l'évolution.`, 'trap'); fx(G, { kind: 'trap', side: opp(i), id: 'le-tuto-obsolete' }); return; }
  const old = P.desk[k], np = mkPerso(G, id, i);
  np.sick = old.sick; np.age = old.age; np.evolved = true; np.objs = old.objs; np.plan = old.plan;
  for (const ob of old.objs) { if (ob === 'le-badge-de-competence') np.atk += 2; if (ob === 'la-gourde-reutilisable' || ob === 'le-mug-a-son-nom') { np.maxd += 1; np.hp += 1; } if (ob === 'le-fond-perdu' || ob === 'l-anciennete-d-un-an') { np.maxd += 2; np.hp += 2; } if (ob === 'le-pomelo-d-or') { np.atk += 3; np.maxd += 3; np.hp += 3; } }
  np.atk += old.plan; np.maxd += old.plan; np.hp += old.plan;
  P.desk[k] = np; P.discard.push(old.id);
  log(G, `${card(G, old.id).nom} évolue en ${card(G, id).nom} !`, 'play');
  fx(G, { kind: 'evolve', side: i, desk: k, id });
  if (ENTER[id]) ENTER[id](G, i, np);
}

// ---------------------------------------------------------------- tour
function hurt(G, i, n, why) {
  G.p[i].moral = Math.max(0, G.p[i].moral - n);
  log(G, `${G.p[i].name} perd ${n} Moral${why ? ' (' + why + ')' : ''}.`, 'hit');
  fx(G, { kind: 'moral', side: i, n: -n });
  checkOver(G);
}
function checkOver(G) {
  if (G.over) return true;
  const dead = [0, 1].filter(k => G.p[k].moral <= 0);
  if (dead.length) { G.over = true; G.winner = dead.length === 2 ? null : opp(dead[0]); G.endReason = 'moral'; log(G, dead.length === 2 ? 'Double départ à l’amiable : égalité !' : `${G.p[dead[0]].name} part à l'amiable. ${G.p[opp(dead[0])].name} gagne !`, 'end'); }
  return G.over;
}

function startTurn(G, i) {
  const P = G.p[i], O = G.p[opp(i)];
  G.active = i; G.half += 1; P.turn += 1; P.played = 0;
  P.limit = lieuIs(G, 'le-reglement-interieur') ? 2 : LIMIT_NONE;
  if (P.f.limitNext) { P.limit = Math.min(P.limit, P.f.limitNext); P.f.limitNext = 0; }
  P.f.noEvent = !!P.f.noEventNext; P.f.noEventNext = false;
  P.f.noAttack = !!P.f.noAttackNext; P.f.noAttackNext = false;
  P.f.noAttackThis = false; P.f.formateurFree = true; P.f.quadriDone = false; P.f.frigoDone = false;
  O.f.note = false; // la Note de service dure jusqu'au prochain tour de celui qui l'a jouée
  P.seen = [];
  log(G, `— Tour ${P.turn} de ${P.name} —`, 'turn');
  // Arrivée
  if (P.f.skipStart) { P.f.skipStart = false; P.cafe = 0; log(G, `RER C : ${P.name} saute le début de son tour.`); }
  else {
    if (P.f.skipDraw) { P.f.skipDraw = false; log(G, `Comité de pilotage : ${P.name} ne pioche pas.`); }
    else if (!(i === G.first && P.turn === 1)) draw(G, i);
    P.cafe = Math.min(P.turn, MAX_CAFE) + (lieuIs(G, 'la-machine-a-cafe', i) ? 1 : 0);
  }
  // retours (Train supprimé, Pause clope, Périple au Lidl)
  for (const p of persos(G, i)) if (p.f.away) {
    p.f.away = false;
    if (p.f.clope) { p.f.clope = false; p.atk += 1; }
    if (p.f.lidl) { p.f.lidl = false; p.atk += 2; p.maxd += 2; p.hp = p.maxd; }
  }
  for (const p of P.away.splice(0)) {
    const k = P.desk.indexOf(null);
    if (k < 0) { P.hand.push(p.id); continue; }
    p.f.away = false; p.f.train = false; P.desk[k] = p; fx(G, { kind: 'enter', side: i, desk: k, id: p.id });
    if (ENTER[p.id]) ENTER[p.id](G, i, p);
  }
  // Lieux
  if (G.lieu && !G.lieu.off) {
    const L = G.lieu;
    if (L.owner === i && L.id === 'salle-latte') { const c = persos(G, i).filter(p => p.hp < maxDef(G, p)); if (c.length) heal(G, c.reduce((a, b) => (maxDef(G, b) - b.hp) > (maxDef(G, a) - a.hp) ? b : a)); }
    if (L.id === 'la-pause-de-12-h-30') P.moral = Math.min(MORAL, P.moral + 1);
    if (L.owner === i && L.id === 'le-frigo-commun') { if (L.frigo) { P.hand.push(L.frigo); log(G, `${P.name} reprend sa carte dans le Frigo.`); } L.frigo = P.deck.pop() || null; }
  }
  // Plan de développement des compétences
  if (P.objs.includes('le-plan-de-developpement-des-competences')) {
    const c = persos(G, i).filter(p => p.plan < 3);
    if (c.length) { const p = c.reduce((a, b) => power(G, b) > power(G, a) ? b : a); p.plan += 1; p.atk += 1; p.maxd += 1; p.hp += 1; }
  }
  // Le Nouvel Arrivant évolue avec un Formateur en jeu
  if (hasLive(G, i, 'le-formateur-patient')) {
    const k = P.desk.findIndex(p => p && p.id === 'le-nouvel-arrivant' && p.age >= 1);
    if (k >= 0) { const old = P.desk[k], np = mkPerso(G, 'operateur-forme', i); np.sick = false; np.age = 0; np.evolved = true; np.objs = old.objs; P.desk[k] = np; log(G, `Le Nouvel Arrivant est formé : voici L'Opérateur Formé (3/3).`); }
  }
  // effets de début de tour des Personnages
  for (const p of persos(G, i)) {
    if (!live(p)) continue;
    if (p.id === 'le-stagiaire') {
      const hurtP = persos(G, i).find(q => q.tunnels.length);
      if (hurtP) { const t = hurtP.tunnels.shift(); if (isTicket(t.id)) O.hand.push(t.id); log(G, `Le Stagiaire (${isTicket(t.id) ? 'Reboot' : 'Shampouineuse'}) retire ${card(G, t.id).nom}.`); }
      else if (persos(G, i).some(q => q.f.weak2 || q.f.carence)) { const q = persos(G, i).find(q => q.f.weak2 || q.f.carence); q.f.weak2 = q.f.carence = false; }
      else { draw(G, i); p.f.noAttackThis = true; log(G, `Le Stagiaire part en Course : il pioche mais n'attaque pas.`); }
    }
    if (p.id === 'les-bruits-de-mickey') {
      const x = rand(G);
      if (x < 1 / 3) { P.f.ouh = true; log(G, `« Ouh » : le prochain Événement adverse sera annulé.`); }
      else if (x < 2 / 3) { draw(G, i); log(G, `« Ooh » : Les Bruits de Mickey font piocher.`); }
      else { const q = persos(G, i).find(q => q.tunnels.some(t => isTicket(t.id))); if (q) removeOneTunnel(G, q, t => isTicket(t.id)); log(G, `« Ooh ooh » : un Ticket saute.`); }
    }
    if (p.id === 'la-chaussette-parlante' && O.hand.length) { const c = pick(G, O.hand); P.seen = [...new Set([...P.seen, c])]; log(G, `La Chaussette Parlante révèle : ${card(G, c).nom}.`); }
  }
  resolveEcranNoir(G, i);
}

export function canAttack(G, p) {
  const P = G.p[p.owner];
  if (G.noCombat || P.f.noAttack || P.f.noAttackThis) return false;
  if (!p || p.sick || p.skip || p.tunnels.length || p.f.away || p.f.noAttackThis || p.puff) return false;
  if (p.id === 'le-dev-qui-pousse-en-prod-le-vendredi' && P.turn % 2 === 1) return false;
  if (p.id === 'le-chef-de-projet-international' && P.turn % 2 === 1) return false;
  return true;
}

// Ce que feront les Personnages du camp i à la fin de leur prochain tour (pour l'affichage seulement ; les pièges n'y figurent pas).
// Renvoie, par bureau : null (vide) ou { can, why, dmg, face } (face = true s'il y a quelqu'un en face)
export function forecast(G, i) {
  const P = G.p[i], O = G.p[opp(i)], mine = G.active === i;
  return P.desk.map((p, k) => {
    if (!p) return null;
    const turn = mine ? P.turn : P.turn + 1, odd = turn % 2 === 1;
    const why = p.tunnels.length ? 'tunnel' : p.f.away ? 'absent' : p.puff ? 'pause' : p.skip ? 'saute'
      : (mine && p.sick) ? 'arrive'
      : (mine ? G.noCombat || P.f.noAttack || P.f.noAttackThis || p.f.noAttackThis : P.f.noAttackNext) ? 'empeche'
      : (odd && ['le-dev-qui-pousse-en-prod-le-vendredi', 'le-chef-de-projet-international'].includes(p.id)) ? 'empeche' : null;
    const d = O.desk[k], face = !!(d && !d.f.away);
    const dmg = (power(G, p) + (face && ADV[card(G, p.id).faction] === card(G, d.id).faction ? 1 : 0)) * (p.f.double ? 2 : 1);
    return { can: !why, why, dmg, face };
  });
}

function attack(G, i, k, p) {
  const O = G.p[opp(i)], d = O.desk[k];
  let dmg = power(G, p);
  if (d && !d.f.away && ADV[card(G, p.id).faction] === card(G, d.id).faction) dmg += 1;
  const tt = O.traps.includes('le-tt-cache') && !lieuIs(G, 'le-pointage');
  if (dmg >= 3 && O.traps.includes('le-vpn-qui-saute')) {
    O.traps.splice(O.traps.indexOf('le-vpn-qui-saute'), 1); O.discard.push('le-vpn-qui-saute');
    log(G, `Piège ! Le VPN saute : ${card(G, p.id).nom} rate son attaque et retourne en main.`, 'trap'); fx(G, { kind: 'trap', side: opp(i), desk: k, id: 'le-vpn-qui-saute' }); removePerso(G, p, 'hand'); return;
  }
  if (dmg >= 2 && tt) { O.traps.splice(O.traps.indexOf('le-tt-cache'), 1); O.discard.push('le-tt-cache'); log(G, `Piège ! Le TT Caché annule l'attaque de ${card(G, p.id).nom}.`, 'trap'); fx(G, { kind: 'trap', side: opp(i), desk: k, id: 'le-tt-cache' }); return; }
  const ev = { kind: 'attack', side: i, desk: k, dmg, target: !!(d && !d.f.away) }; fx(G, ev);
  if (d && !d.f.away) {
    d.hp -= dmg; ev.hp = Math.max(0, d.hp);
    log(G, `${card(G, p.id).nom} attaque ${card(G, d.id).nom} (−${dmg}).`, 'hit');
    if (d.hp <= 0) { log(G, `${card(G, d.id).nom} quitte le terrain.`, 'hit'); destroy(G, d); }
  } else if (dmg > 0) {
    log(G, `${card(G, p.id).nom} touche directement le Moral (−${dmg}).`, 'hit');
    hurt(G, opp(i), dmg);
  }
}

function endTurn(G, i) {
  const P = G.p[i], O = G.p[opp(i)];
  // Réunion : chaque Personnage attaque le bureau d'en face
  for (let k = 0; k < 3 && !G.over; k++) {
    const p = P.desk[k];
    if (!p) continue;
    if (p.puff) { heal(G, p); log(G, `Pause puff : ${card(G, p.id).nom} récupère toute sa DEF.`); continue; }
    if (!canAttack(G, p)) continue;
    const n = p.f.double ? 2 : 1;
    for (let h = 0; h < n && !G.over && P.desk[k] === p; h++) attack(G, i, k, p);
    if (p.f.double) { p.f.double = false; if (p.f.skipAfter) { p.skip = Math.max(p.skip, 1); p.f.skipFresh = true; p.f.skipAfter = false; } }
  }
  if (G.over) return;
  G.noCombat = false;
  // Fin de journée
  for (let k = 0; k < 3; k++) {
    const p = P.desk[k];
    if (!p) continue;
    p.age += 1; p.sick = false; p.puff = false;
    if (p.f.skipFresh) p.f.skipFresh = false; else if (p.skip) p.skip -= 1;
    p.tmp = 0; p.f.untarget = false; p.f.muted = false; p.f.noAttackThis = false;
    if (p.f.weak2) p.f.weak2 -= 1; if (p.f.voisine) p.f.voisine -= 1; if (p.f.carence) p.f.carence -= 1;
    if (p.f.tmpDef) { p.f.tmpDef = false; p.hp = Math.min(p.hp, maxDef(G, p)); }
    if (p.f.leaveEot) { removePerso(G, p); continue; }
    if (p.id === 'l-alternante-rse' && p.age >= 3) { log(G, `L'Alternante RSE démissionne.`); removePerso(G, p); draw(G, i); continue; }
    if (p.id === 'la-periode-d-essai') {
      if (p.age === 2) { p.atk += 3; p.maxd += 3; p.hp += 3; log(G, `La Période d'Essai est concluante : +3/+3.`); }
      if (p.age >= 3) { log(G, `Fin de la Période d'Essai.`); removePerso(G, p); continue; }
    }
    // turn-over des Prod
    if (card(G, p.id).faction === 'Prod' && !NO_TURNOVER.has(p.id) && p.age >= 3) {
      const free = hasLive(G, i, 'le-chef-d-equipe-prod');
      if (free || P.cafe >= 1) { if (!free) P.cafe -= 1; p.age = 0; log(G, `Turn-over : ${card(G, p.id).nom} est renouvelé${free ? ' gratuitement' : ' (1 Café)'}.`); }
      else { log(G, `Turn-over : ${card(G, p.id).nom} quitte l'entreprise.`); removePerso(G, p); continue; }
    }
  }
  // l'Entretien de la RC : le Personnage visé part à la fin du tour suivant (le tour de son propriétaire)
  for (const p of persos(G, i)) if (p.f.leaveNext) { log(G, `Après son entretien, ${card(G, p.id).nom} quitte le terrain.`); removePerso(G, p); }
  // effets de fin de tour
  for (const p of persos(G, i)) {
    if (!live(p)) continue;
    if (p.id === 'le-relecteur-de-nuit') { const q = persos(G, i).find(q => q.tunnels.length); if (q) q.tunnels.shift(); }
    if (p.id === 'la-responsable-rse-service-a-elle-seule') persos(G, i).forEach(q => q.tunnels.shift());
    if ((p.id === 'le-manager-de-17h58' || p.id === 'le-comite-de-pilotage') && P.turn % 2 === 0) putTask(G, i, 'tunnel');
    if (p.id === 'le-chef-de-projet-international' && P.turn % 2 === 1) putTask(G, i, 'tunnel');
  }
  if (hasLive(G, i, 'le-comite-de-pilotage') && tunnelCount(G, opp(i)) >= 3) O.f.skipDraw = true;
  // les Tâches posées chez l'adversaire vieillissent
  for (const s of [0, 1]) for (const p of persos(G, s)) {
    p.tunnels = p.tunnels.filter(t => {
      if (t.from !== i) return true;
      t.age += 1;
      if (t.id === 'le-doc-bollore-a-caler') t.cost += 1;
      return !(t.id === 'le-formulaire-en-3-exemplaires' && t.age >= 3);
    });
  }
  // Lieux de fin de tour
  if (lieuIs(G, 'terminus-versailles-chateau')) {
    const all = [0, 1].flatMap(s => persos(G, s).filter(p => !p.f.away));
    if (all.length) { const p = all.reduce((a, b) => value(G, b) < value(G, a) ? b : a); log(G, `Terminus Versailles-Château : ${card(G, p.id).nom} retourne en main.`); removePerso(G, p, 'hand'); }
  }
  if (G.lieu && G.lieu.id === 'l-imprimante-maudite' && rand(G) < 0.3) { log(G, `L'Imprimante Maudite s'enraye et disparaît.`); G.p[G.lieu.owner].discard.push(G.lieu.id); G.lieu = null; }
  P.f.potDepart = false; P.f.kickoff = P.f.kickoff; P.f.banFaction = null; P.f.arrivee = false;
  checkOver(G);
  if (G.over) return;
  // 17h58 : 10 tours chacun
  if (G.p[0].turn >= TURNS && G.p[1].turn >= TURNS) {
    G.over = true; G.endReason = '17h58';
    const a = G.p[0].moral, b = G.p[1].moral;
    G.winner = a === b ? null : (a > b ? 0 : 1);
    log(G, `17h58 ! ${G.winner === null ? 'Égalité.' : G.p[G.winner].name + ' gagne avec le plus de Moral.'}`, 'end');
    return;
  }
  startTurn(G, opp(i));
}

// ---------------------------------------------------------------- actions
export function act(G, a) {
  if (G.over) throw new Error('La partie est terminée.');
  const i = G.active, P = G.p[i];
  G.events = [];
  switch (a.type) {
    case 'play': playCard(G, i, a.hand, a.target); break;
    case 'evolve': evolve(G, i, a.hand, a.desk); break;
    case 'treat': {
      const p = P.desk[a.desk]; if (!p) throw new Error('Pas de Personnage ici.');
      const t = p.tunnels[a.tunnel ?? 0]; if (!t) throw new Error('Pas de Tunnel ici.');
      const c = treatCost(G, i, p, t); if (c > P.cafe) throw new Error('Pas assez de Café.');
      P.cafe -= c; p.tunnels.splice(p.tunnels.indexOf(t), 1);
      log(G, `${P.name} traite ${card(G, t.id).nom} (${c} Café).`);
      if (t.id === 'ticket-plus-de-souris' && card(G, p.id).faction === 'SSI/Dev') draw(G, i);
      break;
    }
    case 'puff': { const p = P.desk[a.desk]; if (!p || !p.objs.includes('la-puff')) throw new Error('Pas de Puff ici.'); p.puff = !p.puff; break; }
    case 'quadri': {
      if (!lieuIs(G, 'imprime-en-quadri', i) || P.f.quadriDone) throw new Error('Impossible.');
      const [c] = P.hand.splice(a.hand, 1); P.discard.push(c); draw(G, i); P.f.quadriDone = true; break;
    }
    case 'frigo': {
      if (!G.lieu || G.lieu.id !== 'le-frigo-commun' || G.lieu.owner === i || !G.lieu.frigo || P.cafe < 1 || P.f.frigoDone) throw new Error('Rien à manger.');
      P.cafe -= 1; G.p[G.lieu.owner].discard.push(G.lieu.frigo); G.lieu.frigo = null; draw(G, i); P.f.frigoDone = true;
      log(G, `${P.name} mange ce qu'il y avait dans le Frigo Commun (et pioche).`); break;
    }
    case 'end': endTurn(G, i); break;
    default: throw new Error('Action inconnue.');
  }
  checkOver(G);
  return G;
}

// ---------------------------------------------------------------- bot
function usefulForBot(G, i, h) {
  const id = G.p[i].hand[h], c = card(G, id);
  if (c.type === 'Personnage') return true;
  if (c.type === 'Lieu' && G.lieu && G.lieu.owner === i && !G.lieu.off) return false;
  if (['la-journee-courte'].includes(id)) return persos(G, opp(i)).reduce((s, p) => s + power(G, p), 0) > persos(G, i).reduce((s, p) => s + power(G, p), 0);
  if (['le-vendredi-apres-midi', 'la-reunion-de-lancement-du-lancement', 'le-repas-de-noel'].includes(id)) return persos(G, opp(i)).filter(p => !p.sick || true).reduce((s, p) => s + power(G, p), 0) >= 4;
  if (id === 'la-deadline') return tunnelCount(G, opp(i)) >= 2;
  if (id === 'la-formation-obligatoire') return persos(G, opp(i)).length >= persos(G, i).length;
  if (id === 'la-demission-de-l-alternante') return persos(G, i).some(p => p.id === 'l-alternante-rse' || p.hp <= 1);
  if (id === 'le-teambuilding-dans-les-rues-de-versailles') return persos(G, i).length >= 3;
  return true;
}
function botTarget(G, i, id, list) {
  const c = card(G, id);
  const mine = list.filter(p => p.owner === i), theirs = list.filter(p => p.owner !== i);
  if (theirs.length) return theirs.reduce((a, b) => value(G, b) > value(G, a) ? b : a);
  if (id === 'la-demission-de-l-alternante') return mine.find(p => p.id === 'l-alternante-rse') || mine.reduce((a, b) => value(G, b) < value(G, a) ? b : a);
  if (id === 'le-plat-du-monop' || id === 'le-redemarrage') return mine.reduce((a, b) => (maxDef(G, b) - b.hp + b.tunnels.length * 2) > (maxDef(G, a) - a.hp + a.tunnels.length * 2) ? b : a);
  return mine.reduce((a, b) => value(G, b) > value(G, a) ? b : a);
}
// Le tour du bot, action par action, sans toucher à la partie : l'interface les rejoue une à une. Le hasard est dans G, donc le résultat est le même.
export function aiPlan(G) { const out = []; aiPlayTurn(JSON.parse(JSON.stringify(G)), 40, (a) => out.push(a)); return out; }
export function aiPlayTurn(G, maxSteps = 40, onAct = null) {
  const i = G.active, P = G.p[i];
  const safe = (a) => { try { act(G, a); onAct?.(a); return true; } catch (e) { return false; } };
  // 1. traiter les Tunnels des Personnages qui valent le coup
  const treatAll = (minPow) => {
    for (let k = 0; k < 3; k++) {
      const p = P.desk[k];
      while (p && P.desk[k] === p && p.tunnels.length && power(G, p) >= minPow) {
        const t = p.tunnels[0], c = treatCost(G, i, p, t);
        if (c > P.cafe) break;
        if (!safe({ type: 'treat', desk: k, tunnel: 0 })) break;
      }
    }
  };
  treatAll(3);
  // 2. évolutions
  for (let h = P.hand.length - 1; h >= 0; h--) {
    const ks = evolveTargets(G, i, h);
    if (ks.length && evolveCost(G, i, P.hand[h]) <= P.cafe) safe({ type: 'evolve', hand: h, desk: ks[0] });
  }
  // 3. cartes, la plus chère d'abord (Personnages en priorité)
  for (let s = 0; s < maxSteps && !G.over && G.active === i; s++) {
    const good = P.hand.map((id, h) => ({ id, h, chk: canPlay(G, i, h) }))
      .filter(o => o.chk.ok && usefulForBot(G, i, o.h) && !(EVOLVES[o.id] && persos(G, i).some(p => p.id === EVOLVES[o.id])));
    if (!good.length) break;
    good.sort((a, b) => (card(G, b.id).type === 'Personnage') - (card(G, a.id).type === 'Personnage') || b.chk.cost - a.chk.cost);
    const o = good[0];
    let target;
    if (o.chk.needsTarget) {
      const list = D[o.id].target(G, i, o.id);
      const t = botTarget(G, i, o.id, list); target = { side: t.owner, desk: G.p[t.owner].desk.indexOf(t) };
    }
    if (!safe({ type: 'play', hand: o.h, target })) break;
  }
  treatAll(2);
  // Puff : un Personnage bien amoché se repose au lieu d'attaquer
  P.desk.forEach((p, k) => { if (p && p.objs.includes('la-puff') && !p.puff && p.hp <= maxDef(G, p) / 2) safe({ type: 'puff', desk: k }); });
  // Frigo adverse
  if (G.lieu && G.lieu.id === 'le-frigo-commun' && G.lieu.owner !== i && G.lieu.frigo && P.cafe >= 1) safe({ type: 'frigo' });
  if (!G.over && G.active === i) { act(G, { type: 'end' }); onAct?.({ type: 'end' }); }
  return G;
}

// ---------------------------------------------------------------- decks
// Règles : 20 cartes, 2 exemplaires au plus, 1 seule Légendaire (doc §6).
export const DECK_SIZE = 20;
export function validateDeck(cards, ids) {
  const C = {}; for (const c of cards) C[c.id] = c;
  const n = {}; let leg = 0;
  for (const id of ids) { if (!C[id]) return { ok: false, reason: `Carte inconnue : ${id}` }; n[id] = (n[id] || 0) + 1; if (C[id].rarete === 'Légendaire') leg++; }
  if (ids.length !== DECK_SIZE) return { ok: false, reason: `Un deck fait ${DECK_SIZE} cartes (il y en a ${ids.length}).` };
  if (Object.values(n).some(v => v > 2)) return { ok: false, reason: '2 exemplaires au maximum par carte.' };
  if (leg > 1) return { ok: false, reason: 'Une seule Légendaire par deck.' };
  if (ids.some(id => C[id].horsBooster)) return { ok: false, reason: 'Carte hors booster.' };
  if (ids.filter(id => C[id].type === 'Personnage').length < 6) return { ok: false, reason: 'Il faut au moins 6 Personnages.' };
  return { ok: true };
}
// Deck automatique d'une faction (+ Légendes) à partir d'une liste de cartes disponibles {id: quantité}
export function autoDeck(cards, faction, owned = null, rng = Math.random) {
  const avail = (id) => (owned ? Math.min(2, owned[id] || 0) : 2);
  const pool = cards.filter(c => !c.horsBooster && avail(c.id) > 0);
  const deck = []; let leg = false;
  const add = (c, n = 2) => {
    if (c.rarete === 'Légendaire') { if (leg) return; leg = true; n = 1; }
    const have = deck.filter(x => x === c.id).length;
    for (let k = have; k < Math.min(n, avail(c.id)) && deck.length < DECK_SIZE; k++) deck.push(c.id);
  };
  const fac = pool.filter(c => c.faction === faction), neutral = pool.filter(c => c.faction === 'Légendes' && c.faction !== faction);
  const byCost = (a, b) => b.cafe - a.cafe;
  const nP = () => deck.filter(id => cards.find(x => x.id === id).type === 'Personnage').length;
  const nCheap = () => deck.filter(id => { const x = cards.find(y => y.id === id); return x.type === 'Personnage' && x.cafe <= 2; }).length;
  const persosF = fac.filter(c => c.type === 'Personnage');
  const persosN = neutral.filter(c => c.type === 'Personnage');
  // 1. une courbe jouable : au moins 5 Personnages à 1-2 Café
  for (const c of [...persosF, ...persosN].filter(c => c.cafe <= 2 && !EVOLVES[c.id]).sort((a, b) => (b.atk + b.def) - (a.atk + a.def))) { if (nCheap() >= 5) break; add(c); }
  // 2. puis les plus gros Personnages de la faction (avec leur base d'évolution)
  for (const c of persosF.slice().sort(byCost)) { if (nP() >= 10) break; const base = EVOLVES[c.id]; if (base) { const b = pool.find(x => x.id === base); if (b) add(b); } add(c); }
  for (const c of persosN.slice().sort(byCost)) { if (nP() >= 10) break; add(c); }
  for (const c of pool.filter(c => c.type === 'Personnage').sort(byCost)) { if (nP() >= 8) break; add(c); } // collection réduite : Personnages d'autres factions
  for (const c of fac.filter(c => c.type !== 'Personnage').sort((a, b) => a.cafe - b.cafe)) add(c);
  for (const c of neutral.filter(c => c.type !== 'Personnage').sort((a, b) => a.cafe - b.cafe)) add(c, 1);
  for (const c of pool) add(c, 1);
  return deck.slice(0, DECK_SIZE);
}
export const CARD_DEFS = D;
