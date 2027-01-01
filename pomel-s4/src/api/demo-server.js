// ═══════════════════════════════════════════════════════════
// SERVEUR DÉMO — tourne dans le navigateur (localStorage).
// Mêmes noms de fonctions et mêmes règles que les fonctions SQL
// Supabase (supabase/schema.sql). Sert au mode démo et aux tests.
// ═══════════════════════════════════════════════════════════
import { trackById } from '../games/drive/tracks.js';
import {
  SHOP_BY_ID, GROUP_SHOP_BY_ID, ROULETTE_PRIZES, STREAK_REWARDS, GIFT_MAX, NOEL_GIFT, GAMES, gameReward, WEEKLY_PRIZES, WEEKLY_CONSOLATION,
  BP_GAMES, bpThreshold, BP_REWARD, BP_REROLL_COST, PFC_WINS, PFC_REWARD, QUETE_MAX, MISSION_MAX, BET_ODDS, S3_LINK_REWARD, s3TitlesFor, SHOP, shopExpired, bpThemeFor, scoreText, scoreLabel, GAME_ROUTE } from '../data/catalog.js';
import { STATIONS, EDGES, TEAMS, TEAM_IDS, ACTIONS_PER_DAY, MAX_STRENGTH, INCIDENTS, adjacency, LINES } from '../data/network.js';
import { FEATURES, FEATURE_BY_ID, COLLECTIVE_EXCLUDED } from '../data/roadmap.js';
import { rouletteOpenNow, rollPrize, dayKey, weekKey, daysBetween, seeded, bpGameFor } from './rules.js';
import { ecuriePts, tableOf, rankOf } from '../games/drive/ecuries.js';
import * as TCG from '../games/tcg/collection.js';
import TCG_CARDS from '../games/tcg/cards.json';
import { replay as snakeReplay } from '../games/snake-core.js';

const KEY = 'pomel-s4-demo-v2';
const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nowIso = () => new Date().toISOString();
const err = (msg) => { const e = new Error(msg); e.userFacing = true; throw e; };
const ensure = (c, msg) => { if (!c) err(msg); };
const clampInt = (v, a, b) => Math.max(a, Math.min(b, Math.floor(Number(v) || 0)));

let DB = null;
function load() {
  if (DB) return DB;
  try { DB = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { DB = null; }
  if (!DB || !DB.v) DB = seed();
  return DB;
}
let saveT;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch {} }, 60); }
export function resetDemo() { localStorage.removeItem(KEY); DB = null; load(); save(); }

async function hash(pw) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('pomel-s4|' + pw));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ── Modèle ──────────────────────────────────────
function newUser(pseudo, pwHash) {
  return {
    id: uid('u'), pseudo, pw: pwHash, created_at: nowIso(), balance: 0, total_earned: 0, total_spent: 0,
    avatar: null, bio: '', owned: [], custom_titles: {}, equip: { title: null, name: null, banner: null, badge: null },
    group_id: null, team: null, streak: { days: 0, last: null }, last_spin: null, last_gift: null,
    bp: { palier: 0, last_done: null, today: null }, s3: null, pfc_last: null, mission_day: null, hotel_day: null,
    jardin: { seeds: 0, stock: 0, upgrades: {}, last_sync: Date.now(), clicks: 0 }, scores: {}, earn_day: {},
    conquete: { day: null, used: 0, captures: 0, reinforce: 0 }, stats: { spins: 0, games: 0, bets_won: 0, quetes_done: 0 },
  };
}
const userById = (id) => load().users[id];
function pub(u) {
  if (!u) return null;
  const g = u.group_id ? DB.groups.find((x) => x.id === u.group_id) : null;
  return {
    id: u.id, pseudo: u.pseudo, avatar: u.avatar, bio: u.bio, equip: u.equip, title: titleName(u, u.equip.title), titles: titlesShown(u),
    group: g ? { id: g.id, name: g.name } : null, team: u.team, balance: u.balance, total_earned: u.total_earned, won: Math.max(0, u.won ?? u.total_earned),
    created_at: u.created_at, bp_palier: u.bp.palier, streak_days: streakDays(u), veteran: !!u.s3, bot: !!u.bot,
    status: u.mood && u.mood.day === dayKey() ? { emoji: u.mood.emoji, text: u.mood.text } : null, showcase: u.showcase || [], last_game: u.last_game || null,
    online: !!u.last_seen && Date.now() - Date.parse(u.last_seen) < 5 * 6e4 || (u.bot && (u.id.charCodeAt(u.id.length - 1) + new Date().getHours()) % 3 === 0),
  };
}
function titlesShown(u) {
  const ids = [u.equip.title, ...(u.equip.titles || []).filter((t) => t !== u.equip.title)].filter((t) => t && u.owned.includes(t));
  return ids.map((t) => titleName(u, t)).filter(Boolean);
}
function titleName(u, id) {
  if (!id) return null;
  if (id.startsWith('c_')) return u.custom_titles[id] || null;
  return SHOP_BY_ID[id]?.name || null;
}
function streakDays(u) {
  if (!u.streak.last) return 0;
  const gap = daysBetween(u.streak.last, dayKey());
  return gap > 1 ? 0 : u.streak.days;
}
// Pomels gagnés (même règle que _won en SQL)
const wonOf = (type, n, label = '') => (type === 'transfer' || (type === 'marche' && !label.startsWith('Marché Noir — vente')) ? 0 : ['bet', 'duel'].includes(type) ? n : Math.max(n, 0));
function credit(u, amount, type, label, meta) {
  amount = Math.round(amount);
  if (amount < 0) ensure(u.balance + amount >= 0, `Solde insuffisant : il te faut ${(-amount).toLocaleString('fr-FR')} Pomels.`);
  u.balance += amount;
  if (amount > 0) u.total_earned += amount; else u.total_spent += -amount;
  u.won = (u.won ?? u.total_earned - Math.max(amount, 0)) + wonOf(type, amount, label);
  DB.tx.unshift({ id: uid('t'), user_id: u.id, amount, type, label, meta: meta || null, at: nowIso() });
  if (DB.tx.length > 4000) DB.tx.length = 4000;
  return u.balance;
}
// ── Feuille de route (mêmes règles que _feature_open en SQL) ──
const DAY_MS = 86400000;
// Version de test (build --mode test) : tout est ouvert dès le premier jour
const TEST_ALL = import.meta.env.VITE_TEST_ALL === '1';
function meta() {
  if (!DB.meta) DB.meta = { launch_at: nowIso(), forced: {}, announced: [], shift_days: 0 };
  if (TEST_ALL && Date.parse(DB.meta.launch_at) > Date.now() - 60 * DAY_MS) DB.meta.launch_at = new Date(Date.now() - 60 * DAY_MS).toISOString();
  return DB.meta;
}
const featNow = () => Date.now() + (meta().shift_days || 0) * DAY_MS;
function collective() {
  const t0 = Date.parse(meta().launch_at);
  return DB.tx.reduce((s, t) => (t.amount > 0 && Date.parse(t.at) >= t0 && !COLLECTIVE_EXCLUDED.includes(t.type) ? s + t.amount : s), 0) + (meta().bonus || 0);
}
function featureOpen(id, coll = null) {
  const f = FEATURE_BY_ID[id];
  if (!f) return true;
  const forced = meta().forced[id];
  if (typeof forced === 'boolean') return forced;
  if (f.after && !featureOpen(f.after, coll)) return false;
  if (featNow() >= Date.parse(meta().launch_at) + f.day * DAY_MS) return true;
  return (coll ?? collective()) >= f.goal;
}
function need(id) { if (!featureOpen(id)) err(`${FEATURE_BY_ID[id].name} n’est pas encore ouvert. Patience, ça arrive.`); }
// Avant l'ouverture, un admin joue en mode test : boosters gratuits, collection effacée à l'ouverture
const tcgOf = (u) => {
  let ouvert = true; try { need('tcg'); } catch (e) { if (!u.is_admin) throw e; ouvert = false; }
  if (ouvert && u.tcg?.test) u.tcg = null;
  u.tcg ||= TCG.newState();
  if (!ouvert && !Object.keys(u.tcg.owned).length) u.tcg.test = true;
  return u.tcg;
};
const tcgOut = (u, extra = {}) => ({ state: JSON.parse(JSON.stringify(tcgOf(u))), balance: u.balance, ...extra });
const PRE_OK = new Set(['game_start', 'score_submit']); // le Serpent est jouable dès la veille de l'ouverture
const LIVE_ONLY = new Set(['drive_submit', 'drive_mode_submit', 'gift_send', 'transfer', 'shop_buy', 'shop_mystery', 'game_start', 'score_submit', 'duel_create', 'chat_send', 'chat_react', 'feed_react', 'proverbe_publish', 'proverbe_react']);
const GATE = {
  quete_create: 'quetes', quete_respond: 'quetes', quete_done: 'quetes', quete_validate: 'quetes',
  mission_create: 'quetes', mission_accept: 'quetes', mission_complete: 'quetes', mission_validate: 'quetes',
  bp_reroll: 'battlepass', carriere_submit: 'carriere', bet_create: 'paris', bet_place: 'paris',
  pokepom_reward: 'pokepom', pokepom_spend: 'pokepom', kv_set: 'pokepom',
  pokepom_feed: 'pokepom', pokepom_raid: 'pokepom', pokepom_raid_hit: 'pokepom', pokepom_raid_claim: 'pokepom', pokepom_challenges_done: 'pokepom',
  pokepom_trade_offer: 'pokepom', pokepom_trade_answer: 'pokepom', pokepom_trade_cancel: 'pokepom', pokepom_trade_claim: 'pokepom', pokepom_trades: 'pokepom',
  group_create: 'groupes', group_rename: 'groupes', group_join: 'groupes', group_donate: 'groupes', group_buy: 'groupes',
  pfc_challenge: 'pfc', pfc_respond: 'pfc', hotel_create: 'hotel', hotel_buy: 'hotel', conquete_action: 'conquete',
  marche_sell: 'marche_noir', marche_request: 'marche_noir', marche_respond: 'marche_noir',
  jardin_sync: 'verger', jardin_upgrade: 'verger', jardin_exchange: 'verger', orchard_plant: 'verger',
};
function featuresState(u) {
  const m = meta(), coll = collective(), t0 = Date.parse(m.launch_at);
  const list = FEATURES.map((f) => {
    const open = featureOpen(f.id, coll);
    if (open && !m.announced.includes(f.id)) { m.announced.push(f.id); feed('feature', null, `${f.name} : c’est ouvert !`); }
    return { id: f.id, open, opens_at: new Date(t0 + f.day * DAY_MS).toISOString(), goal: f.goal, forced: typeof m.forced[f.id] === 'boolean' ? m.forced[f.id] : null };
  });
  return { launch_at: m.launch_at, now: new Date(featNow()).toISOString(), collective: coll, games_closed: m.games_closed || [], features: list, is_admin: !!u?.is_admin, demo: true, shift_days: m.shift_days || 0, eco: eco() };
}

function feed(kind, actor, text, extra = {}) {
  const item = { id: uid('f'), kind, actor_id: actor?.id || null, actor: actor?.pseudo || 'Pomel', text, at: nowIso(), ...extra };
  DB.feed.unshift(item);
  if (DB.feed.length > 300) DB.feed.length = 300;
  emit('feed', item);
}
const listeners = new Set();
export function onRealtime(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(channel, payload) { setTimeout(() => listeners.forEach((fn) => fn(channel, payload)), 0); }

// Cadeau de Noël 2026 : il tombe le 25 à minuit ('soon' avant), une fois par joueur inscrit avant, à ouvrir jusqu'au 5 janvier inclus
const noelAt = () => (import.meta.env?.DEV && +globalThis.localStorage?.getItem('noel-at')) || Date.parse('2026-12-25T00:00:00+01:00'); // clé locale : tests
const noelState = (u) => (Date.now() >= Date.parse('2027-01-06T00:00:00+01:00') || Date.parse(u.created_at) >= Date.parse('2026-12-25T00:00:00+01:00') ? null : Date.now() < noelAt() ? 'soon' : u.stats.noel26 ? 'opened' : 'ready');
const driveChampion = (id) => (DB.ecurie_champions || []).some((c) => c.pilots?.includes(id) && c.now === weekKey());
function meView(u) {
  const today = dayKey();
  return {
    ...pub(u), is_admin: !!u.is_admin, owned: u.owned, drive_champion: driveChampion(u.id), custom_titles: u.custom_titles, streak: { days: streakDays(u), last: u.streak.last, claimed_today: u.streak.last === today },
    can_spin: u.last_spin !== today && rouletteOpenNow(), spun_today: u.last_spin === today, gift_today: u.last_gift === today,
    bp: u.bp, s3: u.s3, total_spent: u.total_spent, pfc_today: pfcUsed(u), mission_today: u.mission_day === today, noel: noelState(u), chest_today: u.chest_day === today,
    hotel_today: u.hotel_day === today, stats: u.stats,
  };
}

// ── Rotations quotidiennes / hebdo ─────────────
function tick() {
  const wk = weekKey();
  if (DB.week !== wk) {
    const prev = DB.week;
    DB.week = wk;
    if (prev) payWeekly(prev);
  }
  const d = dayKey();
  if (DB.conquete.day !== d) conqueteRoll(d);
  // primes du défi du jour Drive (top 3 de la veille)
  if (DB.defiDay !== d) {
    const prev = DB.defiDay; DB.defiDay = d;
    if (prev) Object.values(DB.users).filter((u) => !u.banned && u.scores.drivedefi?.day === prev && u.scores.drivedefi.day_best > 0)
      .sort((a, b) => b.scores.drivedefi.day_best - a.scores.drivedefi.day_best).slice(0, 3)
      .forEach((u, i) => { const amt = [1000, 600, 300][i]; credit(u, amt, 'defi_jour', `Défi du jour Drive — #${i + 1}`); notify(u.id, 'prime', `Défi du jour Drive : tu finis ${i ? i + 1 + 'e' : '1er'} → +${amt} Pomels.`, '#/pomel-drive-defi'); });
  }
}
// meilleur chrono Drive de la période (semaine pour la course libre, jour pour le défi)
// Tours d'un circuit, du meilleur au moins bon : records ('libre') ou classement en cours, avec le tracé s'il existe (comme _drive_ghosts)
function driveGhosts(track, game) {
  const key = game === 'drivedefi' ? 'D' + dayKey() : weekKey();
  const L = game === 'libre' ? (DB.drive_records || []).filter((x) => x.track === track && userById(x.user_id) && !userById(x.user_id).banned)
    : ['drive', 'drivedefi'].includes(game) ? Object.values(DB.users).filter((u) => !u.banned && ghostVal(u, game) > 0).map((u) => { const v = ghostVal(u, game), g = (DB.ghosts || []).find((x) => x.week === key && x.user_id === u.id && x.track === track && x.score === v); return { user_id: u.id, score: v, car: g?.car || null, frames: g?.frames || null }; }) : [];
  return [...L].sort((a, b) => b.score - a.score);
}
function ghostVal(u, game) { const s = u.scores[game]; if (!s) return 0; return game === 'drivedefi' ? (s.day === dayKey() ? s.day_best || 0 : 0) : (s.week === weekKey() ? s.week_best : 0); }
function payWeekly(prevWeek) {
  for (const g of Object.keys(GAMES)) {
    // les comptes suspendus (tricheurs) ne touchent pas de prime
    const rows = Object.values(DB.users).filter((u) => !u.banned).map((u) => ({ u, s: u.scores[g]?.week === prevWeek ? u.scores[g].week_best : 0 })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s);
    rows.forEach((r, i) => credit(r.u, i < 3 ? WEEKLY_PRIZES[i] : WEEKLY_CONSOLATION, 'weekly', `Classement hebdo ${GAMES[g].name} — #${i + 1}`));
  }
  // Verger
  const counts = {};
  (DB.orchard.trees || []).filter((t) => t.week === prevWeek).forEach((t) => (counts[t.user_id] = (counts[t.user_id] || 0) + 1));
  Object.entries(counts).filter(([id]) => !userById(id)?.banned).sort((a, b) => b[1] - a[1]).forEach(([id, n], i) => { const u = userById(id); if (u) credit(u, i < 3 ? WEEKLY_PRIZES[i] : WEEKLY_CONSOLATION, 'weekly', `Verger — #${i + 1} (${n} arbres)`); });
  DB.orchard.trees = (DB.orchard.trees || []).filter((t) => t.week !== prevWeek);
  ecurieSettle(prevWeek);
  DB.ghosts = (DB.ghosts || []).filter((g) => g.week === weekKey() || g.week === 'D' + dayKey()); // fantômes Drive : période en cours
  // une notification par joueur qui résume ses primes
  const sums = {};
  DB.tx.filter((t) => t.type === 'weekly' && Date.now() - Date.parse(t.at) < 5000).forEach((t) => { sums[t.user_id] = sums[t.user_id] || [0, 0]; sums[t.user_id][0] += t.amount; sums[t.user_id][1]++; });
  Object.entries(sums).forEach(([id, [tot, n]]) => notify(id, 'prime', `Classements de la semaine : ${n} prime${n > 1 ? 's' : ''}, +${tot} Pomels. Le détail est dans ta banque.`, '#/banque'));
}

// ── Accès aux jeux ─────────────────────────────
const eco = () => ({ gain: 1, shop: 1, daily_total: 0, ...(meta().eco || {}) });
const isDouble = (game) => (DB.events || []).some((e) => e.kind === 'double' && Date.now() >= Date.parse(e.starts_at) && Date.now() <= Date.parse(e.ends_at) && (!e.game || e.game === game));
function shopDeals() {
  const R = seeded('vitrine|' + dayKey()), seen = new Set();
  const pool = SHOP.filter((i) => !i.hidden && !i.bp && !i.req && !i.reqGame && !i.until && ['title', 'name', 'banner', 'frame', 'badge'].includes(i.type) && i.price >= 3000 && i.price <= 200000)
    .map((i) => ({ i, k: R() })).sort((a, b) => a.k - b.k);
  return pool.filter(({ i }) => !seen.has(i.type) && seen.add(i.type)).slice(0, 3).map(({ i }) => i.id);
}
const shopPrice = (it) => Math.ceil((it.price * Math.min(5, Math.max(0.1, eco().shop))) / 50) * 50;
function earnToday(u, game, amount) {
  const d = dayKey(), E = eco();
  if (!u.earn_day || u.earn_day.day !== d) u.earn_day = { day: d };
  let cap = GAMES[game]?.cap ?? (game === 'pokepom' || game === 'carriere' ? 5000 : 3000);
  let mult = Math.min(3, Math.max(0.1, E.gain));
  if (isDouble(game)) { mult *= 2; cap *= 2; }
  amount = Math.round(amount * mult);
  const already = u.earn_day[game] || 0;
  let give = Math.max(0, Math.min(amount, cap - already));
  const total = u.earn_day._total || 0;
  if (E.daily_total > 0) give = Math.max(0, Math.min(give, E.daily_total - total));
  u.earn_day[game] = already + give; u.earn_day._total = total + give;
  return give;
}
// Pomels « offerts par la maison » hors jeux (défis, quêtes, paris, Verger) : plafond par jour et par joueur
// Lundi de la semaine en cours (AAAA-MM-JJ, heure de Paris)
function weekStart() { const d = new Date(dayKey() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); }
function houseCap(u, key, amount, cap) {
  if (!(amount > 0)) return 0;
  const d = dayKey();
  if (!u.earn_day || u.earn_day.day !== d) u.earn_day = { day: d };
  const already = u.earn_day[key] || 0;
  const give = Math.max(0, Math.min(amount, cap - already));
  u.earn_day[key] = already + give;
  return give;
}
// Événements : tournoi du vendredi automatique, clôture et versement des prix
function eventsTick() {
  DB.events = DB.events || [];
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const fri = new Date(d); fri.setDate(d.getDate() + ((5 - (d.getDay() || 7) + 7) % 7));
  const key = 'fri-' + fri.toISOString().slice(0, 10);
  if (!DB.events.some((e) => e.auto === key)) {
    const wk = Math.floor((fri - new Date(fri.getFullYear(), 0, 1)) / (7 * 864e5));
    DB.events.push({ id: (DB.events.at(-1)?.id || 0) + 1, kind: 'tournoi', title: 'Tournoi du vendredi', game: ['snake', 'tetris', 'g2048', 'flappy', 'rer'][wk % 5], starts_at: fri.toISOString(), ends_at: new Date(+fri + 864e5 - 1000).toISOString(), prize: 3000, auto: key, settled: false, scores: {} });
  }
  DB.events.filter((e) => !e.settled && Date.parse(e.ends_at) < Date.now()).forEach((e) => {
    if (e.kind === 'tournoi') {
      Object.entries(e.scores || {}).filter(([uid]) => !userById(uid)?.banned).sort((a, b) => b[1] - a[1]).slice(0, 3).forEach(([uid, best], i) => {
        const u = userById(uid); if (!u) return;
        credit(u, Math.round(e.prize * [1, 0.6, 0.35][i]), 'event', `${e.title} — ${i + 1}${i ? 'e' : 'er'}`);
        notify(uid, 'event', `${e.title} : tu finis ${i + 1}${i ? 'e' : 'er'} !`, '#/accueil');
        if (!i) feed('event', u, `remporte « ${e.title} » avec ${best.toLocaleString('fr-FR')}.`);
      });
    } else if (e.kind === 'objectif') {
      const inWin = DB.tx.filter((t) => t.amount > 0 && Date.parse(t.at) >= Date.parse(e.starts_at) && Date.parse(t.at) <= Date.parse(e.ends_at));
      if (inWin.filter((t) => !COLLECTIVE_EXCLUDED.includes(t.type)).reduce((a, t) => a + t.amount, 0) >= e.goal) {
        [...new Set(inWin.map((t) => t.user_id))].forEach((uid) => { const u = userById(uid); if (u && !u.banned) credit(u, e.prize, 'event', `${e.title} — objectif atteint`); });
        feed('event', null, `L’étage a atteint l’objectif « ${e.title} » : ${e.prize.toLocaleString('fr-FR')} Pomels pour chaque participant !`);
      }
    }
    e.settled = true;
  });
}
function eventView(e, me) {
  const live = Date.now() >= Date.parse(e.starts_at) && Date.now() <= Date.parse(e.ends_at);
  return { id: e.id, kind: e.kind, title: e.title, game: e.game, starts_at: e.starts_at, ends_at: e.ends_at, goal: e.goal, prize: e.prize, auto: !!e.auto, live, ended: Date.parse(e.ends_at) < Date.now(),
    top: e.kind === 'tournoi' ? Object.entries(e.scores || {}).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([uid, best]) => ({ player: pub(userById(uid)), best })) : null,
    mine: e.kind === 'tournoi' ? (e.scores || {})[me.id] ?? null : null,
    progress: e.kind === 'objectif' ? DB.tx.filter((t) => t.amount > 0 && Date.parse(t.at) >= Date.parse(e.starts_at) && Date.parse(t.at) <= Math.min(Date.now(), Date.parse(e.ends_at)) && !COLLECTIVE_EXCLUDED.includes(t.type)).reduce((a, t) => a + t.amount, 0) : null };
}

// ── Battle Pass ────────────────────────────────
function bpToday(u) {
  const d = dayKey();
  if (!u.bp.today || u.bp.today.day !== d) {
    const game = bpGameFor(u.id, d, 0);
    u.bp.today = { day: d, game, threshold: bpThreshold(game, u.bp.palier + 1), done: u.bp.last_done === d, rerolls: 0 };
  }
  return u.bp.today;
}
function bpMissed(u) {
  const days = new Set(DB.tx.filter((t) => t.user_id === u.id && t.type === 'battlepass' && t.amount > 0).map((t) => dayKey(new Date(t.at)))), from = dayKey(new Date(u.created_at));
  for (let k = 1; k <= 7; k++) { const d = dayKey(new Date(Date.now() - k * DAY_MS)); if (d >= from && !days.has(d)) return true; }
  return false;
}
const canCatch = (u) => u.bp.last_done === dayKey() && u.bp.palier < 100 && u.bp.catch !== weekKey() && bpMissed(u);
let SHARE = false; // vrai pendant score_share (voir chat_send)
// Ce qui compte pour le coffre du jour (comme _day_items en SQL)
function dayItems(u) {
  const d = dayKey();
  return [['streak', true, u.streak.last === d], ['roulette', true, u.last_spin === d], ['bp', featureOpen('battlepass') && (u.bp.palier < 100 || u.bp.last_done === d), u.bp.last_done === d],
    ['carriere', featureOpen('carriere'), !!(DB.carriere || []).some?.((r) => r.user_id === u.id && r.day === d && r.ranked)], ['defi', featureOpen('drive') && !(meta().games_closed || []).includes('drivedefi'), u.scores.drivedefi?.day === d && u.scores.drivedefi.day_best > 0], ['cadeau', true, u.last_gift === d]]
    .filter(([, open]) => open).map(([id, , done]) => ({ id, done: !!done }));
}
function bpCheck(u, game, score) {
  const t = bpToday(u);
  if (t.done || t.game !== game || u.bp.palier >= 100 || score < t.threshold) return null;
  t.done = true;
  u.bp.last_done = t.day;
  u.bp.palier += 1;
  credit(u, BP_REWARD, 'battlepass', `Battle Pass — palier ${u.bp.palier}`);
  const unlocked = SHOP.filter((i) => i.bp === u.bp.palier).map((i) => i.id);
  unlocked.forEach((id) => { if (!u.owned.includes(id)) u.owned.push(id); });
  if (u.bp.palier % 10 === 0) feed('bp', u, `a atteint le palier ${u.bp.palier} du Battle Pass.`);
  // thème du mois : 5 paliers → titre du mois, 10 → bannière de saison, 20 → cadre de saison
  const d = new Date(), mk = d.toISOString().slice(0, 7), th = bpThemeFor(d);
  const n = (u.bp.month?.key === mk ? u.bp.month.n : 0) + 1;
  u.bp.month = { key: mk, n };
  const give = { 5: `bpm_t${String(th.month + 1).padStart(2, '0')}`, 10: `bpm_${th.id}_b`, 20: `bpm_${th.id}_f` }[n];
  if (give && !u.owned.includes(give)) { u.owned.push(give); unlocked.push(give); }
  return { palier: u.bp.palier, unlocked };
}

// ── Conquête ───────────────────────────────────
function conqueteRoll(d) {
  const C = DB.conquete;
  // points du jour précédent
  if (C.day) {
    const days = Math.max(1, Math.min(7, daysBetween(C.day, d)));
    for (const t of TEAM_IDS) C.points[t] = (C.points[t] || 0) + days * Object.values(C.stations).filter((s) => s.team === t).length;
  }
  const now = JSON.parse(JSON.stringify(C.stations));
  C.snap_prev = C.snap || { day: C.day, stations: now }; C.snap = { day: d, stations: now };
  C.day = d;
  const r = seeded('incident|' + d);
  const inc = INCIDENTS[Math.floor(r() * INCIDENTS.length)];
  const lineIds = Object.keys(LINES);
  const line = lineIds[Math.floor(r() * lineIds.length)];
  let frozen = null;
  if (inc.kind === 'colis') {
    const onLine = STATIONS.filter((s) => s.lines.includes(line));
    frozen = onLine.sort((a, b) => (C.stations[b.id]?.strength || 0) - (C.stations[a.id]?.strength || 0))[0]?.id;
  }
  C.incident = { ...inc, line: inc.kind === 'calme' ? null : line, frozen };
}
function assignTeam(u) {
  if (u.team) return u.team;
  const counts = Object.fromEntries(TEAM_IDS.map((t) => [t, 0]));
  Object.values(DB.users).forEach((x) => { if (x.team) counts[x.team]++; });
  u.team = TEAM_IDS.slice().sort((a, b) => counts[a] - counts[b] || (Math.random() - 0.5))[0];
  feed('conquete', u, `a rejoint ${TEAMS[u.team].name}.`);
  return u.team;
}

// ── Tous les appels ────────────────────────────
const H = {
  me: (ctx) => { bpToday(ctx.me); return meView(ctx.me); },
  features_state: (ctx) => featuresState(ctx.me),
  admin_game: (ctx, { game, open }) => {
    adminOnly(ctx.me); ensure(GAMES[game], 'Jeu inconnu.');
    const m = meta(); m.games_closed = (m.games_closed || []).filter((g) => g !== game); if (open === false) m.games_closed.push(game);
    adminLog(ctx.me, null, open === false ? 'jeu fermé' : 'jeu rouvert', game); return m.games_closed;
  },
  admin_feature: (ctx, { id, mode }) => {
    ensure(ctx.me.is_admin, 'Réservé aux admins.');
    ensure(FEATURE_BY_ID[id], 'Fonctionnalité inconnue.');
    if (mode === 'open') meta().forced[id] = true; else if (mode === 'closed') meta().forced[id] = false; else delete meta().forced[id];
    return featuresState(ctx.me);
  },
  admin_launch: (ctx, { at }) => { ensure(ctx.me.is_admin, 'Réservé aux admins.'); meta().launch_at = at || nowIso(); meta().shift_days = 0; return featuresState(ctx.me); },
  // Démo seulement : avancer le calendrier, simuler des gains collectifs
  demo_shift: (ctx, { days = 0, bonus = 0 }) => { ensure(ctx.me.is_admin, 'Réservé aux admins.'); meta().shift_days = Math.max(0, (meta().shift_days || 0) + days); meta().bonus = Math.max(0, (meta().bonus || 0) + bonus); return featuresState(ctx.me); },
  admin_stats: (ctx) => {
    adminOnly(ctx.me); const day = dayKey(), U = Object.values(DB.users), since = (d) => (x) => x.at && Date.parse(x.at) >= d;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const byKind = {}; DB.tx.filter((t) => t.amount > 0 && Date.parse(t.at) >= Date.now() - 7 * 864e5).forEach((t) => { byKind[t.type] = (byKind[t.type] || 0) + t.amount; });
    return { players: U.length, active_today: U.filter((u) => u.last_seen && Date.parse(u.last_seen) >= +today).length, active_week: U.filter((u) => u.last_seen && Date.parse(u.last_seen) >= Date.now() - 7 * 864e5).length,
      banned: U.filter((u) => u.banned).length, money: U.reduce((a, u) => a + u.balance, 0), earned_today: DB.tx.filter((t) => t.amount > 0 && since(+today)(t)).reduce((a, t) => a + t.amount, 0),
      messages_today: DB.chat.filter(since(+today)).length, flags_week: (DB.flags || []).filter((f) => Date.parse(f.at) >= Date.now() - 7 * 864e5).length, by_kind: byKind, day };
  },
  admin_daily: (ctx, { days = 30 } = {}) => {
    adminOnly(ctx.me); const n = Math.max(1, Math.min(120, days)), since = Date.now() - n * 864e5, D = {}, src = {}, spend = {}, W = {};
    const dk = (iso) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
    DB.tx.filter((t) => Date.parse(t.at) >= since).forEach((t) => {
      const d = (D[dk(t.at)] = D[dk(t.at)] || { day: dk(t.at), created: 0, spent: 0, u: new Set() });
      if (t.amount > 0) { d.created += t.amount; src[t.type] = (src[t.type] || 0) + t.amount; } else { d.spent -= t.amount; spend[t.type] = (spend[t.type] || 0) - t.amount; }
      d.u.add(t.user_id);
      if (t.amount > 0 && !['welcome', 'veteran', 'noel', 'admin'].includes(t.type)) { const w = weekKey(new Date(t.at)); (W[w] = W[w] || {})[t.user_id] = (W[w][t.user_id] || 0) + t.amount; }
    });
    const pct = (a, q) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, lo = Math.floor(i); return Math.round(s[lo] + (s[Math.ceil(i)] - s[lo]) * (i - lo)); };
    return { days: Object.values(D).sort((a, b) => a.day.localeCompare(b.day)).map((d) => ({ day: d.day, created: d.created, spent: d.spent, players: d.u.size })), sources: src, spend,
      weeks: Object.entries(W).sort().map(([w, m]) => { const v = Object.values(m); return { week: w, active: v.length, median: pct(v, 0.5), p10: pct(v, 0.1), p90: pct(v, 0.9) }; }) };
  },
  admin_tx_export: (ctx, { days = 30 } = {}) => {
    adminOnly(ctx.me); const since = Date.now() - Math.max(1, Math.min(120, days)) * 864e5;
    return DB.tx.filter((t) => Date.parse(t.at) >= since).reverse().map((t) => [new Date(t.at).toLocaleString('sv-SE', { timeZone: 'Europe/Paris' }).slice(0, 16), userById(t.user_id)?.pseudo || '?', t.type, t.label, t.amount]);
  },
  admin_users: (ctx, { q = '' }) => { adminOnly(ctx.me); return Object.values(DB.users).filter((u) => !q || u.pseudo.toLowerCase().includes(String(q).toLowerCase())).sort((a, b) => a.pseudo.localeCompare(b.pseudo)).map((u) => ({ ...pub(u), banned: !!u.banned, is_admin: !!u.is_admin, last_seen: u.last_seen, s3: u.s3?.pseudo || null, flags: (DB.flags || []).filter((f) => f.user_id === u.id).length })); },
  admin_adjust: (ctx, { user, amount, reason }) => {
    adminOnly(ctx.me); const t = userById(user); ensure(t, 'Joueur introuvable.');
    amount = Math.round(Number(amount) || 0); ensure(amount && Math.abs(amount) <= 1e6, 'Montant invalide.'); ensure(String(reason || '').trim().length >= 3, 'Indique une raison.');
    credit(t, amount, 'admin', `Ajustement de l’équipe — ${String(reason).slice(0, 60)}`);
    adminLog(ctx.me, t, 'solde', `${amount} · ${String(reason).slice(0, 120)}`);
    notify(t.id, 'admin', `L’équipe a ajusté ton solde de ${amount.toLocaleString('fr-FR')} Pomels : ${String(reason).slice(0, 80)}`, '#/banque');
    return { balance: t.balance };
  },
  admin_s3_list: (ctx) => {
    adminOnly(ctx.me);
    return Object.entries(DB.s3).map(([k, a]) => { const o = s3Owner(k); return { pseudo: a.pseudo || k, linked: !!o, linked_to: o ? pub(o) : null }; })
      .sort((x, y) => (x.linked - y.linked) || x.pseudo.localeCompare(y.pseudo));
  },
  admin_s3_link: (ctx, { user, s3 }) => {
    adminOnly(ctx.me); const t = userById(user); ensure(t, 'Joueur introuvable.'); ensure(!t.s3, 'Son compte S3 est déjà relié.');
    const key = String(s3 || '').trim().toLowerCase(), a = DB.s3[key]; ensure(a, 'Compte S3 introuvable.'); ensure(!s3Owner(key), 'Ce compte S3 est déjà relié à un autre joueur.');
    s3Apply(t, a.pseudo || s3, a); adminLog(ctx.me, t, 'compte S3 relié', a.pseudo || s3);
    notify(t.id, 'admin', `L’équipe a relié ton compte de la saison 3 (${a.pseudo || s3}) : Wrapped, titres et 5 000 Pomels récupérés.`, '#/profil');
    return { ok: true, s3: a.pseudo || s3 };
  },
  admin_set_password: (ctx, { user, password }) => {
    adminOnly(ctx.me); const t = userById(user); ensure(t, 'Joueur introuvable.'); ensure(t.id !== ctx.me.id, 'Pour toi-même, passe par ton profil.');
    ensure(!t.is_admin, 'C’est un admin : retire-lui d’abord le rôle.'); ensure(String(password || '').length >= 6 && String(password).length <= 72, 'Mot de passe : 6 à 72 caractères.');
    adminLog(ctx.me, t, 'mot de passe provisoire'); return { ok: true };
  },
  admin_ban: (ctx, { user, on }) => { adminOnly(ctx.me); const t = userById(user); ensure(t && t.id !== ctx.me.id, 'Pas sur toi-même.'); ensure(!on || !senior(t, ctx.me), 'C’est un admin plus ancien que toi : tu ne peux pas le suspendre.'); t.banned = !!on; adminLog(ctx.me, t, on ? 'suspension' : 'levée de suspension'); return { banned: !!on }; },
  admin_set_admin: (ctx, { user, on }) => { adminOnly(ctx.me); const t = userById(user); ensure(t && t.id !== ctx.me.id, 'Pas sur toi-même.'); ensure(on || !senior(t, ctx.me), 'C’est un admin plus ancien que toi : tu ne peux pas lui retirer le rôle.'); t.is_admin = !!on; adminLog(ctx.me, t, on ? 'admin donné' : 'admin retiré'); return { is_admin: !!on }; },
  // Tricheur repéré : efface ses scores de jeux et ses scores de tournois en cours
  admin_score_reset: (ctx, { user, game = null }) => {
    adminOnly(ctx.me); const t = userById(user); ensure(t, 'Joueur introuvable.');
    ensure(!game || GAMES[game], 'Jeu inconnu.');
    if (game) delete t.scores[game]; else t.scores = {};
    DB.ecurie_runs = (DB.ecurie_runs || []).filter((x) => x.user_id !== t.id || (game && x.mode !== game));
    if (!game || ['drive', 'drivedefi'].includes(game)) { DB.drive_records = (DB.drive_records || []).filter((x) => x.user_id !== t.id); DB.ghosts = (DB.ghosts || []).filter((x) => x.user_id !== t.id); }
    (DB.events || []).filter((e) => !e.settled && e.scores && (!game || e.game === game)).forEach((e) => delete e.scores[t.id]);
    adminLog(ctx.me, t, 'scores effacés', game ? GAMES[game].name : 'tous les jeux');
    notify(t.id, 'admin', game ? `L’équipe a effacé ton score à ${GAMES[game].name}.` : 'L’équipe a effacé tes scores de jeux.', '#/classements');
    return { ok: true };
  },
  admin_chat: (ctx, { channel = null }) => { adminOnly(ctx.me); return DB.chat.filter((m) => !channel || m.channel === channel).slice(-80).reverse().map((m) => ({ id: m.id, channel: m.channel, text: m.text, at: m.at, deleted: !!m.deleted, author: pub(userById(m.user_id)) })); },
  admin_chat_delete: (ctx, { id }) => { adminOnly(ctx.me); const m = DB.chat.find((x) => String(x.id) === String(id)); ensure(m, 'Message introuvable.'); m.deleted = true; m.text = ''; m.drawing = null; adminLog(ctx.me, userById(m.user_id), 'message supprimé', m.channel); return { ok: true }; },
  admin_flags: (ctx) => { adminOnly(ctx.me); return { flags: (DB.flags || []).slice(0, 60).map((f) => ({ ...f, player: pub(userById(f.user_id)) })), log: (DB.adminLog || []).slice(0, 40).map((l) => ({ ...l, admin: pub(userById(l.admin_id)), target: l.target_id ? pub(userById(l.target_id)) : null })) }; },
  events_list: (ctx) => { eventsTick(); return (DB.events || []).filter((e) => Date.parse(e.ends_at) > Date.now() - 864e5 && Date.parse(e.starts_at) < Date.now() + 7 * 864e5).sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at)).map((e) => eventView(e, ctx.me)); },
  admin_event_create: (ctx, { kind, title, game = null, starts, ends, goal = null, prize = 0 }) => {
    adminOnly(ctx.me);
    ensure(['double', 'tournoi', 'objectif'].includes(kind), 'Type d’événement inconnu.');
    ensure(String(title || '').trim().length >= 3, 'Donne un titre.');
    ensure(kind !== 'tournoi' || GAMES[game], 'Choisis un jeu pour le tournoi.');
    ensure(kind !== 'objectif' || (goal || 0) >= 1000, 'Objectif trop petit.');
    ensure(starts && ends && Date.parse(ends) > Date.parse(starts), 'Dates invalides.');
    DB.events = DB.events || [];
    const e = { id: (DB.events.at(-1)?.id || 0) + 1, kind, title: String(title).trim().slice(0, 60), game: game || null, starts_at: new Date(starts).toISOString(), ends_at: new Date(ends).toISOString(), goal, prize: clampInt(prize, 0, 100000), auto: null, settled: false, scores: {} };
    DB.events.push(e); adminLog(ctx.me, null, 'événement créé', e.title); feed('event', null, `Nouvel événement : « ${e.title} ».`);
    return eventView(e, ctx.me);
  },
  admin_event_delete: (ctx, { id }) => { adminOnly(ctx.me); DB.events = (DB.events || []).filter((e) => e.id !== id || e.settled); adminLog(ctx.me, null, 'événement supprimé', String(id)); return true; },
  admin_economy: (ctx) => {
    adminOnly(ctx.me);
    const days = {}; DB.tx.filter((t) => Date.now() - Date.parse(t.at) < 14 * 864e5).forEach((t) => { const d = t.at.slice(0, 10); days[d] = days[d] || { day: d, in: 0, out: 0 }; if (t.amount > 0) days[d].in += t.amount; else days[d].out -= t.amount; });
    const bal = Object.values(DB.users).map((u) => u.balance).sort((a, b) => a - b);
    const sinks = {}; DB.tx.filter((t) => t.amount < 0 && Date.now() - Date.parse(t.at) < 7 * 864e5).forEach((t) => { sinks[t.type] = (sinks[t.type] || 0) - t.amount; });
    return { eco: eco(), days: Object.values(days).sort((a, b) => a.day.localeCompare(b.day)), median: bal[Math.floor(bal.length / 2)] || 0, richest: Object.values(DB.users).sort((a, b) => b.balance - a.balance).slice(0, 5).map((u) => ({ player: pub(u) })), sinks };
  },
  admin_eco: (ctx, { gain = 1, shop = 1, daily_total = 0 }) => {
    adminOnly(ctx.me);
    meta().eco = { gain: Math.min(2, Math.max(0.25, Number(gain) || 1)), shop: Math.min(3, Math.max(0.25, Number(shop) || 1)), daily_total: clampInt(daily_total, 0, 1e6) };
    adminLog(ctx.me, null, 'économie', JSON.stringify(meta().eco)); return meta().eco;
  },
  inbox_list: (ctx) => { const items = (DB.inbox || []).filter((n) => n.user_id === ctx.me.id).slice(0, 30); return { items, unread: items.filter((n) => !n.read).length }; },
  inbox_read: (ctx) => { (DB.inbox || []).forEach((n) => { if (n.user_id === ctx.me.id) n.read = true; }); return true; },
  notifs: (ctx) => {
    const id = ctx.me.id, d = dayKey();
    const p = DB.proverbes[d];
    groupGoalCheck(ctx.me.group_id);
    let raid = 0;
    if (featureOpen('pokepom') && DB.kv['pommon/' + id]) { const r = raidView(ctx.me); raid = r.beaten ? (r.claimable ? 9 : 0) : 3 - r.tries_today; }
    return {
      raid,
      quetes: DB.quetes.filter((q) => (q.target_id === id && ['pending', 'accepted'].includes(q.status)) || (q.creator_id === id && q.status === 'done')).length,
      missions: DB.missions.filter((m) => (m.creator_id === id && m.status === 'done') || (m.taker_id === id && m.status === 'taken')).length,
      marche: DB.marche.filter((l) => l.seller_id === id && l.status === 'reserved').length,
      pfc: pfcUsed(userById(id)) ? 0 : DB.pfc.filter((c) => c.to_id === id && c.status === 'pending').length,
      proverbe: p && p.author_id === id && !p.text ? 1 : 0,
      roulette: ctx.me.last_spin !== d && rouletteOpenNow() ? 1 : 0,
      bp: ctx.me.bp.palier < 100 && !(ctx.me.bp.today?.day === d && ctx.me.bp.today.done) ? 1 : 0,
      carriere: DB.carriere.some((r) => r.day === d && r.ranked && r.user_id === id) ? 0 : 1,
      inbox: (DB.inbox || []).filter((n) => n.user_id === id && !n.read).length,
      chat: Math.min(99, DB.chat.filter((m) => m.user_id !== id && !m.deleted && Date.parse(m.at) > Date.parse(ctx.me.chat_seen || ctx.me.created_at)).length),
    };
  },
  chat_seen: (ctx) => { ctx.me.chat_seen = nowIso(); return true; },
  earn_status: (ctx) => {
    const u = ctx.me, d = dayKey(), e = u.earn_day?.day === d ? u.earn_day : {};
    const games = Object.fromEntries(Object.entries(GAMES).map(([g, x]) => [g, { cap: x.cap * (isDouble(g) ? 2 : 1), earned: e[g] || 0, double: isDouble(g) }]));
    return { games, total: e._total || 0, total_cap: eco().daily_total || 0 };
  },

  profiles_list: () => Object.values(DB.users).map(pub).sort((a, b) => a.pseudo.localeCompare(b.pseudo)),
  profile_get: (ctx, { id }) => {
    const u = userById(id); ensure(u, 'Joueur introuvable.');
    const best = Object.fromEntries(Object.keys(GAMES).map((g) => [g, u.scores[g]?.best || 0]));
    return { ...pub(u), best, owned_count: u.owned.length, stats: u.stats, feed: DB.feed.filter((f) => f.actor_id === id).slice(0, 8), last_seen: u.last_seen };
  },
  profile_mood: (ctx, { emoji, text = '' }) => {
    if (!emoji) { ctx.me.mood = null; return null; }
    ensure(['☕', '🔥', '😴', '🎧', '🏃', '🤒', '🎉', '🍊', '🧠', '🌴'].includes(emoji), 'Humeur inconnue.');
    ctx.me.mood = { emoji, text: String(text || '').trim().slice(0, 60), day: dayKey() };
    return { emoji, text: ctx.me.mood.text };
  },
  profile_showcase: (ctx, { ids = [] }) => {
    const out = [];
    (Array.isArray(ids) ? ids : []).slice(0, 3).forEach((id) => { ensure(ctx.me.owned.includes(id), 'Tu ne possèdes pas cet objet.'); if (!out.includes(id)) out.push(id); });
    ctx.me.showcase = out; return out;
  },
  duel_create: (ctx, { to, game, stake = 0 }) => {
    const t = userById(to); ensure(t && t.id !== ctx.me.id, 'Choisis un·e collègue.'); ensure(GAMES[game], 'Jeu inconnu.');
    if (GAMES[game].feature) need(GAMES[game].feature);
    const best = ctx.me.scores[game]?.best || 0; ensure(best > 0, 'Fais d’abord un score à ce jeu.');
    stake = clampInt(stake, 0, 2000);
    DB.duels = DB.duels || [];
    ensure(DB.duels.filter((d) => d.from_id === ctx.me.id && d.status === 'open').length < 3, 'Trois défis en cours au maximum.');
    if (stake) credit(ctx.me, -stake, 'duel', 'Défi lancé — mise');
    const d = { id: (DB.duels.at(-1)?.id || 0) + 1, from_id: ctx.me.id, to_id: t.id, game, target: best, stake, status: 'open', created_at: nowIso(), best: null };
    DB.duels.push(d);
    notify(t.id, 'defi', `${ctx.me.pseudo} te défie : bats ${scoreLabel(game, best)} à ${GAMES[game].name} d’ici demain.`, '#/' + (GAME_ROUTE[game] || game));
    // les collègues fictifs relèvent parfois le défi au bout de quelques secondes
    if (t.bot) d.botAt = Date.now() + 6000;
    return { id: d.id, target: best };
  },
  duels_list: (ctx) => {
    duelTick();
    const D = DB.duels || [];
    return {
      incoming: D.filter((d) => d.to_id === ctx.me.id && d.status === 'open').reverse().map((d) => ({ id: d.id, from: pub(userById(d.from_id)), game: d.game, target: d.target, stake: d.stake, ends_at: new Date(Date.parse(d.created_at) + 864e5).toISOString() })),
      outgoing: D.filter((d) => d.from_id === ctx.me.id).slice(-8).reverse().map((d) => ({ id: d.id, to: pub(userById(d.to_id)), game: d.game, target: d.target, stake: d.stake, status: d.status, best: d.best })),
    };
  },
  profile_update: (ctx, { avatar, bio }) => {
    if (avatar !== undefined) { ensure(JSON.stringify(avatar || {}).length < 20000, 'Avatar trop lourd.'); ctx.me.avatar = avatar; }
    if (bio !== undefined) ctx.me.bio = String(bio).slice(0, 160);
    return meView(ctx.me);
  },
  title_show: (ctx, { item_id, on }) => {
    const u = ctx.me;
    ensure(u.owned.includes(item_id), 'Tu ne possèdes pas ce titre.');
    ensure(item_id.startsWith('c_') || SHOP_BY_ID[item_id]?.type === 'title', 'Ce n’est pas un titre.');
    u.equip.titles = (u.equip.titles || []).filter((t) => t !== item_id);
    if (on) u.equip.titles.push(item_id);
    return meView(u);
  },
  equip: (ctx, { slot, item_id }) => {
    const u = ctx.me;
    ensure(['title', 'name', 'banner', 'badge', 'frame'].includes(slot), 'Emplacement inconnu.');
    if (item_id) {
      ensure(u.owned.includes(item_id), 'Tu ne possèdes pas cet objet.');
      const it = SHOP_BY_ID[item_id];
      const type = item_id.startsWith('c_') ? 'title' : it?.type;
      ensure(type === slot, 'Cet objet ne va pas à cet emplacement.');
    }
    if (slot === 'title' && item_id && u.equip.title && u.equip.title !== item_id && !(u.equip.titles || []).includes(u.equip.title)) u.equip.titles = [...(u.equip.titles || []), u.equip.title];
    u.equip[slot] = item_id || null;
    return meView(u);
  },

  roulette_spin: (ctx) => {
    const u = ctx.me, d = dayKey();
    ensure(rouletteOpenNow(), 'La roulette ouvre à 9h15.');
    ensure(u.last_spin !== d, 'Tu as déjà tourné la roulette aujourd’hui.');
    const index = rollPrize();
    const amount = ROULETTE_PRIZES[index].amount;
    u.last_spin = d; u.stats.spins++;
    credit(u, amount, 'roulette', 'Roulette du jour');
    if (amount >= 3500) feed('roulette', u, `a gagné ${amount.toLocaleString('fr-FR')} Pomels à la roulette.`);
    return { index, amount, balance: u.balance };
  },
  streak_claim: (ctx) => {
    const u = ctx.me, d = dayKey();
    ensure(u.streak.last !== d, 'Série déjà validée aujourd’hui.');
    let cur = u.streak.last && daysBetween(u.streak.last, d) === 1 ? u.streak.days : 0;
    if (cur >= 5) cur = 0;
    const reward = STREAK_REWARDS[cur];
    u.streak = { days: cur + 1, last: d };
    credit(u, reward, 'streak', `Série quotidienne — jour ${cur + 1}/5`);
    return { day: cur + 1, reward, balance: u.balance };
  },
  noel_claim: (ctx) => {
    const u = ctx.me, s = noelState(u);
    ensure(s, 'Le cadeau de Noël n’est plus disponible.'); ensure(s !== 'soon', 'Patience : le cadeau tombe à minuit.'); ensure(s === 'ready', 'Tu as déjà ouvert ton cadeau de Noël.');
    u.stats.noel26 = 1;
    credit(u, NOEL_GIFT, 'noel', 'Cadeau de Noël 2026');
    return { amount: NOEL_GIFT, balance: u.balance };
  },
  gift_send: (ctx, { to }) => {
    const u = ctx.me, d = dayKey(), r = userById(to);
    ensure(r && r.id !== u.id, 'Choisis un·e collègue.');
    ensure(u.last_gift !== d, 'Tu as déjà offert ton cadeau aujourd’hui.');
    const amount = 1 + Math.floor(Math.random() * GIFT_MAX);
    u.last_gift = d;
    credit(r, amount, 'gift', `Cadeau surprise de ${u.pseudo}`);
    feed('gift', u, `a offert un cadeau surprise à ${r.pseudo}.`);
    return { amount, to: r.pseudo };
  },
  transfer: (ctx, { to, amount, note }) => {
    const u = ctx.me, r = userById(to);
    amount = clampInt(amount, 0, 1e9);
    ensure(r && r.id !== u.id, 'Destinataire introuvable.');
    ensure(amount >= 1, 'Montant invalide.');
    ensure(u.balance >= amount, `Solde insuffisant : il te faut ${amount.toLocaleString('fr-FR')} Pomels.`);
    rateLimit(u, 'transfer', 20, 3600e3, 'Doucement : 20 virements par heure au plus.');
    p2p(u, r, amount);
    credit(u, -amount, 'transfer', `Virement à ${r.pseudo}${note ? ` — ${String(note).slice(0, 60)}` : ''}`);
    credit(r, amount, 'transfer', `Virement de ${u.pseudo}${note ? ` — ${String(note).slice(0, 60)}` : ''}`);
    return { balance: u.balance };
  },
  history: (ctx, { limit = 60 } = {}) => DB.tx.filter((t) => t.user_id === ctx.me.id).slice(0, limit),

  // Vitrine du jour (3 objets de types différents, -25 %) et colis mystère : mêmes règles que le SQL
  shop_deals: (ctx) => ({ day: dayKey(), ids: shopDeals(), off: 25, mystery_price: 7500, mystery_done: DB.tx.some((t) => t.user_id === ctx.me.id && t.label === 'Colis mystère' && t.at.slice(0, 10) === new Date().toISOString().slice(0, 10)) }),
  shop_mystery: (ctx) => {
    const u = ctx.me;
    ensure(!H.shop_deals(ctx).mystery_done, 'Un colis mystère par jour : reviens demain.');
    // garage ouvert : une fois sur deux, une pièce esthétique pour la voiture ; une famille épuisée laisse la place à l'autre
    const gar = featureOpen('drive_garage'), ecu = featureOpen('drive_ecuries'), auto = Math.random() < 0.5;
    const pool = SHOP.filter((i) => !i.hidden && !i.bp && !i.req && !i.reqGame && !i.until && (['title', 'name', 'banner', 'frame', 'badge'].includes(i.type) || (gar && /^car_[dk]_/.test(i.id) && (ecu || i.id !== 'car_k_afanion'))) && i.price >= 3000 && i.price <= 25000 && !u.owned.includes(i.id));
    ensure(pool.length, 'Tu as déjà tout ce que le colis peut contenir. Bravo !');
    const fam = pool.filter((i) => (i.type === 'car') === auto), from = fam.length ? fam : pool, it = from[Math.floor(Math.random() * from.length)];
    credit(u, -7500, 'shop', 'Colis mystère');
    u.owned.push(it.id);
    if (it.price >= 20000) feed('shop', u, `a trouvé « ${it.name} » dans un colis mystère.`);
    return { item: it.id, me: meView(u) };
  },
  shop_buy: (ctx, { id }) => {
    const u = ctx.me, it = SHOP_BY_ID[id];
    ensure(it && !it.hidden, 'Objet introuvable.');
    ensure(!shopExpired(it), 'Édition limitée terminée : cet objet n’est plus en vente.');
    ensure(!u.owned.includes(id), 'Tu possèdes déjà cet objet.');
    if (it.type === 'car') need(/^car_[dk]_/.test(id) ? 'drive_garage' : 'drive');
    if (it.req) ensure(u.owned.includes(it.req), `Il te faut d’abord « ${SHOP_BY_ID[it.req]?.name || it.req} ».`);
    if (it.reqGame) ensure((u.scores[it.reqGame]?.best || 0) >= it.reqScore, `Permis requis : ${GAMES[it.reqGame].name} en ${scoreText(it.reqGame, it.reqScore)} ou mieux.`);
    const deal = shopDeals().includes(id);
    credit(u, -(deal ? Math.ceil((it.price * 0.75 * Math.min(5, Math.max(0.1, eco().shop))) / 50) * 50 : shopPrice(it)), 'shop', `Boutique — ${it.name}${deal ? ' (vitrine)' : ''}`);
    u.owned.push(id);
    if (it.price >= 50000) feed('shop', u, `s’est offert « ${it.name} ».`);
    return meView(u);
  },

  game_start: (ctx, { game }) => {
    ensure(GAMES[game] || game === 'carriere', 'Jeu inconnu.');
    ensure(!(meta().games_closed || []).includes(game), `${GAMES[game]?.name || 'Ce jeu'} est fermé temporairement. Il revient bientôt !`);
    if (GAMES[game]?.feature) need(GAMES[game].feature);
    DB.sessions = (DB.sessions || []).filter((x) => Date.now() - Date.parse(x.started_at) < 864e5);
    ensure(DB.sessions.filter((x) => x.user_id === ctx.me.id && Date.now() - Date.parse(x.started_at) < 6e4).length < 60, 'Doucement : trop de parties lancées d’un coup. Réessaie dans une minute.');
    const t = { id: uid('gs'), user_id: ctx.me.id, game, started_at: nowIso(), used: false };
    DB.sessions.push(t);
    return { token: t.id, seed: seedOf(t.id) };
  },
  score_submit: (ctx, { game, score, token, trace = null, moves = null }) => {
    const u = ctx.me, g = GAMES[game];
    ensure(g, 'Jeu inconnu.');
    if ((meta().games_closed || []).includes(game)) return { error: 'Ce jeu est fermé temporairement : la partie n’est pas comptée.' };
    score = clampInt(score, 0, 1e7);
    // trace de la partie (8 ko au plus), gardée avec les alertes pour comprendre une triche
    TRACE = trace && typeof trace === 'object' && !Array.isArray(trace) && JSON.stringify(trace).length <= 8000 ? trace : null;
    if (g.max && score > g.max) { flag(u, game, score, 0, 'au-delà du maximum'); return { error: 'Score refusé : impossible sur ce circuit. L’équipe est prévenue.', cheat: true }; }
    const bad = sessionCheck(u, game, token, score, g.timeBase ? 30 : ['drivedrift', 'drivecourse', 'drivepomelo'].includes(game) ? 35 : 0); // Drive : un tour, 30 s au moins
    if (bad) return { error: bad + ' L’équipe est prévenue.', cheat: true };
    // Serpent : on rejoue la partie (graine + virages) pour compter nous-mêmes les fruits
    if (game === 'snake') {
      if (!moves) { flag(u, game, score, null, 'score sans relevé de partie'); return { error: 'Score refusé : recharge la page pour avoir la dernière version du jeu. L’équipe est prévenue.', cheat: true }; }
      const rp = snakeReplay(seedOf(token), moves);
      if (rp.error) { flag(u, game, score, null, `partie impossible : ${rp.error}`); return { error: 'Score refusé : cette partie est impossible. L’équipe est prévenue.', cheat: true }; }
      if (rp.score !== score) { flag(u, game, score, null, `score différent du rejeu (${rp.score})`); return { error: 'Score refusé : il ne correspond pas à ta partie. L’équipe est prévenue.', cheat: true }; }
      const el = (Date.now() - Date.parse((DB.sessions || []).find((x) => x.id === token)?.started_at || nowIso())) / 1000;
      if (el < rp.minT * 0.9 - 2) { flag(u, game, score, Math.round(el), `plus rapide que le jeu (${Math.round(rp.minT)} s au moins)`); return { error: 'Score refusé : partie plus rapide que le jeu ne le permet. L’équipe est prévenue.', cheat: true }; }
    }
    // Score anormalement haut : gelé, rien n'est payé ni classé tant qu'un admin ne l'a pas validé
    if (game !== 'carriere' && !g.timeBase && score > suspectLimit(game)) {
      flag(u, game, score, null, 'score suspect gelé', 'gelé');
      return { frozen: true, error: 'Score très élevé : il est gelé le temps qu’un admin le vérifie. Tu seras prévenu.' };
    }
    return scoreApply(u, game, score);
  },
  admin_flag_resolve: (ctx, { id, ok }) => {
    adminOnly(ctx.me);
    const f = (DB.flags || []).find((x) => String(x.id) === String(id));
    ensure(f && f.status === 'gelé', 'Ce score n’est plus en attente.');
    f.status = ok ? 'validé' : 'rejeté';
    const t = userById(f.user_id);
    adminLog(ctx.me, t, ok ? 'score validé' : 'score rejeté', `${f.game} · ${f.score}`);
    let r = null;
    if (ok) { r = scoreApply(t, f.game, f.score); notify(t.id, 'admin', `L’équipe a validé ton score de ${scoreLabel(f.game, f.score)} à ${GAMES[f.game].name}${r.reward ? ` : +${r.reward.toLocaleString('fr-FR')} Pomels` : ''}.`, '#/classements'); }
    else notify(t.id, 'admin', `L’équipe a refusé ton score de ${scoreLabel(f.game, f.score)} à ${GAMES[f.game].name}.`);
    return { ok: true, reward: r?.reward || 0 };
  },
  // Pomel Drive : fantôme du n°1 (course libre : de la semaine ; défi : du jour), mêmes règles qu'en SQL
  drive_ghost_save: (ctx, { track, car, score, frames, game = 'drive' }) => {
    const u = ctx.me, day = game === 'drivedefi', key = day ? 'D' + dayKey() : weekKey();
    if (!['drive', 'drivedefi'].includes(game) || !/^[a-z]{2,16}$/.test(track || '') || !/^[a-z]{2,16}$/.test(car || '')) return { saved: false };
    if (ghostVal(u, game) !== score) return { saved: false };
    if (!Array.isArray(frames) || JSON.stringify(frames).length > 90000) return { saved: false };
    const n = frames.length, secs = (GAMES[game].timeBase - score) / 100;
    if (n < 300 || Math.abs(n - Math.floor(secs * 10)) > 3 || !Array.isArray(frames[0]) || frames[0].length !== 4) return { saved: false };
    DB.ghosts = (DB.ghosts || []).filter((g) => g.week === weekKey() || g.week === 'D' + dayKey());
    const old = DB.ghosts.find((g) => g.week === key && g.user_id === u.id);
    if (old && old.score >= score) return { saved: false };
    DB.ghosts = DB.ghosts.filter((g) => g !== old).concat({ week: key, user_id: u.id, track, score, car, frames });
    return { saved: true };
  },
  drive_ghost_top: (ctx, { track, game = 'drive' }) => {
    if (!['drive', 'drivedefi'].includes(game)) return { leader: null };
    const key = game === 'drivedefi' ? 'D' + dayKey() : weekKey();
    const top = Object.values(DB.users).filter((u) => !u.banned && ghostVal(u, game) > 0).sort((a, b) => ghostVal(b, game) - ghostVal(a, game))[0];
    if (!top) return { leader: null };
    const v = ghostVal(top, game), gh = (DB.ghosts || []).find((g) => g.week === key && g.user_id === top.id && g.track === track && g.score === v);
    return { leader: { id: top.id, pseudo: top.pseudo, score: v }, ghost: gh ? { car: gh.car, score: gh.score, f: gh.frames } : null };
  },
  // Records par circuit, entraînement et choix du fantôme : mêmes règles qu'en SQL
  drive_submit: (ctx, { mode, track, car, score, token, trace = null }) => {
    const u = ctx.me; ensure(['drive', 'drivedefi', 'libre'].includes(mode), 'Mode inconnu.'); ensure(trackById(track) && /^[a-z]{2,16}$/.test(car || ''), 'Circuit inconnu.');
    score = clampInt(score, 0, 1e7);
    let r = { reward: 0 };
    if (mode === 'libre') {
      if ((meta().games_closed || []).includes('drive')) return { error: 'Ce jeu est fermé temporairement : la partie n’est pas comptée.' };
      TRACE = trace && typeof trace === 'object' && !Array.isArray(trace) && JSON.stringify(trace).length <= 8000 ? trace : null;
      if (score > GAMES.drive.max) { flag(u, 'drive', score, 0, 'au-delà du maximum'); return { error: 'Score refusé : impossible sur ce circuit. L’équipe est prévenue.', cheat: true }; }
      const bad = sessionCheck(u, 'drive', token, score, 30); if (bad) return { error: bad + ' L’équipe est prévenue.', cheat: true };
    } else { r = H.score_submit(ctx, { game: mode, score, token, trace }); if (r.error) return r; }
    if (!score) return r;
    const R = DB.drive_records = DB.drive_records || [], old = R.find((x) => x.track === track && x.user_id === u.id), prev = old?.score || 0;
    if (score > prev) DB.drive_records = R.filter((x) => x !== old).concat({ track, user_id: u.id, score, car, frames: null, at: nowIso() });
    const best = Math.max(prev, score);
    return { ...r, track_record: score > prev, track_best: best, track_rank: 1 + DB.drive_records.filter((x) => x.track === track && x.user_id !== u.id && !userById(x.user_id)?.banned && x.score > best).length };
  },
  // La guerre des écuries : mêmes règles que les fonctions ecurie_* du SQL
  drive_mode_submit: (ctx, { mode, score, token, trace = null }) => {
    const u = ctx.me; ensure(['drivedrift', 'drivechase', 'drivecourse', 'drivepomelo'].includes(mode), 'Mode inconnu.'); need(mode === 'drivepomelo' ? 'drive_pomelos' : 'drive_ecuries');
    const r = H.score_submit(ctx, { game: mode, score, token, trace }); if (r.error) return r;
    const g = DB.groups.find((x) => x.id === u.group_id), pts = ecuriePts(mode, score);
    if (!g || !pts) return { ...r, ecurie: g ? null : { pts } };
    const wk = weekKey(), before = ecurieRank(wk).find((x) => x.id === g.id)?.pts || 0;
    const R = (DB.ecurie_runs ||= []); R.push({ week: wk, group_id: g.id, user_id: u.id, mode, score, pts, at: nowIso() });
    const mine = R.filter((x) => x.week === wk && x.group_id === g.id && x.user_id === u.id && x.mode === mode).sort((a, b) => b.pts - a.pts).slice(3);
    DB.ecurie_runs = R.filter((x) => !mine.includes(x));
    const L = ecurieRank(wk), k = L.findIndex((x) => x.id === g.id);
    return { ...r, ecurie: { name: g.name, pts, gain: L[k].pts - before, total: L[k].pts, rank: k + 1 } };
  },
  ecurie_board: (ctx) => {
    if (!ctx.me.is_admin) need('drive_ecuries');
    const wk = weekKey(), T = ecurieTable(wk), L = ecurieRank(wk), champ = (DB.ecurie_champions || []).filter((c) => c.now === wk).at(-1), cg = champ && DB.groups.find((g) => g.id === champ.group_id);
    const list = DB.groups.map((g) => {
      const mineT = T.filter((x) => x.group_id === g.id), k = L.findIndex((x) => x.id === g.id), modes = {};
      mineT.filter((x) => x.counted).forEach((x) => (modes[x.mode] = (modes[x.mode] || 0) + x.pts));
      return { id: g.id, name: g.name, equip: g.equip, livery: g.livery || null, owner_id: g.owner_id, pts: L[k]?.pts || 0, rank: k < 0 ? null : k + 1, modes,
        members: Object.values(DB.users).filter((u) => u.group_id === g.id).map(pub), pilots: mineT.map((x) => ({ user_id: x.user_id, pseudo: userById(x.user_id)?.pseudo, mode: x.mode, pts: x.pts, n: x.n, counted: x.counted })).sort((a, b) => b.pts - a.pts) };
    }).sort((a, b) => (a.rank || 1e9) - (b.rank || 1e9));
    return { week: wk, group_id: ctx.me.group_id || null, list, mine: (DB.ecurie_runs || []).filter((x) => x.week === wk && x.user_id === ctx.me.id && x.group_id === ctx.me.group_id).map(({ mode, score, pts }) => ({ mode, score, pts })).sort((a, b) => b.pts - a.pts),
      champion: champ ? { week: champ.week, group_id: champ.group_id, name: cg?.name || champ.name, pts: champ.pts, livery: cg?.livery || champ.livery || null, equip: cg?.equip || null, mine: driveChampion(ctx.me.id) } : null };
  },
  ecurie_livery: (ctx, { c1, c2, motif }) => {
    if (!ctx.me.is_admin) need('drive_ecuries');
    const g = DB.groups.find((x) => x.id === ctx.me.group_id); ensure(g && g.owner_id === ctx.me.id, 'Réservé au chef de groupe.');
    ensure([c1, c2].every((c) => /^#[0-9a-f]{6}$/i.test(c || '')) && ['diagonale', 'bandes', 'damier'].includes(motif), 'Couleurs inconnues.');
    return (g.livery = { c1, c2, motif });
  },
  drive_record_ghost: (ctx, { track, score, frames }) => {
    if (!Array.isArray(frames) || JSON.stringify(frames).length > 90000) return { saved: false };
    const n = frames.length;
    if (n < 300 || Math.abs(n - Math.floor((GAMES.drive.timeBase - score) / 10)) > 3 || !Array.isArray(frames[0]) || frames[0].length !== 4) return { saved: false };
    const rec = (DB.drive_records || []).find((x) => x.track === track && x.user_id === ctx.me.id && x.score === score && !x.frames);
    if (rec) rec.frames = frames;
    return { saved: !!rec };
  },
  drive_lb: (ctx, { track }) => driveGhosts(track, 'libre').slice(0, 30).map((x) => ({ ...pub(userById(x.user_id)), score: x.score, car: x.car })),
  drive_records_all: (ctx) => Object.fromEntries([...new Set((DB.drive_records || []).map((x) => x.track))].map((t) => {
    const L = driveGhosts(t, 'libre'); return [t, L[0] && { me: (DB.drive_records.find((x) => x.track === t && x.user_id === ctx.me.id) || {}).score ?? null, top: L[0].score, pseudo: userById(L[0].user_id).pseudo }];
  }).filter(([, v]) => v)),
  drive_ghost_list: (ctx, { track, game = 'drive' }) => driveGhosts(track, game).slice(0, 50).map((x) => ({ id: x.user_id, pseudo: userById(x.user_id).pseudo, score: x.score, car: x.car, has: !!x.frames })),
  drive_ghost_of: (ctx, { user, track, game = 'drive' }) => { const g = driveGhosts(track, game).find((x) => x.user_id === user && x.frames); return g ? { car: g.car, score: g.score, f: g.frames } : null; },
  lb_game: (ctx, { game, period = 'week' }) => {
    const wk = weekKey(), dk = dayKey();
    return Object.values(DB.users).filter((u) => !u.banned).map((u) => {
      const s = u.scores[game];
      const v = !s ? 0 : period === 'week' ? (s.week === wk ? s.week_best : 0) : period === 'day' ? (s.day === dk ? s.day_best || 0 : 0) : s.best;
      return { ...pub(u), score: v };
    }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score).slice(0, 30);
  },
  lb_general: (ctx, { by = 'balance' } = {}) => Object.values(DB.users).filter((u) => !u.banned).map(pub).sort((a, b) => (b[by] || 0) - (a[by] || 0)),

  bp_state: (ctx) => { const u = ctx.me, today = bpToday(u); return { palier: u.bp.palier, today, can_catch: canCatch(u), missed: bpMissed(u), catch_used: u.bp.catch === weekKey() }; },
  bp_catchup: (ctx) => {
    const u = ctx.me, t = bpToday(u);
    ensure(t.done, 'Valide d’abord le défi du jour.'); ensure(canCatch(u), 'Rien à rattraper pour l’instant (un jour raté par semaine).');
    let game = t.game, n = t.rerolls;
    while (game === t.game) { n++; game = bpGameFor(u.id, t.day, n); }
    u.bp.today = { day: t.day, game, threshold: bpThreshold(game, u.bp.palier + 1), done: false, rerolls: n, catchup: true }; u.bp.catch = weekKey();
    return H.bp_state(ctx);
  },
  day_state: (ctx) => ({ items: dayItems(ctx.me), claimed: ctx.me.chest_day === dayKey(), reward: 750 }),
  day_chest: (ctx) => {
    const u = ctx.me; ensure(u.chest_day !== dayKey(), 'Coffre déjà ouvert aujourd’hui.'); ensure(dayItems(u).every((i) => i.done), 'Termine d’abord ta journée.');
    u.chest_day = dayKey(); credit(u, 750, 'coffre', 'Coffre du jour'); return { reward: 750, balance: u.balance };
  },
  trailer_seen: (ctx, { id }) => { ensure(['garage'].includes(id), 'Trailer inconnu.'); ctx.me.stats[`vu_${id}`] = 1; return { ok: true }; },
  starter_pick: (ctx, { id }) => {
    const u = ctx.me; ensure(['t_pausedej', 't_mug', 't_trafic'].includes(id), 'Choisis un des trois titres.'); ensure(!u.stats.starter, 'Tu as déjà choisi ton titre.');
    ensure(Date.now() - Date.parse(u.created_at) < 14 * DAY_MS, 'Réservé aux nouveaux comptes.'); ensure(!u.owned.includes(id), 'Tu as déjà ce titre : prends-en un autre.');
    u.owned.push(id); u.stats.starter = id; if (!u.equip.title) u.equip.title = id; return meView(u);
  },
  week_recap: (ctx) => {
    const z = Date.parse(weekStart() + 'T00:00:00+01:00'), a = z - 7 * DAY_MS, me = ctx.me.id, T = DB.tx.filter((t) => t.user_id === me), W = T.filter((t) => Date.parse(t.at) >= a && Date.parse(t.at) < z);
    if (!W.some((t) => wonOf(t.type, t.amount, t.label) > 0)) return null;
    const best = W.filter((t) => t.amount > 0 && wonOf(t.type, t.amount, t.label) > 0 && !['bet', 'duel'].includes(t.type)).sort((x, y) => y.amount - x.amount)[0] || null;
    return { week: weekKey(new Date(a + DAY_MS)), won: Math.max(0, W.reduce((s, t) => s + wonOf(t.type, t.amount, t.label), 0)), games: W.filter((t) => GAMES[t.type]).length, best, primes: T.filter((t) => t.type === 'weekly' && Date.parse(t.at) >= z).sort((x, y) => y.amount - x.amount) };
  },
  away_recap: (ctx) => {
    const u = ctx.me, s = u.stats.away; if (!s) return null; const after = (x) => Date.parse(x.at) > Date.parse(s);
    return { since: s, records: DB.feed.filter((f) => f.kind === 'record' && after(f) && f.actor_id !== u.id).slice(0, 4), news: DB.feed.filter((f) => f.kind === 'feature' && after(f)).slice(0, 4).map((f) => f.text),
      passed: (DB.inbox || []).filter((i) => i.user_id === u.id && i.kind === 'depasse' && after(i)).slice(0, 4), duels: (DB.duels || []).filter((d) => d.to_id === u.id && d.status === 'open').length, messages: DB.chat.filter((m) => after(m) && m.user_id !== u.id).length };
  },
  score_share: (ctx, { game, score }) => {
    ensure(score > 0 && score <= (ctx.me.scores[game]?.best || 0), 'Ce score n’est pas dans tes records.');
    const text = `:score:${game}:${score}:`; ensure(!DB.chat.some((m) => m.user_id === ctx.me.id && m.text === text && Date.now() - Date.parse(m.at) < 36e5), 'Tu viens déjà de le partager.');
    SHARE = true; try { return H.chat_send(ctx, { channel: 'jeux', text }); } finally { SHARE = false; }
  },
  bp_reroll: (ctx) => {
    const u = ctx.me, t = bpToday(u);
    ensure(!t.done, 'Défi déjà validé aujourd’hui.');
    credit(u, -BP_REROLL_COST, 'battlepass', 'Battle Pass — nouveau défi');
    let game = t.game, n = t.rerolls;
    while (game === t.game) { n++; game = bpGameFor(u.id, t.day, n); }
    u.bp.today = { ...t, game, threshold: bpThreshold(game, u.bp.palier + 1), rerolls: n };
    return { palier: u.bp.palier, today: u.bp.today, balance: u.balance };
  },

  proverbe_today: (ctx) => {
    const d = dayKey();
    if (!DB.proverbes[d]) {
      const humans = Object.values(DB.users).sort((a, b) => a.id.localeCompare(b.id));
      const r = seeded('proverbe|' + d);
      const pick = humans[Math.floor(r() * humans.length)];
      DB.proverbes[d] = { day: d, author_id: pick.id, text: null, reactions: {}, at: null };
      if (pick.bot) { DB.proverbes[d].text = BOT_PROVERBES[Math.floor(r() * BOT_PROVERBES.length)]; DB.proverbes[d].at = nowIso(); }
    }
    const p = DB.proverbes[d];
    const past = Object.values(DB.proverbes).filter((x) => x.day !== d && x.text).sort((a, b) => b.day.localeCompare(a.day)).slice(0, 6)
      .map((x) => ({ ...x, author: pub(userById(x.author_id)) }));
    return { ...p, author: pub(userById(p.author_id)), mine: p.author_id === ctx.me.id, my_reaction: Object.entries(p.reactions).find(([, ids]) => ids.includes(ctx.me.id))?.[0] || null, past };
  },
  proverbe_publish: (ctx, { text }) => {
    const p = DB.proverbes[dayKey()];
    ensure(p && p.author_id === ctx.me.id, 'Ce n’est pas ton tour aujourd’hui.');
    ensure(!p.text, 'Déjà publié.');
    text = String(text || '').trim(); ensure(text.length >= 3 && text.length <= 220, 'Entre 3 et 220 caractères.');
    p.text = text; p.at = nowIso();
    credit(ctx.me, 500, 'proverbe', 'Proverbe du jour publié');
    feed('proverbe', ctx.me, `a publié le proverbe du jour.`);
    return H.proverbe_today(ctx);
  },
  proverbe_react: (ctx, { emoji }) => {
    ensure(['❤️', '😂', '😮', '👏', '🔥', '🤔', '💯'].includes(emoji), 'Réaction inconnue.');
    const p = DB.proverbes[dayKey()]; ensure(p?.text, 'Rien à réagir pour l’instant.');
    for (const k of Object.keys(p.reactions)) p.reactions[k] = p.reactions[k].filter((i) => i !== ctx.me.id);
    (p.reactions[emoji] = p.reactions[emoji] || []).push(ctx.me.id);
    return H.proverbe_today(ctx);
  },

  chat_list: (ctx, { channel = 'general' }) => DB.chat.filter((m) => m.channel === channel).slice(-120).map((m) => ({ ...m, author: pub(userById(m.user_id)) })),
  chat_send: (ctx, { channel = 'general', text, reply_to = null, drawing = null }) => {
    ensure(['general', 'jeux', 'off'].includes(channel), 'Salon inconnu.');
    text = String(text || '').trim().slice(0, 600);
    if (!SHARE) text = text.replaceAll(':score:', ': score :');
    ensure(text || drawing, 'Message vide.');
    const mine = DB.chat.filter((x) => x.user_id === ctx.me.id && Date.now() - Date.parse(x.at) < 864e5);
    ensure(mine.length < 400, 'Tu as écrit 400 messages en 24 h : pause jusqu’à demain.');
    ensure(!drawing || mine.filter((x) => x.drawing).length < 40, '40 dessins par jour au plus.');
    const m = { id: uid('m'), channel, user_id: ctx.me.id, text, reply_to, drawing, reactions: {}, at: nowIso() };
    DB.chat.push(m); if (DB.chat.length > 1500) DB.chat.splice(0, DB.chat.length - 1500);
    const clean = text.replace(/:sticker:[a-z_]+:/g, '(sticker)').slice(0, 80);
    const mentioned = Object.values(DB.users).filter((u) => u.id !== ctx.me.id && new RegExp(`(^|[^\\p{L}\\p{N}_])@${u.pseudo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_])`, 'iu').test(text)).slice(0, 5);
    mentioned.forEach((u) => notify(u.id, 'mention', `${ctx.me.pseudo} t’a mentionné : « ${clean} »`, '#/chat'));
    const parent = reply_to ? DB.chat.find((x) => x.id === reply_to) : null;
    if (parent && parent.user_id !== ctx.me.id && !mentioned.some((u) => u.id === parent.user_id)) notify(parent.user_id, 'chat', `${ctx.me.pseudo} t’a répondu dans le chat.`, '#/chat');
    const out = { ...m, author: pub(ctx.me) };
    emit('chat', out);
    return out;
  },
  chat_react: (ctx, { id, emoji }) => {
    ensure(['❤️', '😂', '🔥', '👏', '😮', '💯'].includes(emoji), 'Réaction inconnue.');
    const m = DB.chat.find((x) => x.id === id); ensure(m, 'Message introuvable.');
    const arr = m.reactions[emoji] || (m.reactions[emoji] = []);
    const i = arr.indexOf(ctx.me.id); if (i >= 0) arr.splice(i, 1); else arr.push(ctx.me.id);
    const out = { ...m, author: pub(userById(m.user_id)) };
    emit('chat_update', out);
    return out;
  },
  feed_list: (ctx, { limit = 40 } = {}) => DB.feed.slice(0, limit).map((f) => ({ reactions: {}, ...f })),
  feed_react: (ctx, { id, emoji }) => {
    ensure(['🔥', '👏', '😂', '😮', '🍊'].includes(emoji), 'Réaction inconnue.');
    rateLimit(ctx.me, 'react', 60, 60e3, 'Doucement sur les réactions.');
    const f = DB.feed.find((x) => String(x.id) === String(id)); ensure(f, 'Événement introuvable.');
    f.reactions = f.reactions || {}; const ids = f.reactions[emoji] || [];
    f.reactions[emoji] = ids.includes(ctx.me.id) ? ids.filter((x) => x !== ctx.me.id) : [...ids, ctx.me.id];
    if (f.reactions[emoji].includes(ctx.me.id) && f.actor_id && f.actor_id !== ctx.me.id && f.reactions[emoji].length === 1) notify(f.actor_id, 'fil', `${ctx.me.pseudo} a réagi ${emoji} : « ${f.text.slice(0, 60)} »`, '#/fil');
    return { id: f.id, reactions: f.reactions };
  },
  pokepom_feed: (ctx, { kind, name }) => {
    ensure(['shiny', 'legendaire', 'secret', 'tour'].includes(kind), 'Événement inconnu.');
    if (DB.feed.filter((f) => f.actor_id === ctx.me.id && f.kind === 'pokepom' && Date.now() - Date.parse(f.at) < 864e5).length >= 4) return false;
    const n = String(name || '').slice(0, 30);
    feed('pokepom', ctx.me, kind === 'shiny' ? `a capturé un ${n} chromatique ✨` : kind === 'legendaire' ? `a capturé le légendaire ${n} !` : kind === 'secret' ? `a trouvé ${n} dans une zone secrète.` : `a atteint l’étage ${n.slice(0, 6)} de la Tour de combat.`);
    return true;
  },

  // ── Paris ──
  bets_list: (ctx) => DB.bets.filter((b) => b.status === 'open' || Date.now() - new Date(b.closed_at || b.created_at).getTime() < 86400000)
    .map((b) => betView(b, ctx.me)),
  bet_create: (ctx, { question, opt1, opt2, odds1, odds2 }) => {
    question = String(question || '').trim(); opt1 = String(opt1 || '').trim(); opt2 = String(opt2 || '').trim();
    ensure(question && opt1 && opt2, 'Remplis la question et les deux choix.');
    odds1 = Math.round(Number(odds1) * 100) / 100; odds2 = Math.round(Number(odds2) * 100) / 100;
    ensure(odds1 >= BET_ODDS.min && odds1 <= BET_ODDS.max && odds2 >= BET_ODDS.min && odds2 <= BET_ODDS.max, 'Cotes entre 1,20 et 3,00.');
    const b = { id: uid('b'), creator_id: ctx.me.id, question: question.slice(0, 140), opt1: opt1.slice(0, 40), opt2: opt2.slice(0, 40), odds1, odds2, entries: [], status: 'open', winner: null, created_at: nowIso() };
    DB.bets.unshift(b);
    feed('bet', ctx.me, `a lancé un pari : « ${b.question} »`);
    return betView(b, ctx.me);
  },
  bet_place: (ctx, { id, choice, amount }) => {
    const b = DB.bets.find((x) => x.id === id); ensure(b && b.status === 'open', 'Pari fermé.');
    ensure(!b.entries.some((e) => e.user_id === ctx.me.id), 'Tu as déjà parié ici.');
    ensure(b.creator_id !== ctx.me.id, 'Tu ne peux pas parier sur ton propre pari.');
    amount = clampInt(amount, 0, 1e9); ensure(amount >= 10, 'Mise minimum : 10 Pomels.');
    ensure([1, 2].includes(Number(choice)), 'Choix invalide.');
    credit(ctx.me, -amount, 'bet', `Pari : « ${b.question} »`);
    b.entries.push({ user_id: ctx.me.id, choice: Number(choice), amount });
    return betView(b, ctx.me);
  },
  bet_close: (ctx, { id, winner }) => {
    const b = DB.bets.find((x) => x.id === id); ensure(b && b.status === 'open', 'Pari déjà fermé.');
    ensure(b.creator_id === ctx.me.id, 'Seul le créateur peut fermer le pari.');
    winner = Number(winner); ensure([1, 2].includes(winner), 'Choix invalide.');
    const odds = winner === 1 ? b.odds1 : b.odds2;
    const pot = b.entries.reduce((a, e) => a + e.amount, 0);
    const winners = b.entries.filter((e) => e.choice === winner);
    b.status = 'closed'; b.winner = winner; b.closed_at = nowIso();
    // la mise revient ; le gain (payé par la maison) est plafonné à 5 000 par jour et par joueur
    if (winners.length) winners.forEach((e) => { const u = userById(e.user_id), gain = Math.floor(e.amount * odds) - e.amount, give = houseCap(u, 'm_pari', gain, 5000); credit(u, e.amount + give, 'bet', `Pari gagné ×${odds}${give < gain ? ' (plafond du jour atteint)' : ''} : « ${b.question} »`); u.stats.bets_won++; });
    else b.entries.forEach((e) => credit(userById(e.user_id), e.amount, 'bet', `Pari remboursé : « ${b.question} »`));
    const cut = houseCap(ctx.me, 'm_commission', Math.floor(pot * 0.2), 2000);
    if (cut > 0) credit(ctx.me, cut, 'bet', `Commission pari : « ${b.question} »`);
    feed('bet', ctx.me, `a clôturé « ${b.question} » : ${winner === 1 ? b.opt1 : b.opt2}.`);
    return betView(b, ctx.me);
  },
  bet_delete: (ctx, { id }) => {
    const b = DB.bets.find((x) => x.id === id); ensure(b && b.status === 'open' && b.creator_id === ctx.me.id, 'Impossible.');
    b.entries.forEach((e) => credit(userById(e.user_id), e.amount, 'bet', `Pari annulé : « ${b.question} »`));
    DB.bets = DB.bets.filter((x) => x.id !== id);
    return true;
  },

  // ── Quêtes (assignées à un joueur) ──
  quetes_list: (ctx) => DB.quetes.filter((q) => q.creator_id === ctx.me.id || q.target_id === ctx.me.id || q.status === 'validated')
    .slice(0, 60).map((q) => ({ ...q, creator: pub(userById(q.creator_id)), target: pub(userById(q.target_id)) })),
  quete_create: (ctx, { target, text, reward }) => {
    const t = userById(target); ensure(t && t.id !== ctx.me.id, 'Choisis un·e joueur·se.');
    text = String(text || '').trim(); ensure(text.length >= 3, 'Décris la quête.');
    reward = clampInt(reward, 0, QUETE_MAX); ensure(reward >= 10, `Récompense entre 10 et ${QUETE_MAX.toLocaleString('fr-FR')}.`);
    const d = dayKey(); ensure(ctx.me.mission_day !== d, 'Une mission par jour : reviens demain.');
    ctx.me.mission_day = d;
    // plus d'étape « accepter » : la mission est tout de suite en cours
    const q = { id: uid('q'), creator_id: ctx.me.id, target_id: t.id, text: text.slice(0, 200), reward, status: 'accepted', created_at: nowIso() };
    DB.quetes.unshift(q);
    notify(t.id, 'quete', `${ctx.me.pseudo} te confie une mission : « ${text.slice(0, 80)} »`, '#/missions');
    return q;
  },
  quete_respond: (ctx, { id, accept }) => {
    const q = DB.quetes.find((x) => x.id === id); ensure(q && q.target_id === ctx.me.id && ['pending', 'accepted'].includes(q.status), 'Mission introuvable.');
    q.status = accept ? 'accepted' : 'refused';
    return q;
  },
  quete_done: (ctx, { id }) => {
    const q = DB.quetes.find((x) => x.id === id); ensure(q && q.target_id === ctx.me.id && ['pending', 'accepted'].includes(q.status), 'Impossible.');
    q.status = 'done'; q.done_at = nowIso();
    notify(q.creator_id, 'quete', `${ctx.me.pseudo} a terminé ta mission : à toi de valider.`, '#/missions');
    return q;
  },
  quete_validate: (ctx, { id, ok }) => {
    const q = DB.quetes.find((x) => x.id === id); ensure(q && q.creator_id === ctx.me.id && ['pending', 'accepted', 'done'].includes(q.status), 'Impossible.');
    if (!ok) { q.status = 'accepted'; return q; }
    q.status = 'validated'; q.validated_at = nowIso();
    const t = userById(q.target_id);
    // récompenses payées par la maison : plafonnées par jour (5 000 et 2 500 de bonus créateur)
    const gT = houseCap(t, 'm_quete', q.reward, 5000), gC = houseCap(ctx.me, 'm_quete_bonus', Math.floor(q.reward / 2), 2500);
    if (gT > 0) credit(t, gT, 'quete', `Mission réussie : « ${q.text} »`);
    if (gC > 0) credit(ctx.me, gC, 'quete', `Bonus créateur de mission`);
    t.stats.quetes_done++;
    feed('quete', t, `a réussi la mission de ${ctx.me.pseudo}.`);
    return q;
  },
  quete_cancel: (ctx, { id }) => {
    const q = DB.quetes.find((x) => x.id === id); ensure(q && q.creator_id === ctx.me.id && q.status !== 'validated', 'Impossible.');
    q.status = 'cancelled';
    return q;
  },

  // ── Missions (ouvertes à tous) ──
  missions_list: (ctx) => DB.missions.filter((m) => m.status !== 'cancelled').slice(0, 60)
    .map((m) => ({ ...m, creator: pub(userById(m.creator_id)), taker: m.taker_id ? pub(userById(m.taker_id)) : null })),
  mission_create: (ctx, { text, reward }) => {
    const d = dayKey();
    ensure(ctx.me.mission_day !== d, 'Une mission par jour : reviens demain.');
    text = String(text || '').trim(); ensure(text.length >= 3, 'Décris la mission.');
    reward = clampInt(reward, 0, MISSION_MAX); ensure(reward >= 10, `Récompense entre 10 et ${MISSION_MAX.toLocaleString('fr-FR')}.`);
    ctx.me.mission_day = d;
    const m = { id: uid('mi'), creator_id: ctx.me.id, text: text.slice(0, 200), reward, status: 'open', taker_id: null, taken_at: null, banned: [], created_at: nowIso() };
    DB.missions.unshift(m);
    feed('mission', ctx.me, `a lancé une mission à ${reward.toLocaleString('fr-FR')} Pomels.`);
    return m;
  },
  mission_accept: (ctx, { id }) => {
    const m = DB.missions.find((x) => x.id === id); ensure(m && m.status === 'open', 'Mission plus disponible.');
    ensure(m.creator_id !== ctx.me.id, 'C’est ta propre mission.');
    ensure(!m.banned.includes(ctx.me.id), 'Tu ne peux plus reprendre cette mission.');
    m.status = 'taken'; m.taker_id = ctx.me.id; m.taken_at = nowIso();
    notify(m.creator_id, 'mission', `${ctx.me.pseudo} a pris ta mission.`, '#/missions');
    return m;
  },
  mission_complete: (ctx, { id }) => {
    // plus besoin de prendre la mission : le premier qui dit « C'est fait » la soumet au créateur
    const m = DB.missions.find((x) => x.id === id);
    ensure(m && (m.status === 'open' || (m.status === 'taken' && m.taker_id === ctx.me.id)), 'Quelqu’un l’a déjà faite : attends la réponse du créateur.');
    ensure(m.creator_id !== ctx.me.id, 'C’est ta propre mission.');
    ensure(!m.banned.includes(ctx.me.id), 'Le créateur a déjà refusé ta réalisation.');
    m.status = 'done'; m.taker_id = ctx.me.id; m.taken_at = m.taken_at || nowIso(); m.done_at = nowIso();
    notify(m.creator_id, 'mission', `${ctx.me.pseudo} a terminé ta mission : à toi de valider.`, '#/missions');
    return m;
  },
  mission_validate: (ctx, { id, ok }) => {
    const m = DB.missions.find((x) => x.id === id); ensure(m && m.creator_id === ctx.me.id && m.status === 'done', 'Impossible.');
    if (!ok) { m.banned.push(m.taker_id); m.status = 'open'; m.taker_id = null; m.taken_at = null; return m; }
    m.status = 'validated'; m.validated_at = nowIso();
    const t = userById(m.taker_id);
    // payé par la maison : 5 000 Pomels par jour au plus pour qui réalise les missions
    credit(t, houseCap(t, 'm_quete', m.reward, 5000), 'mission', `Mission accomplie : « ${m.text} »`);
    credit(ctx.me, houseCap(ctx.me, 'm_quete_bonus', Math.floor(m.reward / 2), 2500), 'mission', 'Bonus créateur de mission');
    t.stats.quetes_done++;
    feed('mission', t, `a accompli la mission de ${ctx.me.pseudo}.`);
    return m;
  },
  mission_cancel: (ctx, { id }) => {
    const m = DB.missions.find((x) => x.id === id); ensure(m && m.creator_id === ctx.me.id && m.status === 'open', 'Impossible.');
    m.status = 'cancelled';
    return true;
  },

  // ── Hôtel des Ventes (titres inventés, 24 h) ──
  hotel_list: (ctx) => DB.hotel.filter((h) => Date.now() - new Date(h.created_at).getTime() < 86400000)
    .map((h) => ({ ...h, creator: pub(userById(h.creator_id)), bought: h.buyers.includes(ctx.me.id) })),
  hotel_create: (ctx, { name, price }) => {
    const d = dayKey(); ensure(ctx.me.hotel_day !== d, 'Un titre par jour à l’Hôtel des Ventes.');
    name = String(name || '').trim(); ensure(name.length >= 2 && name.length <= 50, 'Titre entre 2 et 50 caractères.');
    price = clampInt(price, 0, 1e7); ensure(price >= 1, 'Prix invalide.');
    ctx.me.hotel_day = d;
    const h = { id: uid('h'), creator_id: ctx.me.id, name, price, buyers: [], created_at: nowIso() };
    DB.hotel.unshift(h);
    feed('hotel', ctx.me, `met en vente le titre « ${name} ».`);
    return h;
  },
  // ── TCG Pomel (mêmes règles que les fonctions tcg_* en SQL) ──
  tcg_load: (ctx) => tcgOut(ctx.me),
  tcg_open: (ctx, { kind }) => {
    const u = ctx.me, s = tcgOf(u); ensure(['single', 'box', 'free'].includes(kind), 'Type de booster inconnu.');
    if (s.test) { /* mode test : rien à payer */ }
    else if (kind === 'free') { ensure(s.lastFreeWeek !== weekKey(), 'Ton booster gratuit de la semaine est déjà pris.'); s.lastFreeWeek = weekKey(); }
    else credit(u, kind === 'box' ? -13500 : -3000, 'tcg', kind === 'box' ? 'TCG Pomel — coffret de 5 boosters' : 'TCG Pomel — booster');
    const packs = Array.from({ length: kind === 'box' ? 5 : 1 }, () => TCG.addCards(s, TCG.drawBooster(TCG_CARDS, s))); TCG.newTitles(TCG_CARDS, s);
    return tcgOut(u, { packs });
  },
  tcg_craft: (ctx, { card }) => { const s = tcgOf(ctx.me), r = TCG.craft(TCG_CARDS, s, card); ensure(r.ok, r.reason); TCG.newTitles(TCG_CARDS, s); return tcgOut(ctx.me); },
  tcg_shred: (ctx, { card = null }) => {
    const s = tcgOf(ctx.me); if (!card) { const r = TCG.shredAllSpares(TCG_CARDS, s); return tcgOut(ctx.me, { cards: r.cards, gain: r.confettis }); }
    const gain = TCG.shred(TCG_CARDS, s, card); ensure(gain, 'Rien à déchiqueter : le dernier exemplaire et les holos se gardent.'); return tcgOut(ctx.me, { cards: 1, gain });
  },
  tcg_decks: (ctx, { decks }) => { ensure(Array.isArray(decks) && decks.length <= 12, '12 decks au maximum.'); tcgOf(ctx.me).decks = decks; return tcgOut(ctx.me); },
  tcg_duel_start: (ctx) => { tcgOf(ctx.me); ctx.me.tcg_duel = Date.now(); return { ok: true }; },
  tcg_duel_end: (ctx, { result }) => {
    const u = ctx.me, s = tcgOf(u), k = { win: 'wins', loss: 'losses', draw: 'draws' }[result]; ensure(k, 'Résultat inconnu.');
    if (!u.tcg_duel || (result === 'win' && Date.now() - u.tcg_duel < 40000)) return tcgOut(u, { reward: 0 });
    u.tcg_duel = null; s.stats[k]++; return tcgOut(u, { reward: result === 'win' ? TCG.rewardBotWin(s, dayKey()) : 0 });
  },
  hotel_buy: (ctx, { id }) => {
    const h = DB.hotel.find((x) => x.id === id); ensure(h && Date.now() - new Date(h.created_at).getTime() < 86400000, 'Vente terminée.');
    ensure(h.creator_id !== ctx.me.id, 'C’est ton propre titre.');
    ensure(!h.buyers.includes(ctx.me.id), 'Déjà acheté.');
    credit(ctx.me, -h.price, 'hotel', `Hôtel des Ventes — « ${h.name} »`);
    credit(userById(h.creator_id), h.price, 'hotel', `Titre vendu : « ${h.name} »`);
    h.buyers.push(ctx.me.id);
    const cid = 'c_' + h.id;
    ctx.me.custom_titles[cid] = h.name; if (!ctx.me.owned.includes(cid)) ctx.me.owned.push(cid);
    return meView(ctx.me);
  },

  // ── Marché Noir (revente de titres entre joueurs) ──
  marche_list: (ctx) => DB.marche.filter((l) => ['active', 'reserved'].includes(l.status) || (Date.now() - new Date(l.updated_at).getTime() < 86400000))
    .map((l) => ({ ...l, seller: pub(userById(l.seller_id)), requester: l.requester_id ? pub(userById(l.requester_id)) : null })),
  marche_sell: (ctx, { item_id, price }) => {
    const u = ctx.me;
    ensure(u.owned.includes(item_id), 'Tu ne possèdes pas ce titre.');
    const isCustom = item_id.startsWith('c_');
    const it = SHOP_BY_ID[item_id];
    ensure(isCustom || it?.type === 'title', 'Seuls les titres se revendent.');
    ensure(!DB.marche.some((l) => l.item_id === item_id && l.seller_id === u.id && ['active', 'reserved'].includes(l.status)), 'Déjà en vente.');
    price = clampInt(price, 0, 1e8); ensure(price >= 1, 'Prix invalide.');
    const name = isCustom ? u.custom_titles[item_id] : it.name;
    const l = { id: uid('mn'), seller_id: u.id, item_id, name, price, status: 'active', requester_id: null, created_at: nowIso(), updated_at: nowIso() };
    DB.marche.unshift(l);
    return l;
  },
  marche_request: (ctx, { id }) => {
    const l = DB.marche.find((x) => x.id === id); ensure(l && l.status === 'active', 'Annonce indisponible.');
    ensure(l.seller_id !== ctx.me.id, 'C’est ton annonce.');
    ensure(!ctx.me.owned.includes(l.item_id), 'Tu as déjà ce titre.');
    credit(ctx.me, -l.price, 'marche', `Marché Noir — séquestre « ${l.name} »`);
    l.status = 'reserved'; l.requester_id = ctx.me.id; l.updated_at = nowIso();
    return l;
  },
  marche_respond: (ctx, { id, accept }) => {
    const l = DB.marche.find((x) => x.id === id); ensure(l && l.status === 'reserved' && l.seller_id === ctx.me.id, 'Impossible.');
    const buyer = userById(l.requester_id), seller = ctx.me;
    if (!accept) { credit(buyer, l.price, 'marche', `Marché Noir — refusé, remboursement « ${l.name} »`); l.status = 'active'; l.requester_id = null; l.updated_at = nowIso(); return l; }
    ensure(seller.owned.includes(l.item_id), 'Tu ne possèdes plus ce titre.');
    seller.owned = seller.owned.filter((x) => x !== l.item_id);
    if (seller.equip.title === l.item_id) seller.equip.title = null;
    if (l.item_id.startsWith('c_')) { buyer.custom_titles[l.item_id] = seller.custom_titles[l.item_id]; delete seller.custom_titles[l.item_id]; }
    if (!buyer.owned.includes(l.item_id)) buyer.owned.push(l.item_id);
    credit(seller, l.price, 'marche', `Marché Noir — vente « ${l.name} »`);
    l.status = 'sold'; l.buyer_id = buyer.id; l.updated_at = nowIso();
    feed('marche', buyer, `a racheté « ${l.name} » au Marché Noir.`);
    return l;
  },
  marche_cancel: (ctx, { id }) => {
    const l = DB.marche.find((x) => x.id === id); ensure(l && ['active', 'reserved'].includes(l.status), 'Impossible.');
    if (l.seller_id === ctx.me.id) {
      if (l.status === 'reserved') credit(userById(l.requester_id), l.price, 'marche', `Marché Noir — annulé, remboursement « ${l.name} »`);
      l.status = 'cancelled';
    } else {
      ensure(l.requester_id === ctx.me.id && l.status === 'reserved', 'Impossible.');
      credit(ctx.me, l.price, 'marche', `Marché Noir — demande retirée « ${l.name} »`);
      l.status = 'active'; l.requester_id = null;
    }
    l.updated_at = nowIso();
    return l;
  },

  // ── Groupes ──
  groups_list: () => DB.groups.map(groupView),
  group_create: (ctx, { name }) => {
    ensure(!ctx.me.group_id, 'Quitte d’abord ton groupe.');
    name = String(name || '').trim(); ensure(name.length >= 2 && name.length <= 28, 'Nom entre 2 et 28 caractères.');
    ensure(!DB.groups.some((g) => g.name.toLowerCase() === name.toLowerCase()), 'Ce nom est pris.');
    const g = { id: uid('g'), name, owner_id: ctx.me.id, cagnotte: 0, owned: [], equip: { banner: null, badge: null, name: null }, created_at: nowIso() };
    DB.groups.push(g); ctx.me.group_id = g.id;
    feed('group', ctx.me, `a fondé le groupe ${name}.`);
    return groupView(g);
  },
  group_join: (ctx, { id }) => {
    const g = DB.groups.find((x) => x.id === id); ensure(g, 'Groupe introuvable.');
    ensure(!ctx.me.group_id, 'Quitte d’abord ton groupe.');
    ensure(Object.values(DB.users).filter((u) => u.group_id === id).length < 5, 'Groupe complet (5 max).');
    ctx.me.group_id = id;
    return groupView(g);
  },
  group_rename: (ctx, { name }) => {
    const g = DB.groups.find((x) => x.id === ctx.me.group_id); ensure(g && g.owner_id === ctx.me.id, 'Réservé au chef de groupe.');
    name = String(name || '').trim(); ensure(name.length >= 2 && name.length <= 28, 'Nom entre 2 et 28 caractères.');
    ensure(name !== g.name, 'C’est déjà son nom.');
    ensure(!DB.groups.some((x) => x.id !== g.id && x.name.toLowerCase() === name.toLowerCase()), 'Ce nom est pris.');
    rateLimit(ctx.me, 'grename', 5, 864e5, 'Doucement : 5 changements de nom par jour au plus.');
    feed('group', ctx.me, `a renommé le groupe ${g.name} en ${name}.`);
    g.name = name; return groupView(g);
  },
  group_leave: (ctx) => {
    const g = DB.groups.find((x) => x.id === ctx.me.group_id); ensure(g, 'Tu n’as pas de groupe.');
    ctx.me.group_id = null;
    const left = Object.values(DB.users).filter((u) => u.group_id === g.id);
    if (!left.length) DB.groups = DB.groups.filter((x) => x.id !== g.id);
    else if (g.owner_id === ctx.me.id) g.owner_id = left[0].id;
    return true;
  },
  group_kick: (ctx, { user }) => {
    const g = DB.groups.find((x) => x.id === ctx.me.group_id); ensure(g && g.owner_id === ctx.me.id, 'Réservé au chef de groupe.');
    const u = userById(user); ensure(u && u.group_id === g.id && u.id !== ctx.me.id, 'Impossible.');
    u.group_id = null; return groupView(g);
  },
  group_donate: (ctx, { amount }) => {
    const g = DB.groups.find((x) => x.id === ctx.me.group_id); ensure(g, 'Tu n’as pas de groupe.');
    amount = clampInt(amount, 0, 1e8); ensure(amount >= 10, 'Minimum 10 Pomels.');
    rateLimit(ctx.me, 'donate', 30, 3600e3, 'Doucement : 30 dons par heure au plus.');
    credit(ctx.me, -amount, 'group', `Don à la cagnotte de ${g.name}`);
    g.cagnotte += amount; return groupView(g);
  },
  group_buy: (ctx, { item }) => {
    const g = DB.groups.find((x) => x.id === ctx.me.group_id); ensure(g && g.owner_id === ctx.me.id, 'Réservé au chef de groupe.');
    const it = GROUP_SHOP_BY_ID[item]; ensure(it, 'Objet introuvable.');
    ensure(!g.owned.includes(item), 'Déjà acheté.');
    ensure(g.cagnotte >= it.price, 'Cagnotte insuffisante.');
    g.cagnotte -= it.price; g.owned.push(item); g.equip[it.cat] = item;
    return groupView(g);
  },
  group_equip: (ctx, { slot, item }) => {
    const g = DB.groups.find((x) => x.id === ctx.me.group_id); ensure(g && g.owner_id === ctx.me.id, 'Réservé au chef de groupe.');
    ensure(!item || g.owned.includes(item), 'Pas acheté.');
    g.equip[slot] = item || null; return groupView(g);
  },
  lb_groups: () => DB.groups.map(groupView).sort((a, b) => b.week_score - a.week_score),

  // ── Pierre-Feuille-Ciseaux ──
  pfc_list: (ctx) => DB.pfc.filter((c) => c.from_id === ctx.me.id || c.to_id === ctx.me.id).slice(0, 30)
    .map((c) => pfcView(c, ctx.me)),
  pfc_challenge: (ctx, { to, hand }) => {
    const t = userById(to); ensure(t && t.id !== ctx.me.id, 'Choisis un adversaire.');
    ensure(PFC_WINS[hand], 'Choisis ta main.');
    ensure(!DB.pfc.some((c) => c.from_id === ctx.me.id && c.status === 'pending'), 'Tu as déjà un défi en attente.');
    ensure(!pfcUsed(ctx.me), 'Tu as déjà joué aujourd’hui : une seule partie par jour.');
    const c = { id: uid('p'), from_id: ctx.me.id, to_id: t.id, from_hand: hand, to_hand: null, status: 'pending', result: null, created_at: nowIso() };
    DB.pfc.unshift(c);
    notify(t.id, 'pfc', `${ctx.me.pseudo} te défie à Pierre-Feuille-Ciseaux.`, '#/pfc');
    if (t.bot) setTimeout(() => { try { botAnswerPfc(c.id); save(); emit('pfc', null); } catch {} }, 2500);
    return pfcView(c, ctx.me);
  },
  pfc_respond: (ctx, { id, hand }) => {
    const c = DB.pfc.find((x) => x.id === id); ensure(c && c.to_id === ctx.me.id && c.status === 'pending', 'Défi introuvable.');
    ensure(PFC_WINS[hand], 'Choisis ta main.');
    if (pfcUsed(ctx.me)) {
      ensure(!DB.pfc.some((x) => x.from_id === ctx.me.id && x.status === 'pending'), 'Ta partie du jour est ton défi en attente : annule-le pour répondre à celui-ci.');
      ensure(false, 'Tu as déjà joué aujourd’hui : réponds demain.');
    }
    resolvePfc(c, hand);
    return pfcView(c, ctx.me);
  },
  pfc_cancel: (ctx, { id }) => {
    const c = DB.pfc.find((x) => x.id === id); ensure(c && c.from_id === ctx.me.id && c.status === 'pending', 'Impossible.');
    c.status = 'cancelled'; return true;
  },

  // ── Verger (clicker + verger partagé) ──
  jardin_get: (ctx) => jardinView(ctx.me),
  jardin_sync: (ctx, { gained = 0, collected = 0 }) => {
    const j = ctx.me.jardin, now = Date.now();
    const dt = Math.max(0, (now - (j.last_sync || now - 30000)) / 1000);
    const maxClick = Math.ceil(Math.min(dt, 120) * 16 * (j.upgrades.secondFruit ? 2 : 1)); // pas de bonus fixe par appel
    j.seeds += clampInt(gained, 0, maxClick);
    j.stock = Math.min(stockMax(j), (j.stock || 0) + autoRate(j) * dt / (autoInterval(j) / 1000));
    if (collected) { j.seeds += Math.floor(j.stock); j.stock = 0; }
    j.last_sync = now;
    return jardinView(ctx.me);
  },
  jardin_upgrade: (ctx, { id }) => {
    const j = ctx.me.jardin, cost = UPGRADES[id]?.cost;
    ensure(cost, 'Amélioration inconnue.'); ensure(!j.upgrades[id], 'Déjà acheté.');
    const req = UPGRADES[id].req; ensure(!req || j.upgrades[req], 'Débloque d’abord l’amélioration précédente.');
    ensure(j.seeds >= cost, 'Pas assez de pépins.');
    j.seeds -= cost; j.upgrades[id] = true;
    return jardinView(ctx.me);
  },
  jardin_exchange: (ctx, { pomels }) => {
    const j = ctx.me.jardin; pomels = clampInt(pomels, 0, 1e7); ensure(pomels >= 1, 'Montant invalide.');
    ensure(j.seeds >= pomels * 100, 'Pas assez de pépins.');
    const d = dayKey(), left = 3000 - (ctx.me.earn_day?.day === d ? ctx.me.earn_day.m_verger || 0 : 0);
    ensure(pomels <= left, left > 0 ? `Échange limité à 3 000 Pomels par jour : il te reste ${left.toLocaleString('fr-FR')} Pomels à échanger aujourd’hui.` : 'Tu as déjà échangé 3 000 Pomels aujourd’hui. Reviens demain !');
    houseCap(ctx.me, 'm_verger', pomels, 3000);
    j.seeds -= pomels * 100; credit(ctx.me, pomels, 'jardin', `Verger — ${(pomels * 100).toLocaleString('fr-FR')} pépins échangés`);
    return jardinView(ctx.me);
  },
  orchard_get: (ctx) => ({ week: DB.week, steps: TREE_STEPS, paid: DB.orchard.paid?.[DB.week]?.[ctx.me.id] || [], trees: (DB.orchard.trees || []).filter((t) => t.week === DB.week).map((t) => ({ ...t, author: userById(t.user_id)?.pseudo })) }),
  orchard_plant: (ctx, { x, y }) => {
    const j = ctx.me.jardin; ensure(j.seeds >= 10000, 'Il faut 10 000 pépins pour planter un arbre.');
    ensure(DB.orchard.trees.filter((t) => t.user_id === ctx.me.id && Date.now() - Date.parse(t.at) < 864e5).length < 50, '50 arbres par jour au plus : reviens demain.');
    j.seeds -= 10000;
    const t = { id: uid('tr'), user_id: ctx.me.id, x: Math.max(0, Math.min(1, +x || Math.random())), y: Math.max(0, Math.min(1, +y || Math.random())), seed: Math.floor(Math.random() * 1e6), week: DB.week, at: nowIso() };
    DB.orchard.trees.push(t);
    orchardPay(ctx.me);
    feed('jardin', ctx.me, 'a planté un arbre dans le verger.');
    return H.orchard_get(ctx);
  },

  // ── PokePom (sauvegarde serveur) ──
  pokepom_reward: (ctx, { amount, label }) => {
    const give = earnToday(ctx.me, 'pokepom', clampInt(amount, 0, 5000));
    if (give > 0) credit(ctx.me, give, 'pokepom', `PokePom — ${String(label || 'récompense').slice(0, 60)}`);
    return { reward: give, balance: ctx.me.balance };
  },
  pokepom_spend: (ctx, { amount, label }) => {
    amount = clampInt(amount, 0, 1e7); ensure(amount >= 1, 'Montant invalide.');
    rateLimit(ctx.me, 'pp_spend', 600, 3600e3, 'Doucement : trop d’achats PokePom d’un coup.');
    credit(ctx.me, -amount, 'pokepom', `PokePom — ${String(label || 'achat').slice(0, 60)}`);
    return { balance: ctx.me.balance };
  },
  // ── PokePom : échanges (miroir des fonctions SQL ; les bots acceptent tout seuls après quelques secondes)
  pokepom_trade_offer: (ctx, { to, uid }) => {
    const dest = userById(to); ensure(dest && dest.id !== ctx.me.id, 'Destinataire invalide.');
    DB.trades = DB.trades || [];
    ensure(DB.trades.filter((t) => t.from_id === ctx.me.id && t.status === 'open').length < 5, 'Cinq échanges en attente au maximum.');
    const inst = ppTake(ctx.me.id, uid);
    const t = { id: (DB.trades.at(-1)?.id || 0) + 1, from_id: ctx.me.id, to_id: dest.id, give: inst, back: null, status: 'open', claimed_from: false, created_at: new Date().toISOString() };
    DB.trades.push(t);
    notify(dest.id, 'pokepom', `${ctx.me.pseudo} te propose un échange de PokePom.`, '#/pokepom');
    return { id: t.id };
  },
  pokepom_trade_answer: (ctx, { id, uid }) => {
    const t = (DB.trades || []).find((x) => x.id === id && x.to_id === ctx.me.id && x.status === 'open'); ensure(t, 'Échange introuvable ou déjà traité.');
    if (!uid) { t.status = 'declined'; t.done_at = new Date().toISOString(); notify(t.from_id, 'pokepom', `${ctx.me.pseudo} a refusé ton échange.`, '#/pokepom'); return { status: 'declined' }; }
    t.back = ppTake(ctx.me.id, uid); t.status = 'done'; t.done_at = new Date().toISOString();
    notify(t.from_id, 'pokepom', `${ctx.me.pseudo} a accepté ton échange de PokePom.`, '#/pokepom');
    return { status: 'done', received: t.give };
  },
  pokepom_wishes: (ctx) => {
    const W = DB.wishes || {};
    return { mine: W[ctx.me.id] || { want: [], give: [] }, others: Object.entries(W).filter(([id, w]) => id !== ctx.me.id && userById(id) && (w.want.length || w.give.length)).map(([id, w]) => ({ player: pub(userById(id)), ...w })) };
  },
  pokepom_wish_set: (ctx, { want, give }) => {
    for (const l of [want, give]) ensure(Array.isArray(l) && l.length <= 6 && l.every((x) => /^[a-zA-Z0-9_-]{1,40}$/.test(x)), 'Liste invalide : 6 PokePoms au plus.');
    (DB.wishes ||= {})[ctx.me.id] = { want, give };
    return H.pokepom_wishes(ctx);
  },
  push_key: () => null, // pas de serveur d'envoi ici : la cloche garde les alertes du navigateur
  pokepom_trade_cancel: (ctx, { id }) => {
    const t = (DB.trades || []).find((x) => x.id === id && x.from_id === ctx.me.id && x.status === 'open'); ensure(t, 'Échange introuvable ou déjà traité.');
    t.status = 'cancelled'; t.done_at = new Date().toISOString(); return { status: 'cancelled' };
  },
  pokepom_trade_claim: (ctx) => {
    botTrades();
    const out = [];
    (DB.trades || []).filter((t) => t.from_id === ctx.me.id && t.status !== 'open' && !t.claimed_from).forEach((t) => { t.claimed_from = true; out.push({ id: t.id, status: t.status, instance: t.status === 'done' ? t.back : t.give, with: pub(userById(t.to_id)) }); });
    return out;
  },
  pokepom_trades: (ctx) => {
    botTrades();
    const T = DB.trades || [];
    return {
      incoming: T.filter((t) => t.to_id === ctx.me.id && t.status === 'open').reverse().map((t) => ({ id: t.id, from: pub(userById(t.from_id)), give: t.give, at: t.created_at })),
      outgoing: T.filter((t) => t.from_id === ctx.me.id && t.status === 'open').reverse().map((t) => ({ id: t.id, to: pub(userById(t.to_id)), give: t.give, at: t.created_at })),
    };
  },
  pokepom_raid: (ctx) => raidView(ctx.me),
  pokepom_raid_hit: (ctx, { dmg }) => {
    const r = raidRow(); ensure(!r.beaten_at, 'Le boss est déjà tombé cette semaine.');
    const d = clampInt(dmg, 0, 1500), day = dayKey();
    let h = r.hits.find((x) => x.user_id === ctx.me.id && x.day === day);
    ensure(!h || h.tries < 3, 'Trois attaques par jour, pas plus.');
    if (!h) { h = { user_id: ctx.me.id, day, tries: 0, dmg: 0, claimed: false }; r.hits.push(h); }
    h.tries++; h.dmg += d; r.hp = Math.max(0, r.hp - d);
    if (r.hp === 0) { r.beaten_at = new Date().toISOString(); [...new Set(r.hits.map((x) => x.user_id))].forEach((id) => notify(id, 'pokepom', 'Le boss du raid est tombé : ta récompense t’attend.', '#/pokepom')); }
    return raidView(ctx.me);
  },
  pokepom_raid_claim: (ctx) => {
    const r = raidRow(), mine = r.hits.filter((x) => x.user_id === ctx.me.id);
    ensure(r.beaten_at && mine.some((x) => x.dmg > 0), 'Rien à récupérer.');
    ensure(!mine.some((x) => x.claimed), 'Déjà récupéré.');
    mine.forEach((x) => { x.claimed = true; });
    credit(ctx.me, 1500, 'pokepom', 'PokePom — raid de la semaine');
    return { reward: 1500, boss: r.boss, balance: ctx.me.balance };
  },
  pokepom_challenges_done: (ctx) => (featureOpen('battlepass') ? bpCheck(ctx.me, bpToday(ctx.me).game, 2 ** 31 - 1) : null),
  kv_tree: (ctx, { path }) => kvTree(String(path || '')),
  kv_set: (ctx, { key, value, merge }) => {
    key = String(key || '').replace(/\/+$/, '');
    // clés simples seulement ; sa propre sauvegarde, ou une entrée (jamais la racine) des données partagées
    ensure(/^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/.test(key), 'Écriture interdite.');
    const own = key === 'pommon/' + ctx.me.id || key.startsWith('pommon/' + ctx.me.id + '/');
    const shared = /^(pommon_league|pokepom_pvp|pokepom_battles)[a-z_]*\//.test(key);
    ensure(own || shared, 'Écriture interdite.');
    ensure(JSON.stringify(value ?? null).length < 400000, 'Donnée trop lourde.');
    // Données partagées : 200 Ko par entrée et 120 écritures par minute au plus
    if (shared) { ensure(JSON.stringify(value ?? null).length <= 200000, 'Donnée trop lourde.'); rateLimit(ctx.me, 'kv', 120, 60e3, 'PokePom enregistre trop vite : réessaie dans une minute.'); }
    if (value === null || value === undefined) { Object.keys(DB.kv).forEach((k) => { if (k === key || k.startsWith(key + '/')) delete DB.kv[k]; }); return true; }
    if (merge && value && typeof value === 'object') { const cur = kvTree(key) || {}; Object.keys(DB.kv).forEach((k) => { if (k.startsWith(key + '/')) delete DB.kv[k]; }); DB.kv[key] = { ...(typeof cur === 'object' ? cur : {}), ...value }; return true; }
    Object.keys(DB.kv).forEach((k) => { if (k.startsWith(key + '/')) delete DB.kv[k]; });
    DB.kv[key] = value;
    return true;
  },

  // ── Carrière ──
  carriere_today: (ctx) => {
    const d = dayKey();
    const runs = DB.carriere.filter((r) => r.day === d && r.ranked);
    const mine = runs.find((r) => r.user_id === ctx.me.id) || null;
    // mode libre : meilleur score de chacun depuis lundi
    const wk = weekStart(), best = {};
    DB.carriere.filter((r) => !r.ranked && r.day >= wk && r.score > 0).forEach((r) => { if (!best[r.user_id] || r.score > best[r.user_id].score) best[r.user_id] = r; });
    return { day: d, seed: 'carriere|' + d, played: !!mine, mine, count: runs.length, registry: ctx.me.carriere_reg || { parties: 0, fins: [], badges: [], debloques: [] }, top: runs.sort((a, b) => b.score - a.score).slice(0, 10).map((r) => ({ ...r, author: pub(userById(r.user_id)) })),
      free_cap: 1000, free_best: best[ctx.me.id]?.score || null, free_top: Object.values(best).sort((a, b) => b.score - a.score).slice(0, 10).map((r) => ({ ...r, author: pub(userById(r.user_id)) })) };
  },
  carriere_submit: (ctx, { ranked, choices, result, flags, token }) => {
    const d = dayKey();
    // parties libres : 40 par jour au plus
    ensure(ranked || DB.carriere.filter((r) => r.day === d && !r.ranked && r.user_id === ctx.me.id).length < 40, '40 parties libres par jour au plus : reviens demain.');
    const reg = ctx.me.carriere_reg || (ctx.me.carriere_reg = { parties: 0, fins: [], badges: [], debloques: [] });
    reg.parties++;
    const fin = String(result?.fin || '').slice(0, 30);
    if (fin && !reg.fins.includes(fin) && reg.fins.length < 60) reg.fins.push(fin);
    if (fin === 'direction' && !reg.debloques.includes('direction')) reg.debloques.push('direction');
    (Array.isArray(flags) ? flags : []).slice(0, 40).forEach((f) => { if (typeof f !== 'string' || reg.badges.length >= 400) return; f = f.slice(0, 40); if (!reg.badges.includes(f)) reg.badges.push(f); });
    const run = { id: uid('cr'), user_id: ctx.me.id, day: d, ranked: !!ranked, choices: Array.isArray(choices) ? choices.slice(0, 40) : [], ...pickResult(result), at: nowIso() };
    if (run.ranked) {
      ensure(!DB.carriere.some((r) => r.day === d && r.ranked && r.user_id === ctx.me.id), 'Tu as déjà joué la carrière du jour.');
      const bad = sessionCheck(ctx.me, 'carriere', token, run.score, 30);
      if (bad) return { error: bad };
      if (run.score > 200 + 150 * run.choices.length) { flag(ctx.me, 'carriere', run.score, null, 'fiche incohérente'); return { error: 'Fiche de carrière incohérente : elle n’a pas été classée.' }; }
      // dossier du jour : mêmes 4 choix de départ que la première carrière classée du jour
      const cre = (cs) => JSON.stringify(cs.filter((c) => String(c.ev).startsWith('creation:')).map((c) => ({ ev: c.ev, i: c.i })).sort((a, b) => a.ev.localeCompare(b.ev)));
      const M = meta(); if (!M.carriere_dossier || M.carriere_dossier.day !== d) M.carriere_dossier = { day: d, choices: cre(run.choices) };
      if (cre(run.choices) === '[]' || M.carriere_dossier.choices !== cre(run.choices)) { flag(ctx.me, 'carriere', run.score, null, 'dossier du jour différent'); return { error: 'Ton dossier d’embauche ne correspond pas à celui du jour : recharge la page.' }; }
      const reward = earnToday(ctx.me, 'carriere', Math.round(run.score * 2));
      if (reward) credit(ctx.me, reward, 'carriere', `Carrière du jour — ${run.fin_label || 'fiche de sortie'}`);
      run.reward = reward;
      feed('carriere', ctx.me, `a fini sa carrière du jour : ${run.fin_label || '—'} (${run.score} pts).`);
    }
    let capped = false;
    if (!run.ranked && token && !sessionCheck(ctx.me, 'carriere', token, run.score, 30) && run.score <= 200 + 150 * run.choices.length) {
      // mode libre : 1 Pomel pour 4 points, 1 000 par jour au plus
      const want = Math.floor(run.score / 4), left = Math.max(0, 1000 - ((ctx.me.earn_day?.day === dayKey() && ctx.me.earn_day.m_carr_libre) || 0));
      const give = earnToday(ctx.me, 'carriere', Math.min(want, left)); houseCap(ctx.me, 'm_carr_libre', give, 1000);
      capped = give < want;
      if (give) credit(ctx.me, give, 'carriere', `Carrière libre — ${run.fin_label || 'fiche de sortie'}`);
      run.reward = give;
    }
    DB.carriere.unshift(run); if (DB.carriere.length > 2000) DB.carriere.length = 2000;
    const runs = DB.carriere.filter((r) => r.day === d && r.ranked).sort((a, b) => b.score - a.score);
    let free_rank = null;
    if (!run.ranked) { const wk = weekStart(), best = {}; DB.carriere.filter((r) => !r.ranked && r.day >= wk).forEach((r) => { best[r.user_id] = Math.max(best[r.user_id] || 0, r.score); }); free_rank = 1 + Object.entries(best).filter(([id, sc]) => id !== ctx.me.id && sc > best[ctx.me.id]).length; }
    return { run, rank: run.ranked ? runs.findIndex((r) => r.id === run.id) + 1 : null, count: runs.length, balance: ctx.me.balance, registry: reg, capped, free_rank };
  },
  carriere_compare: (ctx) => {
    const runs = DB.carriere.filter((r) => r.day === dayKey() && r.ranked), mine = runs.find((r) => r.user_id === ctx.me.id);
    ensure(mine, 'Joue d’abord la carrière du jour.');
    const evs = new Set(mine.choices.map((c) => c.ev).filter((e) => !e.startsWith('creation:'))), out = {};
    runs.filter((r) => r !== mine).forEach((r) => r.choices.forEach((c) => { if (!evs.has(c.ev)) return; const k = c.ev + '|' + c.i; (out[k] ||= { ev: c.ev, i: c.i, who: [] }).who.push(userById(r.user_id)?.pseudo); }));
    return Object.values(out);
  },
  carriere_stats: (ctx, { day }) => {
    const runs = DB.carriere.filter((r) => r.day === (day || dayKey()) && r.ranked);
    const ev = {};
    runs.forEach((r) => r.choices.forEach((c) => { const k = c.ev; ev[k] = ev[k] || {}; ev[k][c.i] = (ev[k][c.i] || 0) + 1; }));
    const fins = {};
    runs.forEach((r) => { fins[r.fin] = (fins[r.fin] || 0) + 1; });
    return { count: runs.length, events: ev, fins, exits: runs.map((r) => ({ pseudo: userById(r.user_id)?.pseudo, fin: r.fin, fin_label: r.fin_label, years: r.years, score: r.score })) };
  },
  carriere_lb: (ctx, { period = 'week' } = {}) => {
    const wk = weekKey();
    const agg = {};
    DB.carriere.filter((r) => r.ranked && !userById(r.user_id)?.banned && (period === 'all' || weekKey(new Date(r.day + 'T12:00:00')) === wk))
      .forEach((r) => { const a = agg[r.user_id] || (agg[r.user_id] = { total: 0, best: 0, runs: 0 }); a.total += r.score; a.best = Math.max(a.best, r.score); a.runs++; });
    return Object.entries(agg).map(([id, a]) => ({ ...pub(userById(id)), ...a })).sort((a, b) => b.total - a.total).slice(0, 30);
  },

  // ── Conquête ──
  conquete_state: (ctx) => {
    assignTeam(ctx.me);
    const C = DB.conquete, d = dayKey();
    if (ctx.me.conquete.day !== d) ctx.me.conquete = { ...ctx.me.conquete, day: d, used: 0 };
    const members = Object.fromEntries(TEAM_IDS.map((t) => [t, Object.values(DB.users).filter((u) => u.team === t).length]));
    const held = Object.fromEntries(TEAM_IDS.map((t) => [t, Object.values(C.stations).filter((s) => s.team === t).length]));
    return {
      since: { day: C.snap_prev?.day || null, changes: C.snap_prev ? Object.keys(C.stations).filter((k) => (C.stations[k].team || null) !== (C.snap_prev.stations[k]?.team || null)).map((k) => ({ id: k, from: C.snap_prev.stations[k]?.team || null, to: C.stations[k].team || null })) : [] },
      stations: C.stations, points: C.points, held, members, incident: C.incident, log: C.log.slice(0, 25), my_team: ctx.me.team,
      actions_left: ACTIONS_PER_DAY - ctx.me.conquete.used, my_captures: ctx.me.conquete.captures,
      top: Object.values(DB.users).filter((u) => u.conquete.captures).sort((a, b) => b.conquete.captures - a.conquete.captures).slice(0, 8).map((u) => ({ ...pub(u), captures: u.conquete.captures })),
    };
  },
  conquete_action: (ctx, { station, kind }) => {
    const u = ctx.me, C = DB.conquete, d = dayKey();
    assignTeam(u);
    if (u.conquete.day !== d) u.conquete = { ...u.conquete, day: d, used: 0 };
    const s = C.stations[station]; ensure(s, 'Gare inconnue.');
    const st = STATIONS.find((x) => x.id === station);
    const inc = C.incident || {};
    ensure(inc.frozen !== station, 'Colis suspect : gare gelée aujourd’hui.');
    const onIncidentLine = inc.line && st.lines.includes(inc.line);
    if (kind === 'renforcer') {
      ensure(s.team === u.team, 'Tu ne peux renforcer que les gares de ton équipe.');
      ensure(!(inc.kind === 'travaux' && onIncidentLine), 'Travaux : pas de renfort sur cette ligne aujourd’hui.');
      ensure(s.strength < MAX_STRENGTH, 'Gare déjà au maximum.');
      ensure(u.conquete.used < ACTIONS_PER_DAY, 'Plus d’actions aujourd’hui.');
      u.conquete.used++; u.conquete.reinforce = (u.conquete.reinforce || 0) + 1;
      s.strength++;
      C.log.unshift({ at: nowIso(), team: u.team, user: u.pseudo, text: `renforce ${st.name} (${s.strength}/${MAX_STRENGTH})` });
      return H.conquete_state(ctx);
    }
    ensure(kind === 'racheter', 'Action inconnue.');
    ensure(s.team !== u.team, 'Cette gare est déjà à ton équipe.');
    const adj = adjacency[station].some((a) => C.stations[a.to].team === u.team);
    ensure(adj, 'Il faut tenir une gare voisine sur la ligne.');
    const cost = inc.kind === 'greve' && onIncidentLine ? 2 : 1;
    ensure(u.conquete.used + cost <= ACTIONS_PER_DAY, cost > 1 ? 'Grève : il te faut 2 actions pour cette gare.' : 'Plus d’actions aujourd’hui.');
    u.conquete.used += cost;
    if (inc.kind === 'signal' && onIncidentLine && Math.random() < 0.5) {
      C.log.unshift({ at: nowIso(), team: u.team, user: u.pseudo, text: `tente ${st.name}… panne de signalisation, échec` });
      return { ...H.conquete_state(ctx), failed: true };
    }
    s.strength--;
    if (s.strength <= 0) {
      const prev = s.team;
      s.team = u.team; s.strength = 1; u.conquete.captures++;
      C.log.unshift({ at: nowIso(), team: u.team, user: u.pseudo, text: `rachète ${st.name}${prev ? ` aux ${TEAMS[prev].name.replace('Les ', '')}` : ''}` });
      if (st.hub || st.terminus) feed('conquete', u, `a pris ${st.name} pour ${TEAMS[u.team].name}.`);
      return { ...H.conquete_state(ctx), captured: true };
    }
    C.log.unshift({ at: nowIso(), team: u.team, user: u.pseudo, text: `fragilise ${st.name} (${s.strength})` });
    return H.conquete_state(ctx);
  },

  // ── Wrapped ──
  wrapped: (ctx, { season = 's4' } = {}) => {
    if (season === 's3') {
      ensure(ctx.me.s3, 'Relie d’abord ton compte de la saison 3.');
      return { season: 's3', ...ctx.me.s3.wrapped, pseudo: ctx.me.s3.pseudo };
    }
    const u = ctx.me, tx = DB.tx.filter((t) => t.user_id === u.id);
    const byType = {};
    tx.filter((t) => t.amount > 0).forEach((t) => (byType[t.type] = (byType[t.type] || 0) + t.amount));
    const fav = Object.entries(byType).sort((a, b) => b[1] - a[1])[0];
    const ranked = Object.values(DB.users).sort((a, b) => b.total_earned - a.total_earned);
    return {
      season: 's4', pseudo: u.pseudo, earned: u.total_earned, spent: u.total_spent, balance: u.balance, rank: ranked.findIndex((x) => x.id === u.id) + 1, players: ranked.length,
      spins: u.stats.spins, games: u.stats.games, best: Object.fromEntries(Object.entries(u.scores).map(([g, s]) => [g, s.best])), fav_source: fav ? fav[0] : null,
      bp: u.bp.palier, streak: streakDays(u), titles: u.owned.filter((i) => i.startsWith('c_') || SHOP_BY_ID[i]?.type === 'title').length,
      captures: u.conquete.captures, team: u.team, carriere: DB.carriere.filter((r) => r.user_id === u.id && r.ranked).length,
      top_fin: (() => { const f = {}; DB.carriere.filter((r) => r.user_id === u.id).forEach((r) => (f[r.fin_label] = (f[r.fin_label] || 0) + 1)); return Object.entries(f).sort((a, b) => b[1] - a[1])[0]?.[0] || null; })(),
    };
  },
};

// ── Arbre clé/valeur (compat PokePom) ──────────
// Raid de la semaine : les collègues fictifs tapent aussi un peu, pour que la barre bouge
function raidRow() {
  DB.raids = DB.raids || {};
  const wk = weekKey();
  if (!DB.raids[wk]) {
    const bosses = ['nihilium', 'astraflore', 'hivernel', 'rouilleron'];
    let h = 0; for (const ch of 'raid|' + wk) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    DB.raids[wk] = { week: wk, boss: bosses[h % 4], max_hp: 40000, hp: 40000, beaten_at: null, hits: [] };
    const bots = Object.values(DB.users).filter((u) => u.bot).slice(0, 6);
    bots.forEach((b, i) => { const d = 1800 + i * 700; DB.raids[wk].hits.push({ user_id: b.id, day: dayKey(), tries: 2, dmg: d, claimed: false }); DB.raids[wk].hp -= d; });
  }
  return DB.raids[wk];
}
function raidView(me) {
  const r = raidRow(), day = dayKey(), mine = r.hits.filter((x) => x.user_id === me.id);
  const by = {}; r.hits.forEach((x) => { by[x.user_id] = (by[x.user_id] || 0) + x.dmg; });
  return {
    week: r.week, boss: r.boss, max_hp: r.max_hp, hp: r.hp, beaten: !!r.beaten_at,
    tries_today: mine.find((x) => x.day === day)?.tries || 0, tries_max: 3, my_dmg: mine.reduce((s, x) => s + x.dmg, 0),
    claimable: !!r.beaten_at && mine.some((x) => x.dmg > 0) && !mine.some((x) => x.claimed),
    players: Object.keys(by).length,
    top: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, dmg]) => ({ player: pub(userById(id)), dmg })),
  };
}
function duelTick() {
  (DB.duels || []).forEach((d) => {
    if (d.status !== 'open') return;
    if (Date.now() - Date.parse(d.created_at) > 864e5) { d.status = 'expired'; if (d.stake) credit(userById(d.from_id), d.stake, 'duel', 'Défi expiré — mise rendue'); return; }
    if (d.botAt && Date.now() > d.botAt) {
      d.botAt = null;
      if (Math.random() < 0.5) { const t = userById(d.to_id); d.status = 'won'; d.best = Math.min(GAMES[d.game].max || Infinity, d.target + 1 + Math.floor(d.target * (GAMES[d.game].timeBase ? 0.02 : 0.1))); d.done_at = nowIso(); notify(d.from_id, 'defi', `${t.pseudo} a relevé ton défi : ${d.best.toLocaleString('fr-FR')} contre ${d.target.toLocaleString('fr-FR')}.`, '#/accueil'); feed('defi', t, `a relevé le défi de ${userById(d.from_id).pseudo} à ${GAMES[d.game].name} (${d.best.toLocaleString('fr-FR')}).`); }
    }
  });
}
function duelCheck(u, game, score) {
  duelTick();
  (DB.duels || []).filter((d) => d.to_id === u.id && d.game === game && d.status === 'open' && score > d.target).forEach((d) => {
    d.status = 'won'; d.best = score; d.done_at = nowIso();
    // la mise revient au gagnant ; la prime de la maison (150 + la mise) est plafonnée à 3 000 par jour
    credit(u, d.stake + houseCap(u, 'm_defi', 150 + d.stake, 3000), 'duel', 'Défi relevé');
    notify(d.from_id, 'defi', `${u.pseudo} a relevé ton défi : ${score.toLocaleString('fr-FR')} contre ${d.target.toLocaleString('fr-FR')}.`, '#/accueil');
    feed('defi', u, `a relevé le défi de ${userById(d.from_id).pseudo} à ${GAMES[game].name} (${score.toLocaleString('fr-FR')}).`);
  });
}
function s3Owner(key) { return Object.values(DB.users).find((x) => x.s3?.pseudo?.toLowerCase() === key) || null; }
function s3Apply(u, pseudo, a) {
  u.s3 = { pseudo, wrapped: a.wrapped, linked_at: nowIso() };
  ['v_s3', 'v_badge', ...s3TitlesFor(a.wrapped.rank)].forEach((id) => { if (!u.owned.includes(id)) u.owned.push(id); });
  if (a.wrapped.avatar && !(u.avatar?.shapes?.length)) u.avatar = JSON.parse(JSON.stringify(a.wrapped.avatar));
  credit(u, S3_LINK_REWARD, 'veteran', 'Retour d’un vétéran de la saison 3');
  feed('veteran', u, 'a relié son compte de la saison 3. Un vétéran est de retour.');
}
function adminOnly(me) { ensure(me.is_admin, 'Réservé aux admins.'); }
// Vrai si t est un admin dont le compte est plus ancien que celui de me (protège le premier admin)
function senior(t, me) { return !!t.is_admin && (t.created_at < me.created_at || (t.created_at === me.created_at && t.id < me.id)); }
// Anti-flood : au plus max actions « key » sur winMs millisecondes
function rateLimit(u, key, max, winMs, msg) {
  DB.rl = DB.rl || {}; const k = u.id + ':' + key, now = Date.now();
  const list = (DB.rl[k] || []).filter((t) => now - t < winMs);
  ensure(list.length < max, msg);
  list.push(now); DB.rl[k] = list;
}
// Virements entre joueurs : 10 000 envoyés et 20 000 reçus par jour au plus
function p2p(from, to, amount) {
  const d = dayKey();
  [from, to].forEach((x) => { if (!x.earn_day || x.earn_day.day !== d) x.earn_day = { day: d }; });
  const o = from.earn_day.p2p_out || 0, i = to.earn_day.p2p_in || 0;
  ensure(o + amount <= 10000, `Virements limités à 10 000 Pomels envoyés par jour : il te reste ${Math.max(0, 10000 - o).toLocaleString('fr-FR')} Pomels à envoyer aujourd’hui.`);
  ensure(i + amount <= 20000, `Ce joueur ne peut plus recevoir que ${Math.max(0, 20000 - i).toLocaleString('fr-FR')} Pomels aujourd’hui (20 000 par jour au plus).`);
  from.earn_day.p2p_out = o + amount; to.earn_day.p2p_in = i + amount;
}
function adminLog(me, target, action, detail = null) { DB.adminLog = DB.adminLog || []; DB.adminLog.unshift({ action, detail, at: nowIso(), admin_id: me.id, target_id: target?.id || null }); DB.adminLog.length = Math.min(DB.adminLog.length, 300); }
function flag(u, game, score, secs, reason, status = null) { DB.flags = DB.flags || []; DB.flags.unshift({ id: (DB.flags[0]?.id || 0) + 1, user_id: u.id, game, score, secs, reason, details: TRACE, status, at: nowIso() }); DB.flags.length = Math.min(DB.flags.length, 300); }
const SCORE_RATE = { snake: 2.5, rer: 5, flappy: 1.2, tetris: 1.2, g2048: 260, drive: 300, drivedefi: 300, drivedrift: 2000, drivechase: 250, drivecourse: 300, drivepomelo: 300 };
// « On t'a dépassé » : top 5 de la semaine, une fois par jeu et par jour (comme _passed en SQL)
function passed(u, game, old, score) {
  if (score <= old) return;
  const wk = weekKey(), link = '#/' + (GAME_ROUTE[game] || game);
  const val = (x) => (x.id === u.id ? old : x.scores[game]?.week === wk ? x.scores[game].week_best : 0);
  Object.values(DB.users).filter((x) => !x.banned && val(x) > 0).sort((a, b) => val(b) - val(a)).slice(0, 5).filter((x) => x.id !== u.id && val(x) >= old && val(x) < score).forEach((x) => {
    if (!(DB.inbox || []).some((i) => i.user_id === x.id && i.kind === 'depasse' && i.link === link && dayKey(new Date(i.at)) === dayKey())) notify(x.id, 'depasse', `${u.pseudo} t’a dépassé à ${GAMES[game].name} : ${scoreLabel(game, score)}. À toi de répondre.`, link);
  });
}
// Applique un score accepté (ou validé par un admin) : records, classements, défis, tournois, Pomels
function scoreApply(u, game, score) {
  const g = GAMES[game];
    const wk = weekKey(), dk = dayKey();
    const s = u.scores[game] || (u.scores[game] = { best: 0, week: wk, week_best: 0 });
    if (s.week !== wk) { s.week = wk; s.week_best = 0; }
    if (s.day !== dk) { s.day = dk; s.day_best = 0; }
    const record = score > s.best;
    const wb = s.week_best;
    s.best = Math.max(s.best, score); s.week_best = Math.max(s.week_best, score); s.day_best = Math.max(s.day_best, score);
    u.stats.games++;
    u.last_game = { game, score, at: nowIso() };
    duelCheck(u, game, score);
    passed(u, game, wb, score);
    (DB.events || []).filter((e) => e.kind === 'tournoi' && e.game === game && Date.now() >= Date.parse(e.starts_at) && Date.now() <= Date.parse(e.ends_at)).forEach((e) => { e.scores = e.scores || {}; e.scores[u.id] = Math.max(e.scores[u.id] || 0, score); });
    const full = Math.floor(gameReward(game, score) / (featNow() < Date.parse(meta().launch_at) ? 2 : 1)); // avant l'ouverture : gains / 2
    const reward = earnToday(u, game, full);
    if (reward > 0) credit(u, reward, game, `${g.name} — ${scoreLabel(game, score)}`);
    const bp = featureOpen('battlepass') ? bpCheck(u, game, score) : null;
    if (record && score > 0) {
      const top = Math.max(0, ...Object.values(DB.users).filter((x) => x.id !== u.id).map((x) => x.scores[game]?.best || 0));
      if (score > top) feed('record', u, `a battu le record de ${g.name} : ${scoreLabel(game, score)}.`);
    }
    return { reward, capped: reward < full, best: s.best, week_best: s.week_best, record, bp, balance: u.balance };
}
// Au-delà de ce score, la partie est gelée jusqu'à validation par un admin
const suspectLimit = (game) => (game === 'snake' ? 150 : game === 'rer' ? 1500 : game === 'drivedrift' ? 130000 : game === 'drivechase' ? 30000 : game === 'drivecourse' || game === 'drivepomelo' ? 13000 : (SCORE_RATE[game] || 5) * 1200 + 400);
// graine d'une partie (place des fruits du Serpent), tirée du jeton
const seedOf = (tok) => { let h = 7; for (const ch of String(tok)) h = (h * 31 + ch.charCodeAt(0)) % 2147483629; return (h % 2147483646) + 1; };
let TRACE = null; // trace de la partie en cours d'envoi (voir score_submit)
function sessionCheck(u, game, token, score, min = 0) {
  const t = (DB.sessions || []).find((x) => x.id === token && x.user_id === u.id);
  if (!t || t.game !== game) { flag(u, game, score, null, 'partie inconnue'); return 'Partie inconnue : relance le jeu.'; }
  if (t.used) { flag(u, game, score, null, 'partie déjà envoyée'); return 'Ce score a déjà été envoyé.'; }
  t.used = true;
  const secs = Math.max(0, Math.round((Date.now() - Date.parse(t.started_at)) / 1000));
  // Snake : grille 20 × 20, 400 fruits au plus
  if (game === 'snake' && score > 400) { flag(u, game, score, secs, 'au-delà du maximum'); return 'Score refusé : impossible sur cette grille.'; }
  // Une partie compte au plus 2 heures
  if (secs < min || (game !== 'carriere' && score > (SCORE_RATE[game] || 5) * Math.min(secs, 7200) + (game === 'g2048' ? 400 : 4))) { flag(u, game, score, secs, 'trop rapide'); return 'Score refusé : il ne colle pas à la durée de la partie.'; }
  return null;
}
function notify(userId, kind, text, link = null) {
  DB.inbox = DB.inbox || [];
  DB.inbox.unshift({ id: (DB.inbox[0]?.id || 0) + 1, user_id: userId, kind, text: String(text).slice(0, 200), link, at: new Date().toISOString(), read: false });
  DB.inbox = DB.inbox.slice(0, 400);
}
function ppTake(uid, iuid) {
  const key = 'pommon/' + uid, blob = DB.kv[key];
  ensure(blob && Array.isArray(blob.collection), 'Sauvegarde PokePom introuvable.');
  const inst = blob.collection.find((i) => i.uid === iuid);
  ensure(inst, 'Ce PokePom n’est plus dans ta collection.');
  ensure(blob.collection.length >= 2, 'Garde au moins un PokePom.');
  ensure(!(blob.team || []).includes(iuid), 'Retire-le d’abord de ton équipe.');
  ensure(inst.pokepomId !== 'pomelor', 'Pomélor ne s’échange pas.');
  blob.collection = blob.collection.filter((i) => i.uid !== iuid);
  const { inPension, ...clean } = inst;
  return clean;
}
// Les collègues fictifs de la démo répondent aux échanges au bout de quelques secondes
function botTrades() {
  const now = Date.now();
  (DB.trades || []).forEach((t) => {
    const to = userById(t.to_id);
    if (t.status !== 'open' || !to?.bot || now - Date.parse(t.created_at) < 4000) return;
    if (Math.random() < 0.85) { t.status = 'done'; t.back = { spec: true, level: t.give.level || 5 }; notify(t.from_id, 'pokepom', `${to.pseudo} a accepté ton échange de PokePom.`, '#/pokepom'); } else { t.status = 'declined'; notify(t.from_id, 'pokepom', `${to.pseudo} a refusé ton échange.`, '#/pokepom'); }
    t.done_at = new Date().toISOString();
  });
}
function kvTree(path) {
  if (DB.kv[path] !== undefined) {
    const v = DB.kv[path];
    const kids = Object.keys(DB.kv).filter((k) => k.startsWith(path + '/'));
    if (!kids.length || typeof v !== 'object' || v === null) return v;
  }
  const out = DB.kv[path] && typeof DB.kv[path] === 'object' ? JSON.parse(JSON.stringify(DB.kv[path])) : {};
  let found = DB.kv[path] !== undefined;
  for (const k of Object.keys(DB.kv)) {
    if (!k.startsWith(path + '/')) continue;
    found = true;
    const parts = k.slice(path.length + 1).split('/');
    let o = out;
    parts.forEach((p, i) => { if (i === parts.length - 1) o[p] = DB.kv[k]; else o = o[p] = (o[p] && typeof o[p] === 'object') ? o[p] : {}; });
  }
  return found ? out : null;
}

// ── Helpers de vues ────────────────────────────
function betView(b, me) {
  const t1 = b.entries.filter((e) => e.choice === 1).reduce((a, e) => a + e.amount, 0);
  const t2 = b.entries.filter((e) => e.choice === 2).reduce((a, e) => a + e.amount, 0);
  const mine = b.entries.find((e) => e.user_id === me.id) || null;
  const expires = new Date(b.created_at).getTime() + 3 * 86400000;
  return { ...b, entries: undefined, count: b.entries.length, total1: t1, total2: t2, mine, creator: pub(userById(b.creator_id)), expires_at: new Date(expires).toISOString() };
}
const TREE_STEPS = [{ n: 10, gain: 150 }, { n: 25, gain: 250 }, { n: 50, gain: 400 }, { n: 80, gain: 600 }];
function orchardPay(me) {
  const T = DB.orchard.trees.filter((t) => t.week === DB.week), P = ((DB.orchard.paid ||= {})[DB.week] ||= {});
  for (const s of TREE_STEPS.filter((x) => x.n <= T.length)) for (const id of new Set(T.map((t) => t.user_id))) {
    const l = (P[id] ||= []); if (l.includes(s.n) || !userById(id)) continue;
    l.push(s.n); credit(userById(id), s.gain, 'jardin', `Grand arbre — étape ${s.n} arbres`);
    if (id !== me.id) notify(id, 'prime', `Le grand arbre a grandi (${s.n} arbres plantés) : +${s.gain} Pomels.`, '#/verger');
  }
}
// Écuries : par mode, les 3 meilleurs résultats de chaque pilote et les 3 meilleurs pilotes (comme _ecurie_table en SQL)
const ecurieTable = (wk) => tableOf((DB.ecurie_runs || []).filter((r) => r.week === wk && userById(r.user_id) && !userById(r.user_id).banned));
const ecurieRank = (wk) => rankOf(ecurieTable(wk));
function ecurieSettle(wk) {
  const w = ecurieRank(wk).find((x) => x.pilots >= 2 && x.pts > 0), g = w && DB.groups.find((x) => x.id === w.id);
  if (g) {
    (DB.ecurie_champions ||= []).push({ week: wk, group_id: g.id, name: g.name, pts: w.pts, livery: g.livery || null, now: weekKey(), pilots: Object.values(DB.users).filter((u) => u.group_id === g.id && !u.banned).map((u) => u.id) });
    g.cagnotte += 10000;
    Object.values(DB.users).filter((u) => u.group_id === g.id && !u.banned).forEach((u) => notify(u.id, 'prime', `Ton écurie ${g.name} est championne de la semaine : +10 000 Pomels dans la cagnotte du groupe, et la voiture de championne dans ton garage jusqu’à lundi.`, '#/pomel-drive-ecuries'));
    feed('group', null, `L’écurie ${g.name} gagne la guerre des écuries de la semaine.`);
  }
  DB.ecurie_runs = (DB.ecurie_runs || []).filter((r) => r.week === weekKey() || r.week === wk);
}
function groupPts(m) {
  const wk = weekKey(); let score = 0;
  for (const game of Object.keys(GAMES)) {
    const ranked = Object.values(DB.users).filter((u) => u.scores[game]?.week === wk && u.scores[game].week_best > 0).sort((a, b) => b.scores[game].week_best - a.scores[game].week_best);
    const r = ranked.findIndex((x) => x.id === m.id); if (r >= 0) score += [10, 7, 5][r] || 2;
  }
  return score + 3 * DB.pfc.filter((c) => c.status === 'resolved' && c.winner_id === m.id && weekKey(new Date(c.resolved_at)) === wk).length;
}
function groupGoalCheck(gid) {
  if (!gid || !featureOpen('groupes')) return;
  const wk = weekKey(), M = Object.values(DB.users).filter((u) => u.group_id === gid), paid = ((DB.groupGoals ||= {})[wk] ||= []);
  if (M.length < 2 || M.reduce((a, m) => a + groupPts(m), 0) < 20 + 20 * M.length) return;
  M.filter((m) => groupPts(m) > 0 && !paid.includes(m.id)).forEach((m) => { paid.push(m.id); credit(m, 750, 'group', 'Objectif de groupe de la semaine'); notify(m.id, 'prime', 'Objectif de groupe atteint : +750 Pomels pour chacun de vous.', '#/groupes'); });
}
function groupView(g) {
  const members = Object.values(DB.users).filter((u) => u.group_id === g.id).map((m) => ({ ...pub(m), week_pts: groupPts(m) }));
  return { ...g, members, week_score: members.reduce((a, m) => a + m.week_pts, 0), goal: members.length >= 2 ? 20 + 20 * members.length : null, goal_gain: 750 };
}
function pfcView(c, me) {
  return { ...c, from: pub(userById(c.from_id)), to: pub(userById(c.to_id)), from_hand: c.status === 'pending' && c.from_id !== me.id ? null : c.from_hand };
}
// Une seule partie par jour : celle qu'on lance compte le jour de l'envoi, celle qu'on accepte le jour de la réponse
function pfcUsed(u) {
  const d = dayKey();
  return DB.pfc.some((c) => c.status !== 'cancelled' && ((c.from_id === u.id && dayKey(new Date(c.created_at)) === d) || (c.to_id === u.id && c.status === 'resolved' && dayKey(new Date(c.resolved_at)) === d)));
}
function resolvePfc(c, hand) {
  c.to_hand = hand; c.status = 'resolved'; c.resolved_at = nowIso();
  const a = userById(c.from_id), b = userById(c.to_id), d = dayKey();
  if (c.from_hand === hand) c.result = 'draw'; else c.result = PFC_WINS[c.from_hand] === hand ? 'from' : 'to';
  c.winner_id = c.result === 'from' ? a.id : c.result === 'to' ? b.id : null;
  for (const u of [a, b]) {
    u.pfc_last = d;
    const amt = c.result === 'draw' ? 200 : c.winner_id === u.id ? PFC_REWARD : 100;
    credit(u, amt, 'pfc', `Pierre-Feuille-Ciseaux contre ${u === a ? b.pseudo : a.pseudo}`);
  }
  if (c.result !== 'draw') feed('pfc', userById(c.winner_id), `a gagné un duel de Pierre-Feuille-Ciseaux contre ${(c.winner_id === a.id ? b : a).pseudo}.`);
}
function botAnswerPfc(id) {
  const c = DB.pfc.find((x) => x.id === id);
  if (c && c.status === 'pending') resolvePfc(c, ['pierre', 'feuille', 'ciseaux'][Math.floor(Math.random() * 3)]);
}
const UPGRADES = {
  autoClicker: { cost: 200 }, autoSpeed: { cost: 1000, req: 'autoClicker' }, superSpeed: { cost: 10000, req: 'autoSpeed' }, ultraSpeed: { cost: 100000, req: 'superSpeed' },
  stockExt: { cost: 2000, req: 'autoClicker' }, stockExt2: { cost: 5000, req: 'stockExt' }, stockExt3: { cost: 100000, req: 'stockExt2' }, secondFruit: { cost: 10000, req: 'autoClicker' },
};
function stockMax(j) { const u = j.upgrades; let m = u.autoClicker ? 1000 : 0; if (u.stockExt) m = 2000; if (u.stockExt2) m = 5000; if (u.stockExt3) m = 10000; if (u.secondFruit) m += 1000; return m; }
function autoRate(j) { const u = j.upgrades; if (!u.autoClicker) return 0; return (u.secondFruit ? 2 : 1) * (u.ultraSpeed ? 5 : u.superSpeed ? 2 : 1); }
function autoInterval(j) { const u = j.upgrades; return u.autoSpeed || u.superSpeed || u.ultraSpeed ? 1000 : 2000; }
function jardinView(u) {
  const j = u.jardin;
  const dt = (Date.now() - (j.last_sync || Date.now())) / 1000;
  const stock = Math.min(stockMax(j), (j.stock || 0) + autoRate(j) * dt / (autoInterval(j) / 1000));
  return { seeds: Math.floor(j.seeds), stock: Math.floor(stock), stock_max: stockMax(j), rate: autoRate(j), interval: autoInterval(j), upgrades: j.upgrades, costs: Object.fromEntries(Object.entries(UPGRADES).map(([k, v]) => [k, v.cost])) };
}
function pickResult(r = {}) {
  return {
    score: clampInt(r.score, 0, 5000), fin: String(r.fin || 'carriere').slice(0, 30), fin_label: String(r.fin_label || '').slice(0, 40),
    note: clampInt(r.note, 0, 100), years: clampInt(r.years, 0, 40), service: String(r.service || '').slice(0, 30), salary: clampInt(r.salary, 0, 500), poste: String(r.poste || '').slice(0, 60),
  };
}

// ── Données de départ (démo) ───────────────────
const BOT_PROVERBES = [
  'Le RER C arrive toujours. Juste pas aujourd’hui.',
  'Un BAT signé vaut mieux que deux maquettes promises.',
  'Qui presse trop le pomelo n’a plus que l’écorce.',
  'La coquille que tu ne vois pas, le client la verra.',
  'Pas de réunion en Latte sans café dans la main.',
];
function seed() {
  const db = { v: 2, users: {}, tx: [], feed: [], chat: [], proverbes: {}, bets: [], quetes: [], missions: [], hotel: [], marche: [], groups: [], pfc: [], kv: {},
    carriere: [], orchard: { trees: [] }, conquete: { day: null, stations: {}, points: {}, incident: null, log: [] }, week: weekKey(),
    meta: { launch_at: nowIso(), forced: {}, announced: [], shift_days: 0, bonus: 0 } };
  DB = db;
  const names = ['Zeste_92', 'Ristretto', 'Moka_', 'Allongé', 'Noisette', 'Macchiato', 'Bergamote', 'Kumquat', 'Yuzu', 'Cédrat', 'Combava', 'Pépin'];
  const r = seeded('pomel-demo');
  const bots = names.map((n, i) => {
    const u = newUser(n, null); u.bot = true;
    u.created_at = new Date(Date.now() - (20 - i) * 86400000).toISOString();
    u.balance = Math.floor(2000 + r() * 60000); u.total_earned = u.balance + Math.floor(r() * 30000);
    u.avatar = { bg: ['#FF7C86', '#F5CF4A', '#86D19A', '#9DB6FF', '#F6EBD3'][i % 5], shapes: [] };
    u.bp.palier = Math.floor(r() * 30);
    u.streak = { days: 1 + Math.floor(r() * 4), last: dayKey(new Date(Date.now() - 86400000)) };
    const titles = SHOP.filter((x) => x.type === 'title' && !x.hidden);
    const t = titles[Math.floor(r() * titles.length)]; u.owned.push(t.id); u.equip.title = t.id;
    if (i % 3 === 0) { const n2 = ['n_zest', 'n_flesh', 'n_leaf', 'n_peel'][i % 4]; u.owned.push(n2); u.equip.name = n2; }
    if (i % 4 === 1) { u.owned.push('b_segments'); u.equip.banner = 'b_segments'; }
    for (const g of Object.keys(GAMES)) if (r() > 0.3) { const best = GAMES[g].timeBase ? Math.floor(4000 + r() * 2600) : Math.floor(({ snake: 40, rer: 300, flappy: 25, tetris: 30, g2048: 9000, drivedrift: 24000, drivechase: 9000, drivecourse: 6000, drivepomelo: 5500 })[g] * (0.2 + r())); u.scores[g] = { best, week: db.week, week_best: Math.floor(best * (0.4 + r() * 0.6)) }; }
    u.team = TEAM_IDS[i % 4];
    u.conquete.captures = Math.floor(r() * 6);
    db.users[u.id] = u;
    return u;
  });
  // Groupes
  const g1 = { id: uid('g'), name: 'Les Malicieux', owner_id: bots[1].id, cagnotte: 4200, owned: ['gb_segments', 'gi_flame'], equip: { banner: 'gb_segments', badge: 'gi_flame', name: null }, created_at: nowIso() };
  const g2 = { id: uid('g'), name: 'Brigade du Chaos', owner_id: bots[4].id, cagnotte: 1800, owned: ['gi_sword'], equip: { banner: null, badge: 'gi_sword', name: null }, created_at: nowIso() };
  db.groups.push(g1, g2);
  [1, 2, 3].forEach((i) => (bots[i].group_id = g1.id)); [4, 5, 6, 7].forEach((i) => (bots[i].group_id = g2.id));
  // Conquête
  for (const s of STATIONS) db.conquete.stations[s.id] = { team: null, strength: s.hub ? 3 : 1 };
  for (const [t, def] of Object.entries(TEAMS)) def.home.forEach((id) => (db.conquete.stations[id] = { team: t, strength: 3 }));
  ['ISY', 'MVF'].forEach((id) => (db.conquete.stations[id] = { team: 'zestes', strength: 2 }));
  ['LDF', 'PUT'].forEach((id) => (db.conquete.stations[id] = { team: 'pulpes', strength: 2 }));
  ['TRP'].forEach((id) => (db.conquete.stations[id] = { team: 'pepins', strength: 2 }));
  ['BIE', 'PJL'].forEach((id) => (db.conquete.stations[id] = { team: 'ecorces', strength: 2 }));
  db.conquete.points = { zestes: 42, pulpes: 39, pepins: 31, ecorces: 36 };
  conqueteRoll(dayKey());
  db.conquete.log = [
    { at: ago(40), team: 'pulpes', user: bots[1].pseudo, text: 'rachète Puteaux' },
    { at: ago(90), team: 'zestes', user: bots[0].pseudo, text: 'renforce Invalides (4/5)' },
    { at: ago(130), team: 'ecorces', user: bots[3].pseudo, text: 'rachète Petit-Jouy-les-Loges' },
  ];
  // Paris, missions, quêtes, hôtel, marché
  db.bets.push({ id: uid('b'), creator_id: bots[2].id, question: 'Le RER C sera-t-il à l’heure vendredi matin ?', opt1: 'Oui', opt2: 'Évidemment non', odds1: 2.8, odds2: 1.25,
    entries: [{ user_id: bots[3].id, choice: 2, amount: 500 }, { user_id: bots[5].id, choice: 2, amount: 1200 }, { user_id: bots[7].id, choice: 1, amount: 300 }], status: 'open', winner: null, created_at: ago(300) });
  db.bets.push({ id: uid('b'), creator_id: bots[6].id, question: 'Qui finit la carrière du jour en Direction ?', opt1: 'Quelqu’un', opt2: 'Personne', odds1: 2.2, odds2: 1.5, entries: [{ user_id: bots[8].id, choice: 2, amount: 800 }], status: 'open', winner: null, created_at: ago(900) });
  db.missions.push({ id: uid('mi'), creator_id: bots[0].id, text: 'Ramener des viennoiseries pour l’étage avant 10h', reward: 2500, status: 'open', taker_id: null, taken_at: null, banned: [], created_at: ago(120) });
  db.missions.push({ id: uid('mi'), creator_id: bots[9].id, text: 'Trouver une coquille dans le rapport annuel en relecture', reward: 1500, status: 'taken', taker_id: bots[10].id, taken_at: ago(60), banned: [], created_at: ago(400) });
  db.hotel.push({ id: uid('h'), creator_id: bots[3].id, name: 'Maître de la Cappuccino', price: 4000, buyers: [bots[4].id], created_at: ago(200) });
  db.hotel.push({ id: uid('h'), creator_id: bots[8].id, name: 'Survivant du RER C', price: 2500, buyers: [], created_at: ago(500) });
  db.marche.push({ id: uid('mn'), seller_id: bots[5].id, item_id: bots[5].equip.title, name: SHOP_BY_ID[bots[5].equip.title].name, price: 18000, status: 'active', requester_id: null, created_at: ago(700), updated_at: ago(700) });
  // Chat
  const lines = [
    [0, 'Quelqu’un a vu passer un RER C ce matin ?'], [2, 'Trafic interrompu entre Invalides et Versailles, classique'], [5, 'Je suis en Expresso à 10h, quelqu’un a la clé ?'],
    [1, 'Les Malicieux recrutent, on vise le top groupe cette semaine'], [7, 'J’ai fait 38 au Serpent, battez-moi'], [3, 'Le Verger est ouvert, plantez vos arbres'],
    [9, 'Carrière du jour : licencié pour retards à l’exercice 6. Le RER C a eu le dernier mot'], [4, 'Pareil, burnout à 31 ans en Production'],
  ];
  lines.forEach(([i, t], k) => db.chat.push({ id: uid('m'), channel: 'general', user_id: bots[i].id, text: t, reply_to: null, drawing: null, reactions: k % 3 === 0 ? { '😂': [bots[(i + 1) % 12].id] } : {}, at: ago(240 - k * 25) }));
  db.chat.push({ id: uid('m'), channel: 'jeux', user_id: bots[6].id, text: 'Astuce Tetris : gardez la colonne de droite pour les barres', reply_to: null, drawing: null, reactions: {}, at: ago(100) });
  // Fil
  const f = [
    [0, 'roulette', 'a gagné 5 000 Pomels à la roulette.', 15], [6, 'conquete', 'a pris La Défense pour Les Pulpes.', 38], [9, 'carriere', 'a fini sa carrière du jour : Licencié pour retards (212 pts).', 52],
    [3, 'hotel', 'met en vente le titre « Maître de la Cappuccino ».', 200], [7, 'record', 'a battu le record de Serpent : 38 fruits.', 260], [2, 'bet', 'a lancé un pari : « Le RER C sera-t-il à l’heure vendredi matin ? »', 300],
  ];
  f.forEach(([i, kind, text, m]) => db.feed.push({ id: uid('f'), kind, actor_id: bots[i].id, actor: bots[i].pseudo, text, at: ago(m) }));
  // Verger
  for (let i = 0; i < 9; i++) db.orchard.trees.push({ id: uid('tr'), user_id: bots[i % 6].id, x: r(), y: r(), seed: Math.floor(r() * 1e6), week: db.week, at: ago(i * 50) });
  // Carrière (parties classées du jour, sans détail des choix)
  const fins = [['licencie', 'Licenciement'], ['absences', 'Licencié pour retards'], ['burnout', 'Arrêt maladie'], ['carriere', 'Fin de carrière'], ['demission', 'Démission']];
  for (let i = 0; i < 6; i++) { const fi = fins[i % fins.length]; db.carriere.push({ id: uid('cr'), user_id: bots[i + 2].id, day: dayKey(), ranked: true, choices: [], score: 120 + Math.floor(r() * 260), fin: fi[0], fin_label: fi[1], note: 30 + Math.floor(r() * 40), years: 3 + Math.floor(r() * 12), service: 'production', salary: 26, poste: '', at: ago(30 + i * 20) }); }
  // Archive S3 (démo)
  db.s3 = {
    'ancien_pomel': { pw: 'demo', wrapped: {
      earned: 412000, spent: 298500, spins: 141, rank: 3, players: 27, fav: 'tetris',
      best: { snake: 44, tetris: 31, g2048: 15200, flappy: 12, dino: 52 }, best_rank: { snake: 6, tetris: 1, g2048: 4, flappy: 9, dino: 3 },
      titles: 23, custom_titles: ['Pas de pause café', 'Roi du calage'], streak_max: 23, bp: 41, verger: 18400,
      quetes: { created: 3, done: 2 }, ventes: 4,
      pokepom: { collection: 18, captures: 21, wins: 310, badges: 6, elo: 1184, pvp_n: 14, pvp_w: 9, rival: { name: 'Kiwi_Nerveux', n: 6, w: 4 } },
      avatar: { bg: '#1A1510', shapes: [
        { t: 'circle', x: 50, y: 52, w: 58, h: 58, r: 0, c: '#E8B84A', o: 0.95 },
        { t: 'diamond', x: 36, y: 44, w: 14, h: 22, r: 0, c: '#1A1510', o: 1 },
        { t: 'diamond', x: 64, y: 44, w: 14, h: 22, r: 0, c: '#1A1510', o: 1 },
        { t: 'rect', x: 50, y: 68, w: 26, h: 6, r: -4, c: '#c03c2c', o: 0.9 },
        { t: 'star', x: 78, y: 20, w: 22, h: 22, r: 12, c: '#ff88aa', o: 0.85 },
        { t: 'tri', x: 22, y: 82, w: 24, h: 20, r: 200, c: '#5b8def', o: 0.8 },
      ] },
    } },
  };
  return db;
}
function ago(min) { return new Date(Date.now() - min * 60000).toISOString(); }

// ── Point d'entrée ─────────────────────────────
export const demoServer = {
  async signUp({ pseudo, password }) {
    load();
    pseudo = String(pseudo || '').trim();
    if (!/^[A-Za-z0-9À-ÖØ-öø-ÿŒœŸ_.\- ]{3,20}$/u.test(pseudo)) err('Pseudo : 3 à 20 caractères (lettres, accents compris, chiffres, espace, _ . -).');
    if (String(password || '').length < 6) err('Mot de passe : 6 caractères minimum.');
    if (Object.values(DB.users).some((u) => u.pseudo.toLowerCase() === pseudo.toLowerCase())) err('Ce pseudo est déjà pris.');
    const u = newUser(pseudo, await hash(password));
    u.is_admin = true; // démo : tu pilotes toi-même la feuille de route
    DB.users[u.id] = u;
    credit(u, 2500, 'welcome', 'Bienvenue dans la saison 4');
    feed('join', u, 'vient d’arriver sur Pomel.');
    save();
    return { id: u.id };
  },
  async signIn({ pseudo, password }) {
    load();
    const u = Object.values(DB.users).find((x) => x.pseudo.toLowerCase() === String(pseudo || '').trim().toLowerCase());
    if (!u || u.bot || u.pw !== await hash(password)) err('Pseudo ou mot de passe incorrect.');
    return { id: u.id };
  },
  async linkS3(userId, { pseudo, password }) {
    load();
    const u = userById(userId);
    if (u.s3) err('Ton compte S3 est déjà relié.');
    const key = String(pseudo || '').trim().toLowerCase(), a = DB.s3[key];
    if (!a || a.pw !== password) err('Compte S3 introuvable ou mot de passe incorrect.');
    if (s3Owner(key)) err('Ce compte S3 est déjà relié à un autre joueur.');
    s3Apply(u, a.pseudo || pseudo, a);
    save();
    return meView(u);
  },
  async changePassword(userId, { password }) {
    load();
    if (String(password || '').length < 6) err('Mot de passe : 6 caractères minimum.');
    userById(userId).pw = await hash(password); save(); return true;
  },
  async call(userId, name, args = {}) {
    load();
    TRACE = null;
    const fn = H[name];
    if (!fn) err(`Fonction inconnue : ${name}`);
    const me = userId ? userById(userId) : null;
    if (!me) err('Session expirée, reconnecte-toi.');
    if (me.banned) err('Compte suspendu par l’équipe. Parle-en à un admin.');
    if (!me.bot) me.is_admin = true; // démo : chaque joueur pilote la feuille de route
    if (GATE[name]) need(GATE[name]);
    if (LIVE_ONLY.has(name) && !(PRE_OK.has(name) && args?.game === 'snake') && !me.is_admin && featNow() < Date.parse(meta().launch_at)) err('Pomel n’est pas encore ouvert. Encore un peu de patience !');
    if (me.last_seen && Date.now() - Date.parse(me.last_seen) > 2 * DAY_MS) { me.stats.away = me.last_seen; me.stats.back = nowIso(); }
    me.last_seen = nowIso();
    tick();
    const out = fn({ me }, args || {});
    save();
    return JSON.parse(JSON.stringify(out ?? null));
  },
  exists(userId) { load(); return !!userById(userId); },
};

// Activité simulée des bots (mode démo) : un message ou un événement de temps en temps
export function startBots() {
  const lines = ['Quelqu’un pour un PFC ?', 'Le Verger a pris cher cette semaine', 'Panne de signalisation sur la U, encore', 'Qui a gagné la roulette aujourd’hui ?', 'Je tente la carrière en Direction', 'Pause café en Expresso ?'];
  return setInterval(() => {
    load();
    const bots = Object.values(DB.users).filter((u) => u.bot);
    const b = bots[Math.floor(Math.random() * bots.length)];
    if (Math.random() < 0.5) {
      const m = { id: uid('m'), channel: 'general', user_id: b.id, text: lines[Math.floor(Math.random() * lines.length)], reply_to: null, drawing: null, reactions: {}, at: nowIso() };
      DB.chat.push(m); emit('chat', { ...m, author: pub(b) });
    } else {
      const g = Object.keys(GAMES)[Math.floor(Math.random() * 5)];
      feed('game', b, `a joué au ${GAMES[g].name}.`);
    }
    save();
  }, 45000);
}
