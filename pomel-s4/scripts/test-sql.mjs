// Teste supabase/schema.sql dans un Postgres embarqué (PGlite).
// Lancer : node scripts/test-sql.mjs
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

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
// Une partie « jouée » : on démarre la session, puis on la vieillit pour que le score soit crédible
async function play(name, game, score, expectErr = null) {
  const s = await as(name, 'game_start', { game });
  await run(`update game_sessions set started_at = now() - interval '30 hours' where id = '${s.token}'`);
  return as(name, 'score_submit', { game, score, token: s.token }, expectErr);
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
await as('Adr', 'game_start', { game: 'snake' }, 'Pomel ouvre');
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
await play('Adr', bp.today.game, 100000).then((r) => ok(r?.bp?.palier === 1, 'palier battle pass'));
const sc = await play('Adr', 'snake', 30); ok(sc && (sc.reward === 150 || bp.today.game === 'snake'), 'score serpent');
await play('Adr', 'g2048', 1000000).then((r) => ok(r?.reward <= 5000 && r.capped, 'plafond journalier'));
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
await as('Zeste', 'quete_respond', { id: q.id, accept: true });
await as('Zeste', 'quete_done', { id: q.id });
await as('Adr', 'quete_validate', { id: q.id, ok: true }).then((r) => ok(r?.status === 'validated', 'quête validée'));
await as('Adr', 'quetes_list').then((r) => ok(r?.length === 1, 'liste quêtes'));
// Missions
const mi = await as('Adr', 'mission_create', { text: 'Croissants', reward: 2000 });
await as('Adr', 'mission_create', { text: 'Encore', reward: 10 }, 'Une mission par jour');
await as('Moka', 'mission_accept', { id: mi.id });
await as('Moka', 'mission_complete', { id: mi.id });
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
await as('Zeste', 'group_leave').then((r) => ok(r === true, 'quitter groupe'));
await as('Adr', 'groups_list').then((r) => ok(r?.length === 1, 'liste groupes'));
// PFC
const c = await as('Adr', 'pfc_challenge', { to: ids.Moka, hand: 'pierre' });
await as('Moka', 'pfc_list').then((r) => ok(r?.[0]?.from_hand === null, 'main cachée'));
await as('Moka', 'pfc_respond', { id: c.id, hand: 'feuille' }).then((r) => ok(r?.result === 'to', 'PFC résolu'));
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
await as('Adr', 'pokepom_reward', { amount: 9000, label: 'Ligue' }).then((r) => ok(r?.reward === 5000, 'plafond pokepom'));
await as('Adr', 'pokepom_spend', { amount: 10, label: 'Dojo' }).then((r) => ok(r?.balance > 0, 'dépense pokepom'));
// Carrière
const ct = await as('Adr', 'carriere_today'); ok(ct?.seed?.startsWith('carriere|'), 'carrière du jour');
const cTok = async (n) => { const g = await as(n, 'game_start', { game: 'carriere' }); await run(`update game_sessions set started_at = now() - interval '10 minutes' where id = '${g.token}'`); return g.token; };
await as('Adr', 'carriere_submit', { ranked: true, choices: [{ ev: 'x', i: 1 }], result: { score: 5000 }, token: await cTok('Adr') }).then((r) => ok(/incohérente/.test(r?.error || ''), 'carrière : fiche incohérente'));
await as('Adr', 'carriere_submit', { ranked: true, choices: [{ ev: 'rer_interrompu', i: 1 }], result: { score: 300, fin: 'carriere', fin_label: 'Fin de carrière', note: 50, years: 22 }, flags: ['mutation'], token: await cTok('Adr') })
  .then((r) => ok(r?.rank === 1 && r.run.reward === 600, 'soumission carrière'));
await as('Adr', 'carriere_submit', { ranked: true, choices: [], result: { score: 1 } }, 'déjà joué');
await as('Zeste', 'carriere_submit', { ranked: true, choices: [{ ev: 'rer_interrompu', i: 1 }], result: { score: 120, fin: 'burnout', fin_label: 'Arrêt maladie' }, token: await cTok('Zeste') });
await as('Adr', 'carriere_stats').then((r) => ok(r?.count === 2 && r.events.rer_interrompu['1'] === 2, 'stats carrière'));
await as('Adr', 'carriere_lb', { period: 'week' }).then((r) => ok(r?.length === 2, 'classement carrière'));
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
// Administration
await run(`update profiles set is_admin = true where id = '${ids.Adr}'`);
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
await play('Zeste', 'flappy', 10).then((r) => ok(r.reward === 15, 'économie : gains réduits de moitié'));
await as('Adr', 'admin_eco', { gain: 1, shop: 1, daily_total: 0 });
{ const now = Date.now();
  await as('Adr', 'admin_event_create', { kind: 'double', title: 'Happy hour Flappy', game: 'flappy', starts: new Date(now - 6e4).toISOString(), ends: new Date(now + 36e5).toISOString() });
  await play('Zeste', 'flappy', 10).then((r) => ok(r.reward === 60, 'événement : gains doublés'));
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
ok(after - before === 2000, 'prime hebdo');
// Sans session
await as('nobody', 'me', {}, 'Session expirée');

console.log(`\n${passes} vérifications OK, ${fails} échec(s)`);
process.exit(fails ? 1 : 0);
