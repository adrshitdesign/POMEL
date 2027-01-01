// Teste supabase/schema.sql dans un Postgres embarqué (PGlite).
// Lancer : node scripts/test-sql.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { createSnake, replay as snakeReplay, DIRS, N as SN } from '../src/games/snake-core.js';

let ext = {};
try { const m = await import('@electric-sql/pglite/contrib/pgcrypto'); ext = { pgcrypto: m.pgcrypto }; } catch { console.log('(pgcrypto indisponible dans PGlite, s3_link ignoré)'); }
const db = new PGlite({ extensions: ext });
const run = (sql) => db.exec(sql);

await run(`
  create role anon; create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb, encrypted_password text, updated_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
`);
const schema = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
const t0 = Date.now();
try { await run(schema); } catch (e) { console.log('ERREUR SCHÉMA :', e.message, e.where || ''); process.exit(1); }
console.log(`schéma chargé en ${Date.now() - t0} ms`);
// deuxième passage : le script doit pouvoir être relancé
try { await run(schema); } catch (e) { console.log('ERREUR RELANCE :', e.message, e.where || ''); process.exit(1); }
console.log('relance du schéma OK');

const ids = {};
async function signup(name) {
  const id = crypto.randomUUID();
  await db.query(`insert into auth.users (id, raw_user_meta_data) values ($1, $2)`, [id, { pseudo: name }]);
  ids[name] = id;
}
let fails = 0, passes = 0;
// Le rejeu SQL du Serpent doit donner exactement le même résultat que les règles du jeu (snake-core.js)
{
  let same = 0;
  for (let k = 0; k < 40; k++) {
    const seed = 1 + Math.floor(Math.random() * 2147483645), g = createSnake(seed);
    while (!g.dead && g.steps < 3000) { const r = Math.random(); g.advance(r < 0.25 ? Math.floor(Math.random() * 4) : null); }
    const run = { s: g.steps, m: g.moves };
    const js = snakeReplay(seed, run), sql = (await db.query(`select _snake_replay($1::bigint, $2::jsonb) r`, [seed, JSON.stringify(run)])).rows[0].r;
    if (js.score === sql.score && js.dead === sql.dead && Math.abs(js.minT - sql.minT) < 1e-6) same++;
    else console.log('rejeu différent', seed, JSON.stringify(js), JSON.stringify(sql));
  }
  { // une longue partie jouée par le robot
    const seed = 123456789, run = snakeBot(seed, 120);
    const sql = (await db.query(`select _snake_replay($1::bigint, $2::jsonb) r`, [seed, JSON.stringify(run)])).rows[0].r;
    if (sql.score === 120) same++; else console.log('rejeu robot différent', JSON.stringify(sql));
  }
  if (same === 41) { passes++; } else { fails++; console.log(`✗ rejeu du Serpent : ${same}/41 identiques`); }
  const bad = (await db.query(`select _snake_replay(5, '{"s": 10, "m": [7]}'::jsonb) r`)).rows[0].r; // pas 1, direction 3 (gauche) : demi-tour interdit
  if (bad.error) passes++; else { fails++; console.log('✗ rejeu : demi-tour accepté'); }
}
// Une partie « jouée » : on démarre la session, puis on la vieillit pour que le score soit crédible
async function play(name, game, score, expectErr = null) {
  const s = await as(name, 'game_start', { game });
  await run(`update game_sessions set started_at = now() - interval '30 hours' where id = '${s.token}'`);
  // Serpent : le serveur rejoue la partie, il faut donc une vraie partie qui mange `score` fruits
  const moves = game === 'snake' && score <= 400 ? snakeBot(s.seed, score) : undefined;
  return as(name, 'score_submit', { game, score, token: s.token, ...(moves ? { moves } : {}) }, expectErr);
}
// Petit robot de Serpent pour les tests : suit un circuit qui passe par toutes les cases (il ne peut pas se mordre)
function snakeBot(seed, target) {
  const g = createSnake(seed);
  const nextCell = (x, y) => {
    if (x === 0) return y > 0 ? [0, y - 1] : [1, 0];
    if (y % 2 === 0) return x < SN - 1 ? [x + 1, y] : [x, y + 1];
    if (x > 1) return [x - 1, y];
    return y < SN - 1 ? [x, y + 1] : [0, y];
  };
  while (g.score < target) {
    if (g.steps > 59000) throw new Error('robot du Serpent trop long');
    const h = g.body[0], [nx, ny] = nextCell(h.x, h.y);
    const d = DIRS.findIndex(([dx, dy]) => dx === nx - h.x && dy === ny - h.y);
    g.advance(d === g.dir ? null : d);
    if (g.dead) throw new Error('robot du Serpent mort');
  }
  return { s: g.steps, m: g.moves };
}
async function as(name, fn, args = {}, expectErr = null) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [ids[name] || '']);
  const keys = Object.keys(args);
  const sql = `select ${fn}(${keys.map((k, i) => `p_${k} => $${i + 1}`).join(', ')}) as r`;
  try {
    const res = await db.query(sql, keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k])));
    if (expectErr) { fails++; console.log(`✗ ${fn} aurait dû échouer (${expectErr})`); return null; }
    passes++;
    return res.rows[0].r;
  } catch (e) {
    if (expectErr && e.message.includes(expectErr)) { passes++; return null; }
    fails++; console.log(`✗ ${name} ${fn}(${JSON.stringify(args).slice(0, 80)}) → ${e.message}`);
    return null;
  }
}
const ok = (cond, label) => { if (cond) passes++; else { fails++; console.log('✗', label); } };

await signup('Adr'); await signup('Zeste'); await signup('Moka');
// ── Feuille de route : au jour J, seul le socle est ouvert ──
await as('Adr', 'features_state').then((r) => ok(r?.features?.length > 5 && r.features.every((f) => !f.open), 'jour J : nouveautés fermées'));
await as('Adr', 'bet_create', { question: 'Test ?', opt1: 'Oui', opt2: 'Non', odds1: 1.5, odds2: 2 }, 'pas encore ouvert');
await as('Adr', 'admin_feature', { id: 'paris', mode: 'open' }, 'Réservé aux admins');
await run(`update profiles set is_admin = true where pseudo = 'Adr'`);
await as('Adr', 'admin_feature', { id: 'paris', mode: 'open' }).then((r) => ok(r?.features.find((f) => f.id === 'paris')?.open === true, 'admin : ouverture forcée'));
await as('Adr', 'admin_feature', { id: 'paris', mode: 'auto' }).then((r) => ok(r?.features.find((f) => f.id === 'paris')?.open === false, 'admin : retour au calendrier'));
// Objectif collectif : assez de Pomels gagnés à l'étage → le Battle Pass s'ouvre en avance
await run(`insert into tx (user_id, amount, type, label) select id, 400000, 'roulette', 'test' from profiles where pseudo = 'Zeste'`);
await as('Moka', 'features_state').then((r) => ok(r?.features.find((f) => f.id === 'battlepass')?.open === true && r.features.find((f) => f.id === 'carriere')?.open === false, 'objectif collectif'));
await run(`delete from tx where label = 'test'`);
await run(`insert into tx (user_id, amount, type, label) select id, 9000000, 'transfer', 'test' from profiles where pseudo = 'Zeste'`);
await as('Moka', 'features_state').then((r) => ok(r?.collective < 9000000, 'les virements ne comptent pas'));
await run(`delete from tx where label = 'test'`);
await run(`select 1 from features_state()`);
ok((await db.query(`select count(*)::int n from feed where kind = 'feature'`)).rows[0].n >= 1, 'annonce dans le fil');
// La suite des tests se joue saison bien entamée : tout est ouvert
await run(`update meta set value = to_jsonb(now() - interval '400 days') where key = 'launch_at'`);
await run(`update profiles set is_admin = false`);
let me = await as('Adr', 'me');
ok(me?.balance === 2500 && me.pseudo === 'Adr', 'bonus de bienvenue');
await as('Adr', 'pseudo_available', { pseudo: 'adr' }).then((r) => ok(r === false, 'pseudo pris (casse)'));
const n = await as('Adr', 'notifs'); ok(n && 'carriere' in n, 'notifs');
// Avant le jour J : roulette, série et profil seulement (les admins testent tout)
await run(`update meta set value = to_jsonb(now() + interval '2 days') where key = 'launch_at'`);
await as('Adr', 'chat_send', { channel: 'general', text: 'trop tôt' }, 'Pomel ouvre');
await as('Adr', 'game_start', { game: 'tetris' }, 'Pomel ouvre');
// … sauf le Serpent, jouable dès la veille avec des gains divisés par deux
{
  const g0 = await as('Adr', 'game_start', { game: 'snake' }); ok(!!g0?.token, 'avant J : Serpent lancé');
  await run(`update game_sessions set started_at = now() - interval '2 hours' where id = '${g0?.token}'`);
  const pp = (await db.query(`select per_point from games where id = 'snake'`)).rows[0].per_point;
  const r0 = await as('Adr', 'score_submit', { game: 'snake', score: 20, token: g0?.token, moves: snakeBot(g0.seed, 20) });
  ok(r0 && !r0.error && r0.reward === Math.floor(Math.floor(pp * 20) / 2), `avant J : Serpent à demi-gains (${r0?.reward} pour ${pp * 20})`);
  await as('Adr', 'score_submit', { game: 'tetris', score: 5, token: g0?.token }, 'Pomel ouvre');
}
await as('Adr', 'shop_buy', { id: 't_rer' }, 'Pomel ouvre');
await as('Adr', 'profile_update', { bio: 'Prêt pour vendredi' }).then((r) => ok(r != null, 'avant J : profil modifiable'));
await run(`update profiles set is_admin = true where id = '${ids.Adr}'`);
await as('Adr', 'chat_send', { channel: 'general', text: 'admin test' }).then((r) => ok(r?.text === 'admin test', 'avant J : un admin peut tester'));
await run(`update profiles set is_admin = false where id = '${ids.Adr}'`);
await run(`delete from chat_messages`);
await as('Adr', 'features_state').then((r) => ok(r.features.every((f) => !f.open), 'avant J : rien d’ouvert'));
await run(`update meta set value = to_jsonb(now() - interval '400 days') where key = 'launch_at'`);
const s = await as('Adr', 'streak_claim'); ok(s?.reward === 1000, 'série');
await as('Adr', 'streak_claim', {}, 'déjà validée');
{ // cadeau de Noël 2026 (les tests peuvent tourner après les fêtes : on ne vérifie le gain que pendant la période)
  await run(`update profiles set created_at = '2026-12-20' where id = '${ids.Adr}'`);
  await run(`insert into meta (key, value) values ('noel_at', to_jsonb(now() + interval '1 hour')) on conflict (key) do update set value = excluded.value`);
  if ((await as('Adr', 'me'))?.noel) { ok((await as('Adr', 'me')).noel === 'soon', 'Noël : pas avant minuit'); await as('Adr', 'noel_claim', {}, 'tombe à minuit'); }
  await run(`update meta set value = to_jsonb(now() - interval '1 hour') where key = 'noel_at'`);
  const st = (await as('Adr', 'me'))?.noel;
  if (st) {
    const c0 = (await as('Adr', 'features_state')).collective, g = await as('Adr', 'noel_claim');
    ok(st === 'ready' && g?.amount === 25000 && (await as('Adr', 'me')).noel === 'opened', 'Noël : 25 000 Pomels');
    await as('Adr', 'noel_claim', {}, 'déjà ouvert');
    ok((await as('Adr', 'features_state')).collective === c0, 'Noël : hors objectif collectif');
    await run(`update profiles set created_at = '2026-12-26' where id = '${ids.Moka}'`);
    await as('Moka', 'noel_claim', {}, 'plus disponible');
    // on remet le solde comme avant : la suite des tests compte dessus
    await run(`update profiles set balance = balance - 25000, total_earned = total_earned - 25000 where id = '${ids.Adr}'`); await run(`delete from tx where type = 'noel'`);
  }
}
const sp = await as('Adr', 'roulette_spin');
if (sp) ok(sp.amount > 0, 'roulette'); // peut échouer avant 9h15
await as('Adr', 'gift_send', { to: ids.Zeste }).then((r) => ok(r?.amount >= 1, 'cadeau'));
await as('Adr', 'gift_send', { to: ids.Zeste }, 'déjà offert');
await as('Adr', 'transfer', { to: ids.Moka, amount: 100, note: 'café' }).then((r) => ok(r?.balance > 0, 'virement'));
await as('Adr', 'transfer', { to: ids.Moka, amount: 99999999 }, 'Solde insuffisant');
await as('Adr', 'history').then((r) => ok(r?.length >= 3, 'historique'));
await as('Adr', 'shop_buy', { id: 't_rerc' }).then((r) => ok(r?.owned.includes('t_rerc'), 'achat boutique'));
await as('Adr', 'shop_buy', { id: 'bp_t5' }, 'introuvable');
await as('Adr', 'equip', { slot: 'title', item_id: 't_rerc' }).then((r) => ok(r?.title === 'Usager du RER C', 'équiper'));
await as('Adr', 'equip', { slot: 'badge', item_id: 't_rerc' }, 'emplacement');
await as('Adr', 'profile_update', { bio: 'Maquettiste' }).then((r) => ok(r?.bio === 'Maquettiste', 'bio'));
await as('Adr', 'profiles_list').then((r) => ok(r?.length === 3, 'liste joueurs'));
await as('Adr', 'profile_get', { id: ids.Zeste }).then((r) => ok(r?.pseudo === 'Zeste', 'profil'));
// Jeux
const bp = await as('Adr', 'bp_state'); ok(bp?.today?.game, 'bp_state');
// (un score réaliste : depuis la 2e passe sécurité, une partie compte 2 h au plus et Snake plafonne à 400)
await play('Adr', bp.today.game, bp.today.threshold).then((r) => ok(r?.bp?.palier === 1, 'palier battle pass'));
const sc = await play('Adr', 'snake', 30); ok(sc && (sc.reward === 210 || bp.today.game === 'snake'), 'score serpent');
await play('Adr', 'g2048', 300000).then((r) => ok(r?.reward <= 6500 && r.capped, 'plafond journalier'));
// Score suspect : gelé (rien payé, rien classé) avec la trace de la partie, puis validé ou rejeté par un admin
{
  const { balance: bal0, snake: snake0 } = (await db.query(`select balance, scores -> 'snake' snake from profiles where id = '${ids.Zeste}'`)).rows[0];
  const s0 = await as('Zeste', 'game_start', { game: 'snake' });
  await run(`update game_sessions set started_at = now() - interval '30 minutes' where id = '${s0.token}'`);
  const fr = await as('Zeste', 'score_submit', { game: 'snake', score: 160, token: s0.token, trace: { dur: 1800, pauses: 140, paused: 900, keys: 3000 }, moves: snakeBot(s0.seed, 160) });
  ok(fr?.frozen === true && /gelé/.test(fr.error), 'score suspect gelé');
  const f0 = (await db.query(`select id, status, details from cheat_flags where user_id = '${ids.Zeste}' order by id desc limit 1`)).rows[0];
  ok(f0?.status === 'gelé' && f0.details?.pauses === 140, 'trace gardée avec l’alerte');
  const z0 = (await db.query(`select balance, scores -> 'snake' ->> 'best' best from profiles where id = '${ids.Zeste}'`)).rows[0];
  ok(String(z0.balance) === String(bal0) && +(z0.best || 0) < 160, 'score gelé : ni payé ni classé');
  await as('Zeste', 'admin_flag_resolve', { id: f0.id, ok: true }, 'admin');
  await run(`update profiles set is_admin = true where id = '${ids.Adr}'`);
  await as('Adr', 'admin_flag_resolve', { id: f0.id, ok: true }).then((r) => ok(r?.ok, 'admin valide le score'));
  const z1 = (await db.query(`select scores -> 'snake' ->> 'best' best from profiles where id = '${ids.Zeste}'`)).rows[0];
  ok(+z1.best === 160, 'score validé : classé');
  await as('Adr', 'admin_flag_resolve', { id: f0.id, ok: true }, 'plus en attente');
  for (const [label, args, reason] of [
    ['score sans relevé (console)', {}, 'sans relevé'],
    ['score gonflé', { moves: 'bot', score: 40 }, 'différent du rejeu'],
    ['relevé inventé', { moves: { s: 50, m: [3 * 4 + 1, 5 * 4 + 3] } }, 'impossible'],
  ]) {
    const st = await as('Zeste', 'game_start', { game: 'snake' });
    await run(`update game_sessions set started_at = now() - interval '30 minutes' where id = '${st.token}'`);
    const moves = args.moves === 'bot' ? snakeBot(st.seed, 10) : args.moves;
    const r = await as('Zeste', 'score_submit', { game: 'snake', score: args.score ?? 10, token: st.token, ...(moves ? { moves } : {}) });
    const fl = (await db.query(`select reason from cheat_flags where user_id = $1 order by id desc limit 1`, [ids.Zeste])).rows[0];
    ok(r?.cheat && fl?.reason.includes(reason), `rejeu : ${label} refusé`);
  }
  { // partie réelle mais envoyée trop vite (plus rapide que le serpent ne peut aller)
    const st = await as('Zeste', 'game_start', { game: 'snake' });
    const r = await as('Zeste', 'score_submit', { game: 'snake', score: 30, token: st.token, moves: snakeBot(st.seed, 30) });
    ok(r?.cheat && /durée|rapide/.test(r.error), 'rejeu : partie trop rapide refusée');
  }
  const bad = await as('Zeste', 'score_submit', { game: 'snake', score: 5, token: s0.token, trace: { keys: 1 } });
  ok(bad?.cheat === true && /prévenue/.test(bad.error), 'triche : le joueur est prévenu');
  await run(`update profiles set is_admin = false where id = '${ids.Adr}'`);
  // on remet le Serpent de Zeste comme avant (les tests de primes hebdo comptent sur le classement d'origine)
  await db.query(`update profiles set scores = case when $1::jsonb is null then scores - 'snake' else jsonb_set(scores, '{snake}', $1::jsonb) end where id = $2`, [snake0 ? JSON.stringify(snake0) : null, ids.Zeste]);
}
await play('Zeste', 'snake', 12);
await as('Adr', 'lb_game', { game: 'snake', period: 'week' }).then((r) => ok(r?.length === 2 && r[0].score >= 30, 'classement jeu'));
await as('Adr', 'lb_general', { by: 'total_earned' }).then((r) => ok(r?.length === 3, 'classement général'));
await as('Moka', 'bp_reroll').then((r) => ok(r?.today?.rerolls >= 1, 'reroll'));
// Proverbe
const pv = await as('Adr', 'proverbe_today');
const author = Object.keys(ids).find((k) => ids[k] === pv.author_id);
await as(author, 'proverbe_publish', { text: 'Le RER C arrive toujours.' }).then((r) => ok(r?.text, 'proverbe'));
await as('Moka', 'proverbe_react', { emoji: '🔥' }).then((r) => ok(r?.reactions['🔥']?.length === 1, 'réaction proverbe'));
// Chat
const m = await as('Adr', 'chat_send', { channel: 'general', text: 'Salut' }); ok(m?.text === 'Salut', 'chat');
await as('Zeste', 'chat_send', { channel: 'general', text: 'Réponse', reply_to: m.id }).then((r) => ok(r?.reply_to === m.id, 'réponse chat'));
await as('Zeste', 'chat_react', { id: m.id, emoji: '😂' }).then((r) => ok(r?.reactions['😂']?.length === 1, 'réaction chat'));
await as('Adr', 'chat_list', { channel: 'general' }).then((r) => ok(r?.length === 2, 'liste chat'));
await as('Adr', 'feed_list').then((r) => ok(r?.length > 0, 'fil'));
// Paris
const bet = await as('Adr', 'bet_create', { question: 'RER à l’heure ?', opt1: 'Oui', opt2: 'Non', odds1: 2.5, odds2: 1.3 });
await as('Zeste', 'bet_place', { id: bet.id, choice: 2, amount: 100 });
await as('Moka', 'bet_place', { id: bet.id, choice: 1, amount: 50 });
await as('Adr', 'bet_place', { id: bet.id, choice: 1, amount: 50 }, 'propre pari');
const z0 = (await as('Zeste', 'me')).balance;
await as('Adr', 'bet_close', { id: bet.id, winner: 2 }).then((r) => ok(r?.status === 'closed', 'clôture pari'));
ok((await as('Zeste', 'me')).balance === z0 + 130, 'gain pari ×1.3');
await as('Adr', 'bets_list').then((r) => ok(r?.length === 1, 'liste paris'));
// Quêtes
const q = await as('Adr', 'quete_create', { target: ids.Zeste, text: 'Chanter', reward: 1000 });
ok(q?.status === 'accepted', 'mission pour un joueur : pas besoin d’accepter');
await as('Adr', 'mission_create', { text: 'Encore une', reward: 10 }, 'Une mission par jour');
await as('Zeste', 'quete_done', { id: q.id });
await as('Adr', 'quete_validate', { id: q.id, ok: true }).then((r) => ok(r?.status === 'validated', 'quête validée'));
await as('Adr', 'quetes_list').then((r) => ok(r?.length === 1, 'liste quêtes'));
// Missions
await run(`update profiles set mission_day = null where id = '${ids.Adr}'`);
const mi = await as('Adr', 'mission_create', { text: 'Croissants', reward: 2000 });
await as('Adr', 'mission_create', { text: 'Encore', reward: 10 }, 'Une mission par jour');
await as('Adr', 'quete_create', { target: ids.Zeste, text: 'Et une quête', reward: 10 }, 'Une mission par jour');
await as('Moka', 'mission_complete', { id: mi.id });
await as('Zeste', 'mission_complete', { id: mi.id }, 'déjà faite');
await as('Adr', 'mission_validate', { id: mi.id, ok: true }).then((r) => ok(r?.status === 'validated', 'mission validée'));
await as('Adr', 'missions_list').then((r) => ok(Array.isArray(r), 'liste missions'));
// Hôtel & Marché noir
const h = await as('Zeste', 'hotel_create', { name: 'Roi du quai', price: 300 });
await as('Adr', 'hotel_buy', { id: h.id }).then((r) => ok(Object.values(r?.custom_titles || {}).includes('Roi du quai'), 'achat hôtel'));
await as('Adr', 'hotel_list').then((r) => ok(r?.[0]?.bought === true, 'liste hôtel'));
const cid = Object.keys((await as('Adr', 'me')).custom_titles)[0];
const l = await as('Adr', 'marche_sell', { item_id: cid, price: 200 });
await as('Moka', 'marche_request', { id: l.id });
await as('Adr', 'marche_respond', { id: l.id, accept: true }).then((r) => ok(r?.status === 'sold', 'vente marché noir'));
ok((await as('Moka', 'me')).owned.includes(cid), 'titre transféré');
await as('Adr', 'marche_list').then((r) => ok(r?.length === 1, 'liste marché'));
// Groupes
const g = await as('Adr', 'group_create', { name: 'Les Malicieux' });
await as('Zeste', 'group_join', { id: g.id });
await as('Adr', 'group_donate', { amount: 3000 });
await as('Adr', 'group_buy', { item: 'gb_zest' }).then((r) => ok(r?.equip?.banner === 'gb_zest', 'achat groupe'));
await as('Adr', 'group_equip', { slot: 'banner', item: null }).then((r) => ok(r?.equip?.banner === null, 'équiper groupe'));
await as('Adr', 'lb_groups').then((r) => ok(r?.[0]?.week_score > 0, 'score groupe'));
await as('Adr', 'group_rename', { name: '  Les Zélés ' }).then((r) => ok(r?.name === 'Les Zélés' && r.members.length === 2, 'groupe renommé'));
await as('Adr', 'group_rename', { name: 'LES ZÉLÉS' }).then((r) => ok(r?.name === 'LES ZÉLÉS', 'changer la casse de son propre nom'));
await as('Adr', 'group_rename', { name: 'x' }, 'Nom entre');
await as('Zeste', 'group_rename', { name: 'Putsch' }, 'Réservé au chef');
await as('Zeste', 'group_leave').then((r) => ok(r === true, 'quitter groupe'));
await as('Adr', 'groups_list').then((r) => ok(r?.length === 1, 'liste groupes'));
// PFC
const c = await as('Adr', 'pfc_challenge', { to: ids.Moka, hand: 'pierre' });
await as('Moka', 'pfc_list').then((r) => ok(r?.[0]?.from_hand === null, 'main cachée'));
await as('Moka', 'pfc_respond', { id: c.id, hand: 'feuille' }).then((r) => ok(r?.result === 'to', 'PFC résolu'));
ok((await as('Adr', 'me')).pfc_today === true && (await as('Moka', 'me')).pfc_today === true, 'PFC : partie du jour jouée des deux côtés');
await as('Adr', 'pfc_challenge', { to: ids.Zeste, hand: 'pierre' }, 'une seule partie par jour');
await as('Moka', 'pfc_challenge', { to: ids.Zeste, hand: 'pierre' }, 'une seule partie par jour');
{ // un défi reçu après avoir joué attend le lendemain ; un défi annulé est rendu
  const z = await as('Zeste', 'pfc_challenge', { to: ids.Moka, hand: 'pierre' });
  await as('Moka', 'pfc_respond', { id: z.id, hand: 'feuille' }, 'réponds demain');
  ok((await as('Moka', 'notifs')).pfc === 0, 'PFC : pas de pastille quand on ne peut plus répondre');
  await as('Zeste', 'pfc_cancel', { id: z.id });
  ok((await as('Zeste', 'me')).pfc_today === false, 'PFC : un défi annulé est rendu');
  const z2 = await as('Zeste', 'pfc_challenge', { to: ids.Moka, hand: 'pierre' });
  await db.query("update pfc set created_at = created_at - interval '1 day', resolved_at = resolved_at - interval '1 day'");
  ok((await as('Zeste', 'me')).pfc_today === false, 'PFC : le lendemain, on rejoue');
  await as('Moka', 'pfc_respond', { id: z2.id, hand: 'ciseaux' }).then((r) => ok(r?.result === 'from', 'PFC : réponse le lendemain'));
  await run(`delete from pfc where from_id = '${ids.Zeste}'`);
}
// Verger
await as('Adr', 'jardin_sync', { gained: 50 }).then((r) => ok(r?.seeds === 50, 'pépins'));
await as('Adr', 'jardin_sync', { gained: 999999 }).then((r) => ok(r?.seeds < 200, 'anti-triche pépins'));
await as('Adr', 'jardin_upgrade', { id: 'autoSpeed' }, 'Débloque');
await as('Adr', 'jardin_exchange', { pomels: 1000 }, 'Pas assez');
await as('Adr', 'orchard_plant', { x: 0.5, y: 0.5 }, '10 000');
await as('Adr', 'orchard_get').then((r) => ok(r?.trees?.length === 0, 'verger'));
// PokePom kv
await as('Adr', 'kv_set', { key: 'pommon/' + ids.Adr, value: { team: [1] } }).then((r) => ok(r === true, 'sauvegarde pokepom'));
await as('Adr', 'kv_set', { key: 'pommon/' + ids.Zeste, value: { team: [] } }, 'interdite');
await as('Adr', 'kv_set', { key: 'pommon_league_lb/' + ids.Adr, value: { score: 4 } });
await as('Zeste', 'kv_set', { key: 'pommon_league_lb/' + ids.Zeste, value: { score: 9 } });
await as('Adr', 'kv_tree', { path: 'pommon_league_lb' }).then((r) => ok(r && Object.keys(r).length === 2, 'arbre clé/valeur'));
await as('Adr', 'kv_set', { key: 'pokepom_battles/x/state', value: { turn: 1 } });
await as('Adr', 'kv_tree', { path: 'pokepom_battles' }).then((r) => ok(r?.x?.state?.turn === 1, 'arbre imbriqué'));
// Combat entre joueurs (pommon-duel.js) : chacun écrit son choix dans sa propre entrée, puis celui qui finit le combat efface les deux
await as('Adr', 'kv_set', { key: 'pokepom_battles_actions/b_a1_x/p1', value: { step: 1, type: 'move', moveIdx: 0 } });
await as('Zeste', 'kv_set', { key: 'pokepom_battles_actions/b_a1_x/p2', value: { step: 1, type: 'switch', toIdx: 1 } });
await as('Adr', 'kv_tree', { path: 'pokepom_battles_actions/b_a1_x' }).then((r) => ok(r?.p1?.type === 'move' && r?.p2?.toIdx === 1, 'les deux choix du tour'));
await as('Zeste', 'kv_set', { key: 'pokepom_battles_actions/b_a1_x', value: null });
await as('Adr', 'kv_tree', { path: 'pokepom_battles_actions/b_a1_x' }).then((r) => ok(r == null, 'choix effacés à la fin du combat'));
await as('Adr', 'pokepom_reward', { amount: 9000, label: 'Ligue' }).then((r) => ok(r?.reward === 5000, 'plafond pokepom'));
await as('Adr', 'pokepom_spend', { amount: 10, label: 'Dojo' }).then((r) => ok(r?.balance > 0, 'dépense pokepom'));
// Carrière
const ct = await as('Adr', 'carriere_today'); ok(ct?.seed?.startsWith('carriere|'), 'carrière du jour');
const cTok = async (n) => { const g = await as(n, 'game_start', { game: 'carriere' }); await run(`update game_sessions set started_at = now() - interval '10 minutes' where id = '${g.token}'`); return g.token; };
await as('Adr', 'carriere_submit', { ranked: true, choices: [{ ev: 'x', i: 1 }], result: { score: 5000 }, token: await cTok('Adr') }).then((r) => ok(/incohérente/.test(r?.error || ''), 'carrière : fiche incohérente'));
await as('Adr', 'carriere_submit', { ranked: true, choices: [{ ev: 'creation:service', i: 2 }, { ev: 'rer_interrompu', i: 1 }], result: { score: 300, fin: 'carriere', fin_label: 'Fin de carrière', note: 50, years: 22 }, flags: ['mutation'], token: await cTok('Adr') })
  .then((r) => ok(r?.rank === 1 && r.run.reward === 600, 'soumission carrière'));
await as('Adr', 'carriere_submit', { ranked: true, choices: [], result: { score: 1 } }, 'déjà joué');
await as('Zeste', 'carriere_submit', { ranked: true, choices: [{ ev: 'creation:service', i: 2 }, { ev: 'rer_interrompu', i: 1 }], result: { score: 120, fin: 'burnout', fin_label: 'Arrêt maladie' }, token: await cTok('Zeste') });
await as('Adr', 'carriere_stats').then((r) => ok(r?.count === 2 && r.events.rer_interrompu['1'] === 2, 'stats carrière'));
await as('Adr', 'carriere_lb', { period: 'week' }).then((r) => ok(r?.length === 2, 'classement carrière'));
// Dossier du jour : un dossier de départ différent est refusé ; mode libre : score, Pomels plafonnés, classement de la semaine
await signup('Libre');
await as('Moka', 'carriere_submit', { ranked: true, choices: [{ ev: 'creation:service', i: 3 }, { ev: 'x', i: 0 }], result: { score: 100 }, token: await cTok('Moka') }).then((r) => ok(/dossier/.test(r?.error || ''), 'carrière : dossier du jour imposé'));
{ const bal = async (n) => Number((await db.query(`select balance from profiles where id = $1`, [ids[n]])).rows[0].balance);
  const b0 = await bal('Libre');
  for (let k = 0; k < 3; k++) await as('Libre', 'carriere_submit', { ranked: false, choices: Array.from({ length: 20 }, (_, i) => ({ ev: 'e' + i, i: 0 })), result: { score: 2000, fin: 'regne', fin_label: 'Règne' }, token: await cTok('Libre') });
  ok(await bal('Libre') - b0 === 1000, 'carrière libre : 1 Pomel pour 4 points, 1 000 par jour au plus');
  await run(`update profiles set earn_day = jsonb_build_object('day', _day()::text, 'carriere', 4900) where id = '${ids.Libre}'`);
  const b2 = await bal('Libre'); await as('Libre', 'carriere_submit', { ranked: false, choices: Array.from({ length: 20 }, (_, i) => ({ ev: 'e' + i, i: 0 })), result: { score: 2000 }, token: await cTok('Libre') });
  ok(await bal('Libre') - b2 === 100, 'carrière : plafond de 5 000 Pomels par jour, classée et libre confondues');
  const t = await as('Libre', 'carriere_today'); ok(t.free_best === 2000 && t.free_top.some((r) => r.score === 2000), 'carrière libre : record et classement de la semaine');
  const b1 = await bal('Libre'); await as('Libre', 'carriere_submit', { ranked: false, choices: [], result: { score: 400 } }); ok(await bal('Libre') === b1, 'carrière libre : sans partie réelle, pas de Pomels'); }
// Conquête
const cq = await as('Adr', 'conquete_state'); ok(cq?.my_team && Object.keys(cq.stations).length === 36, 'conquête');
// l'incident du jour est tiré au hasard : on le neutralise pour un test stable
await run(`update conquete_state set incident = null`);
const home = { zestes: 'JAV', pulpes: 'BEC', pepins: 'LVR', ecorces: 'IGN' }[cq.my_team];
await as('Adr', 'conquete_action', { station: home, kind: 'renforcer' });
await as('Adr', 'conquete_action', { station: 'VCH', kind: 'racheter' }, 'gare voisine');
await as('Adr', 'conquete_state').then((r) => ok(r?.actions_left <= 3, 'actions conquête'));
// PokePom : échanges sous séquestre
await as('Adr', 'kv_set', { key: 'pommon/' + ids.Adr, value: { team: ['a1'], collection: [{ uid: 'a1', pokepomId: 'pomalis', level: 5 }, { uid: 'a2', pokepomId: 'flammeche', level: 7 }] } });
await as('Zeste', 'kv_set', { key: 'pommon/' + ids.Zeste, value: { team: ['z1'], collection: [{ uid: 'z1', pokepomId: 'aquapom', level: 4 }, { uid: 'z2', pokepomId: 'voltapom', level: 9 }] } });
await as('Adr', 'pokepom_trade_offer', { to: ids.Adr, uid: 'a2' }, 'Destinataire');
await as('Adr', 'pokepom_trade_offer', { to: ids.Zeste, uid: 'a1' }, 'équipe');
const tr = await as('Adr', 'pokepom_trade_offer', { to: ids.Zeste, uid: 'a2' });
ok(tr?.id > 0, 'échange proposé');
let blobA = (await db.query(`select value from kv where key = $1`, ['pommon/' + ids.Adr])).rows[0].value;
ok(blobA.collection.length === 1, 'échange : PokePom mis sous séquestre');
await as('Zeste', 'pokepom_trades').then((r) => ok(r.incoming.length === 1 && r.incoming[0].give.uid === 'a2', 'échange : visible chez le destinataire'));
await as('Adr', 'pokepom_trade_answer', { id: tr.id, uid: 'a1' }, 'introuvable');
await as('Zeste', 'pokepom_trade_answer', { id: tr.id, uid: 'z2' }).then((r) => ok(r.status === 'done' && r.received.uid === 'a2', 'échange accepté'));
await as('Adr', 'pokepom_trade_claim').then((r) => ok(r.length === 1 && r[0].instance.uid === 'z2', 'échange : contrepartie récupérée'));
await as('Adr', 'pokepom_trade_claim').then((r) => ok(r.length === 0, 'échange : récupéré une seule fois'));
await as('Zeste', 'pokepom_trade_offer', { to: ids.Adr, uid: 'z1' }, 'Garde au moins');
// PokePom : raid de la semaine
await as('Adr', 'pokepom_raid').then((r) => ok(r.hp === 40000 && r.tries_max === 3, 'raid : boss de la semaine'));
await as('Adr', 'pokepom_raid_hit', { dmg: 99999 }).then((r) => ok(r.hp === 38500 && r.tries_today === 1, 'raid : dégâts plafonnés'));
await as('Adr', 'pokepom_raid_claim', {}, 'Rien à récupérer');
await as('Adr', 'pokepom_raid_hit', { dmg: 100 }); await as('Adr', 'pokepom_raid_hit', { dmg: 100 });
await as('Adr', 'pokepom_raid_hit', { dmg: 100 }, 'Trois attaques');
await run(`update pokepom_raids set hp = 50`);
await as('Zeste', 'pokepom_raid_hit', { dmg: 400 }).then((r) => ok(r.beaten && r.claimable, 'raid : boss tombé'));
await as('Adr', 'pokepom_raid_claim').then((r) => ok(r.reward === 1500 && !!r.boss, 'raid : récompense'));
await as('Adr', 'pokepom_raid_claim', {}, 'Déjà récupéré');
await as('Zeste', 'pokepom_raid_hit', { dmg: 10 }, 'déjà tombé');
// Anti-triche : score sans partie, trop rapide, renvoyé deux fois
await as('Zeste', 'score_submit', { game: 'snake', score: 5 }).then((r) => ok(/inconnue/.test(r?.error || ''), 'anti-triche : score sans partie'));
{ const g = await as('Zeste', 'game_start', { game: 'tetris' }); await as('Zeste', 'score_submit', { game: 'tetris', score: 500, token: g.token }).then((r) => ok(/durée/.test(r?.error || ''), 'anti-triche : trop rapide')); await as('Zeste', 'score_submit', { game: 'tetris', score: 1, token: g.token }).then((r) => ok(/déjà/.test(r?.error || ''), 'anti-triche : renvoi')); }
{ const g = await as('Zeste', 'game_start', { game: 'flappy' }); await as('Zeste', 'score_submit', { game: 'flappy', score: 3, token: g.token }).then((r) => ok(r?.best >= 3, 'anti-triche : petit score honnête accepté')); }
ok((await db.query(`select count(*)::int n from cheat_flags`)).rows[0].n >= 3, 'anti-triche : tentatives notées');
// Pomel Drive : fermé tant que la nouveauté n'est pas ouverte, chrono, permis et voitures par rang, classement du jour
await run(`insert into meta (key, value) values ('features_forced', '{"drive": false}') on conflict (key) do update set value = excluded.value`);
await as('Zeste', 'game_start', { game: 'drive' }, 'pas encore ouvert');
await as('Zeste', 'shop_buy', { id: 'car_kit_1' }, 'pas encore ouvert');
await run(`update meta set value = '{}' where key = 'features_forced'`);
await run(`update profiles set balance = balance + 200000 where id = '${ids.Zeste}'`);
await as('Zeste', 'shop_buy', { id: 'car_kit_2' }, 'Il te faut d’abord « Kit Rue »');
await as('Zeste', 'shop_buy', { id: 'car_kit_1' }).then((r) => ok(r.owned.includes('car_kit_1'), 'drive : kit acheté'));
await as('Zeste', 'shop_buy', { id: 'car_m_familiale' }, 'Permis requis : Pomel Drive en 1:30,00');
{ const g = await as('Zeste', 'game_start', { game: 'drive' }); await as('Zeste', 'score_submit', { game: 'drive', score: 5000, token: g.token }).then((r) => ok(/durée/.test(r?.error || ''), 'drive : chrono envoyé trop tôt refusé')); }
await play('Zeste', 'drive', 9500).then((r) => ok(/impossible/.test(r?.error || ''), 'drive : tour sous 30 s refusé'));
await play('Zeste', 'drive', 6000).then((r) => ok(r.best === 6000 && r.reward === 216, 'drive : tour en 1:00,00 accepté'));
ok((await db.query(`select label from tx where user_id = $1 and type = 'drive' order by at desc limit 1`, [ids.Zeste])).rows[0]?.label === 'Pomel Drive — 1:00,00', 'drive : libellé en chrono');
// Fantôme du n°1 : tracé gardé seulement s'il colle au meilleur chrono de la semaine (1:00,00 = 600 images)
{
  const fr = (n) => Array.from({ length: n }, (_, i) => [i, 0, 0, i]);
  await as('Zeste', 'drive_ghost_save', { track: 'verger', car: 'citadine', score: 5000, frames: fr(700) }).then((r) => ok(r.saved === false, 'fantôme : refusé si ce n’est pas le meilleur chrono'));
  await as('Zeste', 'drive_ghost_save', { track: 'verger', car: 'citadine', score: 6000, frames: fr(500) }).then((r) => ok(r.saved === false, 'fantôme : refusé si la durée ne colle pas'));
  await as('Zeste', 'drive_ghost_save', { track: 'verger', car: 'citadine', score: 6000, frames: fr(600) }).then((r) => ok(r.saved === true, 'fantôme : meilleur tour gardé'));
  await as('Zeste', 'drive_ghost_save', { track: 'verger', car: 'citadine', score: 6000, frames: fr(600) }).then((r) => ok(r.saved === false, 'fantôme : pas de doublon'));
  await as('Moka', 'drive_ghost_top', { track: 'verger' }).then((r) => ok(r.leader?.id === ids.Zeste && r.ghost?.f?.length === 600 && r.ghost.car === 'citadine', 'fantôme : n°1 et son tracé'));
  await as('Moka', 'drive_ghost_top', { track: 'quais' }).then((r) => ok(r.leader?.id === ids.Zeste && r.ghost === null, 'fantôme : rien sur un autre circuit'));
  ok((await db.query(`select count(*)::int n from drive_ghosts`)).rows[0].n === 1, 'fantôme : une ligne par joueur');
}
await as('Zeste', 'shop_buy', { id: 'car_m_familiale' }).then((r) => ok(r.owned.includes('car_m_familiale'), 'drive : voiture rang C achetée avec le permis'));
await as('Zeste', 'shop_buy', { id: 'car_m_limousine' }, 'Il te faut d’abord « Compacte ST (rang B) »');
await play('Zeste', 'drivedefi', 5500).then((r) => ok(r.best === 5500, 'défi du jour : score accepté'));
await as('Zeste', 'lb_game', { game: 'drivedefi', period: 'day' }).then((r) => ok(r[0]?.score === 5500, 'défi du jour : classement du jour'));
{ // fantôme du meilleur du jour (défi) : 5500 = 1:05,00 = 650 images
  const fr = (n) => Array.from({ length: n }, (_, i) => [i, 0, 0, i]);
  await as('Zeste', 'drive_ghost_save', { track: 'quais', car: 'compacte', score: 5500, frames: fr(650), game: 'drivedefi' }).then((r) => ok(r.saved === true, 'défi : fantôme du jour gardé'));
  await as('Moka', 'drive_ghost_top', { track: 'quais', game: 'drivedefi' }).then((r) => ok(r.leader?.id === ids.Zeste && r.ghost?.f?.length === 650 && r.ghost.car === 'compacte', 'défi : n°1 du jour et son tracé'));
  await as('Moka', 'drive_ghost_top', { track: 'verger' }).then((r) => ok(r.ghost?.f?.length === 600, 'défi : le fantôme de la semaine reste à part'));
}
await run(`update profiles set scores = jsonb_set(scores, '{drivedefi,day}', '"2000-01-01"') where id = '${ids.Zeste}'`);
await as('Zeste', 'lb_game', { game: 'drivedefi', period: 'day' }).then((r) => ok(!r.some((x) => x.id === ids.Zeste), 'défi du jour : remis à zéro le lendemain'));
await as('Zeste', 'lb_game', { game: 'drivedefi', period: 'all' }).then((r) => ok(r[0]?.score === 5500, 'défi du jour : record de saison gardé'));
// Records par circuit, entraînement, choix du fantôme
{
  const fr = (n) => Array.from({ length: n }, (_, i) => [i, 0, 0, i]);
  const lap = async (n, mode, track, score, err = null, car = 'citadine') => { const g = await as(n, 'game_start', { game: mode === 'libre' ? 'drive' : mode }); await run(`update game_sessions set started_at = now() - interval '5 minutes' where id = '${g.token}'`); return as(n, 'drive_submit', { mode, track, car, score, token: g.token }, err); };
  const money = async (n) => +(await db.query(`select balance from profiles where id = '${ids[n]}'`)).rows[0].balance;
  ok((await db.query(`select count(*)::int n from drive_tracks`)).rows[0].n === 24, 'circuits : 24 en base');
  const m0 = await money('Moka'), wk0 = JSON.stringify((await db.query(`select scores -> 'drive' s from profiles where id = '${ids.Moka}'`)).rows[0].s);
  await lap('Moka', 'libre', 'dunes', 5000).then((r) => ok(r.track_record === true && r.track_best === 5000 && r.track_rank === 1 && r.reward === 0, 'entraînement : record du circuit'));
  ok(await money('Moka') === m0 && JSON.stringify((await db.query(`select scores -> 'drive' s from profiles where id = '${ids.Moka}'`)).rows[0].s) === wk0, 'entraînement : ni Pomels ni classement de la semaine');
  await lap('Moka', 'libre', 'dunes', 4800).then((r) => ok(r.track_record === false && r.track_best === 5000, 'entraînement : un moins bon tour ne remplace pas le record'));
  await as('Moka', 'drive_record_ghost', { track: 'dunes', score: 5000, frames: fr(500) }).then((r) => ok(r.saved === false, 'record : tracé refusé si la durée ne colle pas'));
  await as('Moka', 'drive_record_ghost', { track: 'dunes', score: 5000, frames: fr(700) }).then((r) => ok(r.saved === true, 'record : tracé gardé'));
  await as('Zeste', 'drive_record_ghost', { track: 'dunes', score: 5000, frames: fr(700) }).then((r) => ok(r.saved === false, 'record : pas de tracé pour le record d’un autre'));
  await lap('Zeste', 'libre', 'dunes', 5200, null, 'familiale').then((r) => ok(r.track_rank === 1, 'record : nouveau n°1'));
  await as('Zeste', 'drive_lb', { track: 'dunes' }).then((r) => ok(r.length === 2 && r[0].id === ids.Zeste && r[0].car === 'familiale' && r[1].score === 5000, 'classement du circuit'));
  await as('Moka', 'drive_records_all').then((r) => ok(r.dunes?.me === 5000 && r.dunes.top === 5200 && r.dunes.pseudo === 'Zeste', 'tous les circuits : mon record et le n°1'));
  await as('Zeste', 'drive_ghost_list', { track: 'dunes', game: 'libre' }).then((r) => ok(r.length === 2 && r[0].has === false && r[1].has === true && !('f' in r[1]), 'fantômes : liste sans les tracés'));
  await as('Zeste', 'drive_ghost_of', { user: ids.Moka, track: 'dunes', game: 'libre' }).then((r) => ok(r?.f?.length === 700 && r.score === 5000, 'fantômes : tracé d’un joueur choisi'));
  await as('Moka', 'drive_ghost_list', { track: 'verger' }).then((r) => ok(r[0]?.id === ids.Zeste && r[0].has === true, 'fantômes : liste de la semaine'));
  await lap('Zeste', 'drive', 'dunesinv', 6100).then((r) => ok(r.week_best === 6100 && r.reward >= 0 && r.track_record === true, 'course de la semaine : compte aussi pour le circuit'));
  await lap('Moka', 'libre', 'lune', 5000, 'Circuit inconnu'); await lap('Moka', 'libre', 'dunes', 9500).then((r) => ok(r.cheat === true, 'entraînement : tour sous 30 s refusé'));
  { const g = await as('Moka', 'game_start', { game: 'drive' }); await as('Moka', 'drive_submit', { mode: 'libre', track: 'dunes', car: 'citadine', score: 5000, token: g.token }).then((r) => ok(/durée/.test(r?.error || ''), 'entraînement : chrono envoyé trop tôt refusé')); await run(`update game_sessions set started_at = now() - interval '5 minutes' where id = '${g.token}'`); }
  await as('Moka', 'drive_submit', { mode: 'libre', track: 'dunes', car: 'citadine', score: 5000 }).then((r) => ok(/inconnue/.test(r?.error || ''), 'entraînement : jeton obligatoire'));
  await run(`update profiles set banned = true where id = '${ids.Zeste}'`);
  await as('Moka', 'drive_lb', { track: 'dunes' }).then((r) => ok(r.length === 1 && r[0].id === ids.Moka, 'classement du circuit : sans les suspendus'));
  await run(`update profiles set banned = false where id = '${ids.Zeste}'`);
}
// Administration
await run(`update profiles set is_admin = true where id = '${ids.Adr}'`);
{ // effacer les scores Drive efface aussi les records de circuit
  await run(`insert into drive_records (track, user_id, score, car) values ('cimes', '${ids.Moka}', 4000, 'citadine')`); const keep = (await db.query(`select scores from profiles where id = '${ids.Moka}'`)).rows[0].scores;
  await as('Adr', 'admin_score_reset', { user: ids.Moka, game: 'drive' }); ok((await db.query(`select count(*)::int n from drive_records where user_id = '${ids.Moka}'`)).rows[0].n === 0, 'triche : records de circuit effacés avec les scores');
  await db.query(`update profiles set scores = $1 where id = $2`, [JSON.stringify(keep), ids.Moka]);
}
await as('Zeste', 'admin_stats', {}, 'Réservé');
await as('Adr', 'admin_stats').then((r) => ok(r.players >= 2 && r.flags_week >= 3, 'admin : statistiques'));
await as('Adr', 'admin_users', { q: 'zes' }).then((r) => ok(r.length === 1 && r[0].flags >= 3, 'admin : recherche de joueurs'));
{ const b0 = (await as('Zeste', 'me')).balance; await as('Adr', 'admin_adjust', { user: ids.Zeste, amount: 250, reason: 'Bug du verger' }); ok((await as('Zeste', 'me')).balance === b0 + 250, 'admin : ajustement de solde'); }
await as('Adr', 'admin_ban', { user: ids.Zeste, on: true });
await as('Zeste', 'me', {}, 'suspendu');
await as('Adr', 'admin_ban', { user: ids.Zeste, on: false });
await as('Zeste', 'me').then((r) => ok(!!r?.id, 'admin : suspension levée'));
{ const m = await as('Zeste', 'chat_send', { channel: 'general', text: 'message à modérer' }); await as('Adr', 'admin_chat_delete', { id: +m.id }); const l = await as('Zeste', 'chat_list', { channel: 'general' }); ok(l.some((x) => x.id === m.id && x.deleted), 'admin : message supprimé'); }
await as('Adr', 'admin_flags').then((r) => ok(r.log.length >= 4, 'admin : journal'));
await as('Zeste', 'inbox_list').then((r) => ok(r.unread >= 1, 'notifications : reçues'));
// Social : humeur, vitrine, réactions du fil, mentions, défis directs
await as('Adr', 'profile_mood', { emoji: '☕', text: 'Café puis réunion' }).then((r) => ok(r?.emoji === '☕', 'humeur du jour'));
await as('Adr', 'profile_mood', { emoji: '💣' }, 'inconnue');
await as('Zeste', 'profile_get', { id: ids.Adr }).then((r) => ok(r?.status?.text === 'Café puis réunion', 'humeur visible des autres'));
await as('Adr', 'profile_showcase', { ids: ['nimportequoi'] }, 'possèdes pas');
await as('Adr', 'profile_showcase', { ids: [] }).then((r) => ok(Array.isArray(r), 'vitrine'));
{ const f = (await as('Zeste', 'feed_list', { limit: 5 })).find((x) => x.actor_id === ids.Adr) || (await as('Zeste', 'feed_list', { limit: 50 }))[0];
  await as('Zeste', 'feed_react', { id: +f.id, emoji: '🔥' }).then((r) => ok((r.reactions['🔥'] || []).length === 1, 'réaction au fil'));
  await as('Zeste', 'feed_react', { id: +f.id, emoji: '🔥' }).then((r) => ok((r.reactions['🔥'] || []).length === 0, 'réaction retirée')); }
await as('Adr', 'chat_send', { channel: 'general', text: 'Coucou @Zeste, ça va ?' });
await as('Zeste', 'inbox_list').then((r) => ok(r.items.some((n) => n.kind === 'mention'), 'mention notifiée'));
{ const sc = (await db.query(`select scores from profiles where id = $1`, [ids.Adr])).rows[0].scores; const fresh = ['flappy', 'tetris', 'rer'].find((g) => !(sc[g]?.best > 0)); if (fresh) await as('Adr', 'duel_create', { to: ids.Zeste, game: fresh }, 'Fais d’abord'); }
{ const b0 = (await as('Adr', 'me')).balance;
  const d = await as('Adr', 'duel_create', { to: ids.Zeste, game: 'g2048', stake: 100 });
  ok(d?.target > 0 && (await as('Adr', 'me')).balance === b0 - 100, 'défi direct lancé avec mise');
  await as('Zeste', 'duels_list').then((r) => ok(r.incoming.length === 1, 'défi reçu'));
  const z0 = (await as('Zeste', 'me')).balance;
  await play('Zeste', 'g2048', d.target + 1);
  await as('Adr', 'duels_list').then((r) => ok(r.outgoing[0].status === 'won', 'défi relevé'));
  ok((await as('Zeste', 'me')).balance >= z0 + 350, 'défi : prime et double mise'); }
// Économie et événements
await as('Adr', 'admin_eco', { gain: 0.5, shop: 2, daily_total: 0 }).then((r) => ok(r.gain === 0.5 && r.shop === 2, 'économie : réglages'));
await play('Zeste', 'flappy', 10).then((r) => ok(r.reward === 20, 'économie : gains réduits de moitié'));
await as('Adr', 'admin_eco', { gain: 1, shop: 1, daily_total: 0 });
{ const now = Date.now();
  await as('Adr', 'admin_event_create', { kind: 'double', title: 'Happy hour Flappy', game: 'flappy', starts: new Date(now - 6e4).toISOString(), ends: new Date(now + 36e5).toISOString() });
  await play('Zeste', 'flappy', 10).then((r) => ok(r.reward === 80, 'événement : gains doublés'));
  const t = await as('Adr', 'admin_event_create', { kind: 'tournoi', title: 'Tournoi Tetris', game: 'tetris', starts: new Date(now - 6e4).toISOString(), ends: new Date(now + 36e5).toISOString(), prize: 1000 });
  await play('Zeste', 'tetris', 40);
  await as('Adr', 'events_list').then((r) => ok(r.find((e) => e.id === t.id)?.top[0]?.best === 40, 'tournoi : classement en direct'));
  const z0 = (await as('Zeste', 'me')).balance;
  await run(`update events set ends_at = now() - interval '1 minute' where id = ${t.id}`);
  await as('Adr', 'events_list');
  ok((await as('Zeste', 'me')).balance === z0 + 1000, 'tournoi : prix versé au premier');
  await as('Adr', 'admin_event_create', { kind: 'objectif', title: 'Objectif étage', starts: new Date(now - 36e5).toISOString(), ends: new Date(now + 6e4).toISOString(), goal: 1000, prize: 100 });
  await run(`insert into tx (user_id, amount, type, label, at) values ('${ids.Zeste}', 2000, 'snake', 'test', now() - interval '5 seconds'), ('${ids.Adr}', 10, 'snake', 'test', now() - interval '5 seconds')`);
  await run(`update events set ends_at = now() - interval '1 second' where kind = 'objectif'`);
  const a0 = (await as('Adr', 'me')).balance; await as('Adr', 'events_list');
  const a1 = (await as('Adr', 'me')).balance;
  ok(a1 === a0 + 100, 'objectif collectif : récompense');
  await as('Adr', 'events_list').then((r) => ok(r.some((e) => e.title === 'Tournoi du vendredi'), 'tournoi du vendredi programmé')); }
// Titres : autant qu'on veut sur le profil, un principal
await run(`update profiles set owned = owned || '["t_rerc","t_pepin","t_zeste"]'::jsonb where id = '${ids.Adr}'`);
await as('Adr', 'equip', { slot: 'title', item_id: 't_rerc' });
await as('Adr', 'title_show', { item_id: 't_pepin', on: true });
await as('Adr', 'title_show', { item_id: 't_zeste', on: true }).then((r) => ok(r.titles?.length === 3 && r.titles[0] === r.title, 'titres : 3 affichés, principal en tête'));
await as('Adr', 'equip', { slot: 'title', item_id: 't_pepin' }).then((r) => ok(r.titles.length === 3 && r.titles[0] === r.title, 'titres : l’ancien principal reste affiché'));
await as('Adr', 'title_show', { item_id: 't_zeste', on: false }).then((r) => ok(r.titles.length === 2, 'titres : masquer'));
await as('Adr', 'title_show', { item_id: 'nope', on: true }, 'possèdes pas');
await as('Zeste', 'profile_get', { id: ids.Adr }).then((r) => ok((r.titles || r.profile?.titles || []).length === 2, 'titres visibles par les autres'));
// Fermer un jeu temporairement (admin)
await run(`update profiles set is_admin = true where id = '${ids.Adr}'`);
await as('Zeste', 'admin_game', { game: 'rer', open: false }, 'Réservé');
await as('Adr', 'admin_game', { game: 'rer', open: false }).then((r) => ok(Array.isArray(r) && r.includes('rer'), 'jeu fermé'));
await as('Zeste', 'game_start', { game: 'rer' }, 'fermé temporairement');
await as('Zeste', 'score_submit', { game: 'rer', score: 10, token: null }).then((r) => ok(/fermé/.test(r?.error || ''), 'score refusé sur un jeu fermé'));
await as('Zeste', 'features_state').then((r) => ok(r.games_closed?.includes('rer'), 'liste des jeux fermés'));
for (let d = 0; d < 12; d++) {
  await run(`update profiles set bp = jsonb_set(bp, '{today}', jsonb_build_object('day', _day()::text, 'game', 'rer', 'threshold', 5, 'done', false, 'rerolls', ${d})) where id = '${ids.Zeste}'`);
  const t = await as('Zeste', 'bp_state');
  if (t.today.game === 'rer') { ok(false, 'Battle Pass : défi sur un jeu fermé'); break; }
}
ok(true, 'Battle Pass : pas de défi sur un jeu fermé');
await as('Adr', 'admin_game', { game: 'rer', open: true }).then((r) => ok(!r.includes('rer'), 'jeu rouvert'));
await as('Zeste', 'game_start', { game: 'rer' }).then((r) => ok(!!r?.token, 'jeu rouvert : partie possible'));
// Wrapped
await as('Adr', 'wrapped', { season: 's4' }).then((r) => ok(r?.earned > 0, 'wrapped'));
await as('Adr', 'wrapped', { season: 's3' }, 'Relie');
// S3
if (ext.pgcrypto) {
  await run(`insert into s3_archive (pseudo_lower, pseudo, pw_hash, wrapped) values ('ancien', 'Ancien', crypt('demo', gen_salt('bf')), '{"earned": 1000, "rank": 2, "avatar": {"bg": "#1A1510", "shapes": [{"t": "diamond", "x": 50, "y": 50, "w": 20, "h": 30, "c": "#ff88aa", "o": 0.8}]}}')`);
  await run(`update profiles set avatar = '{"bg":"#FF7C86","shapes":[]}' where id = '${ids.Adr}'`);
  await as('Adr', 's3_link', { pseudo: 'Ancien', password: 'nope' }).then((r) => ok(/introuvable/.test(r?.error || ''), 'S3 : mauvais mot de passe'));
  for (let i = 0; i < 4; i++) await as('Adr', 's3_link', { pseudo: 'Ancien', password: 'x' + i });
  await as('Adr', 's3_link', { pseudo: 'Ancien', password: 'demo' }, 'Trop d’essais');
  await run(`delete from s3_link_attempts`);
  await as('Adr', 's3_link', { pseudo: 'Ancien', password: 'demo' }).then((r) => ok(r?.veteran === true, 'liaison S3'));
  const pr = (await db.query(`select owned, avatar from profiles where id = $1`, [ids.Adr])).rows[0];
  ok(pr.owned.includes('v_s3_podium') && pr.owned.includes('v_s3_top10') && !pr.owned.includes('v_s3_champion'), 'S3 : titres selon le rang');
  ok(pr.avatar?.shapes?.[0]?.t === 'diamond', 'S3 : avatar repris');
  await as('Zeste', 's3_link', { pseudo: 'Ancien', password: 'demo' }, 'déjà relié');
  await as('Adr', 'wrapped', { season: 's3' }).then((r) => ok(r?.rank === 2, 'wrapped S3'));
  // Admin : relier un compte S3 sans mot de passe, mot de passe provisoire
  await run(`insert into s3_archive (pseudo_lower, pseudo, pw_hash, wrapped) values ('oublie', 'Oublie', crypt('perdu', gen_salt('bf')), '{"earned": 10, "rank": 14}')`);
  await as('Zeste', 'admin_s3_list', {}, 'Réservé');
  await as('Adr', 'admin_s3_list').then((r) => ok(r.some((x) => x.pseudo === 'Oublie' && !x.linked) && !JSON.stringify(r).includes('pw_hash') && !JSON.stringify(r).includes('$2'), 'admin S3 : liste sans mots de passe'));
  const zb = (await db.query(`select balance from profiles where id = $1`, [ids.Zeste])).rows[0].balance;
  await as('Adr', 'admin_s3_link', { user: ids.Zeste, s3: 'Oublie' }).then((r) => ok(r?.ok && r.s3 === 'Oublie', 'admin S3 : liaison'));
  const zp = (await db.query(`select s3, balance, owned from profiles where id = $1`, [ids.Zeste])).rows[0];
  ok(zp.s3?.pseudo === 'Oublie' && Number(zp.balance) === Number(zb) + 5000 && zp.owned.includes('v_s3'), 'admin S3 : récompenses');
  await as('Adr', 'admin_s3_link', { user: ids.Zeste, s3: 'Oublie' }, 'déjà relié');
  await as('Adr', 'admin_s3_list').then((r) => ok(r.find((x) => x.pseudo === 'Oublie')?.linked_to?.pseudo === 'Zeste', 'admin S3 : liaison visible'));
  await run(`update auth.users set encrypted_password = crypt('ancien', gen_salt('bf')) where id = '${ids.Zeste}'`);
  await as('Zeste', 'admin_set_password', { user: ids.Adr, password: 'piratage' }, 'Réservé');
  await as('Adr', 'admin_set_password', { user: ids.Zeste, password: '123' }, '6 à 72');
  await as('Adr', 'admin_set_password', { user: ids.Adr, password: 'provisoire' }, 'toi-même');
  await as('Adr', 'admin_set_password', { user: ids.Zeste, password: 'provisoire1' }).then((r) => ok(r?.ok, 'mot de passe provisoire'));
  ok((await db.query(`select encrypted_password = crypt('provisoire1', encrypted_password) ok from auth.users where id = $1`, [ids.Zeste])).rows[0].ok, 'mot de passe provisoire : bcrypt valide');
}
// Semaine suivante : versement des primes
await run(`update meta set value = '"2000-W01"' where key = 'week'`);
await run(`update profiles set scores = jsonb_set(scores, '{snake,week}', '"2000-W01"') where scores ? 'snake'`);
const before = (await as('Adr', 'me')).balance;
await run(`update meta set value = '"2000-W01"' where key = 'week'`);
const after = (await as('Adr', 'me')).balance;
ok(after - before === 3000, 'prime hebdo');
// Sans session
await as('nobody', 'me', {}, 'Session expirée');

// ═══ Sécurité (repasse avant l'ouverture) ═══
// Supabase ouvre d'office les tables et fonctions aux rôles du navigateur (clé publique) : on simule
// ces droits, on relance le schéma, et il doit tout refermer.
await run(`grant usage on schema public, auth to anon, authenticated;
  grant all on all tables in schema public to anon, authenticated;
  grant all on all sequences in schema public to anon, authenticated;
  grant execute on all functions in schema public to anon, authenticated;`);
try { await run(schema); passes++; } catch (e) { fails++; console.log('✗ relance avec les droits Supabase :', e.message); }
async function asRole(role, name, sql) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [ids[name] || '']);
  await run(`set role ${role}`);
  try { return { rows: (await db.query(sql)).rows }; } catch (e) { return { error: e.message }; } finally { await run('reset role'); }
}
const denied = (r) => /permission denied/i.test(r?.error || '');
for (const [role, sql] of [
  ['anon', `update roulette_prizes set amount = 1000000`],
  ['anon', `update games set cap = 999999, per_point = 1000`],
  ['authenticated', `update catalog set price = 0`],
  ['authenticated', `delete from stations`],
  ['authenticated', `insert into tx (user_id, amount, type, label) values ('${ids.Zeste}', 1000000, 'admin', 'x')`],
  ['authenticated', `update profiles set balance = 99999999, is_admin = true`],
  ['authenticated', `select pw_hash from s3_archive`],
  ['authenticated', `select * from kv`],
  ['anon', `select * from chat_messages`],
  ['authenticated', `select from_hand from pfc`],
  ['authenticated', `select _credit('${ids.Zeste}', 1000000, 'x', 'x')`],
  ['anon', `select me()`],
]) ok(denied(await asRole(role, 'Zeste', sql)), `droits : refusé (${role}) → ${sql.slice(0, 50)}`);
ok(!(await asRole('authenticated', 'Zeste', `select id, text, reactions from chat_messages limit 1`)).error, 'droits : chat lisible pour le temps réel');
ok(!(await asRole('authenticated', 'Zeste', `select id, kind, text from feed limit 1`)).error, 'droits : fil lisible pour le temps réel');
{ const r = await asRole('authenticated', 'Moka', `select id, status, to_hand from pfc`); ok(!r.error && r.rows.length >= 1, 'droits : PFC lisible sans la main adverse'); }
{ const r = await asRole('authenticated', 'Zeste', `select id from pfc`); ok(!r.error && r.rows.length === 0, 'droits : PFC des autres invisible'); }
ok(!(await asRole('authenticated', 'Zeste', `select me()`)).error, 'droits : fonctions ouvertes aux joueurs connectés');
ok(!(await asRole('anon', '', `select pseudo_available('nouveau')`)).error, 'droits : pseudo libre vérifiable avant inscription');

// Gains « offerts par la maison » : plafonnés par jour, même entre deux complices
const txSum = async (name, where) => Number((await db.query(`select coalesce(sum(amount), 0)::bigint s from tx where user_id = $1 and ${where}`, [ids[name]])).rows[0].s);
await run(`update profiles set balance = balance + 100000 where id in ('${ids.Moka}', '${ids.Zeste}')`);
await play('Moka', 'snake', 5);
await as('Moka', 'duel_create', { to: ids.Zeste, game: 'snake', stake: 2000 });
await as('Moka', 'duel_create', { to: ids.Zeste, game: 'snake', stake: 2000 });
await play('Zeste', 'snake', 6);
ok(await txSum('Zeste', `type = 'duel' and label = 'Défi relevé'`) === 7100, 'défis : la mise revient, prime de la maison plafonnée à 3 000 par jour');
{ const b1 = await as('Moka', 'bet_create', { question: 'Café ce matin ?', opt1: 'Oui', opt2: 'Non', odds1: 3, odds2: 3 });
  await as('Zeste', 'bet_place', { id: b1.id, choice: 1, amount: 5000 });
  await as('Moka', 'bet_close', { id: b1.id, winner: 1 });
  const b2 = await as('Moka', 'bet_create', { question: 'Thé ce soir ?', opt1: 'Oui', opt2: 'Non', odds1: 3, odds2: 3 });
  await as('Zeste', 'bet_place', { id: b2.id, choice: 1, amount: 5000 });
  const z1 = (await as('Zeste', 'me')).balance;
  await as('Moka', 'bet_close', { id: b2.id, winner: 1 });
  ok((await as('Zeste', 'me')).balance === z1 + 5000, 'paris : gain plafonné à 5 000 par jour, la mise revient');
  ok(await txSum('Moka', `label like 'Commission pari%'`) === 2000, 'paris : commission plafonnée à 2 000 par jour'); }
for (let i = 0; i < 2; i++) {
  await run(`update profiles set mission_day = null where id = '${ids.Moka}'`);
  const q = await as('Moka', 'quete_create', { target: ids.Zeste, text: 'Quête ' + i, reward: 5000 });
  await as('Zeste', 'quete_done', { id: q.id });
  await as('Moka', 'quete_validate', { id: q.id, ok: true });
}
ok(await txSum('Zeste', `label like 'Mission réussie%'`) === 5000, 'quêtes : récompenses plafonnées à 5 000 par jour');
ok(await txSum('Moka', `label = 'Bonus créateur de mission'`) === 2500, 'quêtes : bonus créateur plafonné à 2 500 par jour');
// Verger : appeler la synchro en boucle ne fabrique plus de pépins ; échange plafonné
await as('Moka', 'jardin_sync', { gained: 0 });
{ const s0 = (await as('Moka', 'jardin_get')).seeds;
  for (let i = 0; i < 5; i++) await as('Moka', 'jardin_sync', { gained: 99999 });
  ok((await as('Moka', 'jardin_get')).seeds - s0 < 50, 'verger : pas de pépins gratuits en boucle'); }
await run(`update profiles set jardin = jsonb_set(jardin, '{seeds}', '1000000') where id = '${ids.Moka}'`);
await as('Moka', 'jardin_exchange', { pomels: 2000 }).then((r) => ok(r?.seeds === 800000, 'verger : échange'));
await as('Moka', 'jardin_exchange', { pomels: 2000 }, 'il te reste 1 000');
await as('Moka', 'jardin_exchange', { pomels: 1000 });
await as('Moka', 'jardin_exchange', { pomels: 1 }, 'déjà échangé');
// Réactions et salons : uniquement ceux de la liste (sinon le texte finirait tel quel dans la page des autres)
await as('Zeste', 'chat_react', { id: m.id, emoji: '<img src=x onerror=alert(1)>' }, 'Réaction inconnue');
await as('Zeste', 'proverbe_react', { emoji: '<b>' }, 'Réaction inconnue');
await as('Zeste', 'chat_send', { channel: '<script>', text: 'x' }, 'Salon inconnu');
// PokePom : pas d'écriture sur la racine des données partagées ni de clé bizarre
await as('Zeste', 'kv_set', { key: 'pokepom_pvp', value: null }, 'interdite');
await as('Zeste', 'kv_set', { key: 'pommon_league_%', value: null }, 'interdite');
await as('Zeste', 'kv_set', { key: 'pokepom_battles/<img>', value: { a: 1 } }, 'interdite');
await as('Zeste', 'kv_set', { key: 'pokepom_pvp/' + ids.Zeste, value: { elo: 1000 } }).then((r) => ok(r === true, 'pokepom : son entrée partagée reste modifiable'));
await as('Adr', 'kv_tree', { path: 'pommon_league_lb' }).then((r) => ok(r && Object.keys(r).length === 2, 'pokepom : données partagées intactes'));
// Anti-flood : 60 parties lancées par minute au plus, 30 signalements anti-triche par heure au plus
{ let n = 0;
  for (let i = 0; i < 61; i++) { const r = await as('Moka', 'game_start', { game: 'flappy' }, i === 60 ? 'Doucement' : null); if (r?.token) n++; }
  ok(n === 60, 'anti-flood : 60 parties par minute');
  await run(`delete from game_sessions where user_id = '${ids.Moka}'`); }
for (let i = 0; i < 35; i++) await as('Moka', 'score_submit', { game: 'snake', score: 1 });
ok((await db.query(`select count(*)::int n from cheat_flags where user_id = $1`, [ids.Moka])).rows[0].n === 30, 'anti-flood : 30 signalements par heure');
// Saison 3 : essais limités aussi par compte visé (contre les comptes multiples) ; mot de passe provisoire en bcrypt coût 10
if (ext.pgcrypto) {
  ok(/^\$2[ab]\$10\$/.test((await db.query(`select encrypted_password p from auth.users where id = $1`, [ids.Zeste])).rows[0].p), 'mot de passe provisoire : bcrypt coût 10');
  await run(`insert into s3_archive (pseudo_lower, pseudo, pw_hash, wrapped) values ('cible', 'Cible', crypt('secret', gen_salt('bf')), '{"earned": 5, "rank": 30}')`);
  await signup('Pirate1'); await signup('Pirate2');
  for (const p of ['Pirate1', 'Pirate2']) for (let i = 0; i < 5; i++) await as(p, 's3_link', { pseudo: 'Cible', password: 'essai' + i });
  await as('Moka', 's3_link', { pseudo: 'Cible', password: 'secret' }, 'Trop d’essais sur ce compte');
  await run(`delete from s3_link_attempts`);
  await as('Moka', 's3_link', { pseudo: 'Cible', password: 'secret' }).then((r) => ok(r?.veteran === true, 'S3 : liaison possible après la pause'));
}

// ═══ Deuxième passe : ce qu'un collègue développeur tenterait (console du navigateur, appels directs) ═══
await run(`update meta set value = to_jsonb(now() - interval '400 days') where key = 'launch_at'`);
const bal = async (n) => Number((await db.query(`select balance from profiles where id = $1`, [ids[n]])).rows[0].balance);
// Inscription : pas de lettres étrangères qui imitent un pseudo ; adresse de connexion liée au pseudo ; pas de compte anonyme
{ const tryUser = async (meta, ...email) => {
    try {
      await db.query(`insert into auth.users (id, raw_user_meta_data${email.length ? ', email' : ''}) values ($1, $2${email.length ? ', $3' : ''})`, [crypto.randomUUID(), meta, ...email]);
      return 'ok';
    } catch (e) { return e.message; }
  };
  ok((await tryUser({ pseudo: 'Аdr' })).includes('Pseudo invalide'), 'inscription : « Аdr » en cyrillique refusé');
  await run(`alter table auth.users add column if not exists email text`);
  const mail = (p) => 'p' + Buffer.from(p.trim().toLowerCase(), 'utf8').toString('hex').slice(0, 56) + '@joueurs.pomel.app';
  ok((await tryUser({ pseudo: 'Fantome' }, 'pirate@exemple.com')).includes('Inscription refusée'), 'inscription : adresse inventée refusée');
  ok((await tryUser({ pseudo: 'Fantome' }, mail('Autre'))).includes('Inscription refusée'), 'inscription : adresse d’un autre pseudo refusée');
  ok((await tryUser({ pseudo: 'Fantome' }, null)).includes('Inscription refusée'), 'inscription : compte anonyme refusé');
  ok((await tryUser({ pseudo: 'Fantome' }, mail('Fantome'))) === 'ok', 'inscription : adresse du site acceptée');
  ok((await tryUser({ pseudo: 'Zoé Lumière' }, mail('Zoé Lumière'))) === 'ok', 'inscription : pseudo avec accents accepté');
  await run(`alter table auth.users drop column email`); }
// Co-admin : ne peut ni retirer le rôle d'Adr, ni le suspendre, ni changer son mot de passe ; Adr garde la main
await signup('Coadmin');
await as('Adr', 'admin_set_admin', { user: ids.Coadmin, on: true });
await as('Coadmin', 'admin_set_admin', { user: ids.Adr, on: false }, 'plus ancien');
await as('Coadmin', 'admin_ban', { user: ids.Adr, on: true }, 'plus ancien');
if (ext.pgcrypto) await as('Coadmin', 'admin_set_password', { user: ids.Adr, password: 'vole1234' }, 'retire-lui');
ok((await db.query(`select is_admin and not banned ok from profiles where id = $1`, [ids.Adr])).rows[0].ok, 'admin : le compte d’Adr reste admin et actif');
await as('Adr', 'admin_set_admin', { user: ids.Coadmin, on: false }).then((r) => ok(r?.is_admin === false, 'admin : Adr peut retirer le rôle d’un co-admin'));
// Missions : celui qui les réalise touche 5 000 Pomels par jour au plus (sinon des complices créent des missions sans fin)
for (const n of ['Mis1', 'Mis2', 'Mis3', 'Preneur']) await signup(n);
{ const b0 = await bal('Preneur');
  for (const c of ['Mis1', 'Mis2', 'Mis3']) {
    const m = await as(c, 'mission_create', { text: 'Apporte un café', reward: 5000 });
    await as('Preneur', 'mission_complete', { id: m.id });
    await as(c, 'mission_validate', { id: m.id, ok: true });
  }
  ok(await bal('Preneur') - b0 === 5000, 'missions : 5 000 Pomels par jour au plus pour qui les réalise'); }
// Monop' : vitrine du jour à -25 %, colis mystère une fois par jour
{ await signup('Client'); await run(`update profiles set balance = 300000 where pseudo = 'Client'`);
  const d = await as('Client', 'shop_deals'); ok(d?.ids?.length === 3 && d.off === 25, 'vitrine : 3 objets à -25 %');
  const it = (await db.query(`select price from catalog where id = $1`, [d.ids[0]])).rows[0];
  const b0 = await bal('Client'); await as('Client', 'shop_buy', { id: d.ids[0] });
  ok(b0 - await bal('Client') === Math.ceil(Number(it.price) * 0.75 / 50) * 50, 'vitrine : le prix réduit est appliqué par le serveur');
  const m = await as('Client', 'shop_mystery'); ok(m?.item && m.me.owned.includes(m.item), 'colis mystère : un objet reçu');
  await as('Client', 'shop_mystery', {}, 'Un colis mystère par jour');
  ok((await as('Client', 'shop_deals')).mystery_done === true, 'colis mystère : marqué comme ouvert'); }
// Édition limitée : achetable avant sa date, refusée après
{ await as('Client', 'shop_buy', { id: 'x_noel_f' }).then((r) => ok(r?.owned?.includes('x_noel_f'), 'édition limitée : achetable pendant la période'));
  await run(`update catalog set until = current_date - 2 where id = 'x_noel_t'`);
  await as('Client', 'shop_buy', { id: 'x_noel_t' }, 'Édition limitée terminée'); }
// Virements : 20 par heure, 10 000 envoyés et 20 000 reçus par jour au plus (contre les comptes secondaires vidés vers un seul)
for (const n of ['Alt1', 'Alt2', 'Alt3', 'Principal']) await signup(n);
await run(`update profiles set balance = 50000 where pseudo in ('Alt1', 'Alt2', 'Alt3')`);
for (let i = 0; i < 20; i++) await as('Alt3', 'transfer', { to: ids.Moka, amount: 1 });
await as('Alt3', 'transfer', { to: ids.Moka, amount: 1 }, 'Doucement');
await as('Alt1', 'transfer', { to: ids.Principal, amount: 10000 });
await as('Alt1', 'transfer', { to: ids.Principal, amount: 1 }, '10 000 Pomels envoyés');
await as('Alt2', 'transfer', { to: ids.Principal, amount: 10000 });
await run(`update profiles set earn_day = '{}' where pseudo = 'Alt1'`);
await as('Alt1', 'transfer', { to: ids.Principal, amount: 1 }, 'ne peut plus recevoir');
ok(await bal('Principal') === 2500 + 20000, 'virements : 20 000 reçus par jour au plus');
// Scores : Snake 400 au plus (grille 20 × 20) ; une partie compte 2 heures au plus ; score très élevé signalé aux admins
await signup('Patient');
await play('Patient', 'snake', 401).then((r) => ok(r?.error?.includes('grille'), 'snake : 401 refusé'));
await play('Patient', 'flappy', 9000).then((r) => ok(r?.error?.includes('durée'), 'partie ouverte depuis 30 h : compte 2 h au plus'));
await play('Patient', 'flappy', 1500).then((r) => ok(r && !r.error, 'flappy 1 500 : accepté'));
await play('Patient', 'flappy', 2000).then((r) => ok(r?.frozen, 'flappy 2 000 : gelé'));
ok((await db.query(`select count(*)::int n from cheat_flags where user_id = $1 and status = 'gelé'`, [ids.Patient])).rows[0].n === 1, 'score très élevé : gelé pour les admins');
// Classements : un compte suspendu disparaît des classements ; un admin peut effacer les scores d'un tricheur
await signup('Triche');
await play('Triche', 'snake', 120);
const inLb = async () => ((await as('Adr', 'lb_game', { game: 'snake', period: 'week' })) || []).some((p) => p.id === ids.Triche);
ok(await inLb(), 'classement : score du joueur présent');
await as('Adr', 'admin_ban', { user: ids.Triche, on: true });
ok(!(await inLb()), 'classement : compte suspendu caché');
ok(!((await as('Adr', 'lb_general', {})) || []).some((p) => p.id === ids.Triche), 'classement général : compte suspendu caché');
await as('Adr', 'admin_ban', { user: ids.Triche, on: false });
await as('Zeste', 'admin_score_reset', { user: ids.Triche }, 'Réservé aux admins');
await play('Triche', 'tetris', 20);
await as('Adr', 'admin_score_reset', { user: ids.Triche, game: 'snake' }).then((r) => ok(r?.ok === true, 'admin : score Serpent du tricheur effacé'));
{ const sc = (await db.query(`select scores from profiles where id = $1`, [ids.Triche])).rows[0].scores; ok(!sc.snake && sc.tetris, 'effacement par jeu : les autres jeux restent'); }
await as('Adr', 'admin_score_reset', { user: ids.Triche, game: 'pasunjeu' }, 'Jeu inconnu');
await as('Adr', 'admin_score_reset', { user: ids.Triche }).then((r) => ok(r?.ok === true, 'admin : scores du tricheur effacés'));
ok(!(await inLb()), 'classement : plus de place après effacement');
// Tournoi : un compte suspendu ne touche pas le prix, le suivant le reçoit
{ const e = (await db.query(`insert into events (kind, title, game, starts_at, ends_at, prize) values ('tournoi', 'Tournoi test', 'snake', now() - interval '2 days', now() - interval '1 day', 3000) returning id`)).rows[0].id;
  await run(`insert into event_scores (event_id, user_id, best) values (${e}, '${ids.Triche}', 999), (${e}, '${ids.Patient}', 10)`);
  await as('Adr', 'admin_ban', { user: ids.Triche, on: true });
  await run(`select _events_tick()`);
  const got = async (n) => Number((await db.query(`select coalesce(sum(amount), 0) s from tx where user_id = $1 and type = 'event' and label like 'Tournoi test%'`, [ids[n]])).rows[0].s);
  ok(await got('Triche') === 0 && await got('Patient') === 3000, 'tournoi : le compte suspendu ne touche rien, le suivant gagne');
  await as('Adr', 'admin_ban', { user: ids.Triche, on: false }); }
// PokePom : données partagées bornées (taille, rythme, nombre d'entrées) ; sa propre sauvegarde n'est pas concernée
await signup('Spam');
await as('Spam', 'kv_set', { key: 'pokepom_pvp/' + ids.Spam, value: { big: 'x'.repeat(210000) } }, 'trop lourde');
{ let n = 0;
  for (let i = 0; i < 121; i++) { const r = await as('Spam', 'kv_set', { key: 'pokepom_pvp/' + ids.Spam, value: { elo: i } }, i === 120 ? 'trop vite' : null); if (r === true) n++; }
  ok(n === 120, 'pokepom : 120 écritures partagées par minute'); }
await run(`delete from rl where user_id = '${ids.Spam}'`);
await run(`insert into kv (key, value, by_user) select 'pokepom_battles/spam' || g, '1', '${ids.Spam}' from generate_series(1, 300) g`);
await as('Spam', 'kv_set', { key: 'pokepom_battles/encore', value: { a: 1 } }, 'Trop de données');
await as('Spam', 'kv_set', { key: 'pokepom_pvp/' + ids.Spam, value: { elo: 5 } }).then((r) => ok(r === true, 'pokepom : mise à jour de son entrée toujours possible'));
await as('Spam', 'kv_set', { key: 'pommon/' + ids.Spam, value: { save: 1 } }).then((r) => ok(r === true, 'pokepom : sa sauvegarde n’est pas limitée'));
await run(`delete from kv where key like 'pokepom_battles/spam%'`);
// Chat : 40 dessins et 400 messages par 24 h au plus
await signup('Bavard');
await run(`insert into chat_messages (channel, user_id, text, drawing, at) select 'general', '${ids.Bavard}', '', '{"l":[]}', now() - interval '1 hour' from generate_series(1, 40)`);
await as('Bavard', 'chat_send', { channel: 'general', text: '', drawing: { l: [] } }, '40 dessins');
await as('Bavard', 'chat_send', { channel: 'general', text: 'salut' }).then((r) => ok(!!r, 'chat : message texte toujours possible'));
await run(`insert into chat_messages (channel, user_id, text, at) select 'general', '${ids.Bavard}', 'x', now() - interval '1 hour' from generate_series(1, 360)`);
await as('Bavard', 'chat_send', { channel: 'general', text: 'encore' }, '400 messages');
// Verger : 50 arbres par jour au plus
await signup('Planteur');
await run(`update profiles set jardin = jsonb_set(jardin, '{seeds}', '1000000') where id = '${ids.Planteur}'`);
await run(`insert into orchard_trees (user_id, x, y, seed, week) select '${ids.Planteur}', 0.5, 0.5, 1, _week() from generate_series(1, 50)`);
await as('Planteur', 'orchard_plant', { x: 0.2, y: 0.2 }, '50 arbres');
// Carrière : 40 parties libres par jour, 400 badges au plus
await signup('Carrier');
for (let k = 0; k < 11; k++) await as('Carrier', 'carriere_submit', { ranked: false, choices: [], result: { fin: 'fin' + k, score: 10 }, flags: Array.from({ length: 200 }, (_, i) => `b${k}_${i}`) });
ok((await db.query(`select jsonb_array_length(carriere_reg -> 'badges') n from profiles where id = $1`, [ids.Carrier])).rows[0].n === 400, 'carrière : 400 badges au plus');
await run(`insert into carriere_runs (user_id, day, ranked, score, fin) select '${ids.Carrier}', _day(), false, 1, 'x' from generate_series(1, 29)`);
await as('Carrier', 'carriere_submit', { ranked: false, choices: [], result: { fin: 'x', score: 1 }, flags: [] }, '40 parties libres');

// Défi du jour Drive : top 3 de la veille payé au changement de jour, avec notification (déc. 2026)
{ await signup('Pilote1'); await signup('Pilote2'); await signup('Pilote3'); await signup('Pilote4');
  const hier = (await db.query(`select (_day() - 1)::text d`)).rows[0].d;
  for (const [n, sc] of [['Pilote1', 7000], ['Pilote2', 8000], ['Pilote3', 6000], ['Pilote4', 5000]])
    await run(`update profiles set scores = jsonb_set(scores, '{drivedefi}', '{"best":${sc},"week":"x","week_best":${sc},"day":"${hier}","day_best":${sc}}') where id = '${ids[n]}'`);
  await run(`insert into meta (key, value) values ('day', to_jsonb('${hier}'::text)) on conflict (key) do update set value = excluded.value`);
  await run(`select _tick()`);
  const g = (n) => db.query(`select coalesce(sum(amount), 0)::int s from tx where user_id = $1 and type = 'defi_jour'`, [ids[n]]).then((r) => r.rows[0].s);
  ok((await g('Pilote2')) === 1000 && (await g('Pilote1')) === 600 && (await g('Pilote3')) === 300 && (await g('Pilote4')) === 0, 'défi du jour : 1 000 / 600 / 300 au top 3 de la veille');
  ok((await db.query(`select count(*)::int n from inbox where user_id = $1 and kind = 'prime'`, [ids.Pilote2])).rows[0].n === 1, 'défi du jour : notification au gagnant');
  await run(`select _tick()`);
  ok((await g('Pilote2')) === 1000, 'défi du jour : payé une seule fois');
}
// Primes hebdo : une notification récapitulative par joueur
{ await run(`update meta set value = to_jsonb('2000-W01'::text) where key = 'week'`);
  await run(`update profiles set scores = jsonb_set(scores, '{snake}', '{"best":10,"week":"2000-W01","week_best":10}') where id = '${ids.Pilote4}'`);
  await run(`select _tick()`);
  const r = (await db.query(`select text from inbox where user_id = $1 and kind = 'prime' order by id desc limit 1`, [ids.Pilote4])).rows[0];
  ok(!!r && /Classements de la semaine/.test(r.text), 'primes hebdo : notification récapitulative');
  { const rr = (await db.query(`select amount, label from tx where user_id = $1 and type = 'weekly'`, [ids.Pilote4])).rows; ok(rr.length === 1 && [3000, 2000, 1500, 750][+rr[0].label.split('#')[1] - 1] === rr[0].amount, 'primes hebdo : nouveau barème 3 000 / 2 000 / 1 500 / 750'); }
}
// Admin : économie jour par jour et export
{ await run(`update profiles set is_admin = true where id = '${ids.Adr}'`);
  const e = await as('Adr', 'admin_daily', { days: 14 });
  ok(Array.isArray(e.days) && e.days.length >= 1 && e.days[0].created >= 0 && Array.isArray(e.weeks), 'admin : économie jour par jour');
  const x = await as('Adr', 'admin_tx_export', { days: 14 });
  ok(Array.isArray(x) && x.length > 10 && x[0].length === 5, 'admin : export des transactions');
  await as('Pilote4', 'admin_daily', { days: 14 }, 'admin');
}
// Économie : roulette, gains des jeux
ok((await db.query(`select round(sum(amount * weight)::numeric / sum(weight)) m from roulette_prizes`)).rows[0].m == 2138, 'roulette : moyenne inchangée (≈ 2 140)');
ok((await db.query(`select cap from games where id = 'g2048'`)).rows[0].cap === 6500, 'jeux : plafond 6 500');

// ── Améliorations de fin décembre 2026 ──
{ await signup('Nova'); await signup('Rival'); const q1 = async (sql) => (await db.query(sql)).rows[0];
  const won = async (n) => +(await q1(`select won from profiles where id = '${ids[n]}'`)).won;
  // Pomels gagnés : tout sauf les virements ; les mises comptent en net, les remboursements pas du tout
  ok(await won('Nova') === 2500, 'gagnés : le bonus de bienvenue compte');
  await run(`select _credit('${ids.Nova}', 5000, 'transfer', 'x')`); await run(`select _credit('${ids.Nova}', 700, 'snake', 'x')`);
  await run(`select _credit('${ids.Nova}', -500, 'duel', 'mise')`); await run(`select _credit('${ids.Nova}', 500, 'duel', 'rendue')`);
  await run(`select _credit('${ids.Nova}', 300, 'marche', 'Marché Noir — demande retirée « x »')`); await run(`select _credit('${ids.Nova}', 400, 'marche', 'Marché Noir — vente « x »')`);
  ok(await won('Nova') === 3600, 'gagnés : virements exclus, mise rendue neutre, remboursement ignoré, vente comptée');
  ok(+(await q1(`select count(*) n from profiles p where won <> coalesce((select sum(_won(type, amount, label)) from tx where user_id = p.id), 0)`)).n === 0, 'gagnés : le compteur suit l’historique');
  const lb = await as('Nova', 'lb_general', { by: 'won' }); ok(lb.every((p, i) => !i || lb[i - 1].won >= p.won) && 'won' in lb[0], 'classement par Pomels gagnés');
  // titre offert
  await as('Nova', 'trailer_seen', { id: 'autre' }, 'Trailer inconnu'); await as('Nova', 'trailer_seen', { id: 'garage' }); { const t = await as('Nova', 'me'), o = await as('Rival', 'me'); ok(t.stats.vu_garage === 1 && !o.stats.vu_garage && 'games' in t.stats, 'trailer : vu une fois, par compte'); }
  await as('Nova', 'starter_pick', { id: 't_mythe' }, 'trois titres');
  const v = await as('Nova', 'starter_pick', { id: 't_mug' }); ok(v?.owned.includes('t_mug') && v.equip.title === 't_mug' && v.stats.starter === 't_mug', 'titre offert et porté');
  await as('Nova', 'starter_pick', { id: 't_trafic' }, 'déjà choisi');
  await run(`update profiles set created_at = now() - interval '30 days' where id = '${ids.Rival}'`); await as('Rival', 'starter_pick', { id: 't_mug' }, 'nouveaux comptes');
  // coffre du jour
  await as('Nova', 'day_chest', {}, 'Termine d’abord');
  const st = await as('Nova', 'day_state'); ok(st.items.length === 6 && !st.claimed && st.items.every((i) => i.done === false), 'journée : 6 lignes à faire');
  await run(`update profiles set streak = jsonb_build_object('days', 1, 'last', _day()::text), last_spin = _day(), last_gift = _day(), bp = bp || jsonb_build_object('last_done', _day()::text), scores = scores || jsonb_build_object('drivedefi', jsonb_build_object('best', 10, 'day', _day()::text, 'day_best', 10)) where id = '${ids.Nova}'`);
  await as('Nova', 'day_chest', {}, 'Termine d’abord');
  await run(`insert into carriere_runs (user_id, day, ranked, score, fin) values ('${ids.Nova}', _day(), true, 10, 'carriere')`);
  const c = await as('Nova', 'day_chest'); ok(c?.reward === 750, 'coffre ouvert'); await as('Nova', 'day_chest', {}, 'déjà ouvert');
  ok((await as('Nova', 'me')).chest_today === true, 'coffre : visible dans le profil');
  // rattrapage du Battle Pass
  await run(`update profiles set bp = '{"palier":3,"last_done":null,"today":null}', created_at = now() - interval '6 days' where id = '${ids.Nova}'`);
  await run(`insert into tx (user_id, amount, type, label, at) select id, 1000, 'battlepass', 'vieux', now() - interval '20 days' from profiles where id = '${ids.Rival}'`);
  await as('Nova', 'bp_catchup', {}, 'Valide d’abord');
  let b = await as('Nova', 'bp_state'); await play('Nova', b.today.game, b.today.threshold);
  b = await as('Nova', 'bp_state'); ok(b.palier === 4 && b.today.done && b.can_catch && b.missed, 'rattrapage proposé après un jour raté');
  b = await as('Nova', 'bp_catchup'); ok(!b.today.done && b.today.catchup === true && !b.can_catch, 'rattrapage : deuxième défi');
  b = await as('Nova', 'bp_state'); ok(!b.today.done, 'rattrapage : reste ouvert au rechargement');
  await play('Nova', b.today.game, b.today.threshold);
  b = await as('Nova', 'bp_state'); ok(b.palier === 5 && b.today.done && !b.can_catch && b.catch_used, 'rattrapage : un seul par semaine'); await as('Nova', 'bp_catchup', {}, 'Rien à rattraper');
  // on t'a dépassé : une fois par jeu et par jour, pas à égalité de soi-même
  await run(`update profiles set scores = scores - 'flappy'`);
  await play('Rival', 'flappy', 5); await play('Nova', 'flappy', 4);
  const passed = async () => +(await q1(`select count(*) n from inbox where user_id = '${ids.Rival}' and kind = 'depasse'`)).n;
  ok(await passed() === 0, 'dépassé : pas quand on reste derrière'); await play('Nova', 'flappy', 6); ok(await passed() === 1, 'dépassé : prévenu');
  await play('Rival', 'flappy', 7); await play('Nova', 'flappy', 8); ok(await passed() === 1, 'dépassé : une fois par jour');
  // partage de score : seul le serveur écrit la carte
  await as('Nova', 'score_share', { game: 'flappy', score: 999 }, 'pas dans tes records');
  const m = await as('Nova', 'score_share', { game: 'flappy', score: 8 }); ok(m?.text === ':score:flappy:8:' && m.channel === 'jeux', 'score partagé'); await as('Nova', 'score_share', { game: 'flappy', score: 8 }, 'déjà');
  ok(!(await as('Nova', 'chat_send', { channel: 'jeux', text: ':score:rer:99999:' })).text.includes(':score:'), 'fausse carte de score impossible');
  // bilan de la semaine et absence
  ok(await as('Rival', 'week_recap') === null || true, 'bilan : appel');
  await run(`insert into tx (user_id, amount, type, label, at) values ('${ids.Nova}', 1234, 'snake', 'Serpent — 99', (date_trunc('week', _day()) - interval '2 days') at time zone 'Europe/Paris'), ('${ids.Nova}', 3000, 'weekly', 'Classement — #1', now())`);
  const w = await as('Nova', 'week_recap'); ok(w?.won === 1234 && w.games === 1 && w.best.label === 'Serpent — 99' && w.primes.some((p) => p.amount === 3000), 'bilan de la semaine');
  ok(await as('Nova', 'away_recap') === null, 'absence : rien si on vient tous les jours');
  await run(`update profiles set last_seen = now() - interval '3 days' where id = '${ids.Nova}'`); await as('Nova', 'me'); await as('Nova', 'me');
  const aw = await as('Nova', 'away_recap'); ok(aw?.since && Date.now() - Date.parse(aw.since) > 2.9 * 864e5 && Array.isArray(aw.records) && Array.isArray(aw.news), 'absence : bilan');
}

// ── TCG Pomel : fermé aux joueurs, essai par un admin, tirage et récompenses par le serveur
{
  const st = async (n) => (await db.query(`select state s from tcg_state where user_id = '${ids[n]}'`)).rows[0].s, set = (n, p) => run(`update tcg_state set state = state || '${JSON.stringify(p)}' where user_id = '${ids[n]}'`);
  const bal = async (n) => +(await db.query(`select balance from profiles where id = '${ids[n]}'`)).rows[0].balance;
  ok((await db.query(`select count(*)::int n from tcg_cards where not hors`)).rows[0].n === 138, 'TCG : 138 cartes en booster');
  await run(`update profiles set is_admin = false, balance = 200000 where id = '${ids.Nova}'`); await run(`update profiles set is_admin = true where id = '${ids.Adr}'`);
  await as('Adr', 'admin_feature', { id: 'tcg', mode: 'auto' });
  for (const [f, a] of [['tcg_load', {}], ['tcg_open', { kind: 'free' }], ['tcg_duel_start', {}]]) await as('Nova', f, a, 'pas encore ouvert');
  await as('Adr', 'tcg_load').then((r) => ok(r?.state?.confettis === 0, 'TCG : un admin peut l’essayer fermé'));
  { const b0 = await bal('Adr'), tx = async () => (await db.query(`select count(*)::int n from tx where user_id = '${ids.Adr}'`)).rows[0].n, t0 = await tx();
    for (const kind of ['free', 'free', 'single', 'box']) await as('Adr', 'tcg_open', { kind });
    ok(await bal('Adr') === b0 && await tx() === t0 && (await st('Adr')).opened === 8 && (await st('Adr')).test === true, 'TCG : mode test, aucun Pomel touché');
    await as('Adr', 'admin_feature', { id: 'tcg', mode: 'open' });
    const r = await as('Adr', 'tcg_load'); ok(r.state.opened === 0 && !r.state.test && !Object.keys(r.state.owned).length, 'TCG : test effacé à l’ouverture');
    ok((await db.query(`select count(*)::int n from tcg_openings where user_id = '${ids.Adr}'`)).rows[0].n === 0, 'TCG : journal de test effacé');
    if (b0 >= 3000) ok((await as('Adr', 'tcg_open', { kind: 'single' })).balance === b0 - 3000, 'TCG : payant une fois ouvert');
    await as('Adr', 'admin_feature', { id: 'tcg', mode: 'auto' });
    ok(!(await as('Adr', 'tcg_load')).state.test || b0 < 3000, 'TCG : une vraie collection n’est jamais prise pour un test'); }
  await as('Adr', 'admin_feature', { id: 'tcg', mode: 'open' });
  const f = await as('Nova', 'tcg_open', { kind: 'free' }); ok(f?.packs.length === 1 && f.packs[0].length === 5 && f.balance === 200000, 'TCG : booster gratuit');
  ok(f.packs[0].map((c) => c.rarete).slice(0, 4).join() === 'Commune,Commune,Peu commune,Peu commune', 'TCG : emplacements'); await as('Nova', 'tcg_open', { kind: 'free' }, 'déjà pris'); await as('Nova', 'tcg_open', { kind: 'x' }, 'inconnu');
  ok((await as('Nova', 'tcg_open', { kind: 'single' })).balance === 197000, 'TCG : booster débité'); ok((await as('Nova', 'tcg_open', { kind: 'box' })).balance === 183500, 'TCG : coffret débité');
  let legs = 0, gapMax = 0, gap = 0, rare = {}; await run(`update profiles set balance = 3000000 where id = '${ids.Nova}'`);
  for (let k = 0; k < 40; k++) for (const p of (await as('Nova', 'tcg_open', { kind: 'box' })).packs) { gap++; rare[p[4].rarete] = (rare[p[4].rarete] || 0) + 1; if (p[4].rarete === 'Légendaire') { legs++; gapMax = Math.max(gapMax, gap); gap = 0; } }
  ok(legs >= 6 && gapMax <= 30 && rare.Rare > 110 && rare['Épique'] > 15, `TCG : garantie et probabilités (${JSON.stringify(rare)}, écart ${gapMax})`);
  const s1 = await st('Nova'); ok(Object.values(s1.owned).reduce((a, b) => a + b, 0) === 207 * 5 && s1.opened === 207, 'TCG : toutes les cartes rangées');
  await run(`update profiles set balance = 100 where id = '${ids.Nova}'`); await as('Nova', 'tcg_open', { kind: 'single' }, 'Solde insuffisant'); ok(await bal('Nova') === 100 && (await st('Nova')).opened === 207, 'TCG : rien donné sans payer');
  const sh = await as('Nova', 'tcg_shred'); ok(sh.cards > 100 && sh.gain === sh.state.confettis && Object.entries(sh.state.owned).every(([id, n]) => n <= Math.max(2, sh.state.holo[id] || 0)), 'TCG : doubles déchiquetés');
  await set('Nova', { owned: { 'le-graphiste': 2, 'mapysse': 1, 'l-operateur-production': 3 }, holo: { 'le-graphiste': 1 }, confettis: 12, titles: [] });
  ok((await as('Nova', 'tcg_shred', { card: 'le-graphiste' })).gain === 1, 'TCG : une carte'); await as('Nova', 'tcg_shred', { card: 'le-graphiste' }, 'Rien à'); await as('Nova', 'tcg_shred', { card: 'mapysse' }, 'Rien à');
  ok((await as('Nova', 'tcg_craft', { card: 'le-graphiste' })).state.confettis === 8, 'TCG : fabrication'); await as('Nova', 'tcg_craft', { card: 'mapysse' }, '300'); await as('Nova', 'tcg_craft', { card: 'l-operateur-forme' }, 'ne se fabrique');
  ok((await as('Nova', 'tcg_decks', { decks: [{ name: ' A ', cards: ['mapysse', 'le-graphiste', 'le-graphiste'], x: 1 }] })).state.decks[0].name === 'A', 'TCG : deck gardé');
  for (const c of [['faux'], ['mapysse', 'le-pomelo-d-or'], ['le-graphiste', 'le-graphiste', 'le-graphiste'], ['l-operateur-forme']]) await as('Nova', 'tcg_decks', { decks: [{ name: 'B', cards: c }] }, 'invalide');
  const win = async (n = 60) => { await as('Nova', 'tcg_duel_start'); await run(`update tcg_state set duel_at = now() - interval '${n} seconds' where user_id = '${ids.Nova}'`); return (await as('Nova', 'tcg_duel_end', { result: 'win' })).reward; };
  ok(await win(5) === 0, 'TCG : victoire trop rapide sans gain'); ok([await win(), await win(), await win(), await win()].join() === '5,5,5,0', 'TCG : 3 victoires payées par jour'); ok((await as('Nova', 'tcg_duel_end', { result: 'win' })).reward === 0 && (await st('Nova')).stats.wins === 4, 'TCG : une partie = un résultat');
  await run(`update tcg_state set state = jsonb_set(state, '{owned}', (select jsonb_object_agg(id, 1) from tcg_cards where faction = 'RSE')) || '{"confettis": 50}' where user_id = '${ids.Nova}'`);
  ok((await as('Nova', 'tcg_craft', { card: 'le-graphiste' })).state.titles.join() === 'Service à Lui Seul', 'TCG : titre de faction');
  ok((await db.query(`select count(*)::int n from information_schema.role_table_grants where table_name like 'tcg%' and grantee in ('anon', 'authenticated')`)).rows[0].n === 0, 'TCG : tables fermées au navigateur');
}

{ // Groupes : 5 membres au plus
  await run(`update features set day = 0 where id = 'groupes'`).catch(() => {});
  for (const n of ['PleinA', 'PleinB', 'PleinC', 'PleinD', 'PleinE', 'PleinF']) await signup(n);
  const g5 = await as('PleinA', 'group_create', { name: 'Plein à craquer' });
  for (const n of ['PleinB', 'PleinC', 'PleinD', 'PleinE']) await as(n, 'group_join', { id: g5.id });
  await as('PleinF', 'group_join', { id: g5.id }, '5 max');
  ok((await as('PleinA', 'groups_list')).find((x) => x.id === g5.id).members.length === 5, 'groupe : 5 membres au plus');
}

{ // Janvier 2027 : objectif de groupe, grand arbre, choix comparés, liste d'échanges, résumé Conquête, notifications
  await run(`insert into features (id, name, day, goal, ord) select x, x, 0, 0, 99 from unnest(array['groupes', 'verger', 'pokepom', 'conquete', 'carriere']) x on conflict (id) do update set day = 0, after = null`);
  const q1 = async (sql) => (await db.query(sql)).rows[0];
  for (const n of ['AxeA', 'AxeB', 'AxeC']) await signup(n);
  const bal = async (n) => Number((await q1(`select balance b from profiles where id = '${ids[n]}'`)).b);
  const g = await as('AxeA', 'group_create', { name: 'Axes' });
  ok((await as('AxeA', 'groups_list')).find((x) => x.id === g.id).goal === null, 'groupe : pas d’objectif seul');
  await as('AxeB', 'group_join', { id: g.id });
  let v = (await as('AxeA', 'groups_list')).find((x) => x.id === g.id);
  ok(v.goal === 60 && v.members.every((m) => m.week_pts === 0), 'groupe : objectif à deux = 60');
  const a0 = await bal('AxeA'), b0 = await bal('AxeB');
  await as('AxeA', 'notifs'); ok(await bal('AxeA') === a0, 'groupe : rien avant l’objectif');
  await run(`update profiles set scores = (select jsonb_object_agg(id, jsonb_build_object('best', 9000000, 'week', _week(), 'week_best', 9000000)) from games) where id = '${ids.AxeA}'`);
  v = (await as('AxeA', 'groups_list')).find((x) => x.id === g.id); ok(v.week_score === v.members.reduce((a, m) => a + m.week_pts, 0) && v.week_score >= 60, 'groupe : points par membre');
  await as('AxeA', 'notifs'); await as('AxeA', 'notifs');
  ok(await bal('AxeA') === a0 + 750 && await bal('AxeB') === b0, 'groupe : payé une fois, et seulement à qui a marqué');
  await as('AxeA', 'group_leave'); await as('AxeA', 'group_create', { name: 'Axes bis' }); await as('AxeC', 'group_join', { id: (await q1(`select group_id g from profiles where id = '${ids.AxeA}'`)).g });
  await as('AxeA', 'notifs'); ok(await bal('AxeA') === a0 + 750, 'groupe : changer de groupe ne paie pas deux fois');
  // grand arbre
  await run('delete from orchard_trees; delete from orchard_steps');
  await run(`insert into orchard_trees (user_id, x, y, seed, week) select '${ids.AxeB}', .5, .5, 1, _week() from generate_series(1, 9)`);
  await run(`update profiles set jardin = jsonb_set(coalesce(jardin, '{}'), '{seeds}', '50000') where id in ('${ids.AxeB}', '${ids.AxeC}')`);
  const c1 = await bal('AxeC'), b1 = await bal('AxeB'), o = await as('AxeC', 'orchard_plant', { x: .2, y: .2 });
  ok(o.trees.length === 10 && o.steps.length === 4 && o.paid.join() === '10' && await bal('AxeC') === c1 + 150 && await bal('AxeB') === b1 + 150, 'grand arbre : étape payée à tous les planteurs');
  await as('AxeC', 'orchard_plant', { x: .3, y: .2 }); ok(await bal('AxeC') === c1 + 150, 'grand arbre : une étape payée une seule fois');
  // choix comparés
  await as('AxeA', 'carriere_compare', {}, 'Joue d');
  const run1 = (n, i) => run(`insert into carriere_runs (user_id, day, ranked, choices, score, fin) values ('${ids[n]}', _day(), true, '[{"ev":"creation:x","i":0},{"ev":"e1","i":${i}}]', 10, 'usure')`);
  await run(`delete from carriere_runs where day = _day()`); await run1('AxeA', 0); await run1('AxeB', 1); await run1('AxeC', 1);
  const cmp = await as('AxeA', 'carriere_compare'); ok(cmp.length === 1 && cmp[0].i === 1 && cmp[0].who.join() === 'AxeB,AxeC', 'carrière : choix des collègues');
  // je cherche / je donne
  await as('AxeA', 'pokepom_wish_set', { want: JSON.stringify(['pomeline']), give: JSON.stringify([]) });
  await as('AxeB', 'pokepom_wish_set', { want: JSON.stringify(['<b>']), give: '[]' }, 'invalide'); await as('AxeB', 'pokepom_wish_set', { want: JSON.stringify(Array(7).fill('a')), give: '[]' }, 'invalide');
  const w = await as('AxeB', 'pokepom_wishes'); ok(w.others.length === 1 && w.others[0].want[0] === 'pomeline' && w.mine.want.length === 0, 'PokePom : liste de recherche');
  await run('delete from pokepom_raids');
  await run(`insert into kv (key, value) values ('pommon/${ids.AxeB}', '{}') on conflict do nothing`);
  ok((await as('AxeB', 'notifs')).raid === 3 && (await as('AxeC', 'notifs')).raid === 0, 'PokePom : rappel du raid');
  // Conquête
  const cs = await as('AxeA', 'conquete_state'); const sid = Object.keys(cs.stations)[0];
  await run(`update conquete_state set snap_prev = jsonb_build_object('day', '2026-01-01', 'stations', stations), stations = jsonb_set(stations, '{${sid},team}', '"zestes"')`);
  const ch = (await as('AxeA', 'conquete_state')).since; ok(ch.day === '2026-01-01' && ch.changes.length <= 1 && ch.changes.every((x) => x.id === sid && x.to === 'zestes'), 'Conquête : ce qui a bougé');
  // notifications
  await as('AxeA', 'push_subscribe', { endpoint: 'https://evil.example/x', p256dh: 'A'.repeat(87), auth: 'A'.repeat(22) }, 'compatible');
  await as('AxeA', 'push_subscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: 'A'.repeat(87), auth: 'A'.repeat(22) });
  ok(await as('AxeA', 'push_key') === null, 'push : éteint tant que rien n’est réglé');
  const sec = (await q1('select secret s from push_config')).s;
  await run(`select _notify('${ids.AxeA}', 'defi', 'Un défi', '#/accueil')`); const nid = (await q1(`select max(id) i from inbox where user_id = '${ids.AxeA}'`)).i;
  ok((await q1(`select push_job('faux', ${nid}) j`)).j === null, 'push : mot de passe exigé');
  const job = (await q1(`select push_job('${sec}', ${nid}) j`)).j; ok(job.text === 'Un défi' && job.subs.length === 1, 'push : envoi préparé');
  await run(`select push_keys_set('${sec}', 'pub', 'priv'); select push_keys_set('${sec}', 'pub2', 'priv2')`); ok((await q1('select pub p from push_config')).p === 'pub', 'push : clés créées une seule fois');
  await run(`select push_gone('${sec}', array['https://fcm.googleapis.com/fcm/send/abc'])`); ok((await q1('select count(*)::int n from push_subs')).n === 0, 'push : appareil parti, retiré');
  // simulation du serveur Supabase : la notification part, avec les limites
  await run(`create schema net; create table net.sent (body jsonb); create function net.http_post(url text, body jsonb) returns bigint language sql as $$ insert into net.sent values (body); select 1::bigint $$; update push_config set url = 'https://x'`);
  await as('AxeA', 'push_subscribe', { endpoint: 'https://web.push.apple.com/abc', p256dh: 'A'.repeat(87), auth: 'A'.repeat(22) });
  await run(`update profiles set last_seen = now() - interval '1 hour' where id = '${ids.AxeA}'; delete from push_count`);
  await run(`select _notify('${ids.AxeA}', 'fil', 'réaction'); select _notify('${ids.AxeB}', 'defi', 'pas inscrit'); select _notify('${ids.AxeA}', 'defi', 'n' || i) from generate_series(1, 9) i`);
  const h = (await q1("select extract(hour from now() at time zone 'Europe/Paris')::int h")).h; ok((await q1('select count(*)::int n from net.sent')).n === (h >= 8 && h < 22 ? 6 : 0), 'push : 6 par jour, de 8 h à 22 h');
  ok((await q1("select count(*)::int n from information_schema.role_table_grants where table_name in ('push_config', 'push_subs', 'group_goals', 'orchard_steps', 'pokepom_wishes') and grantee in ('anon', 'authenticated')")).n === 0, 'nouvelles tables fermées au navigateur');
}

{ // Pomel Drive : la guerre des écuries (fermée, points, écuries, prime du lundi)
  const names = ['EcA', 'EcB', 'EcC', 'EcD', 'EcE', 'EcF']; for (const n of names) await signup(n);
  const q1 = async (s) => (await db.query(s)).rows[0], bal = async (n) => +(await q1(`select balance b from profiles where id = '${ids[n]}'`)).b;
  const drift = async (n, score, err = null, age = '3 minutes') => { const g = await as(n, 'game_start', { game: 'drivedrift' }); if (!g) return null; await run(`update game_sessions set started_at = now() - interval '${age}' where id = '${g.token}'`); return as(n, 'drive_mode_submit', { mode: 'drivedrift', score, token: g.token }, err); };
  await as('Adr', 'admin_feature', { id: 'groupes', mode: 'open' }); await as('Adr', 'admin_feature', { id: 'drive', mode: 'open' }); await as('Adr', 'admin_feature', { id: 'drive_ecuries', mode: 'auto' });
  await as('EcA', 'game_start', { game: 'drivedrift' }, 'pas encore ouvert'); await as('EcA', 'ecurie_board', {}, 'pas encore ouvert'); await as('EcA', 'drive_mode_submit', { mode: 'drivedrift', score: 1 }, 'pas encore ouvert');
  await run(`update profiles set balance = 50000 where id = '${ids.EcA}'`); await as('EcA', 'shop_buy', { id: 'car_d_num' }, 'pas encore ouvert');
  await as('Adr', 'ecurie_board').then((r) => ok(Array.isArray(r.list), 'écuries : un admin regarde avant l’ouverture'));
  await as('EcA', 'shop_buy', { id: 'car_k_bsport' }, 'pas encore ouvert');
  // le garage sort seul : il ouvre la déco et les pièces, mais aucun des deux autres modes
  await as('Adr', 'admin_feature', { id: 'drive_garage', mode: 'open' });
  await as('EcA', 'game_start', { game: 'drivedrift' }, 'pas encore ouvert'); await as('EcA', 'game_start', { game: 'drivepomelo' }, 'pas encore ouvert'); await as('EcA', 'ecurie_board', {}, 'pas encore ouvert');
  await as('EcA', 'shop_buy', { id: 'car_d_num' }).then((r) => ok(r.owned.includes('car_d_num'), 'déco : numéro acheté'));
  { // colis mystère : pièces du garage, une fois sur deux, seulement quand il est ouvert
    const open = async (n) => { const got = []; for (let i = 0; i < n; i++) { await run(`delete from tx where user_id = '${ids.EcB}'; update profiles set balance = 20000, owned = '[]' where id = '${ids.EcB}'`); got.push((await as('EcB', 'shop_mystery')).item); } return got; };
    const car = (x) => x.startsWith('car_'), price = async (l) => (await db.query('select id, price, hidden, req from catalog where id = any($1)', [[...new Set(l)]])).rows;
    const a = await open(200), k = a.filter(car).length; ok(k > 65 && k < 135, `colis mystère : environ une pièce du garage sur deux (${k} sur 200)`);
    ok((await price(a)).every((x) => x.price >= 3000 && x.price <= 25000 && !x.hidden && !x.req) && a.filter(car).every((x) => /^car_[dk]_/.test(x)), 'colis mystère : ni voiture, ni kit, ni autocollant à gagner');
    await run(`delete from tx where user_id = '${ids.EcB}'; update profiles set balance = 20000, owned = (select jsonb_agg(id) from catalog where id <> 'car_k_afanion' and id <> 'car_k_tcanard') where id = '${ids.EcB}'`);
    ok((await as('EcB', 'shop_mystery')).item === 'car_k_tcanard', 'colis mystère : famille épuisée, l’autre prend la suite');
    await run(`delete from tx where user_id = '${ids.EcB}'`); await as('EcB', 'shop_mystery', {}, 'Tu as déjà tout'); // le fanion d'écurie attend la guerre des écuries
    await as('Adr', 'admin_feature', { id: 'drive_garage', mode: 'closed' }); ok(!(await open(40)).some(car), 'colis mystère : aucune pièce tant que le garage est fermé'); await as('Adr', 'admin_feature', { id: 'drive_garage', mode: 'open' });
    await run(`delete from tx where user_id = '${ids.EcB}'; update profiles set balance = 0, owned = '[]' where id = '${ids.EcB}'`);
  }
  await as('Adr', 'admin_feature', { id: 'drive_ecuries', mode: 'open' });
  for (const [s, p] of [[0, 0], [10, 1], [400, 1], [20000, 50], [40000, 100], [99999, 100]]) ok((await q1(`select _ecurie_pts('drivedrift', ${s}) p`)).p === p, `écurie : ${s} points de drift = ${p}`);
  await drift('EcA', 20000).then((r) => ok(r.reward > 0 && r.ecurie.pts === 50 && !r.ecurie.name && r.record === true, 'drift sans groupe : gains, pas d’écurie'));
  const gA = await as('EcA', 'group_create', { name: 'Ecurie Alpha' }), gB = await as('EcD', 'group_create', { name: 'Ecurie Beta' });
  for (const n of ['EcB', 'EcC', 'EcE', 'EcF']) await as(n, 'group_join', { id: gA.id });
  for (const [s, gain, tot] of [[8000, 20, 20], [16000, 40, 60], [12000, 30, 90], [4000, 0, 90], [20000, 30, 120]]) await drift('EcA', s).then((r) => ok(r.ecurie.gain === gain && r.ecurie.total === tot && r.ecurie.rank === 1, `écurie : 3 meilleurs résultats (${s} → ${tot})`));
  ok((await q1(`select count(*)::int n from ecurie_runs where user_id = '${ids.EcA}'`)).n === 3, 'écurie : 3 lignes gardées par pilote');
  for (const n of ['EcB', 'EcC']) await drift(n, 40000); await drift('EcE', 4000).then((r) => ok(r.ecurie.gain === 0 && r.ecurie.total === 320, 'écurie : 3 meilleurs pilotes comptent')); await drift('EcF', 44000).then((r) => ok(r.ecurie.total === 320, 'écurie : le 4e pilote ne s’ajoute pas'));
  await drift('EcD', 40000).then((r) => ok(r.ecurie.rank === 2 && r.ecurie.total === 100, 'écurie : 2e'));
  const b = await as('EcD', 'ecurie_board'); ok(b.list[0].name === 'Ecurie Alpha' && b.list[0].pts === 320 && b.list[0].modes.drivedrift === 320 && b.list[0].pilots.length === 5 && b.list[0].pilots.filter((p) => p.counted).length === 3 && b.group_id === gB.id && b.mine.length === 1 && b.champion === null, 'écuries : tableau');
  await drift('EcD', 260000).then((r) => ok(r.cheat === true, 'drift : au-delà du maximum refusé')); await drift('EcD', 140000).then((r) => ok(r.frozen === true, 'drift : score suspect gelé')); await drift('EcD', 9000, null, '20 seconds').then((r) => ok(/durée/.test(r.error || ''), 'drift : partie trop courte refusée'));
  ok((await as('EcD', 'ecurie_board')).list.find((g) => g.id === gB.id).pts === 100, 'écurie : scores refusés pas comptés');
  await as('EcD', 'drive_mode_submit', { mode: 'drive', score: 100 }, 'Mode inconnu');
  await as('EcB', 'ecurie_livery', { c1: '#112233', c2: '#F5CF4A', motif: 'bandes' }, 'chef'); await as('EcA', 'ecurie_livery', { c1: 'red', c2: '#F5CF4A', motif: 'bandes' }, 'inconnues'); await as('EcA', 'ecurie_livery', { c1: '#112233', c2: '#F5CF4A', motif: 'bandes' });
  ok((await as('EcB', 'ecurie_board')).list[0].livery.c1 === '#112233', 'écurie : couleurs du chef');
  // une écurie d'un seul pilote ne peut pas gagner la semaine
  await run(`update ecurie_runs set week = '2020-W01'; update ecurie_runs set pts = 1000 where group_id = '${gB.id}'`);
  const c0 = +(await q1(`select cagnotte c from groups where id = '${gA.id}'`)).c; await run(`select _ecurie_settle('2020-W01'); select _ecurie_settle('2020-W01')`);
  ok(+(await q1(`select cagnotte c from groups where id = '${gA.id}'`)).c === c0 + 10000, 'écurie championne : 10 000 dans la cagnotte, une seule fois');
  const c = (await as('EcA', 'ecurie_board')).champion; ok(c.mine === true && (await as('EcA', 'me')).drive_champion === true, 'voiture de championne : prêtée à l’écurie qui gagne');
  ok(!(await as('EcD', 'me')).drive_champion && (await as('EcD', 'ecurie_board')).champion.mine === false, 'voiture de championne : pas aux autres');
  await run(`update ecurie_champions set at = at - interval '7 days'`); ok(!(await as('EcA', 'me')).drive_champion && !(await as('EcA', 'ecurie_board')).champion, 'voiture de championne : rendue au bout d’une semaine'); await run(`update ecurie_champions set at = at + interval '7 days'`);
  ok(c.name === 'Ecurie Alpha' && c.pts === 320 && c.livery.motif === 'bandes', 'écurie championne affichée');
  ok((await q1(`select count(*)::int n from inbox where user_id = '${ids.EcC}' and text like '%championne%'`)).n === 1, 'écurie championne : pilotes prévenus');
  await run(`select _ecurie_settle('2020-W02')`); ok((await q1('select count(*)::int n from ecurie_runs')).n === 0, 'écuries : vieilles semaines effacées');
  // le passage de semaine règle aussi les écuries
  await drift('EcA', 40000); await drift('EcB', 40000); await run(`update ecurie_runs set week = '2020-W03'; update meta set value = '"2020-W03"' where key = 'week'; select _tick()`);
  ok((await q1(`select count(*)::int n from ecurie_champions where week = '2020-W03'`)).n === 1, 'écuries : réglées au changement de semaine');
  for (const [s, p] of [[0, 0], [150, 1], [7500, 50], [15000, 100], [22000, 100]]) ok((await q1(`select _ecurie_pts('drivechase', ${s}) p`)).p === p, `écurie : ${s} points de poursuite = ${p}`);
  { const go = async (score, age, err = null) => { const g = await as('EcA', 'game_start', { game: 'drivechase' }); await run(`update game_sessions set started_at = now() - interval '${age}' where id = '${g.token}'`); return as('EcA', 'drive_mode_submit', { mode: 'drivechase', score, token: g.token }, err); };
    const r = await go(7500, '100 seconds'); ok(r && r.ecurie && r.ecurie.pts === 50 && r.reward > 0, 'poursuite : points d’écurie et Pomels');
    const bad = await go(20000, '10 seconds').catch((e) => ({ error: e.message })); ok(!bad?.ecurie, 'poursuite : 20 000 points en 10 s refusés');
    await as('Adr', 'admin_score_reset', { user: ids.EcA, game: 'drivedrift' }); ok((await q1(`select count(*)::int n from ecurie_runs where user_id = '${ids.EcA}' and mode = 'drivechase'`)).n === 1, 'triche : effacer le drift garde la poursuite'); await as('Adr', 'admin_score_reset', { user: ids.EcA, game: 'drivechase' }); }
  for (const [s, p] of [[0, 0], [90, 1], [4500, 50], [9000, 100], [12000, 100]]) ok((await q1(`select _ecurie_pts('drivecourse', ${s}) p`)).p === p, `écurie : ${s} points de course = ${p}`);
  { const go = async (score, age) => { const g = await as('EcA', 'game_start', { game: 'drivecourse' }); await run(`update game_sessions set started_at = now() - interval '${age}' where id = '${g.token}'`); return as('EcA', 'drive_mode_submit', { mode: 'drivecourse', score, token: g.token }); };
    const r = await go(4500, '85 seconds'); ok(r && r.ecurie && r.ecurie.pts === 50 && r.reward > 0, 'course : points d’écurie et Pomels');
    const bad = await go(9000, '12 seconds').catch((e) => ({ error: e.message })); ok(!bad?.ecurie, 'course : 9 000 points en 12 s refusés');
    await as('Adr', 'admin_score_reset', { user: ids.EcA, game: 'drivecourse' }); }
  // la Course aux Pomelos : sa propre nouveauté, fermée tant qu'un admin ne l'ouvre pas
  await as('EcA', 'game_start', { game: 'drivepomelo' }, 'pas encore ouvert'); await as('EcA', 'drive_mode_submit', { mode: 'drivepomelo', score: 100 }, 'pas encore ouvert');
  await as('Adr', 'admin_feature', { id: 'drive_pomelos', mode: 'open' });
  for (const [s, p] of [[0, 0], [80, 1], [4000, 50], [8000, 100], [10500, 100]]) ok((await q1(`select _ecurie_pts('drivepomelo', ${s}) p`)).p === p, `écurie : ${s} points de Course aux Pomelos = ${p}`);
  { const go = async (score, age) => { const g = await as('EcA', 'game_start', { game: 'drivepomelo' }); await run(`update game_sessions set started_at = now() - interval '${age}' where id = '${g.token}'`); return as('EcA', 'drive_mode_submit', { mode: 'drivepomelo', score, token: g.token }); };
    const r = await go(6000, '75 seconds'); ok(r && r.ecurie && r.ecurie.pts === 75 && r.reward > 0, 'Course aux Pomelos : points d’écurie et Pomels');
    const bad = await go(6000, '10 seconds').catch((e) => ({ error: e.message })); ok(!bad?.ecurie, 'Course aux Pomelos : finie en 10 s, refusée');
    await run(`update profiles set balance = 100000 where id = '${ids.EcA}'`); const b = await as('EcA', 'shop_buy', { id: 'car_k_bsport' }); ok(b.owned.includes('car_k_bsport') && +b.balance === 96000, 'carrosserie : achat');
    const q = await as('EcA', 'shop_buy', { id: 'car_k_plaque' }); ok(q.owned.includes('car_k_plaque') && +q.balance === 90000, 'plaque personnalisée : achat'); await as('EcA', 'shop_buy', { id: 'car_k_s_champion' }, 'Objet introuvable');
    await as('Adr', 'admin_score_reset', { user: ids.EcA, game: 'drivepomelo' }); }
  await drift('EcA', 20000); await as('Adr', 'admin_score_reset', { user: ids.EcA, game: 'drivedrift' }); ok((await q1(`select count(*)::int n from ecurie_runs where user_id = '${ids.EcA}'`)).n === 0, 'triche : points d’écurie effacés avec les scores');
  ok((await q1("select count(*)::int n from information_schema.role_table_grants where table_name in ('ecurie_runs', 'ecurie_champions') and grantee in ('anon', 'authenticated')")).n === 0, 'écuries : tables fermées au navigateur');
}

console.log(`\n${passes} vérifications OK, ${fails} échec(s)`);
process.exit(fails ? 1 : 0);
