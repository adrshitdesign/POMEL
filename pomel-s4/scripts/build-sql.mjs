// Assemble supabase/schema.sql : tables + données du catalogue (générées
// depuis src/data) + fonctions. Lancer : node scripts/build-sql.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { SHOP, GROUP_SHOP, ROULETTE_PRIZES, GAMES } from '../src/data/catalog.js';
import { STATIONS, EDGES, TEAMS, INCIDENTS, LINES } from '../src/data/network.js';
import { ALL_TRACKS } from '../src/games/drive/tracks.js';
import { ECONOMY as TCG } from '../src/games/tcg/collection.js';
import { FEATURES, COLLECTIVE_EXCLUDED } from '../src/data/roadmap.js';

const TCG_CARDS = JSON.parse(readFileSync(new URL('../src/games/tcg/cards.json', import.meta.url), 'utf8'));
const q = (v) => (v == null ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const j = (v) => `'${JSON.stringify(v).replace(/'/g, "''")}'::jsonb`;

let data = `-- ═══ Données du catalogue (générées par scripts/build-sql.mjs) ═══
truncate catalog, group_catalog, roulette_prizes, games, drive_tracks, tcg_cards, stations, edges, teams, incidents, features;
insert into catalog (id, type, name, price, hidden, bp, req, req_game, req_score, until) values
${SHOP.map((i) => `  (${q(i.id)}, ${q(i.type)}, ${q(i.name)}, ${i.price}, ${!!i.hidden}, ${i.bp ?? 'null'}, ${q(i.req || null)}, ${q(i.reqGame || null)}, ${i.reqScore ?? 'null'}, ${i.until ? q(i.until) + '::date' : 'null'})`).join(',\n')};
insert into group_catalog (id, cat, name, price) values
${GROUP_SHOP.map((i) => `  (${q(i.id)}, ${q(i.cat)}, ${q(i.name)}, ${i.price})`).join(',\n')};
insert into roulette_prizes (idx, amount, weight) values
${ROULETTE_PRIZES.map((p, i) => `  (${i}, ${p.amount}, ${p.w})`).join(',\n')};
insert into games (id, name, unit, per_point, cap, time_base, max_score, feature) values
${Object.entries(GAMES).map(([k, g]) => `  (${q(k)}, ${q(g.name)}, ${q(g.unit)}, ${g.perPoint}, ${g.cap}, ${g.timeBase ?? 'null'}, ${g.max ?? 'null'}, ${q(g.feature || null)})`).join(',\n')};
insert into drive_tracks (id, name) values
${ALL_TRACKS.map((t) => `  (${q(t.id)}, ${q(t.name)})`).join(',\n')};
insert into tcg_cards (id, rarity, faction, kind, hors, shred, craft) values
${TCG_CARDS.map((c) => `  (${q(c.id)}, ${q(c.rarete)}, ${q(c.faction)}, ${q(c.type)}, ${!!c.horsBooster}, ${TCG.shred[c.rarete]}, ${TCG.craft[c.rarete]})`).join(',\n')};
insert into stations (id, name, lines, hub, terminus) values
${STATIONS.map((s) => `  (${q(s.id)}, ${q(s.name)}, array[${s.lines.map(q).join(',')}], ${!!s.hub}, ${!!s.terminus})`).join(',\n')};
insert into edges (a, b, line) values
${EDGES.map(([a, b, l]) => `  (${q(a)}, ${q(b)}, ${q(l)})`).join(',\n')};
insert into teams (id, name, home) values
${Object.entries(TEAMS).map(([k, t]) => `  (${q(k)}, ${q(t.name)}, array[${t.home.map(q).join(',')}])`).join(',\n')};
insert into features (id, name, day, goal, ord, after) values
${FEATURES.map((f, i) => `  (${q(f.id)}, ${q(f.name)}, ${f.day}, ${f.goal}, ${i}, ${q(f.after || null)})`).join(',\n')};
insert into meta (key, value) values ('collective_excluded', ${j(COLLECTIVE_EXCLUDED)}) on conflict (key) do update set value = excluded.value;
-- Jour J : fixé au premier passage du script (un admin peut le changer ensuite)
insert into meta (key, value) values ('launch_at', to_jsonb(now())) on conflict (key) do nothing;
insert into incidents (idx, kind, label, text) values
${INCIDENTS.map((x, i) => `  (${i}, ${q(x.kind)}, ${q(x.label)}, ${q(x.text)})`).join(',\n')};
`;

const tables = readFileSync(new URL('../supabase/parts/01_tables.sql', import.meta.url), 'utf8');
const fns = readFileSync(new URL('../supabase/parts/02_functions.sql', import.meta.url), 'utf8');
const header = `-- ═══════════════════════════════════════════════════════════════
-- POMEL SAISON 4 — schéma Supabase complet
-- À coller tel quel dans Supabase → SQL Editor → Run.
-- Le script peut être relancé : il met à jour les fonctions et le catalogue
-- sans toucher aux données des joueurs.
-- Lignes du réseau : ${Object.keys(LINES).join(', ')}
-- ═══════════════════════════════════════════════════════════════
`;
writeFileSync(new URL('../supabase/schema.sql', import.meta.url), `${header}\n${tables}\n${data}\n${fns}\n`);
console.log('supabase/schema.sql écrit');
