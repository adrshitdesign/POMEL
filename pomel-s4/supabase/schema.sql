-- ═══════════════════════════════════════════════════════════════
-- POMEL SAISON 4 — schéma Supabase complet
-- À coller tel quel dans Supabase → SQL Editor → Run.
-- Le script peut être relancé : il met à jour les fonctions et le catalogue
-- sans toucher aux données des joueurs.
-- Lignes du réseau : C, L, N, U, V
-- ═══════════════════════════════════════════════════════════════

-- ═══ Tables ═══
do $$ begin create extension if not exists pgcrypto; exception when others then null; end $$;

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  pseudo text not null,
  created_at timestamptz not null default now(),
  last_seen timestamptz,
  balance bigint not null default 0 check (balance >= 0),
  total_earned bigint not null default 0,
  total_spent bigint not null default 0,
  avatar jsonb,
  bio text not null default '',
  owned jsonb not null default '[]',
  custom_titles jsonb not null default '{}',
  equip jsonb not null default '{"title":null,"name":null,"banner":null,"badge":null}',
  group_id uuid,
  team text,
  streak jsonb not null default '{"days":0,"last":null}',
  last_spin date,
  last_gift date,
  bp jsonb not null default '{"palier":0,"last_done":null,"today":null}',
  s3 jsonb,
  pfc_last date,
  mission_day date,
  hotel_day date,
  jardin jsonb not null default '{"seeds":0,"stock":0,"upgrades":{},"last_sync":null}',
  scores jsonb not null default '{}',
  earn_day jsonb not null default '{}',
  conquete jsonb not null default '{"day":null,"used":0,"captures":0,"reinforce":0}',
  stats jsonb not null default '{"spins":0,"games":0,"bets_won":0,"quetes_done":0}',
  carriere_reg jsonb not null default '{"parties":0,"fins":[],"badges":[],"debloques":[]}'
);
-- « Gagnés en jouant » (classement général, déc. 2026) et coffre du jour
alter table profiles add column if not exists won bigint not null default 0;
alter table profiles add column if not exists chest_day date;
create unique index if not exists profiles_pseudo_key on profiles (lower(pseudo));

create table if not exists tx (
  id bigserial primary key, user_id uuid not null references profiles(id) on delete cascade,
  amount bigint not null, type text not null, label text not null, at timestamptz not null default now()
);
create index if not exists tx_user_at on tx (user_id, at desc);

create table if not exists feed (
  id bigserial primary key, kind text not null, actor_id uuid references profiles(id) on delete set null,
  actor text not null, text text not null, at timestamptz not null default now()
);
create index if not exists feed_at on feed (at desc);

create table if not exists chat_messages (
  id bigserial primary key, channel text not null, user_id uuid not null references profiles(id) on delete cascade,
  text text not null default '', reply_to bigint, drawing jsonb, reactions jsonb not null default '{}', at timestamptz not null default now()
);
create index if not exists chat_channel_at on chat_messages (channel, at desc);

create table if not exists proverbes (
  day date primary key, author_id uuid references profiles(id) on delete set null, text text, reactions jsonb not null default '{}', at timestamptz
);

create table if not exists bets (
  id uuid primary key default gen_random_uuid(), creator_id uuid not null references profiles(id) on delete cascade,
  question text not null, opt1 text not null, opt2 text not null, odds1 numeric(4,2) not null, odds2 numeric(4,2) not null,
  entries jsonb not null default '[]', status text not null default 'open', winner int, created_at timestamptz not null default now(), closed_at timestamptz
);
create table if not exists quetes (
  id uuid primary key default gen_random_uuid(), creator_id uuid not null references profiles(id) on delete cascade, target_id uuid not null references profiles(id) on delete cascade,
  text text not null, reward int not null, status text not null default 'pending', created_at timestamptz not null default now(), done_at timestamptz, validated_at timestamptz
);
create table if not exists missions (
  id uuid primary key default gen_random_uuid(), creator_id uuid not null references profiles(id) on delete cascade, text text not null, reward int not null,
  status text not null default 'open', taker_id uuid references profiles(id) on delete set null, taken_at timestamptz, banned jsonb not null default '[]',
  created_at timestamptz not null default now(), done_at timestamptz, validated_at timestamptz
);
create table if not exists hotel (
  id uuid primary key default gen_random_uuid(), creator_id uuid not null references profiles(id) on delete cascade, name text not null, price bigint not null,
  buyers jsonb not null default '[]', created_at timestamptz not null default now()
);
create table if not exists marche (
  id uuid primary key default gen_random_uuid(), seller_id uuid not null references profiles(id) on delete cascade, item_id text not null, name text not null, price bigint not null,
  status text not null default 'active', requester_id uuid references profiles(id) on delete set null, buyer_id uuid, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists groups (
  id uuid primary key default gen_random_uuid(), name text not null, owner_id uuid references profiles(id) on delete set null, cagnotte bigint not null default 0,
  owned jsonb not null default '[]', equip jsonb not null default '{"banner":null,"badge":null,"name":null}', created_at timestamptz not null default now()
);
create unique index if not exists groups_name_key on groups (lower(name));
do $$ begin
  alter table profiles add constraint profiles_group_fk foreign key (group_id) references groups(id) on delete set null;
exception when duplicate_object then null; end $$;

create table if not exists pfc (
  id uuid primary key default gen_random_uuid(), from_id uuid not null references profiles(id) on delete cascade, to_id uuid not null references profiles(id) on delete cascade,
  from_hand text not null, to_hand text, status text not null default 'pending', result text, winner_id uuid, created_at timestamptz not null default now(), resolved_at timestamptz
);
create table if not exists kv (key text primary key, value jsonb, updated_at timestamptz not null default now());
create table if not exists carriere_runs (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles(id) on delete cascade, day date not null, ranked boolean not null,
  choices jsonb not null default '[]', score int not null, fin text not null, fin_label text not null default '', note int, years int, service text, salary int, poste text,
  reward int not null default 0, at timestamptz not null default now()
);
create unique index if not exists carriere_one_ranked on carriere_runs (user_id, day) where ranked;
create table if not exists orchard_trees (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles(id) on delete cascade, x real not null, y real not null, seed int not null, week text not null, at timestamptz not null default now()
);
create table if not exists conquete_state (
  id int primary key default 1 check (id = 1), day date, stations jsonb not null default '{}', points jsonb not null default '{}', incident jsonb, log jsonb not null default '[]'
);
create table if not exists s3_archive (
  pseudo_lower text primary key, pseudo text not null, pw_hash text not null, wrapped jsonb not null default '{}', linked_to uuid references profiles(id) on delete set null
);
create table if not exists s3_link_attempts (user_id uuid not null references profiles(id) on delete cascade, at timestamptz not null default now());
create index if not exists s3_link_attempts_user on s3_link_attempts (user_id, at);
-- Compte S3 visé par l'essai : limite aussi les essais par compte, quel que soit le joueur qui essaie
alter table s3_link_attempts add column if not exists target text;
create index if not exists s3_link_attempts_target on s3_link_attempts (target, at);
create table if not exists meta (key text primary key, value jsonb);
-- Anti-triche : une partie commence côté serveur, le score doit coller à sa durée
create table if not exists game_sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null references profiles(id) on delete cascade, game text not null, started_at timestamptz not null default now(), used boolean not null default false);
create index if not exists game_sessions_user on game_sessions (user_id, started_at desc);
create table if not exists cheat_flags (id bigserial primary key, user_id uuid not null references profiles(id) on delete cascade, game text not null, score bigint, secs int, reason text not null, at timestamptz not null default now());
create index if not exists cheat_flags_user on cheat_flags (user_id, at);
-- trace de la partie envoyée avec le score (durée, pauses, onglet quitté, touches…) pour comprendre comment le joueur a fait
alter table cheat_flags add column if not exists details jsonb;
-- score suspect gelé : 'gelé' en attente d'un admin, puis 'validé' ou 'rejeté'
alter table cheat_flags add column if not exists status text;
-- Administration : journal des actions
create table if not exists admin_log (id bigserial primary key, admin_id uuid references profiles(id) on delete set null, target_id uuid references profiles(id) on delete set null, action text not null, detail text, at timestamptz not null default now());
alter table profiles add column if not exists banned boolean not null default false;
alter table chat_messages add column if not exists deleted boolean not null default false;
alter table feed add column if not exists reactions jsonb not null default '{}';
-- Profils : humeur du jour, vitrine de 3 objets, dernier jeu joué
alter table profiles add column if not exists mood jsonb;
alter table profiles add column if not exists showcase jsonb not null default '[]';
alter table profiles add column if not exists last_game jsonb;
-- Défis directs : « bats mon score à … » (24 h pour relever)
create table if not exists duels (id bigserial primary key, from_id uuid not null references profiles(id) on delete cascade, to_id uuid not null references profiles(id) on delete cascade,
  game text not null, target bigint not null, stake int not null default 0, status text not null default 'open' check (status in ('open', 'won', 'lost', 'expired', 'declined')),
  created_at timestamptz not null default now(), done_at timestamptz, best bigint);
create index if not exists duels_to on duels (to_id, status);
-- Événements d'équipe : gains doublés, tournoi (meilleur score sur une période), objectif collectif
create table if not exists events (id bigserial primary key, kind text not null check (kind in ('double', 'tournoi', 'objectif')), title text not null, game text,
  starts_at timestamptz not null, ends_at timestamptz not null, goal bigint, prize int not null default 0, auto text unique, settled boolean not null default false, created_by uuid references profiles(id) on delete set null);
create table if not exists event_scores (event_id bigint not null references events(id) on delete cascade, user_id uuid not null references profiles(id) on delete cascade, best bigint not null default 0, primary key (event_id, user_id));
-- Notifications personnelles (cloche en haut de l'écran)
create table if not exists inbox (id bigserial primary key, user_id uuid not null references profiles(id) on delete cascade, kind text not null, text text not null, link text, at timestamptz not null default now(), read boolean not null default false);
create index if not exists inbox_user on inbox (user_id, id desc);
-- PokePom : échanges entre joueurs (le PokePom donné attend ici, sous séquestre)
create table if not exists pokepom_trades (
  id bigserial primary key, from_id uuid not null references profiles(id) on delete cascade, to_id uuid not null references profiles(id) on delete cascade,
  give jsonb not null, back jsonb, status text not null default 'open' check (status in ('open', 'done', 'cancelled', 'declined')),
  claimed_from boolean not null default false, created_at timestamptz not null default now(), done_at timestamptz
);
create index if not exists pokepom_trades_to on pokepom_trades (to_id, status);
create index if not exists pokepom_trades_from on pokepom_trades (from_id, status);
-- PokePom : raid collectif de la semaine (un légendaire, une barre de vie commune)
create table if not exists pokepom_raids (week text primary key, boss text not null, max_hp int not null, hp int not null, beaten_at timestamptz);
create table if not exists pokepom_raid_hits (week text not null, user_id uuid not null references profiles(id) on delete cascade, day date not null, tries int not null default 0, dmg int not null default 0, claimed boolean not null default false, primary key (week, user_id, day));
-- Feuille de route : nouveautés débloquées par date, objectif collectif ou admin
create table if not exists features (id text primary key, name text not null, day int not null, goal bigint not null, ord int not null, after text);
alter table profiles add column if not exists is_admin boolean not null default false;
create index if not exists tx_at on tx (at);
-- Anti-flood : une ligne par action limitée (virements, réactions, dons, écritures PokePom…), purgée au bout de 2 jours
create table if not exists rl (user_id uuid not null references profiles(id) on delete cascade, k text not null, at timestamptz not null default now());
create index if not exists rl_user on rl (user_id, k, at);
-- PokePom : qui a créé chaque entrée partagée (quota par joueur)
alter table kv add column if not exists by_user uuid references profiles(id) on delete set null;
create index if not exists kv_by_user on kv (by_user);
create index if not exists chat_messages_user_at on chat_messages (user_id, at);
create index if not exists orchard_trees_user_at on orchard_trees (user_id, at);

-- Catalogue (copie serveur des prix : le navigateur ne peut pas les changer)
create table if not exists catalog (id text primary key, type text not null, name text not null, price bigint not null, hidden boolean not null default false, bp int);
create table if not exists group_catalog (id text primary key, cat text not null, name text not null, price bigint not null);
create table if not exists roulette_prizes (idx int primary key, amount int not null, weight int not null);
create table if not exists games (id text primary key, name text not null, unit text not null, per_point numeric not null, cap int not null);
-- Pomel Drive : achats à condition (voiture du rang d'avant + « permis » = meilleur score), jeux chronométrés, jeux liés à une nouveauté
alter table catalog add column if not exists req text;
alter table catalog add column if not exists req_game text;
alter table catalog add column if not exists req_score bigint;
alter table catalog add column if not exists until date; -- édition limitée : plus en vente après ce jour
alter table games add column if not exists time_base int;
alter table games add column if not exists max_score bigint;
alter table games add column if not exists feature text;
create table if not exists stations (id text primary key, name text not null, lines text[] not null, hub boolean not null, terminus boolean not null);
create table if not exists edges (a text not null, b text not null, line text not null);
create table if not exists teams (id text primary key, name text not null, home text[] not null);
create table if not exists incidents (idx int primary key, kind text not null, label text not null, text text not null);

-- Pomel Drive : tracé du meilleur tour de chaque joueur, pour la semaine (fantôme du n°1). Une ligne par joueur et par semaine.
create table if not exists drive_ghosts (week text not null, user_id uuid not null references profiles(id) on delete cascade, track text not null, score bigint not null, car text not null, frames jsonb not null, at timestamptz not null default now(), primary key (week, user_id));

-- Pomel Drive : liste des circuits (générée depuis tracks.js) et meilleur tour de chaque joueur sur chaque circuit,
-- avec son tracé (fantôme). Toutes les courses comptent : semaine, défi et entraînement.
create table if not exists drive_tracks (id text primary key, name text not null);
create table if not exists drive_records (track text not null, user_id uuid not null references profiles(id) on delete cascade, score bigint not null, car text not null, frames jsonb, at timestamptz not null default now(), primary key (track, user_id));

-- ═══ Sécurité : lecture seule depuis le navigateur, écriture par fonctions ═══
alter table drive_tracks enable row level security;
alter table drive_records enable row level security; -- aucune lecture directe : passer par drive_lb, drive_records_all et drive_ghost_of
alter table drive_ghosts enable row level security; -- aucune lecture directe : passer par drive_ghost_top
alter table profiles enable row level security;
alter table tx enable row level security;
alter table feed enable row level security;
alter table chat_messages enable row level security;
alter table proverbes enable row level security;
alter table bets enable row level security;
alter table quetes enable row level security;
alter table missions enable row level security;
alter table hotel enable row level security;
alter table marche enable row level security;
alter table groups enable row level security;
alter table pfc enable row level security;
alter table kv enable row level security;
alter table carriere_runs enable row level security;
alter table orchard_trees enable row level security;
alter table conquete_state enable row level security;
alter table s3_archive enable row level security;
alter table s3_link_attempts enable row level security;
alter table features enable row level security;
alter table meta enable row level security;
alter table inbox enable row level security;
alter table duels enable row level security;
alter table events enable row level security;
alter table event_scores enable row level security;
alter table game_sessions enable row level security;
alter table cheat_flags enable row level security;
alter table admin_log enable row level security;
alter table pokepom_trades enable row level security;
alter table pokepom_raids enable row level security;
alter table pokepom_raid_hits enable row level security;
alter table rl enable row level security;
-- Tables de référence (prix, jeux, roulette, réseau, équipes) : personne ne les modifie depuis le navigateur
alter table catalog enable row level security;
alter table group_catalog enable row level security;
alter table roulette_prizes enable row level security;
alter table games enable row level security;
alter table stations enable row level security;
alter table edges enable row level security;
alter table teams enable row level security;
alter table incidents enable row level security;
-- Lecture directe utile au temps réel uniquement
drop policy if exists "lecture chat" on chat_messages;
create policy "lecture chat" on chat_messages for select to authenticated using (true);
drop policy if exists "lecture fil" on feed;
create policy "lecture fil" on feed for select to authenticated using (true);
drop policy if exists "lecture pfc" on pfc;
create policy "lecture pfc" on pfc for select to authenticated using (from_id = auth.uid() or to_id = auth.uid());
-- (les droits des rôles du navigateur sur les tables sont réglés tout à la fin du script, voir « Droits »)

do $$ begin
  alter publication supabase_realtime add table chat_messages;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table feed;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table pfc;
exception when others then null; end $$;

-- Chat : dernier passage sur le chat, pour la pastille des messages non lus
alter table profiles add column if not exists chat_seen timestamptz;

-- TCG Pomel : catalogue des cartes, collection de chaque joueur (state = même forme que newState() dans collection.js), journal des boosters
create table if not exists tcg_cards (id text primary key, rarity text not null, faction text not null, kind text not null, hors boolean not null default false, shred int not null, craft int not null);
create table if not exists tcg_state (user_id uuid primary key references profiles(id) on delete cascade, state jsonb not null, duel_at timestamptz, updated_at timestamptz not null default now());
create table if not exists tcg_openings (id bigint generated always as identity primary key, user_id uuid not null references profiles(id) on delete cascade, kind text not null, price int not null, cards jsonb not null, at timestamptz not null default now());
alter table tcg_cards enable row level security;
alter table tcg_state enable row level security;
alter table tcg_openings enable row level security;

-- ═══ Janvier 2027 : objectif de groupe, arbre commun, « je cherche / je donne », résumé Conquête, notifications sur téléphone ═══
create table if not exists group_goals (week text not null, user_id uuid not null references profiles(id) on delete cascade, group_id uuid not null, at timestamptz not null default now(), primary key (week, user_id));
create table if not exists orchard_steps (week text not null, step int not null, user_id uuid not null references profiles(id) on delete cascade, primary key (week, step, user_id));
create table if not exists pokepom_wishes (user_id uuid primary key references profiles(id) on delete cascade, want jsonb not null default '[]', give jsonb not null default '[]', at timestamptz not null default now());
alter table conquete_state add column if not exists snap jsonb;
alter table conquete_state add column if not exists snap_prev jsonb;
-- Notifications push : appareils inscrits, compteur du jour, et réglages (clés et mot de passe interne, lus seulement par nos fonctions)
create table if not exists push_subs (endpoint text primary key, user_id uuid not null references profiles(id) on delete cascade, p256dh text not null, auth text not null, at timestamptz not null default now());
create index if not exists push_subs_user on push_subs (user_id);
create table if not exists push_count (user_id uuid primary key references profiles(id) on delete cascade, day date not null, n int not null default 0);
create table if not exists push_config (id int primary key default 1 check (id = 1), url text, secret text not null, pub text, priv text);
alter table group_goals enable row level security;
alter table orchard_steps enable row level security;
alter table pokepom_wishes enable row level security;
alter table push_subs enable row level security;
alter table push_count enable row level security;
alter table push_config enable row level security;

-- ═══ Pomel Drive : la guerre des écuries (nouveauté « drive_ecuries ») ═══
-- Une écurie = un groupe. ecurie_runs : les 3 meilleurs résultats de la semaine de chaque pilote, par mode.
alter table groups add column if not exists livery jsonb;
create table if not exists ecurie_runs (id bigint generated always as identity primary key, week text not null, group_id uuid not null references groups(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade, mode text not null, score bigint not null, pts int not null, at timestamptz not null default now());
create index if not exists ecurie_runs_week on ecurie_runs (week, group_id, mode, user_id);
create table if not exists ecurie_champions (week text primary key, group_id uuid references groups(id) on delete set null, name text not null, pts int not null, livery jsonb, pilots uuid[] not null default '{}', at timestamptz not null default now());
alter table ecurie_runs enable row level security;
alter table ecurie_champions enable row level security;

-- ═══ Données du catalogue (générées par scripts/build-sql.mjs) ═══
truncate catalog, group_catalog, roulette_prizes, games, drive_tracks, tcg_cards, stations, edges, teams, incidents, features;
insert into catalog (id, type, name, price, hidden, bp, req, req_game, req_score, until) values
  ('t_rerc', 'title', 'Usager du RER C', 2000, false, null, null, null, null, null),
  ('t_pepin', 'title', 'Petit pépin', 2000, false, null, null, null, null, null),
  ('t_suppr', 'title', 'Train supprimé', 3000, false, null, null, null, null, null),
  ('t_pausedej', 'title', 'Pause déj à 12 h 29', 3000, false, null, null, null, null, null),
  ('t_mug', 'title', 'Mug à son nom', 4000, false, null, null, null, null, null),
  ('t_trafic', 'title', 'Trafic perturbé', 5000, false, null, null, null, null, null),
  ('t_fondperdu', 'title', 'Fond perdu', 6000, false, null, null, null, null, null),
  ('t_v12', 'title', 'Version_finale_v12', 8000, false, null, null, null, null, null),
  ('t_expresso', 'title', 'Habitué de l’Expresso', 8000, false, null, null, null, null, null),
  ('t_ristretto', 'title', 'Réunion en Latte', 8000, false, null, null, null, null, null),
  ('t_horsgab', 'title', 'Hors gabarit', 10000, false, null, null, null, null, null),
  ('t_zeste', 'title', 'Un zeste de génie', 10000, false, null, null, null, null, null),
  ('t_quadri', 'title', 'Imprimé en quadri', 12000, false, null, null, null, null, null),
  ('t_quai', 'title', 'Quai 2, voie B', 12000, false, null, null, null, null, null),
  ('t_chantiers', 'title', 'Roi du Château', 15000, false, null, null, null, null, null),
  ('t_presse', 'title', 'Pressé à froid', 15000, false, null, null, null, null, null),
  ('t_reperage', 'title', 'Repérage parfait', 18000, false, null, null, null, null, null),
  ('t_bat', 'title', 'BAT validé', 20000, false, null, null, null, null, null),
  ('t_coquille', 'title', 'Chasseur de coquilles', 20000, false, null, null, null, null, null),
  ('t_teletravail', 'title', 'Télétravail le vendredi', 25000, false, null, null, null, null, null),
  ('t_boss', 'title', 'Boss des jeux', 30000, false, null, null, null, null, null),
  ('t_navigo', 'title', 'Navigo annuel', 35000, false, null, null, null, null, null),
  ('t_agrumologue', 'title', 'Agrumologue diplômé', 45000, false, null, null, null, null, null),
  ('t_s4', 'title', 'Pionnier de la Saison 4', 50000, false, null, null, null, null, null),
  ('t_terminus', 'title', 'Terminus Versailles-Château', 75000, false, null, null, null, null, null),
  ('t_pomelodor', 'title', 'Pomelo d’or', 120000, false, null, null, null, null, null),
  ('t_legende', 'title', 'Légende du quai', 250000, false, null, null, null, null, null),
  ('t_mythe', 'title', 'Mythe de l’open space', 500000, false, null, null, null, null, null),
  ('t_toujours', 'title', 'Encore et toujours là', 1000000, false, null, null, null, null, null),
  ('n_zest', 'name', 'Pseudo Zeste', 2000, false, null, null, null, null, null),
  ('n_flesh', 'name', 'Pseudo Chair', 2000, false, null, null, null, null, null),
  ('n_leaf', 'name', 'Pseudo Pousse', 2000, false, null, null, null, null, null),
  ('n_sky', 'name', 'Pseudo Ciel', 2000, false, null, null, null, null, null),
  ('n_albedo', 'name', 'Pseudo Albédo', 2000, false, null, null, null, null, null),
  ('n_typo', 'name', 'Machine à écrire', 8000, false, null, null, null, null, null),
  ('n_outline', 'name', 'Contour vectorisé', 12000, false, null, null, null, null, null),
  ('n_misreg', 'name', 'Défaut de repérage', 20000, false, null, null, null, null, null),
  ('n_peel', 'name', 'Écorce animée', 30000, false, null, null, null, null, null),
  ('n_juice', 'name', 'Jus pressé', 40000, false, null, null, null, null, null),
  ('n_neon', 'name', 'Néon de quai', 45000, false, null, null, null, null, null),
  ('n_glitch', 'name', 'Écran SNCF', 45000, false, null, null, null, null, null),
  ('n_spark', 'name', 'Zeste pétillant', 60000, false, null, null, null, null, null),
  ('n_gold', 'name', 'Dorure à chaud', 120000, false, null, null, null, null, null),
  ('b_zest', 'banner', 'Bannière Zeste', 3000, false, null, null, null, null, null),
  ('b_flesh', 'banner', 'Bannière Chair', 3000, false, null, null, null, null, null),
  ('b_leaf', 'banner', 'Bannière Feuille', 3000, false, null, null, null, null, null),
  ('b_albedo', 'banner', 'Bannière Albédo', 3000, false, null, null, null, null, null),
  ('b_dots', 'banner', 'Motif Trame', 10000, false, null, null, null, null, null),
  ('b_grid', 'banner', 'Motif Grille de mise en page', 12000, false, null, null, null, null, null),
  ('b_segments', 'banner', 'Motif Quartiers', 12000, false, null, null, null, null, null),
  ('b_rails', 'banner', 'Motif Rails', 15000, false, null, null, null, null, null),
  ('b_halftone', 'banner', 'Demi-teinte', 18000, false, null, null, null, null, null),
  ('b_tickets', 'banner', 'Ticket t+', 20000, false, null, null, null, null, null),
  ('b_blueprint', 'banner', 'Gabarit d’imposition', 25000, false, null, null, null, null, null),
  ('b_cmyk', 'banner', 'Repérage CMJN', 35000, false, null, null, null, null, null),
  ('b_pulp', 'banner', 'Effet Pulpe', 45000, false, null, null, null, null, null),
  ('b_aurora', 'banner', 'Effet Aurore', 50000, false, null, null, null, null, null),
  ('b_tide', 'banner', 'Effet Marée', 60000, false, null, null, null, null, null),
  ('b_sunset', 'banner', 'Coucher sur les voies', 70000, false, null, null, null, null, null),
  ('b_slice', 'banner', 'Tranche de pomelo', 80000, false, null, null, null, null, null),
  ('b_storm', 'banner', 'Effet Orage sur les voies', 90000, false, null, null, null, null, null),
  ('b_confetti', 'banner', 'Effet Confettis', 120000, false, null, null, null, null, null),
  ('f_dashed', 'frame', 'Cadre Pointillés', 8000, false, null, null, null, null, null),
  ('f_pulse', 'frame', 'Cadre Battement', 15000, false, null, null, null, null, null),
  ('f_rails', 'frame', 'Cadre Rails', 25000, false, null, null, null, null, null),
  ('f_leaves', 'frame', 'Cadre Feuilles', 35000, false, null, null, null, null, null),
  ('f_cmyk', 'frame', 'Cadre CMJN', 45000, false, null, null, null, null, null),
  ('f_orbit', 'frame', 'Cadre Orbite', 50000, false, null, null, null, null, null),
  ('f_glow', 'frame', 'Cadre Néon', 70000, false, null, null, null, null, null),
  ('f_slice', 'frame', 'Cadre Tranche', 90000, false, null, null, null, null, null),
  ('f_prism', 'frame', 'Cadre Prisme', 120000, false, null, null, null, null, null),
  ('bpm_t01', 'title', 'Résolution tenue', 0, true, null, null, null, null, null),
  ('bpm_t02', 'title', 'Crêpe retournée', 0, true, null, null, null, null, null),
  ('bpm_t03', 'title', 'Giboulée de mars', 0, true, null, null, null, null, null),
  ('bpm_t04', 'title', 'Poisson d’avril', 0, true, null, null, null, null, null),
  ('bpm_t05', 'title', 'Muguet du quai', 0, true, null, null, null, null, null),
  ('bpm_t06', 'title', 'Pique-nique', 0, true, null, null, null, null, null),
  ('bpm_t07', 'title', 'Feu d’artifice', 0, true, null, null, null, null, null),
  ('bpm_t08', 'title', 'Congés payés', 0, true, null, null, null, null, null),
  ('bpm_t09', 'title', 'Rentrée des classes', 0, true, null, null, null, null, null),
  ('bpm_t10', 'title', 'Brume d’octobre', 0, true, null, null, null, null, null),
  ('bpm_t11', 'title', 'Novembre sous la pluie', 0, true, null, null, null, null, null),
  ('bpm_t12', 'title', 'Guirlande de décembre', 0, true, null, null, null, null, null),
  ('bpm_hiver_b', 'banner', 'Bannière Hiver Agrume', 0, true, null, null, null, null, null),
  ('bpm_hiver_f', 'frame', 'Cadre Hiver Agrume', 0, true, null, null, null, null, null),
  ('bpm_printemps_b', 'banner', 'Bannière Printemps Pépin', 0, true, null, null, null, null, null),
  ('bpm_printemps_f', 'frame', 'Cadre Printemps Pépin', 0, true, null, null, null, null, null),
  ('bpm_ete_b', 'banner', 'Bannière Été Pulpe', 0, true, null, null, null, null, null),
  ('bpm_ete_f', 'frame', 'Cadre Été Pulpe', 0, true, null, null, null, null, null),
  ('bpm_automne_b', 'banner', 'Bannière Automne Zeste', 0, true, null, null, null, null, null),
  ('bpm_automne_f', 'frame', 'Cadre Automne Zeste', 0, true, null, null, null, null, null),
  ('g_seed', 'badge', 'Badge Pépin', 1000, false, null, null, null, null, null),
  ('g_leaf', 'badge', 'Badge Feuille', 1500, false, null, null, null, null, null),
  ('g_heart', 'badge', 'Badge Cœur', 2000, false, null, null, null, null, null),
  ('g_flame', 'badge', 'Badge Flamme', 2500, false, null, null, null, null, null),
  ('g_moon', 'badge', 'Badge Couche-tard', 3000, false, null, null, null, null, null),
  ('g_sun', 'badge', 'Badge Lève-tôt', 3000, false, null, null, null, null, null),
  ('g_train', 'badge', 'Badge Navigo', 4000, false, null, null, null, null, null),
  ('g_ticket', 'badge', 'Badge Ticket t+', 4000, false, null, null, null, null, null),
  ('g_bulb', 'badge', 'Badge Idée lumineuse', 5000, false, null, null, null, null, null),
  ('g_palette', 'badge', 'Badge Nuancier', 6000, false, null, null, null, null, null),
  ('g_book', 'badge', 'Badge Charte graphique', 6000, false, null, null, null, null, null),
  ('g_coin', 'badge', 'Badge Pomels', 8000, false, null, null, null, null, null),
  ('g_snake', 'badge', 'Badge Serpent', 8000, false, null, null, null, null, null),
  ('g_blocks', 'badge', 'Badge Tetris', 8000, false, null, null, null, null, null),
  ('g_2048', 'badge', 'Badge 2048', 8000, false, null, null, null, null, null),
  ('g_bird', 'badge', 'Badge Flappy', 8000, false, null, null, null, null, null),
  ('g_pokepom', 'badge', 'Badge PokePom', 8000, false, null, null, null, null, null),
  ('g_career', 'badge', 'Badge Carrière', 8000, false, null, null, null, null, null),
  ('g_wave', 'badge', 'Badge Vague', 10000, false, null, null, null, null, null),
  ('g_robot', 'badge', 'Badge Automate', 12000, false, null, null, null, null, null),
  ('g_mushroom', 'badge', 'Badge Champignon', 12000, false, null, null, null, null, null),
  ('g_shades', 'badge', 'Badge Marché Noir', 15000, false, null, null, null, null, null),
  ('g_bolt', 'badge', 'Badge Éclair', 20000, false, null, null, null, null, null),
  ('g_medal', 'badge', 'Badge Médaille', 35000, false, null, null, null, null, null),
  ('g_trophy', 'badge', 'Badge Trophée', 60000, false, null, null, null, null, null),
  ('g_crown', 'badge', 'Badge Couronne', 150000, false, null, null, null, null, null),
  ('bp_t5', 'title', 'Apprenti Agrume', 0, true, 5, null, null, null, null),
  ('bp_t10', 'title', 'Recrue Agrume', 0, true, 10, null, null, null, null),
  ('bp_t15', 'title', 'Disciple Agrume', 0, true, 15, null, null, null, null),
  ('bp_t20', 'title', 'Guerrier Agrume', 0, true, 20, null, null, null, null),
  ('bp_t25', 'title', 'Combattant Agrume', 0, true, 25, null, null, null, null),
  ('bp_t30', 'title', 'Vétéran Agrume', 0, true, 30, null, null, null, null),
  ('bp_t35', 'title', 'Aventurier Agrume', 0, true, 35, null, null, null, null),
  ('bp_t40', 'title', 'Chasseur Agrume', 0, true, 40, null, null, null, null),
  ('bp_t45', 'title', 'Chevalier Agrume', 0, true, 45, null, null, null, null),
  ('bp_t50', 'title', 'Champion Agrume', 0, true, 50, null, null, null, null),
  ('bp_t55', 'title', 'Élite Agrume', 0, true, 55, null, null, null, null),
  ('bp_t60', 'title', 'Virtuose Agrume', 0, true, 60, null, null, null, null),
  ('bp_t65', 'title', 'Maître Agrume', 0, true, 65, null, null, null, null),
  ('bp_t70', 'title', 'Seigneur Agrume', 0, true, 70, null, null, null, null),
  ('bp_t75', 'title', 'Héros Agrume', 0, true, 75, null, null, null, null),
  ('bp_t80', 'title', 'Titan Agrume', 0, true, 80, null, null, null, null),
  ('bp_t85', 'title', 'Légende Agrume', 0, true, 85, null, null, null, null),
  ('bp_t90', 'title', 'Mythique Agrume', 0, true, 90, null, null, null, null),
  ('bp_t95', 'title', 'Immortel Agrume', 0, true, 95, null, null, null, null),
  ('bp_t100', 'title', 'Grand Maître Agrume', 0, true, 100, null, null, null, null),
  ('bp_e10', 'name', 'Étincelle (BP)', 0, true, 10, null, null, null, null),
  ('bp_e20', 'banner', 'Pulpe (BP)', 0, true, 20, null, null, null, null),
  ('bp_e30', 'name', 'Jus (BP)', 0, true, 30, null, null, null, null),
  ('bp_e40', 'name', 'Néon (BP)', 0, true, 40, null, null, null, null),
  ('bp_e50', 'banner', 'Aurore (BP)', 0, true, 50, null, null, null, null),
  ('bp_e60', 'name', 'Prisme (BP)', 0, true, 60, null, null, null, null),
  ('bp_e70', 'banner', 'Verger (BP)', 0, true, 70, null, null, null, null),
  ('bp_e80', 'name', 'Pressé à chaud (BP)', 0, true, 80, null, null, null, null),
  ('bp_e90', 'banner', 'Orage (BP)', 0, true, 90, null, null, null, null),
  ('bp_e100', 'banner', 'Grand Verger (BP)', 0, true, 100, null, null, null, null),
  ('v_s1', 'title', 'Survivant de la Saison 1', 0, true, null, null, null, null, null),
  ('v_s2', 'title', 'Guerrier de la Saison 2', 0, true, null, null, null, null, null),
  ('v_s3', 'title', 'Vétéran All Star', 0, true, null, null, null, null, null),
  ('v_badge', 'badge', 'Badge Vétéran', 0, true, null, null, null, null, null),
  ('v_s3_top10', 'title', 'Top 10 All Star', 0, true, null, null, null, null, null),
  ('v_s3_podium', 'title', 'Podium All Star', 0, true, null, null, null, null, null),
  ('v_s3_champion', 'title', 'Champion·ne All Star', 0, true, null, null, null, null, null),
  ('car_p_noir', 'car', 'Peinture Noir mat', 2000, false, null, null, null, null, null),
  ('car_p_blanc', 'car', 'Peinture Blanc nacré', 2000, false, null, null, null, null, null),
  ('car_p_violet', 'car', 'Peinture Violet néon', 4000, false, null, null, null, null, null),
  ('car_p_cyan', 'car', 'Peinture Cyan', 4000, false, null, null, null, null, null),
  ('car_p_chrome', 'car', 'Peinture Chrome', 8000, false, null, null, null, null, null),
  ('car_p_or', 'car', 'Peinture Or', 12000, false, null, null, null, null, null),
  ('car_m_familiale', 'car', 'Berline Familiale (rang C)', 3000, false, null, null, 'drive', 3000, null),
  ('car_m_compacte', 'car', 'Compacte ST (rang B)', 10000, false, null, 'car_m_familiale', 'drive', 4500, null),
  ('car_m_limousine', 'car', 'Limousine (rang A)', 25000, false, null, 'car_m_compacte', 'drive', 5000, null),
  ('car_m_jdm', 'car', 'Berline JDM (rang S)', 60000, false, null, 'car_m_limousine', 'drive', 5500, null),
  ('car_kit_1', 'car', 'Kit Rue', 2000, false, null, null, null, null, null),
  ('car_kit_2', 'car', 'Kit Sport', 6000, false, null, 'car_kit_1', null, null, null),
  ('car_kit_3', 'car', 'Kit Course', 15000, false, null, 'car_kit_2', null, null, null),
  ('car_d_num', 'car', 'Numéro de course', 3000, false, null, null, null, null, null),
  ('car_d_bandes', 'car', 'Bandes rallye', 4000, false, null, null, null, null, null),
  ('car_d_virgule', 'car', 'Virgule latérale', 4000, false, null, null, null, null, null),
  ('car_d_damier', 'car', 'Damier', 8000, false, null, null, null, null, null),
  ('car_d_eclair', 'car', 'Éclair', 12000, false, null, null, null, null, null),
  ('car_d_flammes', 'car', 'Flammes', 15000, false, null, null, null, null, null),
  ('car_d_tranches', 'car', 'Tranches de pomelo', 20000, false, null, null, null, null, null),
  ('car_d_jnoir', 'car', 'Jantes noires', 3000, false, null, null, null, null, null),
  ('car_d_jblanc', 'car', 'Jantes blanches', 3000, false, null, null, null, null, null),
  ('car_d_jzeste', 'car', 'Jantes zeste', 6000, false, null, null, null, null, null),
  ('car_d_jor', 'car', 'Jantes or', 10000, false, null, null, null, null, null),
  ('car_d_nzeste', 'car', 'Néon zeste', 8000, false, null, null, null, null, null),
  ('car_d_nrose', 'car', 'Néon rose', 8000, false, null, null, null, null, null),
  ('car_d_ncyan', 'car', 'Néon cyan', 8000, false, null, null, null, null, null),
  ('car_d_nvert', 'car', 'Néon vert', 8000, false, null, null, null, null, null),
  ('car_d_frose', 'car', 'Fumée rose', 10000, false, null, null, null, null, null),
  ('car_d_fzeste', 'car', 'Fumée zeste', 10000, false, null, null, null, null, null),
  ('car_d_fviolet', 'car', 'Fumée violette', 10000, false, null, null, null, null, null),
  ('car_k_bsport', 'car', 'Bas de caisse Sport', 4000, false, null, null, null, null, null),
  ('car_k_bcourse', 'car', 'Bas de caisse Course', 9000, false, null, null, null, null, null),
  ('car_k_abecquet', 'car', 'Becquet', 4000, false, null, null, null, null, null),
  ('car_k_agt', 'car', 'Aileron GT', 10000, false, null, null, null, null, null),
  ('car_k_adouble', 'car', 'Double aileron', 18000, false, null, null, null, null, null),
  ('car_k_vlame', 'car', 'Lame avant', 4000, false, null, null, null, null, null),
  ('car_k_vcourse', 'car', 'Lame de course', 9000, false, null, null, null, null, null),
  ('car_k_rdiff', 'car', 'Diffuseur', 5000, false, null, null, null, null, null),
  ('car_k_rquad', 'car', 'Quadruple échappement', 12000, false, null, null, null, null, null),
  ('car_k_ttaxi', 'car', 'Lumineux Pomel', 6000, false, null, null, null, null, null),
  ('car_k_tarchives', 'car', 'Cartons d’archives', 12000, false, null, null, null, null, null),
  ('car_k_tpomelo', 'car', 'Demi-pomelo géant', 25000, false, null, null, null, null, null),
  ('car_k_bmarche', 'car', 'Marchepieds', 6000, false, null, null, null, null, null),
  ('car_k_bbicolore', 'car', 'Bas de caisse bicolore', 7000, false, null, null, null, null, null),
  ('car_k_acanard', 'car', 'Queue de canard', 6000, false, null, null, null, null, null),
  ('car_k_arequin', 'car', 'Aileron de requin', 14000, false, null, null, null, null, null),
  ('car_k_ageant', 'car', 'Aileron démesuré', 30000, false, null, null, null, null, null),
  ('car_k_vbuffle', 'car', 'Pare-buffle', 8000, false, null, null, null, null, null),
  ('car_k_vlongue', 'car', 'Longue portée de rallye', 14000, false, null, null, null, null, null),
  ('car_k_rcentrale', 'car', 'Double sortie centrale', 8000, false, null, null, null, null, null),
  ('car_k_rcasseroles', 'car', 'Casseroles de mariage', 15000, false, null, null, null, null, null),
  ('car_k_tcone', 'car', 'Cône de chantier', 5000, false, null, null, null, null, null),
  ('car_k_tcoffre', 'car', 'Bagages de vacances', 7000, false, null, null, null, null, null),
  ('car_k_trampe', 'car', 'Rampe de phares', 9000, false, null, null, null, null, null),
  ('car_k_tplante', 'car', 'Plante verte', 10000, false, null, null, null, null, null),
  ('car_k_tgyro', 'car', 'Gyrophare', 12000, false, null, null, null, null, null),
  ('car_k_ttasse', 'car', 'Tasse de café géante', 14000, false, null, null, null, null, null),
  ('car_k_timprim', 'car', 'Imprimante du service', 18000, false, null, null, null, null, null),
  ('car_k_tcanard', 'car', 'Canard de bain géant', 22000, false, null, null, null, null, null),
  ('car_k_tcouronne', 'car', 'Couronne', 40000, false, null, null, null, null, null),
  ('car_k_mdegrade', 'car', 'Dégradé', 5000, false, null, null, null, null, null),
  ('car_k_mpois', 'car', 'Pois', 5000, false, null, null, null, null, null),
  ('car_k_mpixels', 'car', 'Pixels', 9000, false, null, null, null, null, null),
  ('car_k_mzebre', 'car', 'Zèbre', 9000, false, null, null, null, null, null),
  ('car_k_mcamo', 'car', 'Camouflage', 12000, false, null, null, null, null, null),
  ('car_k_mpeinture', 'car', 'Éclaboussures', 14000, false, null, null, null, null, null),
  ('car_k_mpostits', 'car', 'Post-it partout', 16000, false, null, null, null, null, null),
  ('car_k_mtableur', 'car', 'Tableur', 18000, false, null, null, null, null, null),
  ('car_k_jrouge', 'car', 'Jantes rouges', 4000, false, null, null, null, null, null),
  ('car_k_jrose', 'car', 'Jantes roses', 4000, false, null, null, null, null, null),
  ('car_k_jbleu', 'car', 'Jantes bleues', 4000, false, null, null, null, null, null),
  ('car_k_jvert', 'car', 'Jantes vertes', 4000, false, null, null, null, null, null),
  ('car_k_jbronze', 'car', 'Jantes bronze', 8000, false, null, null, null, null, null),
  ('car_k_wcinq', 'car', 'Cinq branches', 6000, false, null, null, null, null, null),
  ('car_k_wbatons', 'car', 'Dix bâtons', 6000, false, null, null, null, null, null),
  ('car_k_wpleines', 'car', 'Pleines', 8000, false, null, null, null, null, null),
  ('car_k_wrayons', 'car', 'À rayons', 10000, false, null, null, null, null, null),
  ('car_k_wturbine', 'car', 'Turbine', 14000, false, null, null, null, null, null),
  ('car_k_wpendule', 'car', 'Pendule de bureau', 18000, false, null, null, null, null, null),
  ('car_k_wpomelo', 'car', 'Tranche de pomelo', 25000, false, null, null, null, null, null),
  ('car_k_ymat', 'car', 'Mat', 5000, false, null, null, null, null, null),
  ('car_k_ysatin', 'car', 'Satiné', 5000, false, null, null, null, null, null),
  ('car_k_ymetal', 'car', 'Métallisé', 8000, false, null, null, null, null, null),
  ('car_k_ynacre', 'car', 'Nacré', 15000, false, null, null, null, null, null),
  ('car_k_ycameleon', 'car', 'Caméléon', 30000, false, null, null, null, null, null),
  ('car_k_hbas', 'car', 'Rabaissée', 8000, false, null, null, null, null, null),
  ('car_k_hhaut', 'car', 'Surélevée', 8000, false, null, null, null, null, null),
  ('car_k_gfume', 'car', 'Vitres fumées', 5000, false, null, null, null, null, null),
  ('car_k_gambre', 'car', 'Vitres ambre', 7000, false, null, null, null, null, null),
  ('car_k_grose', 'car', 'Vitres roses', 7000, false, null, null, null, null, null),
  ('car_k_gbleu', 'car', 'Vitres bleues', 7000, false, null, null, null, null, null),
  ('car_k_gvert', 'car', 'Vitres vertes', 7000, false, null, null, null, null, null),
  ('car_k_ljaune', 'car', 'Phares jaunes', 5000, false, null, null, null, null, null),
  ('car_k_lbleu', 'car', 'Phares bleus', 7000, false, null, null, null, null, null),
  ('car_k_lrose', 'car', 'Phares roses', 7000, false, null, null, null, null, null),
  ('car_k_lvert', 'car', 'Phares verts', 7000, false, null, null, null, null, null),
  ('car_k_lrouge', 'car', 'Phares rouges', 7000, false, null, null, null, null, null),
  ('car_k_nviolet', 'car', 'Néon violet', 8000, false, null, null, null, null, null),
  ('car_k_nrouge', 'car', 'Néon rouge', 8000, false, null, null, null, null, null),
  ('car_k_nblanc', 'car', 'Néon blanc', 8000, false, null, null, null, null, null),
  ('car_k_narc', 'car', 'Néon arc-en-ciel', 25000, false, null, null, null, null, null),
  ('car_k_fcyan', 'car', 'Fumée cyan', 10000, false, null, null, null, null, null),
  ('car_k_fvert', 'car', 'Fumée verte', 10000, false, null, null, null, null, null),
  ('car_k_fnoire', 'car', 'Fumée noire', 10000, false, null, null, null, null, null),
  ('car_k_farc', 'car', 'Fumée arc-en-ciel', 30000, false, null, null, null, null, null),
  ('car_k_apomelo', 'car', 'Pomelo', 5000, false, null, null, null, null, null),
  ('car_k_afanion', 'car', 'Fanion de ton écurie', 6000, false, null, null, null, null, null),
  ('car_k_abadge', 'car', 'Badge d’accès', 6000, false, null, null, null, null, null),
  ('car_k_acan', 'car', 'Petit canard', 8000, false, null, null, null, null, null),
  ('car_k_aballon', 'car', 'Ballon', 9000, false, null, null, null, null, null),
  ('car_k_ipomelo', 'car', 'Tranche de pomelo', 4000, false, null, null, null, null, null),
  ('car_k_ides', 'car', 'Dés en mousse', 5000, false, null, null, null, null, null),
  ('car_k_isapin', 'car', 'Sapin parfumé', 5000, false, null, null, null, null, null),
  ('car_k_ibadge', 'car', 'Badge oublié', 5000, false, null, null, null, null, null),
  ('car_k_ofigurine', 'car', 'Chef qui hoche la tête', 12000, false, null, null, null, null, null),
  ('car_k_omug', 'car', 'Mug', 4000, false, null, null, null, null, null),
  ('car_k_ocanard', 'car', 'Canard du code', 6000, false, null, null, null, null, null),
  ('car_k_ocactus', 'car', 'Cactus', 5000, false, null, null, null, null, null),
  ('car_k_epepins', 'car', 'Pépins', 9000, false, null, null, null, null, null),
  ('car_k_epostit', 'car', 'Post-it', 12000, false, null, null, null, null, null),
  ('car_k_econfettis', 'car', 'Confettis', 12000, false, null, null, null, null, null),
  ('car_k_efeuilles', 'car', 'Feuilles A4', 14000, false, null, null, null, null, null),
  ('car_k_epetales', 'car', 'Pétales', 14000, false, null, null, null, null, null),
  ('car_k_zcanons', 'car', 'Canons à confettis', 12000, false, null, null, null, null, null),
  ('car_k_zpaperasse', 'car', 'Tempête de paperasse', 18000, false, null, null, null, null, null),
  ('car_k_zartifice', 'car', 'Feu d’artifice', 25000, false, null, null, null, null, null),
  ('car_k_zpomelos', 'car', 'Pluie de pomelos', 30000, false, null, null, null, null, null),
  ('car_k_zpieces', 'car', 'Pluie de pièces', 45000, false, null, null, null, null, null),
  ('car_k_qcanard', 'car', 'Canard', 4000, false, null, null, null, null, null),
  ('car_k_qascenseur', 'car', 'Ding d’ascenseur', 5000, false, null, null, null, null, null),
  ('car_k_qtelephone', 'car', 'Téléphone fixe', 6000, false, null, null, null, null, null),
  ('car_k_qcamion', 'car', 'Camion', 7000, false, null, null, null, null, null),
  ('car_k_qtrompette', 'car', 'Trompette', 9000, false, null, null, null, null, null),
  ('car_k_qmodem', 'car', 'Modem 56k', 12000, false, null, null, null, null, null),
  ('car_k_usurligneur', 'car', 'Surligneur', 8000, false, null, null, null, null, null),
  ('car_k_upattes', 'car', 'Pattes de canard', 10000, false, null, null, null, null, null),
  ('car_k_utranches', 'car', 'Tranches de pomelo', 12000, false, null, null, null, null, null),
  ('car_k_ujus', 'car', 'Jus renversé', 12000, false, null, null, null, null, null),
  ('car_k_upiano', 'car', 'Piano', 14000, false, null, null, null, null, null),
  ('car_k_uneon', 'car', 'Néon', 16000, false, null, null, null, null, null),
  ('car_k_uflammes', 'car', 'En feu', 25000, false, null, null, null, null, null),
  ('car_k_uarc', 'car', 'Arc-en-ciel', 30000, false, null, null, null, null, null),
  ('car_k_plaque', 'car', 'Plaque personnalisée', 6000, false, null, null, null, null, null),
  ('car_k_s_rtt', 'car', 'RTT', 2000, false, null, null, null, null, null),
  ('car_k_s_pomelo', 'car', 'Pomelo', 3000, false, null, null, null, null, null),
  ('car_k_s_cafe', 'car', 'Café', 3000, false, null, null, null, null, null),
  ('car_k_s_canard', 'car', 'Canard', 3000, false, null, null, null, null, null),
  ('car_k_s_cible', 'car', 'Cible', 3000, false, null, null, null, null, null),
  ('car_k_s_reunion', 'car', 'Désolé, réunion', 4000, false, null, null, null, null, null),
  ('car_k_s_lundi', 'car', 'Jamais le lundi', 4000, false, null, null, null, null, null),
  ('car_k_s_turbo', 'car', 'Turbo jus', 4000, false, null, null, null, null, null),
  ('car_k_s_bebe', 'car', 'Stagiaire à bord', 4000, false, null, null, null, null, null),
  ('car_k_s_chat', 'car', 'Chat noir', 5000, false, null, null, null, null, null),
  ('car_k_s_ctrlz', 'car', 'Ctrl + Z', 4000, false, null, null, null, null, null),
  ('car_k_s_mail', 'car', 'Pas reçu le mail', 5000, false, null, null, null, null, null),
  ('car_k_s_openspace', 'car', 'Open Space Racing', 5000, false, null, null, null, null, null),
  ('car_k_s_agrafeuse', 'car', 'Agrafodile', 6000, false, null, null, null, null, null),
  ('car_k_s_flammes', 'car', 'Flammes', 6000, false, null, null, null, null, null),
  ('car_k_s_collection', 'car', 'Garage complet', 0, true, null, null, null, null, null),
  ('car_k_s_prepa', 'car', 'Pro de la prépa', 0, true, null, null, null, null, null),
  ('car_k_s_champion', 'car', 'Écurie n°1', 0, true, null, null, null, null, null),
  ('car_k_s_allstar', 'car', 'All Star S3', 0, true, null, null, null, null, null),
  ('car_k_prouge', 'car', 'Peinture Rouge tomate', 3000, false, null, null, null, null, null),
  ('car_k_porange', 'car', 'Peinture Orange zeste', 3000, false, null, null, null, null, null),
  ('car_k_prose', 'car', 'Peinture Rose pulpe', 3000, false, null, null, null, null, null),
  ('car_k_pmenthe', 'car', 'Peinture Menthe', 3000, false, null, null, null, null, null),
  ('car_k_pbleu', 'car', 'Peinture Bleu nuit', 3000, false, null, null, null, null, null),
  ('car_k_psapin', 'car', 'Peinture Vert sapin', 3000, false, null, null, null, null, null),
  ('car_k_pbordeaux', 'car', 'Peinture Bordeaux', 3000, false, null, null, null, null, null),
  ('car_k_pciel', 'car', 'Peinture Bleu ciel', 3000, false, null, null, null, null, null),
  ('car_k_psable', 'car', 'Peinture Sable', 3000, false, null, null, null, null, null),
  ('car_k_pcuivre', 'car', 'Peinture Cuivre', 6000, false, null, null, null, null, null),
  ('t_corresp', 'title', 'Correspondance ratée', 3000, false, null, null, null, null, null),
  ('t_sens', 'title', 'Assis dans le sens de la marche', 4000, false, null, null, null, null, null),
  ('t_cafe3', 'title', 'Café n°3 de la journée', 7000, false, null, null, null, null, null),
  ('t_cale', 'title', 'Calé au millimètre', 14000, false, null, null, null, null, null),
  ('t_rescape', 'title', 'Rescapé du RER C', 22000, false, null, null, null, null, null),
  ('t_pressoir', 'title', 'Maître du pressoir', 55000, false, null, null, null, null, null),
  ('t_dernier', 'title', 'Dernier train pour Versailles', 80000, false, null, null, null, null, null),
  ('t_verger', 'title', 'Esprit du Verger', 180000, false, null, null, null, null, null),
  ('n_ink', 'name', 'Encre fraîche', 15000, false, null, null, null, null, null),
  ('n_pixel', 'name', 'Pixel PokePom', 25000, false, null, null, null, null, null),
  ('n_drip', 'name', 'Goutte de jus', 30000, false, null, null, null, null, null),
  ('n_aurora', 'name', 'Aurore boréale', 50000, false, null, null, null, null, null),
  ('n_board', 'name', 'Tableau des départs', 70000, false, null, null, null, null, null),
  ('n_holo', 'name', 'Holographique', 150000, false, null, null, null, null, null),
  ('b_drift', 'banner', 'Tranches à la dérive', 22000, false, null, null, null, null, null),
  ('b_rain', 'banner', 'Pluie sur la verrière', 30000, false, null, null, null, null, null),
  ('b_quai', 'banner', 'Quai de nuit', 65000, false, null, null, null, null, null),
  ('b_offset', 'banner', 'Presse offset', 85000, false, null, null, null, null, null),
  ('b_fireworks', 'banner', 'Feux d’artifice', 160000, false, null, null, null, null, null),
  ('f_film', 'frame', 'Cadre Pellicule', 20000, false, null, null, null, null, null),
  ('f_bubbles', 'frame', 'Cadre Bulles de jus', 28000, false, null, null, null, null, null),
  ('f_clock', 'frame', 'Cadre Horloge de quai', 55000, false, null, null, null, null, null),
  ('f_peel', 'frame', 'Cadre Zeste en spirale', 80000, false, null, null, null, null, null),
  ('f_eclipse', 'frame', 'Cadre Éclipse', 200000, false, null, null, null, null, null),
  ('g_hourglass', 'badge', 'Badge Sablier', 5000, false, null, null, null, null, null),
  ('g_paw', 'badge', 'Badge Patte de chat', 6000, false, null, null, null, null, null),
  ('g_shield', 'badge', 'Badge Bouclier', 9000, false, null, null, null, null, null),
  ('g_flag', 'badge', 'Badge Drapeau', 10000, false, null, null, null, null, null),
  ('g_skull', 'badge', 'Badge Pirate', 25000, false, null, null, null, null, null),
  ('g_cyclone', 'badge', 'Badge Cyclone', 45000, false, null, null, null, null, null),
  ('x_noel_b', 'banner', 'Noël sur les voies', 40000, false, null, null, null, null, '2027-01-05'::date),
  ('x_noel_f', 'frame', 'Cadre Guirlande', 30000, false, null, null, null, null, '2027-01-05'::date),
  ('x_noel_t', 'title', 'Lutin du RER C', 12000, false, null, null, null, null, '2027-01-05'::date);
insert into group_catalog (id, cat, name, price) values
  ('gb_zest', 'banner', 'Bannière Zeste', 2500),
  ('gb_flesh', 'banner', 'Bannière Chair', 2500),
  ('gb_leaf', 'banner', 'Bannière Feuille', 2500),
  ('gb_segments', 'banner', 'Motif Quartiers', 5000),
  ('gb_rails', 'banner', 'Motif Rails', 5000),
  ('gb_aurora', 'banner', 'Effet Aurore', 5000),
  ('gb_storm', 'banner', 'Effet Orage', 5000),
  ('gi_flame', 'badge', 'Emblème Flamme', 1000),
  ('gi_star', 'badge', 'Emblème Étoile', 1000),
  ('gi_sword', 'badge', 'Emblème Épée', 1000),
  ('gi_train', 'badge', 'Emblème Train', 1000),
  ('gi_target', 'badge', 'Emblème Cible', 1000),
  ('gn_zest', 'name', 'Nom Zeste', 5000),
  ('gn_flesh', 'name', 'Nom Chair', 5000),
  ('gn_peel', 'name', 'Nom Écorce animée', 5000);
insert into roulette_prizes (idx, amount, weight) values
  (0, 50, 1),
  (1, 250, 3),
  (2, 500, 6),
  (3, 1000, 12),
  (4, 1500, 16),
  (5, 2000, 16),
  (6, 2500, 28),
  (7, 3500, 12),
  (8, 5000, 6);
insert into games (id, name, unit, per_point, cap, time_base, max_score, feature) values
  ('snake', 'Serpent', 'fruits', 7, 6500, null, null, null),
  ('rer', 'RER Runner', 'points', 1.25, 6500, null, null, null),
  ('flappy', 'Flappy Pomel', 'quais', 4, 6500, null, null, null),
  ('tetris', 'Tetris', 'lignes', 16, 6500, null, null, null),
  ('g2048', '2048', 'points', 0.08, 6500, null, null, null),
  ('drive', 'Pomel Drive', 'chrono', 0.036, 6500, 12000, 9000, 'drive'),
  ('drivedefi', 'Drive · défi du jour', 'chrono', 0.024, 2600, 12000, 9000, 'drive'),
  ('drivecourse', 'Drive · course en direct', 'points', 0.03, 4000, null, 12000, 'drive_ecuries'),
  ('drivepomelo', 'Drive · Course aux Pomelos', 'points', 0.03, 4000, null, 12000, 'drive_pomelos'),
  ('drivechase', 'Drive · poursuite', 'points', 0.02, 4000, null, 40000, 'drive_ecuries'),
  ('drivedrift', 'Drive · drift', 'points', 0.008, 4000, null, 250000, 'drive_ecuries');
insert into drive_tracks (id, name) values
  ('verger', 'Boucle du Verger'),
  ('quais', 'Quais de nuit'),
  ('belvedere', 'Lacets du Belvédère'),
  ('centre', 'Carrés du Centre'),
  ('zeste', 'Grand Zeste'),
  ('col', 'Col des Sapins'),
  ('phare', 'Route du Phare'),
  ('dunes', 'Piste des Dunes'),
  ('periph', 'Périph de Minuit'),
  ('dock', 'Dock 13'),
  ('cimes', 'Station des Cimes'),
  ('vignes', 'Clos des Vignes'),
  ('vergerinv', 'Boucle du Verger (inversé)'),
  ('quaisinv', 'Quais de nuit (inversé)'),
  ('belvedereinv', 'Lacets du Belvédère (inversé)'),
  ('centreinv', 'Carrés du Centre (inversé)'),
  ('zesteinv', 'Grand Zeste (inversé)'),
  ('colinv', 'Col des Sapins (inversé)'),
  ('phareinv', 'Route du Phare (inversé)'),
  ('dunesinv', 'Piste des Dunes (inversé)'),
  ('periphinv', 'Périph de Minuit (inversé)'),
  ('dockinv', 'Dock 13 (inversé)'),
  ('cimesinv', 'Station des Cimes (inversé)'),
  ('vignesinv', 'Clos des Vignes (inversé)');
insert into tcg_cards (id, rarity, faction, kind, hors, shred, craft) values
  ('l-operateur-production', 'Commune', 'Prod', 'Personnage', false, 1, 5),
  ('la-file-d-attente-pomdoc', 'Commune', 'Prod', 'Tâche', false, 1, 5),
  ('la-table-des-matieres-qui-saute', 'Commune', 'Prod', 'Événement', false, 1, 5),
  ('le-fichier-corrompu', 'Commune', 'Prod', 'Événement', false, 1, 5),
  ('le-pot-de-depart', 'Commune', 'Prod', 'Événement', false, 1, 5),
  ('operateur-debutant', 'Commune', 'Prod', 'Personnage', false, 1, 5),
  ('la-periode-d-essai', 'Peu commune', 'Prod', 'Personnage', false, 2, 10),
  ('le-pic-de-charge', 'Peu commune', 'Prod', 'Événement', false, 2, 10),
  ('l-ancien-de-la-prod', 'Rare', 'Prod', 'Personnage', false, 5, 20),
  ('le-chef-d-equipe-prod', 'Rare', 'Prod', 'Personnage', false, 5, 20),
  ('le-doc-bollore-a-caler', 'Rare', 'Prod', 'Tâche', false, 5, 20),
  ('le-relecteur-de-nuit', 'Rare', 'Prod', 'Personnage', false, 5, 20),
  ('le-burn-out-silencieux', 'Épique', 'Prod', 'Événement', false, 20, 80),
  ('le-depot-de-8-h', 'Épique', 'Prod', 'Événement', false, 20, 80),
  ('l-expert-pomdoc', 'Légendaire', 'Prod', 'Personnage', false, 75, 300),
  ('le-developpeur', 'Commune', 'SSI/Dev', 'Personnage', false, 1, 5),
  ('le-redemarrage', 'Commune', 'SSI/Dev', 'Événement', false, 1, 5),
  ('le-stagiaire', 'Commune', 'SSI/Dev', 'Personnage', false, 1, 5),
  ('ticket-freshdesk', 'Commune', 'SSI/Dev', 'Tâche', false, 1, 5),
  ('ticket-plus-de-souris', 'Commune', 'SSI/Dev', 'Tâche', false, 1, 5),
  ('ticket-ecran-noir', 'Commune', 'SSI/Dev', 'Tâche', false, 1, 5),
  ('la-mise-a-jour-forcee', 'Peu commune', 'SSI/Dev', 'Événement', false, 2, 10),
  ('le-mot-de-passe-expire', 'Peu commune', 'SSI/Dev', 'Événement', false, 2, 10),
  ('le-lead-dev', 'Rare', 'SSI/Dev', 'Personnage', false, 5, 20),
  ('le-ticket-resolu-mais-pas-vraiment', 'Rare', 'SSI/Dev', 'Événement', false, 5, 20),
  ('le-vpn-qui-saute', 'Rare', 'SSI/Dev', 'Piège', false, 5, 20),
  ('les-bruits-de-mickey', 'Rare', 'SSI/Dev', 'Personnage', false, 5, 20),
  ('interdiction-du-six-seven', 'Épique', 'SSI/Dev', 'Événement', false, 20, 80),
  ('l-admin-reseau', 'Épique', 'SSI/Dev', 'Personnage', false, 20, 80),
  ('le-dev-qui-pousse-en-prod-le-vendredi', 'Légendaire', 'SSI/Dev', 'Personnage', false, 75, 300),
  ('la-reunion-de-lancement-du-lancement', 'Commune', 'Projet', 'Événement', false, 1, 5),
  ('le-chef-de-projet', 'Commune', 'Projet', 'Personnage', false, 1, 5),
  ('le-kick-off', 'Commune', 'Projet', 'Événement', false, 1, 5),
  ('le-point-d-avancement', 'Commune', 'Projet', 'Événement', false, 1, 5),
  ('le-tunnel-prioritaire', 'Commune', 'Projet', 'Tâche', false, 1, 5),
  ('tunnel', 'Commune', 'Projet', 'Tâche', false, 1, 5),
  ('la-deadline', 'Peu commune', 'Projet', 'Événement', false, 2, 10),
  ('le-diagramme-de-gantt', 'Rare', 'Projet', 'Objet', false, 5, 20),
  ('le-planning-qui-glisse', 'Rare', 'Projet', 'Événement', false, 5, 20),
  ('le-retroplanning', 'Rare', 'Projet', 'Événement', false, 5, 20),
  ('le-chef-de-projet-international', 'Épique', 'Projet', 'Personnage', false, 20, 80),
  ('le-manager-de-17h58', 'Épique', 'Projet', 'Personnage', false, 20, 80),
  ('le-comite-de-pilotage', 'Légendaire', 'Projet', 'Personnage', false, 75, 300),
  ('le-badge-oublie', 'Commune', 'Conformité', 'Événement', false, 1, 5),
  ('le-charge-de-conformite', 'Commune', 'Conformité', 'Personnage', false, 1, 5),
  ('le-controle-surprise', 'Commune', 'Conformité', 'Piège', false, 1, 5),
  ('le-formulaire-en-3-exemplaires', 'Commune', 'Conformité', 'Tâche', false, 1, 5),
  ('surcharge-de-travail', 'Commune', 'Conformité', 'Événement', false, 1, 5),
  ('l-anciennete-d-un-an', 'Peu commune', 'Conformité', 'Objet', false, 2, 10),
  ('la-charte-informatique', 'Peu commune', 'Conformité', 'Objet', false, 2, 10),
  ('la-direction-qui-tombe-dessus', 'Peu commune', 'Conformité', 'Événement', false, 2, 10),
  ('la-note-de-service', 'Peu commune', 'Conformité', 'Événement', false, 2, 10),
  ('la-proposition-de-rc', 'Peu commune', 'Conformité', 'Événement', false, 2, 10),
  ('le-controleur-en-vadrouille', 'Peu commune', 'Conformité', 'Personnage', false, 2, 10),
  ('le-jour-de-carence', 'Peu commune', 'Conformité', 'Événement', false, 2, 10),
  ('l-entretien-de-la-rc', 'Rare', 'Conformité', 'Événement', false, 5, 20),
  ('le-pointage', 'Rare', 'Conformité', 'Lieu', false, 5, 20),
  ('le-responsable-conformite', 'Rare', 'Conformité', 'Personnage', false, 5, 20),
  ('le-tt-cache', 'Rare', 'Conformité', 'Piège', false, 5, 20),
  ('l-audit', 'Épique', 'Conformité', 'Événement', false, 20, 80),
  ('la-rc-rupture-conventionnelle', 'Épique', 'Conformité', 'Événement', false, 20, 80),
  ('le-reglement-interieur', 'Légendaire', 'Conformité', 'Lieu', false, 75, 300),
  ('la-coquille', 'Commune', 'Créa', 'Événement', false, 1, 5),
  ('le-bat-final-v14', 'Commune', 'Créa', 'Personnage', false, 1, 5),
  ('le-fond-perdu', 'Commune', 'Créa', 'Objet', false, 1, 5),
  ('le-graphiste', 'Commune', 'Créa', 'Personnage', false, 1, 5),
  ('le-calque-47', 'Peu commune', 'Créa', 'Personnage', false, 2, 10),
  ('le-client-qui-veut-le-logo-plus-grand', 'Peu commune', 'Créa', 'Personnage', false, 2, 10),
  ('le-reperage-parfait', 'Peu commune', 'Créa', 'Événement', false, 2, 10),
  ('la-retouche-miracle', 'Rare', 'Créa', 'Événement', false, 5, 20),
  ('le-chasseur-de-coquilles', 'Rare', 'Créa', 'Personnage', false, 5, 20),
  ('le-directeur-artistique', 'Rare', 'Créa', 'Personnage', false, 5, 20),
  ('le-pantone-introuvable', 'Rare', 'Créa', 'Événement', false, 5, 20),
  ('imprime-en-quadri', 'Épique', 'Créa', 'Lieu', false, 20, 80),
  ('le-feedback-de-17h', 'Épique', 'Créa', 'Événement', false, 20, 80),
  ('le-valideur-absent', 'Légendaire', 'Créa', 'Personnage', false, 75, 300),
  ('le-badge-de-competence', 'Commune', 'Formation', 'Objet', false, 1, 5),
  ('le-nouvel-arrivant', 'Commune', 'Formation', 'Personnage', false, 1, 5),
  ('le-support-de-120-slides', 'Commune', 'Formation', 'Objet', false, 1, 5),
  ('le-webinaire', 'Commune', 'Formation', 'Événement', false, 1, 5),
  ('l-attestation-de-formation', 'Peu commune', 'Formation', 'Objet', false, 2, 10),
  ('le-formateur-patient', 'Peu commune', 'Formation', 'Personnage', false, 2, 10),
  ('le-quiz-de-fin-de-session', 'Peu commune', 'Formation', 'Événement', false, 2, 10),
  ('la-formation-obligatoire', 'Rare', 'Formation', 'Événement', false, 5, 20),
  ('le-mentor', 'Rare', 'Formation', 'Personnage', false, 5, 20),
  ('le-tuto-obsolete', 'Rare', 'Formation', 'Piège', false, 5, 20),
  ('le-seminaire-de-cohesion', 'Épique', 'Formation', 'Événement', false, 20, 80),
  ('le-plan-de-developpement-des-competences', 'Légendaire', 'Formation', 'Objet', false, 75, 300),
  ('l-alternante-rse', 'Commune', 'RSE', 'Personnage', false, 1, 5),
  ('la-gourde-reutilisable', 'Commune', 'RSE', 'Objet', false, 1, 5),
  ('la-demission-de-l-alternante', 'Peu commune', 'RSE', 'Événement', false, 2, 10),
  ('le-bilan-carbone', 'Peu commune', 'RSE', 'Événement', false, 2, 10),
  ('le-rapport-rse', 'Peu commune', 'RSE', 'Événement', false, 2, 10),
  ('le-service-rse', 'Rare', 'RSE', 'Personnage', false, 5, 20),
  ('la-responsable-rse-service-a-elle-seule', 'Légendaire', 'RSE', 'Personnage', false, 75, 300),
  ('l-arrivee-de-9-h-30', 'Commune', 'Légendes', 'Événement', false, 1, 5),
  ('l-odeur-de-moquette', 'Commune', 'Légendes', 'Tâche', false, 1, 5),
  ('la-canette-de-kongstrong', 'Commune', 'Légendes', 'Objet', false, 1, 5),
  ('la-pause-clope-en-bas', 'Commune', 'Légendes', 'Événement', false, 1, 5),
  ('la-reunion-inutile', 'Commune', 'Légendes', 'Événement', false, 1, 5),
  ('le-bowl-du-cote-fresh', 'Commune', 'Légendes', 'Événement', false, 1, 5),
  ('le-cafe-renverse', 'Commune', 'Légendes', 'Événement', false, 1, 5),
  ('le-mug-a-son-nom', 'Commune', 'Légendes', 'Objet', false, 1, 5),
  ('le-plat-du-monop', 'Commune', 'Légendes', 'Événement', false, 1, 5),
  ('le-retour-de-14-h', 'Commune', 'Légendes', 'Événement', false, 1, 5),
  ('le-secret-santa-a-10', 'Commune', 'Légendes', 'Objet', false, 1, 5),
  ('rer-c-voyageur-impacte', 'Commune', 'Légendes', 'Événement', false, 1, 5),
  ('salle-latte', 'Commune', 'Légendes', 'Lieu', false, 1, 5),
  ('l-heure-de-delegation', 'Peu commune', 'Légendes', 'Objet', false, 2, 10),
  ('la-pause-de-12-h-30', 'Peu commune', 'Légendes', 'Lieu', false, 2, 10),
  ('la-promo-du-mardi', 'Peu commune', 'Légendes', 'Événement', false, 2, 10),
  ('la-puff', 'Peu commune', 'Légendes', 'Objet', false, 2, 10),
  ('la-terrasse-interdite', 'Peu commune', 'Légendes', 'Lieu', false, 2, 10),
  ('le-chien-de-la-voisine', 'Peu commune', 'Légendes', 'Personnage', false, 2, 10),
  ('le-frigo-commun', 'Peu commune', 'Légendes', 'Lieu', false, 2, 10),
  ('le-protocole-preelectoral', 'Peu commune', 'Légendes', 'Lieu', false, 2, 10),
  ('le-periple-jusqu-au-lidl', 'Peu commune', 'Légendes', 'Événement', false, 2, 10),
  ('salle-expresso', 'Peu commune', 'Légendes', 'Lieu', false, 2, 10),
  ('train-supprime', 'Peu commune', 'Légendes', 'Événement', false, 2, 10),
  ('la-chaussette-parlante', 'Rare', 'Légendes', 'Personnage', false, 5, 20),
  ('la-journee-courte', 'Rare', 'Légendes', 'Événement', false, 5, 20),
  ('la-machine-a-cafe', 'Rare', 'Légendes', 'Lieu', false, 5, 20),
  ('la-voisine-de-la-terrasse', 'Rare', 'Légendes', 'Personnage', false, 5, 20),
  ('le-gnome-des-moquettes', 'Rare', 'Légendes', 'Personnage', false, 5, 20),
  ('le-teambuilding-dans-les-rues-de-versailles', 'Rare', 'Légendes', 'Événement', false, 5, 20),
  ('le-teletravailleur-fantome', 'Rare', 'Légendes', 'Personnage', false, 5, 20),
  ('les-elections-du-cse', 'Rare', 'Légendes', 'Événement', false, 5, 20),
  ('olivier-de-la-cgt', 'Rare', 'Légendes', 'Personnage', false, 5, 20),
  ('repondre-a-tous', 'Rare', 'Légendes', 'Événement', false, 5, 20),
  ('salle-cappuccino', 'Rare', 'Légendes', 'Lieu', false, 5, 20),
  ('l-imprimante-maudite', 'Épique', 'Légendes', 'Lieu', false, 20, 80),
  ('la-danse-de-la-secte', 'Épique', 'Légendes', 'Événement', false, 20, 80),
  ('le-repas-de-noel', 'Épique', 'Légendes', 'Événement', false, 20, 80),
  ('terminus-versailles-chateau', 'Épique', 'Légendes', 'Lieu', false, 20, 80),
  ('le-criminel-des-wc', 'Légendaire', 'Légendes', 'Personnage', false, 75, 300),
  ('le-pomelo-d-or', 'Légendaire', 'Légendes', 'Objet', false, 75, 300),
  ('le-vendredi-apres-midi', 'Légendaire', 'Légendes', 'Événement', false, 75, 300),
  ('mapysse', 'Légendaire', 'Légendes', 'Personnage', false, 75, 300),
  ('operateur-forme', 'Commune', 'Prod', 'Personnage', true, 1, 5);
insert into stations (id, name, lines, hub, terminus) values
  ('VCH', 'Versailles-Chantiers', array['C','N','U','V'], true, false),
  ('VRG', 'Versailles-Château', array['C'], true, false),
  ('VRD', 'Versailles-Rive-Droite', array['L'], true, false),
  ('PCF', 'Porchefontaine', array['C'], false, false),
  ('VFG', 'Viroflay-Rive-Gauche', array['C','N'], false, false),
  ('CHV', 'Chaville-Vélizy', array['C'], false, false),
  ('MVF', 'Meudon-Val-Fleury', array['C'], false, false),
  ('ISY', 'Issy', array['C'], false, false),
  ('JAV', 'Javel', array['C'], false, false),
  ('INV', 'Invalides', array['C'], false, true),
  ('CRG', 'Chaville-Rive-Gauche', array['N'], false, false),
  ('SRG', 'Sèvres-Rive-Gauche', array['N'], false, false),
  ('BLV', 'Bellevue', array['N'], false, false),
  ('MEU', 'Meudon', array['N'], false, false),
  ('CLA', 'Clamart', array['N'], false, false),
  ('MTP', 'Paris-Montparnasse', array['N'], false, true),
  ('MTR', 'Montreuil (Versailles)', array['L'], false, false),
  ('VRD2', 'Viroflay-Rive-Droite', array['L','U'], false, false),
  ('CRD', 'Chaville-Rive-Droite', array['L','U'], false, false),
  ('SVA', 'Sèvres-Ville-d’Avray', array['L','U'], false, false),
  ('STC', 'Saint-Cloud', array['L','U'], false, false),
  ('SUR', 'Suresnes-Mont-Valérien', array['L','U'], false, false),
  ('PUT', 'Puteaux', array['L','U'], false, false),
  ('LDF', 'La Défense', array['L','U'], false, true),
  ('BEC', 'Bécon-les-Bruyères', array['L'], false, false),
  ('SLZ', 'Paris-Saint-Lazare', array['L'], false, true),
  ('SCY', 'Saint-Cyr', array['C','N','U'], false, false),
  ('SQY', 'Saint-Quentin-en-Yvelines', array['C','N','U'], false, true),
  ('TRP', 'Trappes', array['N','U'], false, false),
  ('LVR', 'La Verrière', array['N','U'], false, true),
  ('RBT', 'Rambouillet', array['N'], false, true),
  ('JOU', 'Jouy-en-Josas', array['V'], false, false),
  ('PJL', 'Petit-Jouy-les-Loges', array['V'], false, false),
  ('BIE', 'Bièvres', array['V'], false, false),
  ('IGN', 'Igny', array['V'], false, false),
  ('MAS', 'Massy-Palaiseau', array['V'], false, true);
insert into edges (a, b, line) values
  ('VRG', 'PCF', 'C'),
  ('PCF', 'VFG', 'C'),
  ('VCH', 'VFG', 'C'),
  ('VFG', 'CHV', 'C'),
  ('CHV', 'MVF', 'C'),
  ('MVF', 'ISY', 'C'),
  ('ISY', 'JAV', 'C'),
  ('JAV', 'INV', 'C'),
  ('VFG', 'CRG', 'N'),
  ('CRG', 'SRG', 'N'),
  ('SRG', 'BLV', 'N'),
  ('BLV', 'MEU', 'N'),
  ('MEU', 'CLA', 'N'),
  ('CLA', 'MTP', 'N'),
  ('VRD', 'MTR', 'L'),
  ('MTR', 'VRD2', 'L'),
  ('VRD2', 'CRD', 'L'),
  ('CRD', 'SVA', 'L'),
  ('SVA', 'STC', 'L'),
  ('STC', 'SUR', 'L'),
  ('SUR', 'PUT', 'L'),
  ('PUT', 'LDF', 'L'),
  ('LDF', 'BEC', 'L'),
  ('BEC', 'SLZ', 'L'),
  ('VCH', 'VRD2', 'U'),
  ('VCH', 'SCY', 'C'),
  ('SCY', 'SQY', 'C'),
  ('SQY', 'TRP', 'N'),
  ('TRP', 'LVR', 'N'),
  ('LVR', 'RBT', 'N'),
  ('VCH', 'JOU', 'V'),
  ('JOU', 'PJL', 'V'),
  ('PJL', 'BIE', 'V'),
  ('BIE', 'IGN', 'V'),
  ('IGN', 'MAS', 'V');
insert into teams (id, name, home) values
  ('zestes', 'Les Zestes', array['INV','JAV']),
  ('pulpes', 'Les Pulpes', array['SLZ','BEC']),
  ('pepins', 'Les Pépins', array['RBT','LVR']),
  ('ecorces', 'Les Écorces', array['MAS','IGN']);
insert into features (id, name, day, goal, ord, after) values
  ('battlepass', 'Battle Pass', 3, 330000, 0, null),
  ('quetes', 'Quêtes et missions', 4, 440000, 1, null),
  ('carriere', 'Carrière classée', 6, 660000, 2, null),
  ('drive', 'Pomel Drive', 7, 880000, 3, null),
  ('paris', 'Paris', 10, 1100000, 4, null),
  ('pokepom', 'PokePom', 12, 1300000, 5, null),
  ('groupes', 'Groupes', 17, 1850000, 6, null),
  ('pfc', 'Pierre-Feuille-Ciseaux', 18, 2000000, 7, null),
  ('hotel', 'Hôtel des Ventes', 20, 2200000, 8, null),
  ('conquete', 'Conquête du réseau', 24, 2600000, 9, null),
  ('marche_noir', 'Marché Noir', 25, 2750000, 10, null),
  ('verger', 'Le Verger', 26, 2850000, 11, null),
  ('pokepom_r3', 'PokePom : la Grande Ceinture', 27, 3000000, 12, 'pokepom'),
  ('legendaires', 'PokePom : les légendaires', 28, 3100000, 13, 'pokepom_r3'),
  ('tcg', 'TCG Pomel', 3650, 999999999999, 14, null),
  ('drive_garage', 'Drive : le nouveau garage', 3650, 999999999999, 15, 'drive'),
  ('drive_ecuries', 'Drive : la guerre des écuries', 3650, 999999999999, 16, 'drive'),
  ('drive_pomelos', 'Drive : la Course aux Pomelos', 3650, 999999999999, 17, 'drive_ecuries');
insert into meta (key, value) values ('collective_excluded', '["transfer","welcome","veteran","noel","marche","hotel","coffre"]'::jsonb) on conflict (key) do update set value = excluded.value;
-- Jour J : fixé au premier passage du script (un admin peut le changer ensuite)
insert into meta (key, value) values ('launch_at', to_jsonb(now())) on conflict (key) do nothing;
insert into incidents (idx, kind, label, text) values
  (0, 'greve', 'Mouvement social', 'Trafic très perturbé : les rachats de concession coûtent 2 actions sur cette ligne.'),
  (1, 'travaux', 'Travaux', 'Travaux de nuit prolongés : impossible de renforcer les gares de cette ligne aujourd’hui.'),
  (2, 'colis', 'Colis suspect', 'Bagage oublié : la gare la plus disputée de la ligne est gelée jusqu’à demain.'),
  (3, 'signal', 'Panne de signalisation', 'Ralentissements : les rachats sur cette ligne ont une chance sur deux d’échouer.'),
  (4, 'calme', 'Trafic normal', 'Rien à signaler. Profites-en.');

-- ═══════════════════════════════════════════════════════════════
-- FONCTIONS — toute l'économie passe ici. Mêmes règles que
-- src/api/demo-server.js (le serveur de démo).
-- ═══════════════════════════════════════════════════════════════

-- ── Utilitaires ─────────────────────────────────────────────────
create or replace function _err(msg text) returns void language plpgsql as $$
begin raise exception using message = msg, errcode = 'P0001'; end $$;

create or replace function _day() returns date language sql stable as $$ select (now() at time zone 'Europe/Paris')::date $$;
create or replace function _week(d date default null) returns text language sql stable as $$ select to_char(coalesce(d, (now() at time zone 'Europe/Paris')::date), 'IYYY-"W"IW') $$;
create or replace function _hm() returns int language sql stable as $$ select extract(hour from now() at time zone 'Europe/Paris')::int * 60 + extract(minute from now() at time zone 'Europe/Paris')::int $$;
create or replace function _roulette_open() returns boolean language sql stable as $$ select _hm() >= 9 * 60 + 15 $$;
create or replace function _nf(n bigint) returns text language sql immutable as $$ select replace(to_char(n, 'FM999G999G999G999'), ',', ' ') $$;
create or replace function _hash01(t text) returns float8 language sql immutable as $$ select ((('x' || substr(md5(t), 1, 8))::bit(32)::bigint) % 1000000)::float8 / 1000000 $$;

create or replace function _uid() returns uuid language plpgsql stable as $$
declare u uuid := auth.uid();
begin
  if u is null or not exists (select 1 from profiles where id = u) then perform _err('Session expirée, reconnecte-toi.'); end if;
  if exists (select 1 from profiles where id = u and banned) then perform _err('Compte suspendu par l’équipe. Parle-en à un admin.'); end if;
  return u;
end $$;

-- Pomels gagnés : le classement général. Tout compte sauf les virements entre joueurs (et les remboursements, qui ne sont
-- pas un gain : au Marché Noir, seule la vente compte ; paris et défis comptent en net, mise comprise).
create or replace function _won(p_type text, p_amount bigint, p_label text) returns bigint language sql immutable as $$
  select case when p_type = 'transfer' then 0
    when p_type = 'marche' then case when p_label like 'Marché Noir — vente%' then greatest(p_amount, 0) else 0 end
    when p_type in ('bet', 'duel') then p_amount else greatest(p_amount, 0) end
$$;
create or replace function _credit(p_user uuid, p_amount bigint, p_type text, p_label text) returns bigint language plpgsql as $$
declare b bigint;
begin
  if p_amount = 0 then select balance into b from profiles where id = p_user; return b; end if;
  if p_amount < 0 then
    select balance into b from profiles where id = p_user for update;
    if b + p_amount < 0 then perform _err('Solde insuffisant : il te faut ' || _nf(-p_amount) || ' Pomels.'); end if;
  end if;
  update profiles set balance = balance + p_amount,
    total_earned = total_earned + greatest(p_amount, 0), total_spent = total_spent + greatest(-p_amount, 0), won = won + _won(p_type, p_amount, p_label)
  where id = p_user returning balance into b;
  insert into tx (user_id, amount, type, label) values (p_user, p_amount, p_type, left(p_label, 200));
  return b;
end $$;

create or replace function _feed(p_kind text, p_user uuid, p_text text) returns void language sql as $$
  insert into feed (kind, actor_id, actor, text) select p_kind, p_user, coalesce((select pseudo from profiles where id = p_user), 'Pomel'), p_text;
$$;

create or replace function _title_name(p profiles, id text) returns text language sql stable as $$
  select case when id is null then null when id like 'c\_%' then p.custom_titles ->> id else (select name from catalog where catalog.id = $2) end
$$;

-- Tous les titres affichés sur le profil : le principal d'abord, puis les autres (autant qu'on veut)
create or replace function _titles_shown(p profiles) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(n order by o), '[]'::jsonb) from (
    select _title_name(p, x) n, o from (
      select p.equip ->> 'title' x, 0::bigint o
      union all
      select e.t, e.i from jsonb_array_elements_text(coalesce(p.equip -> 'titles', '[]'::jsonb)) with ordinality as e(t, i)
      where e.t is distinct from p.equip ->> 'title'
    ) q where x is not null and p.owned @> jsonb_build_array(x)
  ) r where n is not null
$$;

create or replace function _streak_days(p profiles) returns int language sql stable as $$
  select case when (p.streak ->> 'last') is null then 0 when _day() - (p.streak ->> 'last')::date > 1 then 0 else (p.streak ->> 'days')::int end
$$;

create or replace function _pub(p profiles) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'id', p.id, 'pseudo', p.pseudo, 'avatar', p.avatar, 'bio', p.bio, 'equip', p.equip, 'title', _title_name(p, p.equip ->> 'title'), 'titles', _titles_shown(p),
    'group', (select jsonb_build_object('id', g.id, 'name', g.name) from groups g where g.id = p.group_id),
    'team', p.team, 'balance', p.balance, 'total_earned', p.total_earned, 'won', greatest(p.won, 0), 'created_at', p.created_at,
    'bp_palier', (p.bp ->> 'palier')::int, 'streak_days', _streak_days(p), 'veteran', p.s3 is not null, 'bot', false,
    'status', case when p.mood ->> 'day' = _day()::text then p.mood - 'day' else null end, 'showcase', p.showcase, 'last_game', p.last_game,
    'online', coalesce(p.last_seen > now() - interval '5 minutes', false))
$$;
create or replace function _pubid(u uuid) returns jsonb language sql stable as $$ select _pub(p) from profiles p where p.id = u $$;

-- Cadeau de Noël 2026 : il tombe le 25 à minuit ('soon' avant), une fois par joueur inscrit avant, à ouvrir jusqu'au 5 janvier inclus.
-- meta 'noel_at' peut changer l'heure (tests).
-- Type 'noel' : ne compte pas dans l'objectif collectif (COLLECTIVE_EXCLUDED, roadmap.js), sinon tout s'ouvrirait d'un coup.
create or replace function _noel_state(p profiles) returns text language sql stable as $$
  select case when _day() > date '2027-01-05' or p.created_at >= timestamptz '2026-12-25 00:00 Europe/Paris' then null
    when now() < coalesce((select (value #>> '{}')::timestamptz from meta where key = 'noel_at'), timestamptz '2026-12-25 00:00 Europe/Paris') then 'soon'
    when p.stats ? 'noel26' then 'opened' else 'ready' end
$$;
create or replace function noel_claim() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); p profiles; s text; b bigint;
begin
  select * into p from profiles where id = u for update;
  s := _noel_state(p);
  if s is null then perform _err('Le cadeau de Noël n’est plus disponible.'); end if;
  if s = 'soon' then perform _err('Patience : le cadeau tombe à minuit.'); end if;
  if s = 'opened' then perform _err('Tu as déjà ouvert ton cadeau de Noël.'); end if;
  update profiles set stats = coalesce(stats, '{}'::jsonb) || '{"noel26": 1}'::jsonb where id = u;
  b := _credit(u, 25000, 'noel', 'Cadeau de Noël 2026');
  return jsonb_build_object('amount', 25000, 'balance', b);
end $$;

-- Pierre-Feuille-Ciseaux : une seule partie par jour et par joueur. Celle qu'on lance compte le jour de l'envoi
-- (annulée, elle est rendue), celle qu'on accepte compte le jour de la réponse.
create or replace function _pfc_used(u uuid) returns boolean language sql stable as $$
  select exists (select 1 from pfc where status <> 'cancelled' and ((from_id = u and (created_at at time zone 'Europe/Paris')::date = _day())
    or (to_id = u and status = 'resolved' and (resolved_at at time zone 'Europe/Paris')::date = _day())))
$$;
-- Pilote de l'écurie championne de la semaine passée : il conduit la voiture de championne jusqu'à lundi
create or replace function _drive_champion(u uuid) returns boolean language sql stable as $$
  select exists (select 1 from ecurie_champions c where u = any(c.pilots) and c.at >= date_trunc('week', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris')
$$;
create or replace function _me_view(u uuid) returns jsonb language sql stable as $$
  select _pub(p) || jsonb_build_object(
    'owned', p.owned, 'drive_champion', _drive_champion(p.id), 'custom_titles', p.custom_titles,
    'streak', jsonb_build_object('days', _streak_days(p), 'last', p.streak -> 'last', 'claimed_today', (p.streak ->> 'last') = _day()::text),
    'can_spin', (p.last_spin is distinct from _day()) and _roulette_open(), 'spun_today', p.last_spin = _day(), 'gift_today', p.last_gift = _day(),
    'bp', p.bp, 'is_admin', p.is_admin, 's3', case when p.s3 is null then null else jsonb_build_object('pseudo', p.s3 ->> 'pseudo', 'wrapped', jsonb_build_object('avatar', p.s3 -> 'wrapped' -> 'avatar')) end, 'total_spent', p.total_spent,
    'pfc_today', _pfc_used(p.id), 'mission_today', p.mission_day = _day(), 'hotel_today', p.hotel_day = _day(), 'stats', p.stats, 'noel', _noel_state(p), 'chest_today', p.chest_day is not distinct from _day())
  from profiles p where p.id = u
$$;

-- Plafond de gains par jeu et par jour
create or replace function _eco() returns jsonb language sql stable as $$
  select jsonb_build_object('gain', 1, 'shop', 1, 'daily_total', 0) || coalesce((select value from meta where key = 'eco'), '{}')
$$;
create or replace function _double(p_game text) returns boolean language sql stable as $$
  select exists (select 1 from events where kind = 'double' and now() between starts_at and ends_at and (game is null or game = p_game))
$$;
create or replace function _earn_today(u uuid, p_game text, p_amount bigint) returns bigint language plpgsql as $$
declare e jsonb; cap int; already bigint; give bigint; eco jsonb := _eco(); mult numeric; total bigint; tcap bigint;
begin
  select earn_day into e from profiles where id = u for update;
  if coalesce(e ->> 'day', '') <> _day()::text then e := jsonb_build_object('day', _day()::text); end if;
  select g.cap into cap from games g where g.id = p_game;
  cap := coalesce(cap, case when p_game in ('pokepom', 'carriere') then 5000 else 3000 end); -- Carrière : 5 000 par jour, classée et libre confondues
  mult := greatest(0.1, least(3, coalesce((eco ->> 'gain')::numeric, 1)));
  if _double(p_game) then mult := mult * 2; cap := cap * 2; end if;
  p_amount := round(p_amount * mult);
  already := coalesce((e ->> p_game)::bigint, 0);
  give := greatest(0, least(p_amount, cap - already));
  -- plafond quotidien tous jeux confondus (0 = pas de plafond)
  tcap := coalesce((eco ->> 'daily_total')::bigint, 0);
  total := coalesce((e ->> '_total')::bigint, 0);
  if tcap > 0 then give := greatest(0, least(give, tcap - total)); end if;
  e := jsonb_set(jsonb_set(e, array[p_game], to_jsonb(already + give)), '{_total}', to_jsonb(total + give));
  update profiles set earn_day = e where id = u;
  return give;
end $$;
-- Pomels « offerts par la maison » hors jeux (défis, quêtes, paris, Verger) : plafond par jour et par joueur.
-- Sans lui, deux comptes qui s'entendent (ou un script) fabriqueraient des Pomels à l'infini.
-- Renvoie la part accordée (0 si le plafond du jour est atteint).
create or replace function _house_cap(u uuid, p_key text, p_amount bigint, p_cap bigint) returns bigint language plpgsql as $$
declare e jsonb; already bigint; give bigint;
begin
  if coalesce(p_amount, 0) <= 0 then return 0; end if;
  select earn_day into e from profiles where id = u for update;
  if coalesce(e ->> 'day', '') <> _day()::text then e := jsonb_build_object('day', _day()::text); end if;
  already := coalesce((e ->> p_key)::bigint, 0);
  give := greatest(0, least(p_amount, p_cap - already));
  update profiles set earn_day = jsonb_set(e, array[p_key], to_jsonb(already + give)) where id = u;
  return give;
end $$;
-- Anti-flood : au plus p_max actions « p_key » par joueur sur la durée p_win (un script qui insiste ne remplit pas la base)
create or replace function _rl(u uuid, p_key text, p_max int, p_win interval, p_msg text) returns void language plpgsql as $$
begin
  if (select count(*) from rl where user_id = u and k = p_key and at > now() - p_win) >= p_max then perform _err(p_msg); end if;
  insert into rl (user_id, k) values (u, p_key);
  if random() < 0.02 then delete from rl where user_id = u and at < now() - interval '2 days'; end if;
end $$;
-- Virements entre joueurs : 10 000 Pomels envoyés et 20 000 reçus par jour au plus.
-- Sinon des comptes secondaires (bonus de bienvenue, séries, roulette…) videraient tout vers un seul compte.
create or replace function _p2p(p_from uuid, p_to uuid, p_amount bigint) returns void language plpgsql as $$
declare d text := _day()::text; ef jsonb; et jsonb; o bigint; i bigint;
begin
  perform 1 from profiles where id in (p_from, p_to) order by id for update;
  select earn_day into ef from profiles where id = p_from;
  select earn_day into et from profiles where id = p_to;
  if coalesce(ef ->> 'day', '') <> d then ef := jsonb_build_object('day', d); end if;
  if coalesce(et ->> 'day', '') <> d then et := jsonb_build_object('day', d); end if;
  o := coalesce((ef ->> 'p2p_out')::bigint, 0);
  i := coalesce((et ->> 'p2p_in')::bigint, 0);
  if o + p_amount > 10000 then
    perform _err('Virements limités à 10 000 Pomels envoyés par jour : il te reste ' || _nf(greatest(0, 10000 - o)) || ' Pomels à envoyer aujourd’hui.');
  end if;
  if i + p_amount > 20000 then
    perform _err('Ce joueur ne peut plus recevoir que ' || _nf(greatest(0, 20000 - i)) || ' Pomels aujourd’hui (20 000 par jour au plus).');
  end if;
  update profiles set earn_day = jsonb_set(ef, '{p2p_out}', to_jsonb(o + p_amount)) where id = p_from;
  update profiles set earn_day = jsonb_set(et, '{p2p_in}', to_jsonb(i + p_amount)) where id = p_to;
end $$;

-- ── Battle Pass ─────────────────────────────────────────────────
create or replace function _bp_threshold(g text, palier int) returns int language sql immutable as $$
  select case g
    when 'snake' then 8 + round(greatest(1, palier) * 0.55)::int
    when 'tetris' then 3 + round(greatest(1, palier) * 0.35)::int
    when 'g2048' then 800 + greatest(1, palier) * 160
    when 'flappy' then 4 + round(greatest(1, palier) * 0.4)::int
    when 'rer' then 20 + round(greatest(1, palier) * 1.6)::int -- déc. 2026 : 22 au départ, 100 au palier 50, 180 au palier 100
    else 10 end
$$;
create or replace function _bp_game(u uuid, d date, n int) returns text language sql immutable as $$
  select (array['snake','tetris','g2048','flappy','rer'])[1 + floor(_hash01(u::text || '|' || d::text || '|' || n) * 5)::int]
$$;
create or replace function _bp_today(u uuid) returns jsonb language plpgsql as $$
declare b jsonb; g text; n int;
begin
  select bp into b from profiles where id = u for update;
  if b -> 'today' is null or jsonb_typeof(b -> 'today') = 'null' or (b -> 'today' ->> 'day') <> _day()::text
     or (_game_closed(b -> 'today' ->> 'game') and not coalesce((b -> 'today' ->> 'done')::boolean, false)) then
    n := case when (b -> 'today' ->> 'day') = _day()::text then coalesce((b -> 'today' ->> 'rerolls')::int, 0) + 1 else 0 end;
    g := _bp_game(u, _day(), n);
    while _game_closed(g) and n < 40 loop n := n + 1; g := _bp_game(u, _day(), n); end loop;
    b := jsonb_set(b, '{today}', jsonb_build_object('day', _day()::text, 'game', g, 'threshold', _bp_threshold(g, (b ->> 'palier')::int + 1),
      'done', coalesce((b ->> 'last_done') = _day()::text, false) and not (b -> 'today' ->> 'day' = _day()::text and coalesce((b -> 'today' ->> 'catchup')::boolean, false)), 'rerolls', n)
      || case when b -> 'today' ->> 'day' = _day()::text and coalesce((b -> 'today' ->> 'catchup')::boolean, false) then '{"catchup": true}'::jsonb else '{}'::jsonb end);
    update profiles set bp = b where id = u;
  end if;
  return b -> 'today';
end $$;
create or replace function _bp_check(u uuid, p_game text, p_score bigint) returns jsonb language plpgsql as $$
declare t jsonb; b jsonb; pal int; unlocked jsonb;
begin
  t := _bp_today(u);
  select bp into b from profiles where id = u;
  pal := (b ->> 'palier')::int;
  if (t ->> 'done')::boolean or t ->> 'game' <> p_game or pal >= 100 or p_score < (t ->> 'threshold')::int then return null; end if;
  pal := pal + 1;
  b := jsonb_set(jsonb_set(jsonb_set(b, '{palier}', to_jsonb(pal)), '{last_done}', to_jsonb(_day()::text)), '{today,done}', 'true');
  update profiles set bp = b where id = u;
  perform _credit(u, 1000, 'battlepass', 'Battle Pass — palier ' || pal);
  select coalesce(jsonb_agg(id), '[]') into unlocked from catalog where bp = pal;
  update profiles set owned = owned || (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(unlocked) x where not owned @> jsonb_build_array(x)) where id = u;
  if pal % 10 = 0 then perform _feed('bp', u, 'a atteint le palier ' || pal || ' du Battle Pass.'); end if;
  -- Thème du mois : 5 paliers → titre du mois, 10 → bannière de saison, 20 → cadre de saison
  declare mk text := to_char((now() at time zone 'Europe/Paris')::date, 'YYYY-MM'); mo int := extract(month from (now() at time zone 'Europe/Paris'))::int; th text; n int; give text := null;
  begin
    th := case when mo in (12, 1, 2) then 'hiver' when mo in (3, 4, 5) then 'printemps' when mo in (6, 7, 8) then 'ete' else 'automne' end;
    select bp into b from profiles where id = u;
    n := case when b -> 'month' ->> 'key' = mk then coalesce((b -> 'month' ->> 'n')::int, 0) else 0 end + 1;
    update profiles set bp = jsonb_set(bp, '{month}', jsonb_build_object('key', mk, 'n', n)) where id = u;
    give := case n when 5 then 'bpm_t' || lpad(mo::text, 2, '0') when 10 then 'bpm_' || th || '_b' when 20 then 'bpm_' || th || '_f' else null end;
    if give is not null then
      update profiles set owned = owned || jsonb_build_array(give) where id = u and not owned @> jsonb_build_array(give);
      unlocked := unlocked || jsonb_build_array(give);
    end if;
  end;
  return jsonb_build_object('palier', pal, 'unlocked', unlocked);
end $$;

-- ── Rotations (semaine, Conquête) ───────────────────────────────
create or replace function _conquete_init() returns void language plpgsql as $$
declare st jsonb := '{}';
begin
  if exists (select 1 from conquete_state) then return; end if;
  select jsonb_object_agg(s.id, jsonb_build_object('team', null, 'strength', case when s.hub then 3 else 1 end)) into st from stations s;
  select st || coalesce(jsonb_object_agg(h, jsonb_build_object('team', t.id, 'strength', 3)), '{}') into st from teams t, unnest(t.home) h;
  insert into conquete_state (id, day, stations, points, incident, log) values (1, null, st, '{"zestes":0,"pulpes":0,"pepins":0,"ecorces":0}', null, '[]');
end $$;

create or replace function _conquete_roll(d date) returns void language plpgsql as $$
declare c conquete_state; days int; t text; inc incidents; ln text; frozen text; pts jsonb;
begin
  perform _conquete_init();
  select * into c from conquete_state where id = 1 for update;
  if c.day = d then return; end if;
  pts := c.points;
  if c.day is not null then
    days := greatest(1, least(7, d - c.day));
    for t in select id from teams loop
      pts := jsonb_set(pts, array[t], to_jsonb(coalesce((pts ->> t)::int, 0) + days * (select count(*) from jsonb_each(c.stations) e where e.value ->> 'team' = t)));
    end loop;
  end if;
  select * into inc from incidents where idx = floor(_hash01('incident|' || d) * (select count(*) from incidents))::int;
  ln := (array['C','L','N','U','V'])[1 + floor(_hash01('ligne|' || d) * 5)::int];
  frozen := null;
  if inc.kind = 'colis' then
    select s.id into frozen from stations s where ln = any(s.lines) order by (c.stations -> s.id ->> 'strength')::int desc, s.id limit 1;
  end if;
  update conquete_state set day = d, points = pts, snap_prev = coalesce(c.snap, jsonb_build_object('day', c.day, 'stations', c.stations)), snap = jsonb_build_object('day', d, 'stations', c.stations),
    incident = jsonb_build_object('kind', inc.kind, 'label', inc.label, 'text', inc.text, 'line', case when inc.kind = 'calme' then null else ln end, 'frozen', frozen)
  where id = 1;
end $$;

create or replace function _tick() returns void language plpgsql as $$
declare prev text; wk text := _week(); g record; r record; i int; pday text; dname text;
begin
  -- Changement de jour : primes du classement du jour du défi Drive (top 3), une seule fois, sous verrou
  select value #>> '{}' into pday from meta where key = 'day';
  if pday is distinct from _day()::text then select value #>> '{}' into pday from meta where key = 'day' for update; end if;
  if pday is distinct from _day()::text then
    insert into meta (key, value) values ('day', to_jsonb(_day()::text)) on conflict (key) do update set value = excluded.value;
    if pday is not null then
      i := 0;
      select name into dname from games where id = 'drivedefi';
      for r in select id from profiles where not banned and scores -> 'drivedefi' ->> 'day' = pday and coalesce((scores -> 'drivedefi' ->> 'day_best')::bigint, 0) > 0
               order by (scores -> 'drivedefi' ->> 'day_best')::bigint desc limit 3 loop
        i := i + 1;
        perform _credit(r.id, case i when 1 then 1000 when 2 then 600 else 300 end, 'defi_jour', 'Défi du jour Drive — #' || i);
        perform _notify(r.id, 'prime', 'Défi du jour Drive : tu finis ' || case i when 1 then '1er' else i || 'e' end || ' → +' || _nf(case i when 1 then 1000 when 2 then 600 else 300 end) || ' Pomels.', '#/pomel-drive-defi');
        if i = 1 then perform _feed('record', r.id, 'a gagné le défi du jour de Pomel Drive.'); end if;
      end loop;
    end if;
  end if;
  select value #>> '{}' into prev from meta where key = 'week';
  -- Changement de semaine : on relit sous verrou, sinon deux requêtes simultanées paieraient deux fois les primes
  if prev is distinct from wk then select value #>> '{}' into prev from meta where key = 'week' for update; end if;
  if prev is distinct from wk then
    insert into meta (key, value) values ('week', to_jsonb(wk)) on conflict (key) do update set value = excluded.value;
    if prev is not null then
      for g in select * from games loop
        i := 0;
        -- Les comptes suspendus (tricheurs) ne touchent pas de prime
        for r in select id from profiles where not banned and scores -> g.id ->> 'week' = prev and (scores -> g.id ->> 'week_best')::bigint > 0
                 order by (scores -> g.id ->> 'week_best')::bigint desc loop
          i := i + 1;
          perform _credit(r.id, case i when 1 then 3000 when 2 then 2000 when 3 then 1500 else 750 end, 'weekly', 'Classement hebdo ' || g.name || ' — #' || i);
        end loop;
      end loop;
      i := 0;
      for r in select t.user_id, count(*) n from orchard_trees t join profiles p on p.id = t.user_id where t.week = prev and not p.banned group by t.user_id order by count(*) desc loop
        i := i + 1;
        perform _credit(r.user_id, case i when 1 then 3000 when 2 then 2000 when 3 then 1500 else 750 end, 'weekly', 'Verger — #' || i || ' (' || r.n || ' arbres)');
      end loop;
      delete from orchard_trees where week = prev;
      perform _ecurie_settle(prev);
      -- Une notification par joueur qui résume ses primes de la semaine (avant : versées sans prévenir)
      for r in select user_id, sum(amount) tot, count(*) n from tx where type = 'weekly' and at = now() group by user_id loop
        perform _notify(r.user_id, 'prime', 'Classements de la semaine : ' || r.n || case when r.n > 1 then ' primes' else ' prime' end || ', +' || _nf(r.tot::bigint) || ' Pomels. Le détail est dans ta banque.', '#/banque');
      end loop;
    end if;
  end if;
  perform _conquete_roll(_day());
end $$;

-- ── Inscription ─────────────────────────────────────────────────
create or replace function pseudo_available(p_pseudo text) returns boolean language sql security definer set search_path = public as $$
  select not exists (select 1 from profiles where lower(pseudo) = lower(trim(p_pseudo)))
$$;

create or replace function _on_signup() returns trigger language plpgsql security definer set search_path = public as $$
declare ps text := trim(coalesce(new.raw_user_meta_data ->> 'pseudo', '')); em text := coalesce(to_jsonb(new) ->> 'email', '');
begin
  -- Lettres latines (accents compris), chiffres, espace, _ . - : pas de lettres cyrilliques ou grecques qui imitent un pseudo (« Аdr »)
  if ps !~ '^[A-Za-z0-9À-ÖØ-öø-ÿŒœŸ_. -]{3,20}$' then raise exception 'Pseudo invalide.'; end if;
  -- Le site fabrique l'adresse de connexion à partir du pseudo. Un compte créé en direct avec une autre adresse,
  -- ou sans adresse (connexion anonyme), est refusé : pas de comptes « fantômes » à 2 500 Pomels.
  if to_jsonb(new) ? 'email' and (em !~ '^p[0-9a-f]+@joueurs\.pomel\.app$'
     or (ps ~ '^[ -~]+$' and em <> 'p' || left(encode(convert_to(lower(ps), 'UTF8'), 'hex'), 56) || '@joueurs.pomel.app')) then
    raise exception 'Inscription refusée.';
  end if;
  insert into profiles (id, pseudo) values (new.id, ps);
  perform _credit(new.id, 2500, 'welcome', 'Bienvenue dans la saison 4');
  perform _feed('join', new.id, 'vient d’arriver sur Pomel.');
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function _on_signup();

-- ── Profil ──────────────────────────────────────────────────────
create or replace function me() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  perform _tick();
  -- Retour après 2 jours ou plus : on garde la date de la dernière visite (« Pendant ton absence »)
  update profiles set stats = case when last_seen < now() - interval '2 days' then stats || jsonb_build_object('away', last_seen, 'back', now()) else stats end, last_seen = now() where id = u;
  perform _bp_today(u);
  return _me_view(u);
end $$;

create or replace function _notify(u uuid, p_kind text, p_text text, p_link text default null) returns void language sql security definer set search_path = public as $$
  insert into inbox (user_id, kind, text, link) values (u, p_kind, left(p_text, 200), p_link);
  delete from inbox where user_id = u and id < (select coalesce(min(id), 0) from (select id from inbox where user_id = u order by id desc limit 60) t);
$$;
create or replace function inbox_list() returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'text', text, 'link', link, 'at', at, 'read', read) order by id desc) from (select * from inbox where user_id = _uid() order by id desc limit 30) t), '[]'),
    'unread', (select count(*) from inbox where user_id = _uid() and not read))
$$;
create or replace function inbox_read() returns boolean language sql security definer set search_path = public as $$
  update inbox set read = true where user_id = _uid() and not read returning true
$$;
create or replace function notifs() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); p profiles; raid int := 0;
begin
  select * into p from profiles where id = u;
  perform _group_goal_check(p.group_id);
  -- Raid PokePom : attaques qu'il te reste aujourd'hui (seulement si tu as déjà joué à PokePom), ou 9 si une récompense t'attend
  if _feature_open('pokepom') and exists (select 1 from kv where key = 'pommon/' || u) then
    select case when r.beaten_at is null then 3 - coalesce((select tries from pokepom_raid_hits where week = r.week and user_id = u and day = _day()), 0)
      when exists (select 1 from pokepom_raid_hits where week = r.week and user_id = u and dmg > 0) and not exists (select 1 from pokepom_raid_hits where week = r.week and user_id = u and claimed) then 9 else 0 end
      into raid from pokepom_raids r where r.week = _week();
    raid := coalesce(raid, 3);
  end if;
  return jsonb_build_object(
    'raid', raid,
    'quetes', (select count(*) from quetes where (target_id = u and status in ('pending', 'accepted')) or (creator_id = u and status = 'done')),
    'missions', (select count(*) from missions where (creator_id = u and status = 'done') or (taker_id = u and status = 'taken')),
    'marche', (select count(*) from marche where seller_id = u and status = 'reserved'),
    'pfc', (select count(*) from pfc where to_id = u and status = 'pending' and not _pfc_used(u)),
    'proverbe', (select count(*) from proverbes where day = _day() and author_id = u and text is null),
    'roulette', case when p.last_spin is distinct from _day() and _roulette_open() then 1 else 0 end,
    'bp', case when (p.bp ->> 'palier')::int < 100 and not ((p.bp -> 'today' ->> 'day') = _day()::text and coalesce((p.bp -> 'today' ->> 'done')::boolean, false)) then 1 else 0 end,
    'carriere', case when exists (select 1 from carriere_runs where user_id = u and day = _day() and ranked) then 0 else 1 end,
    'inbox', (select count(*) from inbox where user_id = u and not read),
    -- messages des autres depuis le dernier passage sur le chat (99 au plus, c'est pour une pastille)
    'chat', (select count(*) from (select 1 from chat_messages m where m.user_id <> u and not m.deleted
             and m.at > coalesce(p.chat_seen, p.created_at) limit 99) x));
end $$;
create or replace function chat_seen() returns boolean language sql security definer set search_path = public as $$
  update profiles set chat_seen = now() where id = _uid() returning true
$$;
-- Ce qu'il reste à gagner aujourd'hui, jeu par jeu (le compteur des jeux)
create or replace function earn_status() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); e jsonb; eco jsonb := _eco(); out jsonb := '{}'; g record; cap bigint;
begin
  select earn_day into e from profiles where id = u;
  if coalesce(e ->> 'day', '') <> _day()::text then e := '{}'; end if;
  for g in select id, games.cap from games loop
    cap := g.cap * case when _double(g.id) then 2 else 1 end;
    out := out || jsonb_build_object(g.id, jsonb_build_object('cap', cap, 'earned', coalesce((e ->> g.id)::bigint, 0), 'double', _double(g.id)));
  end loop;
  return jsonb_build_object('games', out, 'total', coalesce((e ->> '_total')::bigint, 0), 'total_cap', coalesce((eco ->> 'daily_total')::bigint, 0));
end $$;

create or replace function profiles_list() returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(_pub(p) order by lower(p.pseudo)), '[]') from profiles p where auth.uid() is not null
$$;

create or replace function profile_get(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare p profiles;
begin
  perform _uid();
  select * into p from profiles where id = p_id;
  if not found then perform _err('Joueur introuvable.'); end if;
  return _pub(p) || jsonb_build_object(
    'best', (select coalesce(jsonb_object_agg(g.id, coalesce((p.scores -> g.id ->> 'best')::bigint, 0)), '{}') from games g),
    'owned_count', jsonb_array_length(p.owned), 'stats', p.stats, 'last_seen', p.last_seen,
    'feed', (select coalesce(jsonb_agg(to_jsonb(f) order by f.at desc), '[]') from (select * from feed where actor_id = p_id order by at desc limit 8) f));
end $$;

create or replace function profile_update(p_avatar jsonb default null, p_bio text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  if p_avatar is not null then
    if length(p_avatar::text) > 20000 then perform _err('Avatar trop lourd.'); end if;
    update profiles set avatar = p_avatar where id = u;
  end if;
  if p_bio is not null then update profiles set bio = left(p_bio, 160) where id = u; end if;
  return _me_view(u);
end $$;

create or replace function title_show(p_item_id text, p_on boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); p profiles; cur jsonb;
begin
  select * into p from profiles where id = u;
  if not p.owned @> jsonb_build_array(p_item_id) then perform _err('Tu ne possèdes pas ce titre.'); end if;
  if not (p_item_id like 'c\_%' or (select type from catalog where id = p_item_id) = 'title') then perform _err('Ce n’est pas un titre.'); end if;
  cur := (select coalesce(jsonb_agg(t), '[]'::jsonb) from jsonb_array_elements_text(coalesce(p.equip -> 'titles', '[]'::jsonb)) t where t <> p_item_id);
  if p_on then cur := cur || jsonb_build_array(p_item_id); end if;
  update profiles set equip = jsonb_set(equip, '{titles}', cur) where id = u;
  return _me_view(u);
end $$;
create or replace function equip(p_slot text, p_item_id text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); p profiles; t text;
begin
  if p_slot not in ('title', 'name', 'banner', 'badge', 'frame') then perform _err('Emplacement inconnu.'); end if;
  select * into p from profiles where id = u;
  if p_item_id is not null and p_item_id <> '' then
    if not p.owned @> jsonb_build_array(p_item_id) then perform _err('Tu ne possèdes pas cet objet.'); end if;
    t := case when p_item_id like 'c\_%' then 'title' else (select type from catalog where id = p_item_id) end;
    if t is distinct from p_slot then perform _err('Cet objet ne va pas à cet emplacement.'); end if;
  else p_item_id := null; end if;
  -- Changer de titre principal : l'ancien reste affiché sur le profil
  if p_slot = 'title' and p_item_id is not null and p.equip ->> 'title' is not null and p.equip ->> 'title' <> p_item_id
     and not coalesce(p.equip -> 'titles', '[]'::jsonb) @> jsonb_build_array(p.equip ->> 'title') then
    update profiles set equip = jsonb_set(equip, '{titles}', coalesce(equip -> 'titles', '[]'::jsonb) || jsonb_build_array(p.equip ->> 'title')) where id = u;
  end if;
  update profiles set equip = jsonb_set(equip, array[p_slot], coalesce(to_jsonb(p_item_id), 'null'::jsonb)) where id = u;
  return _me_view(u);
end $$;

-- ── Roulette, série, cadeau, virement ───────────────────────────
create or replace function roulette_spin() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); p profiles; total int; r float8; acc int := 0; pr roulette_prizes; won roulette_prizes; b bigint;
begin
  select * into p from profiles where id = u for update;
  if not _roulette_open() then perform _err('La roulette ouvre à 9h15.'); end if;
  if p.last_spin = _day() then perform _err('Tu as déjà tourné la roulette aujourd’hui.'); end if;
  select sum(weight) into total from roulette_prizes;
  r := random() * total;
  for pr in select * from roulette_prizes order by idx loop
    acc := acc + pr.weight;
    if r < acc then won := pr; exit; end if;
  end loop;
  if won is null then select * into won from roulette_prizes order by idx desc limit 1; end if;
  update profiles set last_spin = _day(), stats = jsonb_set(stats, '{spins}', to_jsonb(coalesce((stats ->> 'spins')::int, 0) + 1)) where id = u;
  b := _credit(u, won.amount, 'roulette', 'Roulette du jour');
  if won.amount >= 3500 then perform _feed('roulette', u, 'a gagné ' || _nf(won.amount) || ' Pomels à la roulette.'); end if;
  return jsonb_build_object('index', won.idx, 'amount', won.amount, 'balance', b);
end $$;

create or replace function streak_claim() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); p profiles; cur int; reward int; b bigint;
begin
  select * into p from profiles where id = u for update;
  if (p.streak ->> 'last') = _day()::text then perform _err('Série déjà validée aujourd’hui.'); end if;
  cur := case when (p.streak ->> 'last') is not null and _day() - (p.streak ->> 'last')::date = 1 then (p.streak ->> 'days')::int else 0 end;
  if cur >= 5 then cur := 0; end if;
  reward := (array[1000, 1000, 1000, 1000, 2500])[cur + 1];
  update profiles set streak = jsonb_build_object('days', cur + 1, 'last', _day()::text) where id = u;
  b := _credit(u, reward, 'streak', 'Série quotidienne — jour ' || (cur + 1) || '/5');
  return jsonb_build_object('day', cur + 1, 'reward', reward, 'balance', b);
end $$;

create or replace function gift_send(p_to uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); p profiles; r profiles; amount int;
begin
  perform _live();
  select * into p from profiles where id = u for update;
  select * into r from profiles where id = p_to;
  if r.id is null or r.id = u then perform _err('Choisis un·e collègue.'); end if;
  if p.last_gift = _day() then perform _err('Tu as déjà offert ton cadeau aujourd’hui.'); end if;
  amount := 1 + floor(random() * 1000)::int;
  update profiles set last_gift = _day() where id = u;
  perform _credit(r.id, amount, 'gift', 'Cadeau surprise de ' || p.pseudo);
  perform _feed('gift', u, 'a offert un cadeau surprise à ' || r.pseudo || '.');
  return jsonb_build_object('amount', amount, 'to', r.pseudo);
end $$;

create or replace function transfer(p_to uuid, p_amount bigint, p_note text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); me_ps text; r profiles; b bigint; n text := coalesce(' — ' || nullif(left(trim(coalesce(p_note, '')), 60), ''), '');
begin
  perform _live();
  select * into r from profiles where id = p_to;
  if r.id is null or r.id = u then perform _err('Destinataire introuvable.'); end if;
  if p_amount is null or p_amount < 1 then perform _err('Montant invalide.'); end if;
  -- (le solde est revérifié au débit ; ce test d'abord donne le bon message à qui n'a pas assez)
  if (select balance from profiles where id = u) < p_amount then perform _err('Solde insuffisant : il te faut ' || _nf(p_amount) || ' Pomels.'); end if;
  perform _rl(u, 'transfer', 20, interval '1 hour', 'Doucement : 20 virements par heure au plus.');
  perform _p2p(u, r.id, p_amount);
  select pseudo into me_ps from profiles where id = u;
  b := _credit(u, -p_amount, 'transfer', 'Virement à ' || r.pseudo || n);
  perform _credit(r.id, p_amount, 'transfer', 'Virement de ' || me_ps || n);
  return jsonb_build_object('balance', b);
end $$;

create or replace function history(p_limit int default 60) returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'amount', t.amount, 'type', t.type, 'label', t.label, 'at', t.at) order by t.at desc), '[]')
  from (select * from tx where user_id = auth.uid() order by at desc limit least(coalesce(p_limit, 60), 200)) t
$$;

-- ── Vitrine du jour et colis mystère (déc. 2026) ──
-- Vitrine : 3 objets de types différents, -25 %, tirés chaque jour (le même pour tout le monde, sans rien stocker)
create or replace function _shop_deals(d date) returns text[] language sql stable as $$
  select coalesce(array_agg(id order by k), '{}') from (
    select id, k from (
      select id, md5(id || d::text) k, row_number() over (partition by type order by md5(id || d::text)) rn
      from catalog where not hidden and bp is null and req is null and req_game is null and until is null and type in ('title', 'name', 'banner', 'frame', 'badge') and price between 3000 and 200000
    ) x where rn = 1 order by k limit 3) y
$$;
create or replace function shop_deals() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _uid();
  return jsonb_build_object('day', _day()::text, 'ids', to_jsonb(_shop_deals(_day())), 'off', 25,
    'mystery_price', 7500, 'mystery_done', exists (select 1 from tx where user_id = _uid() and label = 'Colis mystère' and (at at time zone 'Europe/Paris')::date = _day()));
end $$;
-- Colis mystère : 7 500 Pomels, un objet au hasard que tu n'as pas (valeur 3 000 à 25 000), une fois par jour.
-- Garage ouvert : une fois sur deux, une pièce esthétique pour la voiture (car_d_*, car_k_*). Une famille épuisée laisse la place à l'autre.
create or replace function shop_mystery() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); it catalog; gar boolean := _feature_open('drive_garage'); ecu boolean := _feature_open('drive_ecuries'); auto boolean := random() < 0.5;
begin
  perform _live();
  perform 1 from profiles where id = u for update;
  if exists (select 1 from tx where user_id = u and label = 'Colis mystère' and (at at time zone 'Europe/Paris')::date = _day()) then perform _err('Un colis mystère par jour : reviens demain.'); end if;
  select * into it from catalog c where not c.hidden and c.bp is null and c.req is null and c.req_game is null and c.until is null
    and (c.type in ('title', 'name', 'banner', 'frame', 'badge') or (gar and (c.id like 'car\_d\_%' or c.id like 'car\_k\_%') and (ecu or c.id <> 'car_k_afanion')))
    and c.price between 3000 and 25000 and not exists (select 1 from profiles where id = u and owned @> jsonb_build_array(c.id)) order by ((c.type = 'car') = auto) desc, random() limit 1;
  if it.id is null then perform _err('Tu as déjà tout ce que le colis peut contenir. Bravo !'); end if;
  perform _credit(u, -7500, 'shop', 'Colis mystère');
  update profiles set owned = owned || jsonb_build_array(it.id) where id = u;
  if it.price >= 20000 then perform _feed('shop', u, 'a trouvé « ' || it.name || ' » dans un colis mystère.'); end if;
  return jsonb_build_object('item', it.id, 'me', _me_view(u));
end $$;
create or replace function shop_buy(p_id text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); it catalog; k numeric;
begin
  perform _live();
  select * into it from catalog where id = p_id;
  if it.id is null or it.hidden then perform _err('Objet introuvable.'); end if;
  if it.until is not null and _day() > it.until then perform _err('Édition limitée terminée : cet objet n’est plus en vente.'); end if;
  if exists (select 1 from profiles where id = u and owned @> jsonb_build_array(p_id)) then perform _err('Tu possèdes déjà cet objet.'); end if;
  if it.type = 'car' then perform _need(case when it.id like 'car\_k\_%' or it.id like 'car\_d\_%' then 'drive_garage' else 'drive' end); end if;
  if it.req is not null and not exists (select 1 from profiles where id = u and owned @> jsonb_build_array(it.req)) then
    perform _err('Il te faut d’abord « ' || coalesce((select name from catalog where id = it.req), it.req) || ' ».');
  end if;
  if it.req_game is not null and coalesce((select (scores -> it.req_game ->> 'best')::bigint from profiles where id = u), 0) < it.req_score then
    perform _err('Permis requis : ' || (select name from games where id = it.req_game) || ' en ' || _score_txt(it.req_game, it.req_score) || ' ou mieux.');
  end if;
  k := case when p_id = any(_shop_deals(_day())) then 0.75 else 1 end; -- vitrine du jour : -25 %
  perform _credit(u, -(ceil(it.price * k * greatest(0.1, least(5, coalesce((_eco() ->> 'shop')::numeric, 1))) / 50) * 50)::bigint, 'shop', 'Boutique — ' || it.name || case when k < 1 then ' (vitrine)' else '' end);
  update profiles set owned = owned || jsonb_build_array(p_id) where id = u;
  if it.price >= 50000 then perform _feed('shop', u, 's’est offert « ' || it.name || ' ».'); end if;
  return _me_view(u);
end $$;

-- ── Jeux à score ────────────────────────────────────────────────
-- Graine d'une partie (place des fruits du Serpent) : tirée du jeton, le joueur ne la choisit pas
create or replace function _seed(t uuid) returns bigint language sql immutable as $$
  select (abs(hashtext(t::text)::bigint) % 2147483646) + 1
$$;
-- Rejeu d'une partie de Serpent : recopie exacte de src/games/snake-core.js (graine + virages → fruits mangés,
-- durée minimale). ⚠ Toute modification des règles du jeu doit être reportée ici.
create or replace function _snake_replay(p_seed bigint, p_run jsonb) returns jsonb language plpgsql immutable as $$
declare
  n int := 20; rnd bigint := greatest(1, abs(p_seed) % 2147483647);
  occ boolean[] := array_fill(false, array[400], array[0]);
  bx int[] := array_fill(0, array[400], array[0]); bya int[] := array_fill(0, array[400], array[0]);
  h int := 0; len int := 3; dir int := 1; dxs int[] := array[0, 1, 0, -1]; dys int[] := array[-1, 0, 1, 0];
  fx int; fy int; score int := 0; speed numeric := 0.13; mint numeric := 0; dead boolean := false;
  steps int; mv jsonb; mcount int; mi int := 0; v bigint; d int; i int; nx int; ny int; p int; ti int; tp int;
begin
  if jsonb_typeof(p_run) <> 'object' or jsonb_typeof(p_run -> 's') <> 'number' or jsonb_typeof(p_run -> 'm') <> 'array' then return jsonb_build_object('error', 'relevé illisible'); end if;
  steps := (p_run ->> 's')::numeric::int; mv := p_run -> 'm'; mcount := jsonb_array_length(mv);
  if steps < 1 or steps > 60000 or mcount > 60000 or (p_run ->> 's')::numeric <> steps then return jsonb_build_object('error', 'relevé illisible'); end if;
  -- départ : (8,10) (7,10) (6,10), vers la droite
  bx[0] := 8; bya[0] := 10; bx[1] := 7; bya[1] := 10; bx[2] := 6; bya[2] := 10;
  occ[8 + 10 * n] := true; occ[7 + 10 * n] := true; occ[6 + 10 * n] := true;
  loop rnd := (rnd * 48271) % 2147483647; p := rnd % 400; exit when not occ[p]; end loop;
  fx := p % n; fy := p / n;
  for i in 0 .. steps - 1 loop
    if dead then return jsonb_build_object('error', 'la partie continue après la fin'); end if;
    d := null;
    if mi < mcount then
      if jsonb_typeof(mv -> mi) <> 'number' then return jsonb_build_object('error', 'virage illisible'); end if;
      v := (mv ->> mi)::numeric::bigint;
      if v < 0 or (mv ->> mi)::numeric <> v then return jsonb_build_object('error', 'virage illisible'); end if;
      if v / 4 < i then return jsonb_build_object('error', 'virages dans le désordre'); end if;
      if v / 4 = i then
        d := (v % 4)::int;
        if d = dir or (d + 2) % 4 = dir then return jsonb_build_object('error', 'virage impossible'); end if;
        dir := d; mi := mi + 1;
      end if;
    end if;
    mint := mint + speed;
    nx := bx[h] + dxs[dir + 1]; ny := bya[h] + dys[dir + 1];
    if nx < 0 or ny < 0 or nx >= n or ny >= n then dead := true; continue; end if;
    ti := (h + len - 1) % 400; tp := bx[ti] + bya[ti] * n;
    p := nx + ny * n;
    -- la queue avance en même temps que la tête : sa dernière case ne compte pas
    if occ[p] and p <> tp then dead := true; continue; end if;
    h := (h + 399) % 400; bx[h] := nx; bya[h] := ny; occ[p] := true; len := len + 1;
    if nx = fx and ny = fy then
      score := score + 1; speed := greatest(0.055, 0.13 - score * 0.0028);
      if len >= 400 then fx := -1; fy := -1;
      else
        loop rnd := (rnd * 48271) % 2147483647; p := rnd % 400; exit when not occ[p]; end loop;
        fx := p % n; fy := p / n;
      end if;
    else
      ti := (h + len - 1) % 400; tp := bx[ti] + bya[ti] * n;
      if tp <> nx + ny * n then occ[tp] := false; end if; -- la tête vient d'entrer dans l'ancienne case de la queue
      len := len - 1;
    end if;
  end loop;
  if mi < mcount then return jsonb_build_object('error', 'virages après la fin'); end if;
  return jsonb_build_object('score', score, 'minT', mint, 'dead', dead);
end $$;
-- Jeux fermés temporairement par un admin (meta 'games_closed' : liste d'identifiants de jeux)
create or replace function _game_closed(p_game text) returns boolean language sql stable as $$
  select coalesce((select value from meta where key = 'games_closed'), '[]'::jsonb) ? p_game
$$;
create or replace function admin_game(p_game text, p_open boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare a uuid := _admin(); cur jsonb;
begin
  if not exists (select 1 from games where id = p_game) then perform _err('Jeu inconnu.'); end if;
  cur := (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements_text(coalesce((select value from meta where key = 'games_closed'), '[]'::jsonb)) x where x <> p_game);
  if not coalesce(p_open, true) then cur := cur || to_jsonb(p_game); end if;
  insert into meta (key, value) values ('games_closed', cur) on conflict (key) do update set value = excluded.value;
  insert into admin_log (admin_id, action, detail) values (a, case when coalesce(p_open, true) then 'jeu rouvert' else 'jeu fermé' end, p_game);
  return cur;
end $$;
create or replace function game_start(p_game text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); t uuid;
begin
  if p_game <> 'snake' then perform _live(); end if; -- le Serpent est jouable dès la veille de l'ouverture
  if p_game <> 'carriere' and not exists (select 1 from games where id = p_game) then perform _err('Jeu inconnu.'); end if;
  if _game_closed(p_game) then perform _err((select name from games where id = p_game) || ' est fermé temporairement. Il revient bientôt !'); end if;
  if (select feature from games where id = p_game) is not null then perform _need((select feature from games where id = p_game)); end if;
  delete from game_sessions where user_id = u and started_at < now() - interval '1 day';
  -- Au plus une partie par seconde en moyenne : évite qu'un script remplisse la base
  if (select count(*) from game_sessions where user_id = u and started_at > now() - interval '1 minute') >= 60 then
    perform _err('Doucement : trop de parties lancées d’un coup. Réessaie dans une minute.');
  end if;
  insert into game_sessions (user_id, game) values (u, p_game) returning id into t;
  return jsonb_build_object('token', t, 'seed', _seed(t));
end $$;
-- Rythme maximum crédible par jeu (points par seconde), avec une petite marge au démarrage
-- (Drive : score = base − chrono ; un tour prend au moins 30 s, d'où 9 000 au plus en 30 s)
create or replace function _score_rate(p_game text) returns numeric language sql immutable as $$
  select case p_game when 'snake' then 2.5 when 'rer' then 5 when 'flappy' then 1.2 when 'tetris' then 1.2 when 'g2048' then 260 when 'drive' then 300 when 'drivedefi' then 300 when 'drivedrift' then 2000 when 'drivechase' then 250 when 'drivecourse' then 300 when 'drivepomelo' then 300 else 5 end
$$;
-- Score lisible : chrono « 2:58,40 » pour les contre-la-montre, « 1 234 fruits » sinon
create or replace function _score_txt(p_game text, p_score bigint) returns text language plpgsql stable as $$
declare g games; cs bigint;
begin
  select * into g from games where id = p_game;
  if g.time_base is null then return _nf(p_score) || coalesce(' ' || g.unit, ''); end if;
  cs := greatest(0, g.time_base - p_score);
  return (cs / 6000) || ':' || lpad(((cs / 100) % 60)::text, 2, '0') || ',' || lpad((cs % 100)::text, 2, '0');
end $$;
-- Au plus 30 signalements anti-triche par joueur et par heure : un script qui insiste ne remplit pas la base
create or replace function _flag_limit() returns trigger language plpgsql as $$
begin
  if (select count(*) from cheat_flags where user_id = new.user_id and at > now() - interval '1 hour') >= 30 then return null; end if;
  return new;
end $$;
drop trigger if exists cheat_flags_limit on cheat_flags;
create trigger cheat_flags_limit before insert on cheat_flags for each row execute function _flag_limit();
-- Alerte anti-triche, avec la trace de la partie si le jeu l'a envoyée (score_submit la range dans pomel.trace)
create or replace function _flag(u uuid, p_game text, p_score bigint, p_secs int, p_reason text, p_status text default null) returns bigint language plpgsql security definer set search_path = public as $$
declare tr text := nullif(current_setting('pomel.trace', true), ''); fid bigint;
begin
  insert into cheat_flags (user_id, game, score, secs, reason, details, status)
  values (u, p_game, p_score, p_secs, p_reason, case when tr is null then null else tr::jsonb end, p_status) returning id into fid;
  return fid;
end $$;
-- Au-delà de ce score, la partie est gelée : rien n'est payé ni classé tant qu'un admin n'a pas validé
create or replace function _suspect_limit(p_game text) returns bigint language sql immutable as $$
  select case p_game when 'snake' then 150 when 'rer' then 1500 when 'drivedrift' then 130000 when 'drivechase' then 30000 when 'drivecourse' then 13000 when 'drivepomelo' then 13000 else (_score_rate(p_game) * 1200 + 400)::bigint end
$$;
create or replace function _session_check(u uuid, p_game text, p_token uuid, p_score bigint, p_min int default 0) returns text language plpgsql security definer set search_path = public as $$
declare gs game_sessions; secs int;
begin
  select * into gs from game_sessions where id = p_token and user_id = u for update;
  if gs.id is null or gs.game <> p_game then
    perform _flag(u, p_game, p_score, null, 'partie inconnue');
    return 'Partie inconnue : relance le jeu.';
  end if;
  if gs.used then
    perform _flag(u, p_game, p_score, null, 'partie déjà envoyée');
    return 'Ce score a déjà été envoyé.';
  end if;
  secs := greatest(0, extract(epoch from now() - gs.started_at)::int);
  update game_sessions set used = true where id = gs.id;
  -- Snake : la grille fait 20 × 20, on ne peut pas manger plus de 400 fruits
  if p_game = 'snake' and p_score > 400 then
    perform _flag(u, p_game, p_score, secs, 'au-delà du maximum');
    return 'Score refusé : impossible sur cette grille.';
  end if;
  -- Une partie compte au plus 2 heures : lancer une partie, attendre une nuit puis envoyer un score énorme ne marche plus
  if secs < p_min or (p_game <> 'carriere' and p_score > _score_rate(p_game) * least(secs, 7200) + case when p_game = 'g2048' then 400 else 4 end) then
    perform _flag(u, p_game, p_score, secs, 'trop rapide');
    return 'Score refusé : il ne colle pas à la durée de la partie.';
  end if;
  return null;
end $$;
create or replace function profile_mood(p_emoji text default null, p_text text default '') returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  if p_emoji is null or p_emoji = '' then update profiles set mood = null where id = u; return null; end if;
  if p_emoji not in ('☕', '🔥', '😴', '🎧', '🏃', '🤒', '🎉', '🍊', '🧠', '🌴') then perform _err('Humeur inconnue.'); end if;
  update profiles set mood = jsonb_build_object('emoji', p_emoji, 'text', left(trim(coalesce(p_text, '')), 60), 'day', _day()::text) where id = u;
  return jsonb_build_object('emoji', p_emoji, 'text', left(trim(coalesce(p_text, '')), 60));
end $$;
create or replace function profile_showcase(p_ids jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); owned jsonb; x jsonb; out jsonb := '[]';
begin
  select profiles.owned into owned from profiles where id = u;
  for x in select * from jsonb_array_elements(coalesce(p_ids, '[]')) limit 3 loop
    if not owned @> jsonb_build_array(x) then perform _err('Tu ne possèdes pas cet objet.'); end if;
    if not out @> jsonb_build_array(x) then out := out || jsonb_build_array(x); end if;
  end loop;
  update profiles set showcase = out where id = u;
  return out;
end $$;
-- ── Défis directs ────────────────────────────────────────────────
create or replace function duel_create(p_to uuid, p_game text, p_stake int default 0) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); best bigint; d duels;
begin
  perform _live();
  if p_to is null or p_to = u or not exists (select 1 from profiles where id = p_to) then perform _err('Choisis un·e collègue.'); end if;
  if not exists (select 1 from games where id = p_game) then perform _err('Jeu inconnu.'); end if;
  if _game_closed(p_game) then perform _err('Ce jeu est fermé temporairement.'); end if;
  if (select feature from games where id = p_game) is not null then perform _need((select feature from games where id = p_game)); end if;
  best := coalesce((select (scores -> p_game ->> 'best')::bigint from profiles where id = u), 0);
  if best <= 0 then perform _err('Fais d’abord un score à ce jeu.'); end if;
  p_stake := greatest(0, least(coalesce(p_stake, 0), 2000));
  if (select count(*) from duels where from_id = u and status = 'open') >= 3 then perform _err('Trois défis en cours au maximum.'); end if;
  if p_stake > 0 then perform _credit(u, -p_stake, 'duel', 'Défi lancé — mise'); end if;
  insert into duels (from_id, to_id, game, target, stake) values (u, p_to, p_game, best, p_stake) returning * into d;
  perform _notify(p_to, 'defi', (select pseudo from profiles where id = u) || ' te défie : bats ' || _score_txt(p_game, best) || ' à ' || (select name from games where id = p_game) || ' d’ici demain.', '#/' || case p_game when 'g2048' then 'jeu-2048' when 'rer' then 'rer-runner' when 'snake' then 'serpent' when 'drive' then 'pomel-drive' when 'drivedefi' then 'pomel-drive-defi' when 'drivedrift' then 'pomel-drive-drift' when 'drivechase' then 'pomel-drive-poursuite' when 'drivecourse' then 'pomel-drive-course' when 'drivepomelo' then 'pomel-drive-pomelos' else p_game end);
  return jsonb_build_object('id', d.id, 'target', best);
end $$;
create or replace function _duel_check(u uuid, p_game text, p_score bigint) returns void language plpgsql security definer set search_path = public as $$
declare d duels;
begin
  -- défis expirés : la mise revient au lanceur
  for d in select * from duels where status = 'open' and created_at < now() - interval '1 day' for update loop
    update duels set status = 'expired', done_at = now() where id = d.id;
    if d.stake > 0 then perform _credit(d.from_id, d.stake, 'duel', 'Défi expiré — mise rendue'); end if;
  end loop;
  for d in select * from duels where to_id = u and game = p_game and status = 'open' and p_score > target for update loop
    update duels set status = 'won', done_at = now(), best = p_score where id = d.id;
    -- La mise du lanceur revient au gagnant ; la prime payée par la maison (150 + la mise) est plafonnée
    -- à 3 000 Pomels par jour, sinon deux comptes complices se feraient des Pomels à volonté
    perform _credit(u, d.stake + _house_cap(u, 'm_defi', 150 + d.stake, 3000), 'duel', 'Défi relevé');
    perform _notify(d.from_id, 'defi', (select pseudo from profiles where id = u) || ' a relevé ton défi : ' || _nf(p_score) || ' contre ' || _nf(d.target) || '.', '#/accueil');
    perform _feed('defi', u, 'a relevé le défi de ' || (select pseudo from profiles where id = d.from_id) || ' à ' || (select name from games where id = p_game) || ' (' || _nf(p_score) || ').');
  end loop;
end $$;
create or replace function duels_list() returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'incoming', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'from', _pubid(d.from_id), 'game', d.game, 'target', d.target, 'stake', d.stake, 'ends_at', d.created_at + interval '1 day') order by d.id desc) from duels d where d.to_id = _uid() and d.status = 'open' and d.created_at > now() - interval '1 day'), '[]'),
    'outgoing', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'to', _pubid(d.to_id), 'game', d.game, 'target', d.target, 'stake', d.stake, 'status', d.status, 'best', d.best) order by d.id desc) from (select * from duels where from_id = _uid() order by id desc limit 8) d), '[]'))
$$;
drop function if exists score_submit(text, bigint, uuid);
drop function if exists score_submit(text, bigint, uuid, jsonb);
create or replace function score_submit(p_game text, p_score bigint, p_token uuid default null, p_trace jsonb default null, p_moves jsonb default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); bad text; g games; fid bigint; rp jsonb; el numeric;
begin
  if p_game <> 'snake' then perform _live(); end if; -- le Serpent est jouable dès la veille de l'ouverture
  if _game_closed(p_game) then return jsonb_build_object('error', 'Ce jeu est fermé temporairement : la partie n’est pas comptée.'); end if;
  select * into g from games where id = p_game;
  if g.id is null then perform _err('Jeu inconnu.'); end if;
  p_score := greatest(0, least(coalesce(p_score, 0), 10000000));
  -- trace de la partie (8 ko au plus), gardée avec les alertes pour comprendre une triche
  perform set_config('pomel.trace', case when p_trace is not null and jsonb_typeof(p_trace) = 'object' and length(p_trace::text) <= 8000 then p_trace::text else '' end, true);
  if g.max_score is not null and p_score > g.max_score then
    perform _flag(u, p_game, p_score, null, 'au-delà du maximum');
    return jsonb_build_object('error', 'Score refusé : impossible sur ce circuit. L’équipe est prévenue.', 'cheat', true);
  end if;
  bad := _session_check(u, p_game, p_token, p_score, case when g.time_base is not null then 30 when p_game in ('drivedrift', 'drivecourse', 'drivepomelo') then 35 else 0 end); -- Drive : un tour, 30 s au moins
  if bad is not null then return jsonb_build_object('error', bad || ' L’équipe est prévenue.', 'cheat', true); end if;
  -- Serpent : le serveur rejoue la partie (graine + virages) et compte lui-même les fruits.
  -- Un score envoyé sans avoir joué (console, appli externe) ne correspond à aucune partie possible.
  if p_game = 'snake' then
    if p_moves is null then
      perform _flag(u, p_game, p_score, null, 'score sans relevé de partie');
      return jsonb_build_object('error', 'Score refusé : recharge la page pour avoir la dernière version du jeu. L’équipe est prévenue.', 'cheat', true);
    end if;
    rp := _snake_replay(_seed(p_token), p_moves);
    if rp ? 'error' then
      perform _flag(u, p_game, p_score, null, 'partie impossible : ' || (rp ->> 'error'));
      return jsonb_build_object('error', 'Score refusé : cette partie est impossible. L’équipe est prévenue.', 'cheat', true);
    end if;
    if (rp ->> 'score')::bigint <> p_score then
      perform _flag(u, p_game, p_score, null, 'score différent du rejeu (' || (rp ->> 'score') || ')');
      return jsonb_build_object('error', 'Score refusé : il ne correspond pas à ta partie. L’équipe est prévenue.', 'cheat', true);
    end if;
    select extract(epoch from now() - started_at) into el from game_sessions where id = p_token;
    if el < (rp ->> 'minT')::numeric * 0.9 - 2 then
      perform _flag(u, p_game, p_score, el::int, 'plus rapide que le jeu (' || round((rp ->> 'minT')::numeric) || ' s au moins)');
      return jsonb_build_object('error', 'Score refusé : partie plus rapide que le jeu ne le permet. L’équipe est prévenue.', 'cheat', true);
    end if;
  end if;
  -- Score anormalement haut : gelé, rien n'est payé ni classé tant qu'un admin ne l'a pas validé (onglet Triche)
  if p_game <> 'carriere' and g.time_base is null and p_score > _suspect_limit(p_game) then
    fid := _flag(u, p_game, p_score, null, 'score suspect gelé', 'gelé');
    return jsonb_build_object('frozen', true, 'error', 'Score très élevé : il est gelé le temps qu’un admin le vérifie. Tu seras prévenu.');
  end if;
  return _score_apply(u, p_game, p_score);
end $$;
create or replace function _game_route(g text) returns text language sql immutable as $$
  select case g when 'snake' then 'serpent' when 'rer' then 'rer-runner' when 'g2048' then 'jeu-2048' when 'drive' then 'pomel-drive' when 'drivedefi' then 'pomel-drive-defi' when 'drivedrift' then 'pomel-drive-drift' when 'drivechase' then 'pomel-drive-poursuite' when 'drivecourse' then 'pomel-drive-course' when 'drivepomelo' then 'pomel-drive-pomelos' else g end
$$;
-- « On t'a dépassé » : prévient ceux du top 5 de la semaine qui viennent de perdre une place. Une fois par jeu et par jour au plus.
create or replace function _passed(u uuid, p_game text, p_old bigint, p_new bigint) returns void language plpgsql as $$
declare r record; lk text := '#/' || _game_route(p_game); d0 timestamptz := _day()::timestamp at time zone 'Europe/Paris';
begin
  if p_new <= p_old then return; end if;
  for r in select id from (select id, v, rank() over (order by v desc) k from (
      select id, case when id = u then p_old else _lb_val(scores -> p_game, 'week') end v from profiles where not banned) a where v > 0) b
    where k <= 5 and id <> u and v >= p_old and v < p_new loop
    if not exists (select 1 from inbox where user_id = r.id and kind = 'depasse' and link = lk and at >= d0) then
      perform _notify(r.id, 'depasse', (select pseudo from profiles where id = u) || ' t’a dépassé à ' || (select name from games where id = p_game) || ' : ' || _score_txt(p_game, p_new) || '. À toi de répondre.', lk);
    end if;
  end loop;
end $$;
create or replace function _score_apply(u uuid, p_game text, p_score bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare g games; s jsonb; sc jsonb; wk text := _week(); wb bigint; rec boolean; v_full bigint; give bigint; bpr jsonb; top bigint; b bigint;
begin
  select * into g from games where id = p_game;
  select scores into s from profiles where id = u for update;
  sc := coalesce(s -> p_game, jsonb_build_object('best', 0, 'week', wk, 'week_best', 0));
  if sc ->> 'week' <> wk then sc := jsonb_build_object('best', sc -> 'best', 'week', wk, 'week_best', 0, 'day', sc -> 'day', 'day_best', sc -> 'day_best'); end if;
  if coalesce(sc ->> 'day', '') <> _day()::text then sc := sc || jsonb_build_object('day', _day()::text, 'day_best', 0); end if;
  rec := p_score > (sc ->> 'best')::bigint; wb := coalesce((sc ->> 'week_best')::bigint, 0);
  sc := jsonb_build_object('best', greatest((sc ->> 'best')::bigint, p_score), 'week', wk, 'week_best', greatest((sc ->> 'week_best')::bigint, p_score),
    'day', _day()::text, 'day_best', greatest(coalesce((sc ->> 'day_best')::bigint, 0), p_score));
  update profiles set scores = jsonb_set(scores, array[p_game], sc), stats = jsonb_set(stats, '{games}', to_jsonb(coalesce((stats ->> 'games')::int, 0) + 1)),
    last_game = jsonb_build_object('game', p_game, 'score', p_score, 'at', now()) where id = u;
  perform _duel_check(u, p_game, p_score);
  perform _passed(u, p_game, wb, p_score);
  insert into event_scores (event_id, user_id, best) select e.id, u, p_score from events e where e.kind = 'tournoi' and e.game = p_game and now() between e.starts_at and e.ends_at
  on conflict (event_id, user_id) do update set best = greatest(event_scores.best, excluded.best);
  v_full := floor(g.per_point * p_score);
  if now() < _launch_at() then v_full := v_full / 2; end if; -- avant l'ouverture : gains divisés par deux
  give := _earn_today(u, p_game, v_full);
  if give > 0 then perform _credit(u, give, p_game, g.name || ' — ' || _score_txt(p_game, p_score)); end if;
  bpr := case when _feature_open('battlepass') then _bp_check(u, p_game, p_score) else null end;
  if rec and p_score > 0 then
    select coalesce(max((scores -> p_game ->> 'best')::bigint), 0) into top from profiles where id <> u;
    if p_score > top then perform _feed('record', u, 'a battu le record de ' || g.name || ' : ' || _score_txt(p_game, p_score) || '.'); end if;
  end if;
  select balance into b from profiles where id = u;
  return jsonb_build_object('reward', give, 'capped', give < v_full, 'best', sc -> 'best', 'week_best', sc -> 'week_best', 'record', rec, 'bp', bpr, 'balance', b);
end $$;

create or replace function _lb_val(sc jsonb, p_period text) returns bigint language sql stable as $$
  select case p_period
    when 'week' then case when sc ->> 'week' = _week() then coalesce((sc ->> 'week_best')::bigint, 0) else 0 end
    when 'day' then case when sc ->> 'day' = _day()::text then coalesce((sc ->> 'day_best')::bigint, 0) else 0 end
    else coalesce((sc ->> 'best')::bigint, 0) end
$$;
create or replace function lb_game(p_game text, p_period text default 'week') returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(_pub(pr) || jsonb_build_object('score', x.v) order by x.v desc), '[]')
  from profiles pr
  cross join lateral (select _lb_val(pr.scores -> p_game, p_period) v) x
  where x.v > 0 and auth.uid() is not null and not pr.banned and pr.id in (
    select p2.id from profiles p2 where not p2.banned order by _lb_val(p2.scores -> p_game, p_period) desc limit 30)
$$;

create or replace function lb_general(p_by text default 'balance') returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(_pub(p) order by case p_by when 'won' then p.won when 'total_earned' then p.total_earned else p.balance end desc), '[]') from profiles p where auth.uid() is not null and not p.banned
$$;

-- Un jour raté (7 derniers jours, sans compter ceux d'avant l'inscription ou d'avant l'ouverture du Battle Pass)
create or replace function _bp_missed(u uuid) returns boolean language sql stable as $$
  select exists (select 1 from generate_series(_day() - 7, _day() - 1, interval '1 day') g(d)
    where g.d::date >= greatest((select (created_at at time zone 'Europe/Paris')::date from profiles where id = u),
        (select (min(at) at time zone 'Europe/Paris')::date from tx where type = 'battlepass'))
      and not exists (select 1 from tx t where t.user_id = u and t.type = 'battlepass' and t.amount > 0 and (t.at at time zone 'Europe/Paris')::date = g.d::date))
$$;
-- Rattrapage : une fois par semaine, un deuxième défi le même jour
create or replace function _bp_can_catch(u uuid) returns boolean language sql stable as $$
  select coalesce((bp ->> 'last_done') = _day()::text and (bp ->> 'palier')::int < 100 and bp ->> 'catch' is distinct from _week(), false) and _bp_missed(u) from profiles where id = u
$$;
create or replace function bp_state() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); t jsonb; p profiles;
begin
  t := _bp_today(u);
  select * into p from profiles where id = u;
  return jsonb_build_object('palier', (p.bp ->> 'palier')::int, 'today', t, 'can_catch', _bp_can_catch(u), 'missed', _bp_missed(u), 'catch_used', coalesce(p.bp ->> 'catch' = _week(), false));
end $$;
create or replace function bp_catchup() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); t jsonb; g text; n int; pal int;
begin
  perform _need('battlepass');
  t := _bp_today(u);
  if not (t ->> 'done')::boolean then perform _err('Valide d’abord le défi du jour.'); end if;
  if not _bp_can_catch(u) then perform _err('Rien à rattraper pour l’instant (un jour raté par semaine).'); end if;
  n := (t ->> 'rerolls')::int; g := t ->> 'game';
  while (g = t ->> 'game' or _game_closed(g)) and n < 60 loop n := n + 1; g := _bp_game(u, _day(), n); end loop;
  select (bp ->> 'palier')::int into pal from profiles where id = u;
  t := jsonb_build_object('day', _day()::text, 'game', g, 'threshold', _bp_threshold(g, pal + 1), 'done', false, 'rerolls', n, 'catchup', true);
  update profiles set bp = bp || jsonb_build_object('today', t, 'catch', _week()) where id = u;
  return bp_state();
end $$;

-- ── La journée : ce qui compte pour le coffre du jour (déc. 2026) ──
-- Seulement ce qui est ouvert et faisable seul ; missions, Conquête et arcade restent facultatives.
create or replace function _day_items(p profiles) returns jsonb language plpgsql stable as $$
begin return (
  select jsonb_agg(jsonb_build_object('id', id, 'done', coalesce(done, false)) order by o) from (values
    (1, 'streak', true, p.streak ->> 'last' = _day()::text),
    (2, 'roulette', true, p.last_spin = _day()),
    (3, 'bp', _feature_open('battlepass') and ((p.bp ->> 'palier')::int < 100 or p.bp ->> 'last_done' = _day()::text), p.bp ->> 'last_done' = _day()::text),
    (4, 'carriere', _feature_open('carriere'), exists (select 1 from carriere_runs r where r.user_id = p.id and r.day = _day() and r.ranked)),
    (5, 'defi', _feature_open('drive') and not _game_closed('drivedefi'), p.scores -> 'drivedefi' ->> 'day' = _day()::text and (p.scores -> 'drivedefi' ->> 'day_best')::bigint > 0),
    (6, 'cadeau', true, p.last_gift = _day())) x(o, id, op, done) where op);
end $$;
create or replace function day_state() returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('items', _day_items(p), 'claimed', p.chest_day is not distinct from _day(), 'reward', 750) from profiles p where p.id = _uid()
$$;
create or replace function day_chest() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); p profiles; b bigint;
begin
  perform _live();
  select * into p from profiles where id = u for update;
  if p.chest_day = _day() then perform _err('Coffre déjà ouvert aujourd’hui.'); end if;
  if exists (select 1 from jsonb_array_elements(_day_items(p)) e where not (e ->> 'done')::boolean) then perform _err('Termine d’abord ta journée.'); end if;
  update profiles set chest_day = _day() where id = u;
  b := _credit(u, 750, 'coffre', 'Coffre du jour');
  return jsonb_build_object('reward', 750, 'balance', b);
end $$;

-- Trailer d'une nouveauté : montré une seule fois par compte (src/lib/trailer.js)
create or replace function trailer_seen(p_id text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  if p_id is null or p_id not in ('garage') then perform _err('Trailer inconnu.'); end if;
  update profiles set stats = coalesce(stats, '{}'::jsonb) || jsonb_build_object('vu_' || p_id, 1) where id = u;
  return jsonb_build_object('ok', true);
end $$;

-- ── Titre offert aux nouveaux (une fois, compte de moins de 14 jours) ──
create or replace function starter_pick(p_id text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); p profiles;
begin
  select * into p from profiles where id = u for update;
  if p_id is null or p_id not in ('t_pausedej', 't_mug', 't_trafic') then perform _err('Choisis un des trois titres.'); end if;
  if p.stats ? 'starter' then perform _err('Tu as déjà choisi ton titre.'); end if;
  if p.created_at < now() - interval '14 days' then perform _err('Réservé aux nouveaux comptes.'); end if;
  if p.owned @> jsonb_build_array(p_id) then perform _err('Tu as déjà ce titre : prends-en un autre.'); end if;
  update profiles set owned = owned || jsonb_build_array(p_id), stats = stats || jsonb_build_object('starter', p_id),
    equip = case when equip ->> 'title' is null then jsonb_set(equip, '{title}', to_jsonb(p_id)) else equip end where id = u;
  return _me_view(u);
end $$;

-- ── Bilan de la semaine passée, et ce qui a bougé pendant une absence ──
create or replace function week_recap() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); d1 date := date_trunc('week', _day())::date; a timestamptz; z timestamptz; n int;
begin
  perform _tick();
  a := (d1 - 7)::timestamp at time zone 'Europe/Paris'; z := d1::timestamp at time zone 'Europe/Paris';
  select count(*) into n from tx where user_id = u and at >= a and at < z and _won(type, amount, label) > 0;
  if n = 0 then return null; end if;
  return jsonb_build_object('week', _week(d1 - 7),
    'won', (select greatest(0, coalesce(sum(_won(type, amount, label)), 0)) from tx where user_id = u and at >= a and at < z),
    'games', (select count(*) from tx where user_id = u and at >= a and at < z and type in (select id from games)),
    'best', (select jsonb_build_object('amount', amount, 'label', label, 'at', at) from tx where user_id = u and at >= a and at < z and amount > 0 and type not in ('transfer', 'marche', 'hotel', 'admin', 'welcome', 'veteran', 'noel', 'bet', 'duel') order by amount desc, id limit 1),
    'primes', coalesce((select jsonb_agg(jsonb_build_object('amount', amount, 'label', label) order by amount desc, id) from tx where user_id = u and type = 'weekly' and at >= z), '[]'));
end $$;
create or replace function away_recap() returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('since', s,
    'records', coalesce((select jsonb_agg(jsonb_build_object('actor', actor, 'text', text) order by at desc) from (select * from feed where kind = 'record' and at > s and actor_id is distinct from u order by at desc limit 4) f), '[]'),
    'news', coalesce((select jsonb_agg(text order by at desc) from (select * from feed where kind = 'feature' and at > s order by at desc limit 4) f), '[]'),
    'passed', coalesce((select jsonb_agg(jsonb_build_object('text', text, 'link', link) order by id desc) from (select * from inbox where user_id = u and kind = 'depasse' and at > s order by id desc limit 4) i), '[]'),
    'duels', (select count(*) from duels where to_id = u and status = 'open' and created_at > now() - interval '1 day'),
    'messages', (select count(*) from chat_messages where at > s and user_id <> u and not deleted))
  from (select id u, (stats ->> 'away')::timestamptz s from profiles where id = _uid()) q where s is not null
$$;

create or replace function bp_reroll() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); t jsonb; g text; n int; pal int; b bigint;
begin
  perform _need('battlepass');
  t := _bp_today(u);
  if (t ->> 'done')::boolean then perform _err('Défi déjà validé aujourd’hui.'); end if;
  b := _credit(u, -500, 'battlepass', 'Battle Pass — nouveau défi');
  n := (t ->> 'rerolls')::int; g := t ->> 'game';
  while (g = t ->> 'game' or _game_closed(g)) and n < 60 loop n := n + 1; g := _bp_game(u, _day(), n); end loop;
  select (bp ->> 'palier')::int into pal from profiles where id = u;
  t := t || jsonb_build_object('game', g, 'threshold', _bp_threshold(g, pal + 1), 'rerolls', n);
  update profiles set bp = jsonb_set(bp, '{today}', t) where id = u;
  return jsonb_build_object('palier', pal, 'today', t, 'balance', b);
end $$;

-- ── Proverbe ────────────────────────────────────────────────────
create or replace function proverbe_today() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); pr proverbes; n int;
begin
  select * into pr from proverbes where day = _day();
  if not found then
    select count(*) into n from profiles;
    insert into proverbes (day, author_id) select _day(), id from profiles order by id offset floor(_hash01('proverbe|' || _day()) * n)::int limit 1
      on conflict (day) do nothing;
    select * into pr from proverbes where day = _day();
  end if;
  return jsonb_build_object('day', pr.day, 'author_id', pr.author_id, 'text', pr.text, 'reactions', pr.reactions, 'at', pr.at,
    'author', _pubid(pr.author_id), 'mine', pr.author_id = u,
    'my_reaction', (select key from jsonb_each(pr.reactions) where value @> to_jsonb(u::text) limit 1),
    'past', (select coalesce(jsonb_agg(jsonb_build_object('day', x.day, 'text', x.text, 'author', _pubid(x.author_id)) order by x.day desc), '[]')
             from (select * from proverbes where day <> _day() and text is not null order by day desc limit 6) x));
end $$;

create or replace function proverbe_publish(p_text text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); pr proverbes;
begin
  perform _live();
  select * into pr from proverbes where day = _day() for update;
  if pr.author_id is distinct from u then perform _err('Ce n’est pas ton tour aujourd’hui.'); end if;
  if pr.text is not null then perform _err('Déjà publié.'); end if;
  p_text := trim(coalesce(p_text, ''));
  if length(p_text) < 3 or length(p_text) > 220 then perform _err('Entre 3 et 220 caractères.'); end if;
  update proverbes set text = p_text, at = now() where day = _day();
  perform _credit(u, 500, 'proverbe', 'Proverbe du jour publié');
  perform _feed('proverbe', u, 'a publié le proverbe du jour.');
  return proverbe_today();
end $$;

create or replace function proverbe_react(p_emoji text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); r jsonb := '{}'; k text; v jsonb;
begin
  perform _live();
  if p_emoji is null or p_emoji not in ('❤️', '😂', '😮', '👏', '🔥', '🤔', '💯') then perform _err('Réaction inconnue.'); end if;
  if not exists (select 1 from proverbes where day = _day() and text is not null) then perform _err('Rien à réagir pour l’instant.'); end if;
  for k, v in select key, value from jsonb_each((select reactions from proverbes where day = _day())) loop
    r := r || jsonb_build_object(k, (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(v) x where x <> to_jsonb(u::text)));
  end loop;
  r := jsonb_set(r, array[left(p_emoji, 8)], coalesce(r -> left(p_emoji, 8), '[]') || to_jsonb(u::text));
  update proverbes set reactions = r where day = _day();
  return proverbe_today();
end $$;

-- ── Chat & fil ──────────────────────────────────────────────────
create or replace function _msg(m chat_messages) returns jsonb language sql stable as $$
  select jsonb_build_object('id', m.id::text, 'channel', m.channel, 'user_id', m.user_id, 'text', m.text, 'reply_to', m.reply_to::text, 'drawing', m.drawing, 'reactions', m.reactions, 'at', m.at, 'author', _pubid(m.user_id), 'deleted', m.deleted)
$$;
create or replace function chat_list(p_channel text default 'general') returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(_msg(m) order by m.at), '[]') from (select * from chat_messages where channel = p_channel and auth.uid() is not null order by at desc limit 120) m
$$;
create or replace function chat_send(p_channel text default 'general', p_text text default '', p_reply_to bigint default null, p_drawing jsonb default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); m chat_messages;
begin
  perform _live();
  if p_channel is null or p_channel not in ('general', 'jeux', 'off') then perform _err('Salon inconnu.'); end if;
  p_text := left(trim(coalesce(p_text, '')), 600);
  -- Une carte de score (:score:jeu:valeur:) ne peut venir que de score_share, qui vérifie le score
  if coalesce(current_setting('pomel.share', true), '') <> '1' then p_text := replace(p_text, ':score:', ': score :'); end if;
  if p_text = '' and p_drawing is null then perform _err('Message vide.'); end if;
  if p_drawing is not null and length(p_drawing::text) > 20000 then perform _err('Dessin trop lourd.'); end if;
  if (select count(*) from chat_messages where user_id = u and at > now() - interval '10 seconds') >= 5 then perform _err('Doucement, tu écris trop vite.'); end if;
  -- Sur 24 h : 400 messages et 40 dessins au plus (un script ne remplit pas la base)
  if (select count(*) from chat_messages where user_id = u and at > now() - interval '1 day') >= 400 then perform _err('Tu as écrit 400 messages en 24 h : pause jusqu’à demain.'); end if;
  if p_drawing is not null and (select count(*) from chat_messages where user_id = u and drawing is not null and at > now() - interval '1 day') >= 40 then perform _err('40 dessins par jour au plus.'); end if;
  insert into chat_messages (channel, user_id, text, reply_to, drawing) values (left(p_channel, 20), u, p_text, p_reply_to, p_drawing) returning * into m;
  -- @mentions (et réponse) : la personne est prévenue (5 personnes au plus par message, pour éviter d'inonder tout le monde)
  perform _notify(x.id, 'mention', (select pseudo from profiles where id = u) || ' t’a mentionné : « ' || left(regexp_replace(p_text, ':sticker:[a-z_]+:', '(sticker)', 'g'), 80) || ' »', '#/chat')
  from (select p.id from profiles p where p.id <> u and p_text ~* ('(^|[^[:alnum:]_])@' || regexp_replace(p.pseudo, '([.*+?^$(){}|\[\]\\])', '\\\1', 'g') || '([^[:alnum:]_]|$)') limit 5) x;
  if p_reply_to is not null then
    perform _notify(r.user_id, 'chat', (select pseudo from profiles where id = u) || ' t’a répondu dans le chat.', '#/chat') from chat_messages r where r.id = p_reply_to and r.user_id <> u
      and not (p_text ~* ('@' || (select pseudo from profiles where id = r.user_id)));
  end if;
  return _msg(m);
end $$;
create or replace function score_share(p_game text, p_score bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); best bigint; r jsonb;
begin
  best := coalesce((select (scores -> p_game ->> 'best')::bigint from profiles where id = u), 0);
  if p_score is null or p_score <= 0 or p_score > best then perform _err('Ce score n’est pas dans tes records.'); end if;
  if exists (select 1 from chat_messages where user_id = u and text = ':score:' || p_game || ':' || p_score || ':' and at > now() - interval '1 hour') then perform _err('Tu viens déjà de le partager.'); end if;
  perform set_config('pomel.share', '1', true);
  r := chat_send('jeux', ':score:' || p_game || ':' || p_score || ':');
  perform set_config('pomel.share', '', true);
  return r;
end $$;
create or replace function chat_react(p_id bigint, p_emoji text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); m chat_messages; arr jsonb; e text := p_emoji;
begin
  perform _live();
  -- Réactions de la liste seulement : une réaction libre finirait telle quelle dans la page des autres
  if e is null or e not in ('❤️', '😂', '🔥', '👏', '😮', '💯') then perform _err('Réaction inconnue.'); end if;
  select * into m from chat_messages where id = p_id for update;
  if not found then perform _err('Message introuvable.'); end if;
  arr := coalesce(m.reactions -> e, '[]');
  if arr @> to_jsonb(u::text) then arr := (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(arr) x where x <> to_jsonb(u::text));
  else arr := arr || to_jsonb(u::text); end if;
  update chat_messages set reactions = jsonb_set(reactions, array[e], arr) where id = p_id returning * into m;
  return _msg(m);
end $$;
create or replace function feed_list(p_limit int default 40) returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', f.id::text, 'kind', f.kind, 'actor_id', f.actor_id, 'actor', f.actor, 'text', f.text, 'at', f.at, 'reactions', f.reactions) order by f.at desc), '[]')
  from (select * from feed where auth.uid() is not null order by at desc limit least(coalesce(p_limit, 40), 100)) f
$$;
create or replace function feed_react(p_id bigint, p_emoji text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); f feed; ids jsonb;
begin
  perform _live();
  if p_emoji not in ('🔥', '👏', '😂', '😮', '🍊') then perform _err('Réaction inconnue.'); end if;
  -- Chaque réaction peut prévenir l'auteur : pas de rafales
  perform _rl(u, 'react', 60, interval '1 minute', 'Doucement sur les réactions.');
  select * into f from feed where id = p_id for update;
  if f.id is null then perform _err('Événement introuvable.'); end if;
  ids := coalesce(f.reactions -> p_emoji, '[]');
  ids := case when ids @> to_jsonb(u::text) then (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(ids) x where x <> to_jsonb(u::text)) else ids || to_jsonb(u::text) end;
  update feed set reactions = jsonb_set(reactions, array[p_emoji], ids) where id = p_id returning * into f;
  if ids @> to_jsonb(u::text) and f.actor_id is not null and f.actor_id <> u and jsonb_array_length(ids) = 1 then
    perform _notify(f.actor_id, 'fil', (select pseudo from profiles where id = u) || ' a réagi ' || p_emoji || ' : « ' || left(f.text, 60) || ' »', '#/fil');
  end if;
  return jsonb_build_object('id', f.id::text, 'reactions', f.reactions);
end $$;
-- Les beaux moments de PokePom passent dans le fil (limités pour éviter le bruit)
create or replace function pokepom_feed(p_kind text, p_name text) returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  perform _need('pokepom');
  if p_kind not in ('shiny', 'legendaire', 'secret', 'tour') then perform _err('Événement inconnu.'); end if;
  if (select count(*) from feed where actor_id = u and kind = 'pokepom' and at > now() - interval '1 day') >= 4 then return false; end if;
  perform _feed('pokepom', u, case p_kind when 'shiny' then 'a capturé un ' || left(p_name, 30) || ' chromatique ✨'
    when 'legendaire' then 'a capturé le légendaire ' || left(p_name, 30) || ' !' when 'secret' then 'a trouvé ' || left(p_name, 30) || ' dans une zone secrète.'
    else 'a atteint l’étage ' || left(p_name, 6) || ' de la Tour de combat.' end);
  return true;
end $$;

-- ── Paris ───────────────────────────────────────────────────────
create or replace function _bet_view(b bets, u uuid) returns jsonb language sql stable as $$
  select (to_jsonb(b) - 'entries') || jsonb_build_object(
    'count', jsonb_array_length(b.entries),
    'total1', (select coalesce(sum((e ->> 'amount')::bigint), 0) from jsonb_array_elements(b.entries) e where (e ->> 'choice')::int = 1),
    'total2', (select coalesce(sum((e ->> 'amount')::bigint), 0) from jsonb_array_elements(b.entries) e where (e ->> 'choice')::int = 2),
    'mine', (select e from jsonb_array_elements(b.entries) e where e ->> 'user_id' = u::text limit 1),
    'creator', _pubid(b.creator_id), 'expires_at', b.created_at + interval '3 days', 'odds1', b.odds1::float8, 'odds2', b.odds2::float8)
$$;
create or replace function _bets_cleanup() returns void language plpgsql as $$
declare b bets; e jsonb;
begin
  for b in select * from bets where status = 'open' and created_at < now() - interval '3 days' for update loop
    for e in select * from jsonb_array_elements(b.entries) loop
      perform _credit((e ->> 'user_id')::uuid, (e ->> 'amount')::bigint, 'bet', 'Pari expiré remboursé : « ' || b.question || ' »');
    end loop;
    update bets set status = 'expired', closed_at = now() where id = b.id;
  end loop;
  delete from bets where status <> 'open' and closed_at < now() - interval '1 day';
end $$;
create or replace function bets_list() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  perform _bets_cleanup();
  return (select coalesce(jsonb_agg(_bet_view(b, u) order by b.created_at desc), '[]') from bets b);
end $$;
create or replace function bet_create(p_question text, p_opt1 text, p_opt2 text, p_odds1 numeric, p_odds2 numeric) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); b bets;
begin
  perform _need('paris');
  p_question := trim(coalesce(p_question, '')); p_opt1 := trim(coalesce(p_opt1, '')); p_opt2 := trim(coalesce(p_opt2, ''));
  if p_question = '' or p_opt1 = '' or p_opt2 = '' then perform _err('Remplis la question et les deux choix.'); end if;
  p_odds1 := round(p_odds1, 2); p_odds2 := round(p_odds2, 2);
  if p_odds1 < 1.2 or p_odds1 > 3 or p_odds2 < 1.2 or p_odds2 > 3 then perform _err('Cotes entre 1,20 et 3,00.'); end if;
  if (select count(*) from bets where creator_id = u and status = 'open') >= 3 then perform _err('3 paris ouverts maximum.'); end if;
  insert into bets (creator_id, question, opt1, opt2, odds1, odds2) values (u, left(p_question, 140), left(p_opt1, 40), left(p_opt2, 40), p_odds1, p_odds2) returning * into b;
  perform _feed('bet', u, 'a lancé un pari : « ' || b.question || ' »');
  return _bet_view(b, u);
end $$;
create or replace function bet_place(p_id uuid, p_choice int, p_amount bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); b bets;
begin
  perform _need('paris');
  select * into b from bets where id = p_id for update;
  if b.id is null or b.status <> 'open' then perform _err('Pari fermé.'); end if;
  if exists (select 1 from jsonb_array_elements(b.entries) e where e ->> 'user_id' = u::text) then perform _err('Tu as déjà parié ici.'); end if;
  if b.creator_id = u then perform _err('Tu ne peux pas parier sur ton propre pari.'); end if;
  if p_amount is null or p_amount < 10 then perform _err('Mise minimum : 10 Pomels.'); end if;
  if p_choice not in (1, 2) then perform _err('Choix invalide.'); end if;
  perform _credit(u, -p_amount, 'bet', 'Pari : « ' || b.question || ' »');
  update bets set entries = entries || jsonb_build_object('user_id', u, 'choice', p_choice, 'amount', p_amount) where id = p_id returning * into b;
  return _bet_view(b, u);
end $$;
create or replace function bet_close(p_id uuid, p_winner int) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); b bets; odds numeric; pot bigint; e jsonb; nwin int; v_stake bigint; v_gain bigint; v_give bigint;
begin
  select * into b from bets where id = p_id for update;
  if b.id is null or b.status <> 'open' then perform _err('Pari déjà fermé.'); end if;
  if b.creator_id <> u then perform _err('Seul le créateur peut fermer le pari.'); end if;
  if p_winner not in (1, 2) then perform _err('Choix invalide.'); end if;
  odds := case when p_winner = 1 then b.odds1 else b.odds2 end;
  select coalesce(sum((x ->> 'amount')::bigint), 0), count(*) filter (where (x ->> 'choice')::int = p_winner) into pot, nwin from jsonb_array_elements(b.entries) x;
  update bets set status = 'closed', winner = p_winner, closed_at = now() where id = p_id;
  for e in select * from jsonb_array_elements(b.entries) loop
    if nwin > 0 and (e ->> 'choice')::int = p_winner then
      -- La mise revient ; le gain, payé par la maison, est plafonné à 5 000 Pomels par jour et par joueur
      -- (sinon un complice qui crée le pari et choisit le gagnant ferait tripler n'importe quelle somme)
      v_stake := (e ->> 'amount')::bigint;
      v_gain := floor(v_stake * odds)::bigint - v_stake;
      v_give := _house_cap((e ->> 'user_id')::uuid, 'm_pari', v_gain, 5000);
      perform _credit((e ->> 'user_id')::uuid, v_stake + v_give, 'bet', 'Pari gagné ×' || odds || case when v_give < v_gain then ' (plafond du jour atteint)' else '' end || ' : « ' || b.question || ' »');
      update profiles set stats = jsonb_set(stats, '{bets_won}', to_jsonb(coalesce((stats ->> 'bets_won')::int, 0) + 1)) where id = (e ->> 'user_id')::uuid;
    elsif nwin = 0 then
      perform _credit((e ->> 'user_id')::uuid, (e ->> 'amount')::bigint, 'bet', 'Pari remboursé : « ' || b.question || ' »');
    end if;
  end loop;
  -- Commission du créateur (payée par la maison) : 2 000 Pomels par jour au plus
  if floor(pot * 0.2) > 0 then perform _credit(u, _house_cap(u, 'm_commission', floor(pot * 0.2)::bigint, 2000), 'bet', 'Commission pari : « ' || b.question || ' »'); end if;
  perform _feed('bet', u, 'a clôturé « ' || b.question || ' » : ' || case when p_winner = 1 then b.opt1 else b.opt2 end || '.');
  select * into b from bets where id = p_id;
  return _bet_view(b, u);
end $$;
create or replace function bet_delete(p_id uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); b bets; e jsonb;
begin
  select * into b from bets where id = p_id for update;
  if b.id is null or b.status <> 'open' or b.creator_id <> u then perform _err('Impossible.'); end if;
  for e in select * from jsonb_array_elements(b.entries) loop
    perform _credit((e ->> 'user_id')::uuid, (e ->> 'amount')::bigint, 'bet', 'Pari annulé : « ' || b.question || ' »');
  end loop;
  delete from bets where id = p_id;
  return true;
end $$;

-- ── Missions (déc. 2026 : Quêtes et Missions fusionnées côté site) ──
-- Une seule page « Missions ». Deux sortes : pour un joueur précis (table quetes) ou pour tout le monde (table missions).
-- 1 nouvelle mission par jour et par joueur, toutes sortes confondues (profiles.mission_day).
-- Plus d'étape « accepter » : on dit « C'est fait », le créateur valide. Gains plafonnés par jour (5 000 / 2 500 de bonus).
-- ── Quêtes (missions pour un joueur) ─────────────────────────────
create or replace function _quete_view(q quetes) returns jsonb language sql stable as $$
  select to_jsonb(q) || jsonb_build_object('creator', _pubid(q.creator_id), 'target', _pubid(q.target_id))
$$;
create or replace function quetes_list() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  update quetes set status = 'cancelled' where status in ('pending', 'accepted') and created_at < now() - interval '3 days';
  return (select coalesce(jsonb_agg(_quete_view(q) order by q.created_at desc), '[]') from (
    select * from quetes where creator_id = u or target_id = u or status = 'validated' order by created_at desc limit 60) q);
end $$;
create or replace function quete_create(p_target uuid, p_text text, p_reward int) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); q quetes;
begin
  perform _need('quetes');
  if p_target is null or p_target = u or not exists (select 1 from profiles where id = p_target) then perform _err('Choisis un·e joueur·se.'); end if;
  p_text := trim(coalesce(p_text, ''));
  if length(p_text) < 3 then perform _err('Décris la quête.'); end if;
  if p_reward is null or p_reward < 10 or p_reward > 5000 then perform _err('Récompense entre 10 et 5 000.'); end if;
  perform 1 from profiles where id = u for update; -- deux envois simultanés ne font pas deux missions
  if (select mission_day from profiles where id = u) = _day() then perform _err('Une mission par jour : reviens demain.'); end if;
  update profiles set mission_day = _day() where id = u;
  insert into quetes (creator_id, target_id, text, reward, status) values (u, p_target, left(p_text, 200), p_reward, 'accepted') returning * into q;
  perform _notify(p_target, 'quete', (select pseudo from profiles where id = u) || ' te confie une mission : « ' || left(p_text, 80) || ' »', '#/missions');
  return _quete_view(q);
end $$;
create or replace function quete_respond(p_id uuid, p_accept boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); q quetes;
begin
  perform _need('quetes');
  update quetes set status = case when p_accept then 'accepted' else 'refused' end where id = p_id and target_id = u and status in ('pending', 'accepted') returning * into q;
  if q.id is null then perform _err('Quête introuvable.'); end if;
  return _quete_view(q);
end $$;
create or replace function quete_done(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); q quetes;
begin
  perform _need('quetes');
  update quetes set status = 'done', done_at = now() where id = p_id and target_id = u and status in ('pending', 'accepted') returning * into q;
  if q.id is null then perform _err('Impossible.'); end if;
  perform _notify(q.creator_id, 'quete', (select pseudo from profiles where id = u) || ' a terminé ta mission : à toi de valider.', '#/missions');
  return _quete_view(q);
end $$;
create or replace function quete_validate(p_id uuid, p_ok boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); q quetes; cps text;
begin
  perform _need('quetes');
  select * into q from quetes where id = p_id and creator_id = u and status in ('pending', 'accepted', 'done') for update;
  if q.id is null then perform _err('Impossible.'); end if;
  if not p_ok then update quetes set status = 'accepted' where id = p_id returning * into q; return _quete_view(q); end if;
  update quetes set status = 'validated', validated_at = now() where id = p_id returning * into q;
  -- Récompenses payées par la maison : plafonnées par jour (5 000 pour qui réussit, 2 500 de bonus créateur),
  -- sinon deux complices enchaîneraient les quêtes à 5 000 Pomels sans limite
  perform _credit(q.target_id, _house_cap(q.target_id, 'm_quete', q.reward, 5000), 'quete', 'Mission réussie : « ' || q.text || ' »');
  perform _credit(u, _house_cap(u, 'm_quete_bonus', q.reward / 2, 2500), 'quete', 'Bonus créateur de mission');
  update profiles set stats = jsonb_set(stats, '{quetes_done}', to_jsonb(coalesce((stats ->> 'quetes_done')::int, 0) + 1)) where id = q.target_id;
  select pseudo into cps from profiles where id = u;
  perform _feed('quete', q.target_id, 'a réussi la mission de ' || cps || '.');
  return _quete_view(q);
end $$;
create or replace function quete_cancel(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); q quetes;
begin
  update quetes set status = 'cancelled' where id = p_id and creator_id = u and status <> 'validated' returning * into q;
  if q.id is null then perform _err('Impossible.'); end if;
  return _quete_view(q);
end $$;

-- ── Missions ────────────────────────────────────────────────────
create or replace function _mission_view(m missions) returns jsonb language sql stable as $$
  select to_jsonb(m) || jsonb_build_object('creator', _pubid(m.creator_id), 'taker', _pubid(m.taker_id))
$$;
create or replace function missions_list() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _uid();
  -- Délai de 24 h dépassé : la mission redevient libre, l'ancien preneur est exclu
  update missions set status = 'cancelled' where status = 'open' and created_at < now() - interval '3 days';
  update missions set status = 'open', taker_id = null, taken_at = null where status = 'taken' and taken_at < now() - interval '24 hours'; -- anciennes missions « prises »
  delete from missions where status = 'validated' and validated_at < now() - interval '1 day';
  return (select coalesce(jsonb_agg(_mission_view(m) order by m.created_at desc), '[]') from (select * from missions where status <> 'cancelled' order by created_at desc limit 60) m);
end $$;
create or replace function mission_create(p_text text, p_reward int) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); m missions;
begin
  perform _need('quetes');
  perform 1 from profiles where id = u for update; -- deux envois simultanés ne font pas deux missions
  if (select mission_day from profiles where id = u) = _day() then perform _err('Une mission par jour : reviens demain.'); end if;
  p_text := trim(coalesce(p_text, ''));
  if length(p_text) < 3 then perform _err('Décris la mission.'); end if;
  if p_reward is null or p_reward < 10 or p_reward > 5000 then perform _err('Récompense entre 10 et 5 000.'); end if;
  update profiles set mission_day = _day() where id = u;
  insert into missions (creator_id, text, reward) values (u, left(p_text, 200), p_reward) returning * into m;
  perform _feed('mission', u, 'a lancé une mission à ' || _nf(p_reward) || ' Pomels.');
  return _mission_view(m);
end $$;
create or replace function mission_accept(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); m missions;
begin
  perform _need('quetes');
  select * into m from missions where id = p_id for update;
  if m.id is null or m.status <> 'open' then perform _err('Mission plus disponible.'); end if;
  if m.creator_id = u then perform _err('C’est ta propre mission.'); end if;
  if m.banned @> to_jsonb(u::text) then perform _err('Tu ne peux plus reprendre cette mission.'); end if;
  update missions set status = 'taken', taker_id = u, taken_at = now() where id = p_id returning * into m;
  perform _notify(m.creator_id, 'mission', (select pseudo from profiles where id = u) || ' a pris ta mission.', '#/missions');
  return _mission_view(m);
end $$;
create or replace function mission_complete(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); m missions;
begin
  perform _need('quetes');
  -- plus besoin de prendre la mission : le premier qui dit « C'est fait » la soumet au créateur
  select * into m from missions where id = p_id for update;
  if m.id is null or not (m.status = 'open' or (m.status = 'taken' and m.taker_id = u)) then perform _err('Quelqu’un l’a déjà faite : attends la réponse du créateur.'); end if;
  if m.creator_id = u then perform _err('C’est ta propre mission.'); end if;
  if m.banned @> to_jsonb(u::text) then perform _err('Le créateur a déjà refusé ta réalisation.'); end if;
  update missions set status = 'done', taker_id = u, taken_at = coalesce(taken_at, now()), done_at = now() where id = p_id returning * into m;
  perform _notify(m.creator_id, 'mission', (select pseudo from profiles where id = u) || ' a terminé ta mission : à toi de valider.', '#/missions');
  return _mission_view(m);
end $$;
create or replace function mission_validate(p_id uuid, p_ok boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); m missions; cps text;
begin
  perform _need('quetes');
  select * into m from missions where id = p_id and creator_id = u and status = 'done' for update;
  if m.id is null then perform _err('Impossible.'); end if;
  if not p_ok then
    update missions set banned = banned || to_jsonb(taker_id::text), status = 'open', taker_id = null, taken_at = null where id = p_id returning * into m;
    return _mission_view(m);
  end if;
  update missions set status = 'validated', validated_at = now() where id = p_id returning * into m;
  -- Récompense payée par la maison : 5 000 Pomels par jour au plus pour qui réalise les missions
  -- (sinon un joueur prendrait les missions de plusieurs complices et encaisserait sans limite)
  -- mêmes plafonds que les missions pour un joueur (on partage le compteur du jour)
  perform _credit(m.taker_id, _house_cap(m.taker_id, 'm_quete', m.reward, 5000), 'mission', 'Mission accomplie : « ' || m.text || ' »');
  perform _credit(u, _house_cap(u, 'm_quete_bonus', m.reward / 2, 2500), 'mission', 'Bonus créateur de mission');
  update profiles set stats = jsonb_set(stats, '{quetes_done}', to_jsonb(coalesce((stats ->> 'quetes_done')::int, 0) + 1)) where id = m.taker_id;
  select pseudo into cps from profiles where id = u;
  perform _feed('mission', m.taker_id, 'a accompli la mission de ' || cps || '.');
  return _mission_view(m);
end $$;
create or replace function mission_cancel(p_id uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  update missions set status = 'cancelled' where id = p_id and creator_id = u and status = 'open';
  if not found then perform _err('Impossible.'); end if;
  return true;
end $$;

-- ── Hôtel des Ventes ────────────────────────────────────────────
create or replace function hotel_list() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  delete from hotel where created_at < now() - interval '2 days';
  return (select coalesce(jsonb_agg(to_jsonb(h) || jsonb_build_object('creator', _pubid(h.creator_id), 'bought', h.buyers @> to_jsonb(u::text)) order by h.created_at desc), '[]')
          from hotel h where h.created_at > now() - interval '24 hours');
end $$;
create or replace function hotel_create(p_name text, p_price bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); h hotel;
begin
  perform _need('hotel');
  perform 1 from profiles where id = u for update; -- deux envois simultanés ne font pas deux ventes
  if (select hotel_day from profiles where id = u) = _day() then perform _err('Un titre par jour à l’Hôtel des Ventes.'); end if;
  p_name := trim(coalesce(p_name, ''));
  if length(p_name) < 2 or length(p_name) > 50 then perform _err('Titre entre 2 et 50 caractères.'); end if;
  if p_price is null or p_price < 1 or p_price > 10000000 then perform _err('Prix invalide.'); end if;
  update profiles set hotel_day = _day() where id = u;
  insert into hotel (creator_id, name, price) values (u, p_name, p_price) returning * into h;
  perform _feed('hotel', u, 'met en vente le titre « ' || p_name || ' ».');
  return to_jsonb(h);
end $$;
create or replace function hotel_buy(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); h hotel; cid text;
begin
  perform _need('hotel');
  select * into h from hotel where id = p_id and created_at > now() - interval '24 hours' for update;
  if h.id is null then perform _err('Vente terminée.'); end if;
  if h.creator_id = u then perform _err('C’est ton propre titre.'); end if;
  if h.buyers @> to_jsonb(u::text) then perform _err('Déjà acheté.'); end if;
  perform _credit(u, -h.price, 'hotel', 'Hôtel des Ventes — « ' || h.name || ' »');
  perform _credit(h.creator_id, h.price, 'hotel', 'Titre vendu : « ' || h.name || ' »');
  update hotel set buyers = buyers || to_jsonb(u::text) where id = p_id;
  cid := 'c_' || replace(h.id::text, '-', '');
  update profiles set custom_titles = custom_titles || jsonb_build_object(cid, h.name),
    owned = case when owned @> jsonb_build_array(cid) then owned else owned || jsonb_build_array(cid) end where id = u;
  return _me_view(u);
end $$;

-- ── Marché Noir ─────────────────────────────────────────────────
create or replace function marche_list() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _uid();
  return (select coalesce(jsonb_agg(to_jsonb(l) || jsonb_build_object('seller', _pubid(l.seller_id), 'requester', _pubid(l.requester_id)) order by l.created_at desc), '[]')
          from marche l where l.status in ('active', 'reserved') or l.updated_at > now() - interval '24 hours');
end $$;
create or replace function marche_sell(p_item_id text, p_price bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); p profiles; nm text; l marche;
begin
  perform _need('marche_noir');
  select * into p from profiles where id = u;
  if not p.owned @> jsonb_build_array(p_item_id) then perform _err('Tu ne possèdes pas ce titre.'); end if;
  if p_item_id like 'c\_%' then nm := p.custom_titles ->> p_item_id;
  else select name into nm from catalog where id = p_item_id and type = 'title'; end if;
  if nm is null then perform _err('Seuls les titres se revendent.'); end if;
  if exists (select 1 from marche where item_id = p_item_id and seller_id = u and status in ('active', 'reserved')) then perform _err('Déjà en vente.'); end if;
  if p_price is null or p_price < 1 or p_price > 100000000 then perform _err('Prix invalide.'); end if;
  insert into marche (seller_id, item_id, name, price) values (u, p_item_id, nm, p_price) returning * into l;
  return to_jsonb(l);
end $$;
create or replace function marche_request(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); l marche;
begin
  perform _need('marche_noir');
  select * into l from marche where id = p_id for update;
  if l.id is null or l.status <> 'active' then perform _err('Annonce indisponible.'); end if;
  if l.seller_id = u then perform _err('C’est ton annonce.'); end if;
  if exists (select 1 from profiles where id = u and owned @> jsonb_build_array(l.item_id)) then perform _err('Tu as déjà ce titre.'); end if;
  perform _credit(u, -l.price, 'marche', 'Marché Noir — séquestre « ' || l.name || ' »');
  update marche set status = 'reserved', requester_id = u, updated_at = now() where id = p_id returning * into l;
  return to_jsonb(l);
end $$;
create or replace function marche_respond(p_id uuid, p_accept boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); l marche; s profiles; ct text;
begin
  perform _need('marche_noir');
  select * into l from marche where id = p_id and status = 'reserved' and seller_id = u for update;
  if l.id is null then perform _err('Impossible.'); end if;
  if not p_accept then
    perform _credit(l.requester_id, l.price, 'marche', 'Marché Noir — refusé, remboursement « ' || l.name || ' »');
    update marche set status = 'active', requester_id = null, updated_at = now() where id = p_id returning * into l;
    return to_jsonb(l);
  end if;
  select * into s from profiles where id = u for update;
  if not s.owned @> jsonb_build_array(l.item_id) then perform _err('Tu ne possèdes plus ce titre.'); end if;
  ct := s.custom_titles ->> l.item_id;
  update profiles set owned = owned - l.item_id, custom_titles = custom_titles - l.item_id,
    equip = case when equip ->> 'title' = l.item_id then jsonb_set(equip, '{title}', 'null') else equip end where id = u;
  update profiles set owned = case when owned @> jsonb_build_array(l.item_id) then owned else owned || jsonb_build_array(l.item_id) end,
    custom_titles = case when ct is null then custom_titles else custom_titles || jsonb_build_object(l.item_id, ct) end where id = l.requester_id;
  perform _credit(u, l.price, 'marche', 'Marché Noir — vente « ' || l.name || ' »');
  update marche set status = 'sold', buyer_id = requester_id, updated_at = now() where id = p_id returning * into l;
  perform _feed('marche', l.buyer_id, 'a racheté « ' || l.name || ' » au Marché Noir.');
  return to_jsonb(l);
end $$;
create or replace function marche_cancel(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); l marche;
begin
  select * into l from marche where id = p_id and status in ('active', 'reserved') for update;
  if l.id is null then perform _err('Impossible.'); end if;
  if l.seller_id = u then
    if l.status = 'reserved' then perform _credit(l.requester_id, l.price, 'marche', 'Marché Noir — annulé, remboursement « ' || l.name || ' »'); end if;
    update marche set status = 'cancelled', updated_at = now() where id = p_id returning * into l;
  elsif l.requester_id = u and l.status = 'reserved' then
    perform _credit(u, l.price, 'marche', 'Marché Noir — demande retirée « ' || l.name || ' »');
    update marche set status = 'active', requester_id = null, updated_at = now() where id = p_id returning * into l;
  else perform _err('Impossible.'); end if;
  return to_jsonb(l);
end $$;

-- ── Groupes ─────────────────────────────────────────────────────
-- Points de la semaine d’un joueur (places dans les classements + duels de PFC gagnés)
create or replace function _group_pts(u uuid) returns int language sql stable as $$
  select (coalesce((select sum(case r when 1 then 10 when 2 then 7 when 3 then 5 else 2 end) from (
      select p.id uid, row_number() over (partition by gm.id order by (p.scores -> gm.id ->> 'week_best')::bigint desc) r
      from games gm cross join profiles p where p.scores -> gm.id ->> 'week' = _week() and (p.scores -> gm.id ->> 'week_best')::bigint > 0) x where uid = u), 0)
    + 3 * (select count(*) from pfc where status = 'resolved' and winner_id = u and _week((resolved_at at time zone 'Europe/Paris')::date) = _week()))::int
$$;
create or replace function _group_view(g groups) returns jsonb language sql stable as $$
  with mem as (select * from profiles where group_id = g.id),
  ranks as (
    select gm.id gid, p.id uid, row_number() over (partition by gm.id order by (p.scores -> gm.id ->> 'week_best')::bigint desc) r
    from games gm cross join profiles p
    where p.scores -> gm.id ->> 'week' = _week() and (p.scores -> gm.id ->> 'week_best')::bigint > 0)
  select to_jsonb(g) || jsonb_build_object(
    'members', (select coalesce(jsonb_agg(_pub(m) || jsonb_build_object('week_pts', _group_pts(m.id)) order by m.pseudo), '[]') from mem m),
    'goal', (select case when count(*) >= 2 then 20 + 20 * count(*) end from mem), 'goal_gain', 750,
    'week_score', (select coalesce(sum(case r when 1 then 10 when 2 then 7 when 3 then 5 else 2 end), 0) from ranks where uid in (select id from mem))
      + 3 * (select count(*) from pfc where status = 'resolved' and _week((resolved_at at time zone 'Europe/Paris')::date) = _week() and winner_id in (select id from mem)))
$$;
create or replace function groups_list() returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(_group_view(g)), '[]') from groups g where auth.uid() is not null
$$;
create or replace function lb_groups() returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(v order by (v ->> 'week_score')::int desc), '[]') from (select _group_view(g) v from groups g where auth.uid() is not null) x
$$;
create or replace function group_create(p_name text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); g groups;
begin
  perform _need('groupes');
  if (select group_id from profiles where id = u) is not null then perform _err('Quitte d’abord ton groupe.'); end if;
  p_name := trim(coalesce(p_name, ''));
  if length(p_name) < 2 or length(p_name) > 28 then perform _err('Nom entre 2 et 28 caractères.'); end if;
  if exists (select 1 from groups where lower(name) = lower(p_name)) then perform _err('Ce nom est pris.'); end if;
  insert into groups (name, owner_id) values (p_name, u) returning * into g;
  update profiles set group_id = g.id where id = u;
  perform _feed('group', u, 'a fondé le groupe ' || p_name || '.');
  return _group_view(g);
end $$;
create or replace function group_join(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); g groups;
begin
  perform _need('groupes');
  select * into g from groups where id = p_id for update;
  if g.id is null then perform _err('Groupe introuvable.'); end if;
  if (select group_id from profiles where id = u) is not null then perform _err('Quitte d’abord ton groupe.'); end if;
  if (select count(*) from profiles where group_id = p_id) >= 5 then perform _err('Groupe complet (5 max).'); end if;
  update profiles set group_id = p_id where id = u;
  return _group_view(g);
end $$;
create or replace function group_rename(p_name text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); g groups;
begin
  perform _need('groupes');
  select g2.* into g from groups g2 join profiles p on p.group_id = g2.id where p.id = u for update of g2;
  if g.id is null or g.owner_id is distinct from u then perform _err('Réservé au chef de groupe.'); end if;
  p_name := trim(coalesce(p_name, ''));
  if length(p_name) < 2 or length(p_name) > 28 then perform _err('Nom entre 2 et 28 caractères.'); end if;
  if p_name = g.name then perform _err('C’est déjà son nom.'); end if;
  if exists (select 1 from groups where lower(name) = lower(p_name) and id <> g.id) then perform _err('Ce nom est pris.'); end if;
  perform _rl(u, 'grename', 5, interval '1 day', 'Doucement : 5 changements de nom par jour au plus.');
  perform _feed('group', u, 'a renommé le groupe ' || g.name || ' en ' || p_name || '.');
  update groups set name = p_name where id = g.id returning * into g;
  return _group_view(g);
end $$;
create or replace function group_leave() returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); gid uuid; nxt uuid;
begin
  select group_id into gid from profiles where id = u;
  if gid is null then perform _err('Tu n’as pas de groupe.'); end if;
  update profiles set group_id = null where id = u;
  select id into nxt from profiles where group_id = gid limit 1;
  if nxt is null then delete from groups where id = gid;
  else update groups set owner_id = nxt where id = gid and owner_id = u; end if;
  return true;
end $$;
create or replace function group_kick(p_user uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); g groups;
begin
  select g2.* into g from groups g2 join profiles p on p.group_id = g2.id where p.id = u;
  if g.id is null or g.owner_id <> u then perform _err('Réservé au chef de groupe.'); end if;
  update profiles set group_id = null where id = p_user and group_id = g.id and id <> u;
  if not found then perform _err('Impossible.'); end if;
  return _group_view(g);
end $$;
create or replace function group_donate(p_amount bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); g groups;
begin
  perform _need('groupes');
  select g2.* into g from groups g2 join profiles p on p.group_id = g2.id where p.id = u;
  if g.id is null then perform _err('Tu n’as pas de groupe.'); end if;
  if p_amount is null or p_amount < 10 then perform _err('Minimum 10 Pomels.'); end if;
  perform _rl(u, 'donate', 30, interval '1 hour', 'Doucement : 30 dons par heure au plus.');
  perform _credit(u, -p_amount, 'group', 'Don à la cagnotte de ' || g.name);
  update groups set cagnotte = cagnotte + p_amount where id = g.id returning * into g;
  return _group_view(g);
end $$;
create or replace function group_buy(p_item text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); g groups; it group_catalog;
begin
  perform _need('groupes');
  select g2.* into g from groups g2 join profiles p on p.group_id = g2.id where p.id = u for update of g2;
  if g.id is null or g.owner_id <> u then perform _err('Réservé au chef de groupe.'); end if;
  select * into it from group_catalog where id = p_item;
  if it.id is null then perform _err('Objet introuvable.'); end if;
  if g.owned @> jsonb_build_array(p_item) then perform _err('Déjà acheté.'); end if;
  if g.cagnotte < it.price then perform _err('Cagnotte insuffisante.'); end if;
  update groups set cagnotte = cagnotte - it.price, owned = owned || jsonb_build_array(p_item), equip = jsonb_set(equip, array[it.cat], to_jsonb(p_item)) where id = g.id returning * into g;
  return _group_view(g);
end $$;
create or replace function group_equip(p_slot text, p_item text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); g groups;
begin
  select g2.* into g from groups g2 join profiles p on p.group_id = g2.id where p.id = u;
  if g.id is null or g.owner_id <> u then perform _err('Réservé au chef de groupe.'); end if;
  if p_slot not in ('banner', 'badge', 'name') then perform _err('Emplacement inconnu.'); end if;
  if p_item is not null and p_item <> '' and not g.owned @> jsonb_build_array(p_item) then perform _err('Pas acheté.'); end if;
  update groups set equip = jsonb_set(equip, array[p_slot], coalesce(to_jsonb(nullif(p_item, '')), 'null'::jsonb)) where id = g.id returning * into g;
  return _group_view(g);
end $$;

-- ── Pierre-Feuille-Ciseaux ──────────────────────────────────────
create or replace function _pfc_view(c pfc, u uuid) returns jsonb language sql stable as $$
  select to_jsonb(c) || jsonb_build_object('from', _pubid(c.from_id), 'to', _pubid(c.to_id),
    'from_hand', case when c.status = 'pending' and c.from_id <> u then null else c.from_hand end)
$$;
create or replace function pfc_list() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  update pfc set status = 'cancelled' where status = 'pending' and created_at < now() - interval '3 days';
  return (select coalesce(jsonb_agg(_pfc_view(c, u) order by c.created_at desc), '[]') from (select * from pfc where from_id = u or to_id = u order by created_at desc limit 30) c);
end $$;
create or replace function pfc_challenge(p_to uuid, p_hand text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); c pfc;
begin
  perform _need('pfc');
  if p_to is null or p_to = u or not exists (select 1 from profiles where id = p_to) then perform _err('Choisis un adversaire.'); end if;
  if p_hand not in ('pierre', 'feuille', 'ciseaux') then perform _err('Choisis ta main.'); end if;
  perform 1 from profiles where id = u for update;
  if exists (select 1 from pfc where from_id = u and status = 'pending') then perform _err('Tu as déjà un défi en attente.'); end if;
  if _pfc_used(u) then perform _err('Tu as déjà joué aujourd’hui : une seule partie par jour.'); end if;
  insert into pfc (from_id, to_id, from_hand) values (u, p_to, p_hand) returning * into c;
  perform _notify(p_to, 'pfc', (select pseudo from profiles where id = u) || ' te défie à Pierre-Feuille-Ciseaux.', '#/pfc');
  return _pfc_view(c, u);
end $$;
create or replace function pfc_respond(p_id uuid, p_hand text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); c pfc; res text; win uuid; a profiles; b profiles; x profiles; amt int;
begin
  perform _need('pfc');
  select * into c from pfc where id = p_id and to_id = u and status = 'pending' for update;
  if c.id is null then perform _err('Défi introuvable.'); end if;
  if p_hand not in ('pierre', 'feuille', 'ciseaux') then perform _err('Choisis ta main.'); end if;
  perform 1 from profiles where id in (c.from_id, u) order by id for update;
  if _pfc_used(u) then
    if exists (select 1 from pfc where from_id = u and status = 'pending') then perform _err('Ta partie du jour est ton défi en attente : annule-le pour répondre à celui-ci.'); end if;
    perform _err('Tu as déjà joué aujourd’hui : réponds demain.');
  end if;
  if c.from_hand = p_hand then res := 'draw';
  elsif (c.from_hand, p_hand) in (('pierre', 'ciseaux'), ('feuille', 'pierre'), ('ciseaux', 'feuille')) then res := 'from';
  else res := 'to'; end if;
  win := case res when 'from' then c.from_id when 'to' then c.to_id else null end;
  update pfc set to_hand = p_hand, status = 'resolved', result = res, winner_id = win, resolved_at = now() where id = p_id returning * into c;
  select * into a from profiles where id = c.from_id;
  select * into b from profiles where id = c.to_id;
  foreach x in array array[a, b] loop
    update profiles set pfc_last = _day() where id = x.id;
    amt := case when res = 'draw' then 200 when win = x.id then 500 else 100 end;
    perform _credit(x.id, amt, 'pfc', 'Pierre-Feuille-Ciseaux contre ' || case when x.id = a.id then b.pseudo else a.pseudo end);
  end loop;
  if res <> 'draw' then perform _feed('pfc', win, 'a gagné un duel de Pierre-Feuille-Ciseaux contre ' || case when win = a.id then b.pseudo else a.pseudo end || '.'); end if;
  return _pfc_view(c, u);
end $$;
create or replace function pfc_cancel(p_id uuid) returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  update pfc set status = 'cancelled' where id = p_id and from_id = u and status = 'pending';
  if not found then perform _err('Impossible.'); end if;
  return true;
end $$;

-- ── Verger ──────────────────────────────────────────────────────
create or replace function _upg_cost(id text) returns int language sql immutable as $$
  select case id when 'autoClicker' then 200 when 'autoSpeed' then 1000 when 'superSpeed' then 10000 when 'ultraSpeed' then 100000
    when 'stockExt' then 2000 when 'stockExt2' then 5000 when 'stockExt3' then 100000 when 'secondFruit' then 10000 end
$$;
create or replace function _upg_req(id text) returns text language sql immutable as $$
  select case id when 'autoSpeed' then 'autoClicker' when 'superSpeed' then 'autoSpeed' when 'ultraSpeed' then 'superSpeed'
    when 'stockExt' then 'autoClicker' when 'stockExt2' then 'stockExt' when 'stockExt3' then 'stockExt2' when 'secondFruit' then 'autoClicker' end
$$;
create or replace function _j_stockmax(up jsonb) returns int language sql immutable as $$
  select (case when (up ->> 'stockExt3')::boolean then 10000 when (up ->> 'stockExt2')::boolean then 5000 when (up ->> 'stockExt')::boolean then 2000 when (up ->> 'autoClicker')::boolean then 1000 else 0 end)
    + case when (up ->> 'secondFruit')::boolean then 1000 else 0 end
$$;
create or replace function _j_rate(up jsonb) returns int language sql immutable as $$
  select case when not coalesce((up ->> 'autoClicker')::boolean, false) then 0
    else (case when (up ->> 'secondFruit')::boolean then 2 else 1 end) * (case when (up ->> 'ultraSpeed')::boolean then 5 when (up ->> 'superSpeed')::boolean then 2 else 1 end) end
$$;
create or replace function _j_interval(up jsonb) returns int language sql immutable as $$
  select case when coalesce((up ->> 'autoSpeed')::boolean, false) or coalesce((up ->> 'superSpeed')::boolean, false) or coalesce((up ->> 'ultraSpeed')::boolean, false) then 1000 else 2000 end
$$;
create or replace function _jardin_view(j jsonb) returns jsonb language sql stable as $$
  select jsonb_build_object('seeds', floor((j ->> 'seeds')::numeric), 'upgrades', coalesce(j -> 'upgrades', '{}'),
    'stock', floor(least(_j_stockmax(j -> 'upgrades'), coalesce((j ->> 'stock')::numeric, 0) + _j_rate(j -> 'upgrades') * greatest(0, extract(epoch from now()) - coalesce((j ->> 'last_sync')::numeric, extract(epoch from now()))) / (_j_interval(j -> 'upgrades') / 1000.0))),
    'stock_max', _j_stockmax(j -> 'upgrades'), 'rate', _j_rate(j -> 'upgrades'), 'interval', _j_interval(j -> 'upgrades'),
    'costs', jsonb_build_object('autoClicker', 200, 'autoSpeed', 1000, 'superSpeed', 10000, 'ultraSpeed', 100000, 'stockExt', 2000, 'stockExt2', 5000, 'stockExt3', 100000, 'secondFruit', 10000))
$$;
create or replace function jardin_get() returns jsonb language sql security definer set search_path = public as $$
  select _jardin_view(jardin) from profiles where id = auth.uid()
$$;
create or replace function jardin_sync(p_gained int default 0, p_collected boolean default false) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); j jsonb; now_s numeric := extract(epoch from now()); last_s numeric; dt numeric; maxc int; stock numeric; seeds numeric;
begin
  perform _need('verger');
  select jardin into j from profiles where id = u for update;
  last_s := coalesce((j ->> 'last_sync')::numeric, now_s - 30);
  dt := greatest(0, now_s - last_s);
  -- Clics crédibles : 16 par seconde depuis la dernière synchro (le navigateur synchronise toutes les 4 s),
  -- sans bonus fixe par appel (un script qui appelait en boucle en gagnait autant qu'il voulait)
  maxc := ceil(least(dt, 120) * 16 * case when (j -> 'upgrades' ->> 'secondFruit')::boolean then 2 else 1 end);
  seeds := coalesce((j ->> 'seeds')::numeric, 0) + greatest(0, least(coalesce(p_gained, 0), maxc));
  stock := least(_j_stockmax(j -> 'upgrades'), coalesce((j ->> 'stock')::numeric, 0) + _j_rate(j -> 'upgrades') * dt / (_j_interval(j -> 'upgrades') / 1000.0));
  if p_collected then seeds := seeds + floor(stock); stock := 0; end if;
  j := j || jsonb_build_object('seeds', seeds, 'stock', stock, 'last_sync', now_s);
  update profiles set jardin = j where id = u;
  return _jardin_view(j);
end $$;
create or replace function jardin_upgrade(p_id text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); j jsonb; cost int := _upg_cost(p_id); req text := _upg_req(p_id);
begin
  perform _need('verger');
  if cost is null then perform _err('Amélioration inconnue.'); end if;
  perform jardin_sync(0, false);
  select jardin into j from profiles where id = u for update;
  if coalesce((j -> 'upgrades' ->> p_id)::boolean, false) then perform _err('Déjà acheté.'); end if;
  if req is not null and not coalesce((j -> 'upgrades' ->> req)::boolean, false) then perform _err('Débloque d’abord l’amélioration précédente.'); end if;
  if (j ->> 'seeds')::numeric < cost then perform _err('Pas assez de pépins.'); end if;
  j := jsonb_set(j || jsonb_build_object('seeds', (j ->> 'seeds')::numeric - cost), array['upgrades', p_id], 'true');
  update profiles set jardin = j where id = u;
  return _jardin_view(j);
end $$;
create or replace function jardin_exchange(p_pomels int) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); j jsonb; v_left bigint;
begin
  perform _need('verger');
  if p_pomels is null or p_pomels < 1 then perform _err('Montant invalide.'); end if;
  select jardin into j from profiles where id = u for update;
  if (j ->> 'seeds')::numeric < p_pomels::numeric * 100 then perform _err('Pas assez de pépins.'); end if;
  -- 3 000 Pomels échangés par jour au plus (bien au-dessus d'une journée de cueillette, mais pas d'un script)
  v_left := 3000 - coalesce((select (earn_day ->> 'm_verger')::bigint from profiles where id = u and earn_day ->> 'day' = _day()::text), 0);
  if p_pomels > v_left then
    perform _err(case when v_left > 0 then 'Échange limité à 3 000 Pomels par jour : il te reste ' || _nf(v_left) || ' Pomels à échanger aujourd’hui.' else 'Tu as déjà échangé 3 000 Pomels aujourd’hui. Reviens demain !' end);
  end if;
  perform _house_cap(u, 'm_verger', p_pomels, 3000);
  j := j || jsonb_build_object('seeds', (j ->> 'seeds')::numeric - p_pomels * 100);
  update profiles set jardin = j where id = u;
  perform _credit(u, p_pomels, 'jardin', 'Verger — ' || _nf(p_pomels * 100) || ' pépins échangés');
  return _jardin_view(j);
end $$;
-- Étapes du grand arbre : nombre d’arbres plantés dans la semaine et gain pour chaque planteur
create or replace function _orchard_steps() returns jsonb language sql immutable as $$ select '[{"n":10,"gain":150},{"n":25,"gain":250},{"n":50,"gain":400},{"n":80,"gain":600}]'::jsonb $$;
create or replace function orchard_get() returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('week', _week(), 'steps', _orchard_steps(), 'paid', (select coalesce(jsonb_agg(step), '[]') from orchard_steps where week = _week() and user_id = auth.uid()), 'trees', coalesce(jsonb_agg(to_jsonb(t) || jsonb_build_object('author', p.pseudo) order by t.at), '[]'))
  from orchard_trees t join profiles p on p.id = t.user_id where t.week = _week() and auth.uid() is not null
$$;
create or replace function orchard_plant(p_x real, p_y real) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); j jsonb;
begin
  perform _need('verger');
  select jardin into j from profiles where id = u for update;
  if (j ->> 'seeds')::numeric < 10000 then perform _err('Il faut 10 000 pépins pour planter un arbre.'); end if;
  -- 50 arbres par jour au plus : un script de clics ne rafle pas le classement du verger
  if (select count(*) from orchard_trees where user_id = u and at > now() - interval '1 day') >= 50 then perform _err('50 arbres par jour au plus : reviens demain.'); end if;
  update profiles set jardin = j || jsonb_build_object('seeds', (j ->> 'seeds')::numeric - 10000) where id = u;
  insert into orchard_trees (user_id, x, y, seed, week) values (u, greatest(0, least(1, coalesce(p_x, random()))), greatest(0, least(1, coalesce(p_y, random()))), floor(random() * 1000000)::int, _week());
  perform _orchard_pay();
  perform _feed('jardin', u, 'a planté un arbre dans le verger.');
  return orchard_get();
end $$;

-- ── PokePom (stockage + gains plafonnés) ────────────────────────
create or replace function pokepom_reward(p_amount int, p_label text default 'récompense') returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); give bigint; b bigint;
begin
  perform _need('pokepom');
  give := _earn_today(u, 'pokepom', greatest(0, least(coalesce(p_amount, 0), 5000)));
  if give > 0 then b := _credit(u, give, 'pokepom', 'PokePom — ' || left(coalesce(p_label, 'récompense'), 60)); else select balance into b from profiles where id = u; end if;
  return jsonb_build_object('reward', give, 'balance', b);
end $$;
create or replace function pokepom_spend(p_amount int, p_label text default 'achat') returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); b bigint;
begin
  perform _need('pokepom');
  if p_amount is null or p_amount < 1 then perform _err('Montant invalide.'); end if;
  perform _rl(u, 'pp_spend', 600, interval '1 hour', 'Doucement : trop d’achats PokePom d’un coup.');
  b := _credit(u, -p_amount, 'pokepom', 'PokePom — ' || left(coalesce(p_label, 'achat'), 60));
  return jsonb_build_object('balance', b);
end $$;
create or replace function kv_tree(p_path text) returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb; out jsonb; r record; found boolean := false; parts text[]; i int;
begin
  perform _uid();
  p_path := regexp_replace(coalesce(p_path, ''), '/+$', '');
  select value into v from kv where key = p_path;
  if v is not null then
    found := true;
    if jsonb_typeof(v) <> 'object' or not exists (select 1 from kv where starts_with(key, p_path || '/')) then return v; end if;
  end if;
  out := case when v is not null and jsonb_typeof(v) = 'object' then v else '{}' end;
  for r in select key, value from kv where starts_with(key, p_path || '/') order by key loop
    found := true;
    parts := string_to_array(substr(r.key, length(p_path) + 2), '/');
    for i in 1 .. coalesce(array_length(parts, 1), 0) - 1 loop
      if jsonb_typeof(out #> parts[1:i]) is distinct from 'object' then out := jsonb_set(out, parts[1:i], '{}', true); end if;
    end loop;
    out := jsonb_set(out, parts, r.value, true);
  end loop;
  return case when found then out else null end;
exception when others then
  return out;
end $$;
create or replace function kv_set(p_key text, p_value jsonb default null, p_merge boolean default false) returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); k text := regexp_replace(coalesce(p_key, ''), '/+$', ''); cur jsonb;
begin
  perform _need('pokepom');
  -- Clés simples seulement (lettres, chiffres, _ et -, séparés par /) : pas de jokers ni de caractères spéciaux
  if k !~ '^[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*$' then perform _err('Écriture interdite.'); end if;
  -- Sa propre sauvegarde, ou une entrée (jamais la racine entière) des données partagées : ligue, PvP, combats
  if not (k = 'pommon/' || u or starts_with(k, 'pommon/' || u || '/') or k ~ '^(pommon_league|pokepom_pvp|pokepom_battles)[a-z_]*/') then perform _err('Écriture interdite.'); end if;
  if length(coalesce(p_value::text, '')) > 400000 then perform _err('Donnée trop lourde.'); end if;
  -- Données partagées (ligue, PvP, combats) : 200 Ko par entrée, 120 écritures par minute, 300 entrées créées
  -- par joueur, et les combats de plus de 7 jours sont effacés. Sinon un script remplirait la base et ferait tomber le site.
  if not starts_with(k, 'pommon/') then
    if length(coalesce(p_value::text, '')) > 200000 then perform _err('Donnée trop lourde.'); end if;
    perform _rl(u, 'kv', 120, interval '1 minute', 'PokePom enregistre trop vite : réessaie dans une minute.');
    if p_value is not null and jsonb_typeof(p_value) <> 'null' and not exists (select 1 from kv where key = k)
       and (select count(*) from kv where by_user = u) >= 300 then
      perform _err('Trop de données PokePom partagées. Parles-en à un admin.');
    end if;
    if starts_with(k, 'pokepom_battles/') and random() < 0.05 then
      delete from kv where starts_with(key, 'pokepom_battles/') and updated_at < now() - interval '7 days';
    end if;
  end if;
  if p_value is null or jsonb_typeof(p_value) = 'null' then delete from kv where key = k or starts_with(key, k || '/'); return true; end if;
  if p_merge and jsonb_typeof(p_value) = 'object' then
    cur := kv_tree(k);
    delete from kv where starts_with(key, k || '/');
    p_value := (case when jsonb_typeof(cur) = 'object' then cur else '{}' end) || p_value;
  else
    delete from kv where starts_with(key, k || '/');
  end if;
  -- by_user : qui a créé l'entrée (sert au quota ci-dessus)
  insert into kv (key, value, updated_at, by_user) values (k, p_value, now(), u) on conflict (key) do update set value = excluded.value, updated_at = now();
  return true;
end $$;


-- ── PokePom : échanges ───────────────────────────────────────────
-- La sauvegarde de chaque joueur vit dans kv('pommon/<id>'). Le serveur retire l'instance
-- de la sauvegarde de celui qui la donne ; celui qui la reçoit l'ajoute de son côté.
create or replace function _pp_take(u uuid, p_uid text) returns jsonb language plpgsql security definer set search_path = public as $$
declare blob jsonb; inst jsonb; coll jsonb;
begin
  select value into blob from kv where key = 'pommon/' || u for update;
  if blob is null then perform _err('Sauvegarde PokePom introuvable.'); end if;
  coll := coalesce(blob -> 'collection', '[]');
  select e into inst from jsonb_array_elements(coll) e where e ->> 'uid' = p_uid limit 1;
  if inst is null then perform _err('Ce PokePom n’est plus dans ta collection.'); end if;
  if jsonb_array_length(coll) < 2 then perform _err('Garde au moins un PokePom.'); end if;
  if coalesce(blob -> 'team', '[]') ? p_uid then perform _err('Retire-le d’abord de ton équipe.'); end if;
  if (inst ->> 'pokepomId') = 'pomelor' then perform _err('Pomélor ne s’échange pas.'); end if;
  blob := jsonb_set(blob, '{collection}', (select coalesce(jsonb_agg(e), '[]') from jsonb_array_elements(coll) e where e ->> 'uid' <> p_uid));
  update kv set value = blob, updated_at = now() where key = 'pommon/' || u;
  return inst - 'inPension';
end $$;
create or replace function pokepom_trade_offer(p_to uuid, p_uid text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); inst jsonb; t pokepom_trades;
begin
  perform _need('pokepom');
  if p_to is null or p_to = u or not exists (select 1 from profiles where id = p_to) then perform _err('Destinataire invalide.'); end if;
  if (select count(*) from pokepom_trades where from_id = u and status = 'open') >= 5 then perform _err('Cinq échanges en attente au maximum.'); end if;
  inst := _pp_take(u, p_uid);
  insert into pokepom_trades (from_id, to_id, give) values (u, p_to, inst) returning * into t;
  perform _notify(p_to, 'pokepom', (select pseudo from profiles where id = u) || ' te propose un échange de PokePom.', '#/pokepom');
  return jsonb_build_object('id', t.id);
end $$;
create or replace function pokepom_trade_answer(p_id bigint, p_uid text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); t pokepom_trades; inst jsonb;
begin
  perform _need('pokepom');
  select * into t from pokepom_trades where id = p_id and to_id = u and status = 'open' for update;
  if not found then perform _err('Échange introuvable ou déjà traité.'); end if;
  if p_uid is null then
    update pokepom_trades set status = 'declined', done_at = now() where id = p_id;
    perform _notify(t.from_id, 'pokepom', (select pseudo from profiles where id = u) || ' a refusé ton échange.', '#/pokepom');
    return jsonb_build_object('status', 'declined');
  end if;
  inst := _pp_take(u, p_uid);
  update pokepom_trades set status = 'done', back = inst, done_at = now() where id = p_id;
  perform _notify(t.from_id, 'pokepom', (select pseudo from profiles where id = u) || ' a accepté ton échange de PokePom.', '#/pokepom');
  return jsonb_build_object('status', 'done', 'received', t.give);
end $$;
create or replace function pokepom_trade_cancel(p_id bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  update pokepom_trades set status = 'cancelled', done_at = now() where id = p_id and from_id = u and status = 'open';
  if not found then perform _err('Échange introuvable ou déjà traité.'); end if;
  return jsonb_build_object('status', 'cancelled');
end $$;
-- Ce qui revient à celui qui a proposé : le PokePom reçu en échange, ou le sien si c'est annulé ou refusé
create or replace function pokepom_trade_claim() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); out jsonb := '[]'; r record;
begin
  for r in select * from pokepom_trades where from_id = u and status <> 'open' and not claimed_from for update loop
    out := out || jsonb_build_array(jsonb_build_object('id', r.id, 'status', r.status, 'instance', case when r.status = 'done' then r.back else r.give end, 'with', _pubid(r.to_id)));
    update pokepom_trades set claimed_from = true where id = r.id;
  end loop;
  return out;
end $$;
create or replace function pokepom_trades() returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object(
    'incoming', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'from', _pubid(t.from_id), 'give', t.give, 'at', t.created_at) order by t.id desc) from pokepom_trades t where t.to_id = _uid() and t.status = 'open'), '[]'),
    'outgoing', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'to', _pubid(t.to_id), 'give', t.give, 'at', t.created_at) order by t.id desc) from pokepom_trades t where t.from_id = _uid() and t.status = 'open'), '[]'))
$$;


-- ── PokePom : raid de la semaine ─────────────────────────────────
create or replace function _raid_row() returns pokepom_raids language plpgsql security definer set search_path = public as $$
declare wk text := _week(); r pokepom_raids;
begin
  select * into r from pokepom_raids where week = wk;
  if not found then
    insert into pokepom_raids (week, boss, max_hp, hp) values (wk, (array['nihilium','astraflore','hivernel','rouilleron'])[1 + floor(_hash01('raid|' || wk) * 4)::int], 40000, 40000)
    on conflict (week) do nothing;
    select * into r from pokepom_raids where week = wk;
  end if;
  return r;
end $$;
create or replace function pokepom_raid() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); r pokepom_raids;
begin
  perform _need('pokepom');
  r := _raid_row();
  return jsonb_build_object('week', r.week, 'boss', r.boss, 'max_hp', r.max_hp, 'hp', r.hp, 'beaten', r.beaten_at is not null,
    'tries_today', coalesce((select tries from pokepom_raid_hits where week = r.week and user_id = u and day = _day()), 0), 'tries_max', 3,
    'my_dmg', coalesce((select sum(dmg) from pokepom_raid_hits where week = r.week and user_id = u), 0),
    'claimable', r.beaten_at is not null and exists (select 1 from pokepom_raid_hits where week = r.week and user_id = u and dmg > 0) and not exists (select 1 from pokepom_raid_hits where week = r.week and user_id = u and claimed),
    'players', (select count(distinct user_id) from pokepom_raid_hits where week = r.week),
    'top', coalesce((select jsonb_agg(x) from (select jsonb_build_object('player', _pubid(h.user_id), 'dmg', sum(h.dmg)) x from pokepom_raid_hits h where h.week = r.week group by h.user_id order by sum(h.dmg) desc limit 5) t), '[]'));
end $$;
create or replace function pokepom_raid_hit(p_dmg int) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); r pokepom_raids; d int := greatest(0, least(coalesce(p_dmg, 0), 1500)); n int;
begin
  perform _need('pokepom');
  r := _raid_row();
  select * into r from pokepom_raids where week = r.week for update;
  if r.beaten_at is not null then perform _err('Le boss est déjà tombé cette semaine.'); end if;
  select tries into n from pokepom_raid_hits where week = r.week and user_id = u and day = _day();
  if coalesce(n, 0) >= 3 then perform _err('Trois attaques par jour, pas plus.'); end if;
  insert into pokepom_raid_hits (week, user_id, day, tries, dmg) values (r.week, u, _day(), 1, d)
  on conflict (week, user_id, day) do update set tries = pokepom_raid_hits.tries + 1, dmg = pokepom_raid_hits.dmg + d;
  update pokepom_raids set hp = greatest(0, hp - d), beaten_at = case when hp - d <= 0 then now() else null end where week = r.week;
  if r.hp - d <= 0 then
    perform _feed('pokepom', u, 'a porté le coup final au raid de la semaine.');
    perform _notify(h.user_id, 'pokepom', 'Le boss du raid est tombé : ta récompense t’attend.', '#/pokepom') from (select distinct user_id from pokepom_raid_hits where week = r.week) h;
  end if;
  return pokepom_raid();
end $$;
create or replace function pokepom_raid_claim() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); r pokepom_raids; b bigint;
begin
  perform _need('pokepom');
  -- Verrou sur le joueur : deux clics simultanés ne doivent pas payer deux fois
  perform 1 from profiles where id = u for update;
  r := _raid_row();
  if r.beaten_at is null or not exists (select 1 from pokepom_raid_hits where week = r.week and user_id = u and dmg > 0) then perform _err('Rien à récupérer.'); end if;
  if exists (select 1 from pokepom_raid_hits where week = r.week and user_id = u and claimed) then perform _err('Déjà récupéré.'); end if;
  update pokepom_raid_hits set claimed = true where week = r.week and user_id = u;
  b := _credit(u, 1500, 'pokepom', 'PokePom — raid de la semaine');
  return jsonb_build_object('reward', 1500, 'boss', r.boss, 'balance', b);
end $$;
-- Les trois défis PokePom du jour valident aussi le palier du Battle Pass (s'il est ouvert)
create or replace function pokepom_challenges_done() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); t jsonb;
begin
  perform _need('pokepom');
  begin perform _need('battlepass'); exception when others then return null; end;
  t := _bp_today(u);
  return _bp_check(u, t ->> 'game', 2147483647);
end $$;

-- ── Carrière ────────────────────────────────────────────────────
create or replace function _run_view(r carriere_runs) returns jsonb language sql stable as $$
  select to_jsonb(r) || jsonb_build_object('author', _pubid(r.user_id))
$$;
create or replace function carriere_today() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); mine carriere_runs;
begin
  select * into mine from carriere_runs where user_id = u and day = _day() and ranked;
  return jsonb_build_object('day', _day()::text, 'seed', 'carriere|' || _day()::text, 'played', mine.id is not null,
    'mine', case when mine.id is null then null else to_jsonb(mine) end,
    'count', (select count(*) from carriere_runs where day = _day() and ranked),
    'registry', (select carriere_reg from profiles where id = u),
    'top', (select coalesce(jsonb_agg(_run_view(r) order by r.score desc), '[]') from (select * from carriere_runs where day = _day() and ranked order by score desc limit 10) r),
    -- Mode libre (déc. 2026) : meilleur score de chacun cette semaine, et le tien
    'free_cap', 1000,
    'free_best', (select max(score) from carriere_runs where user_id = u and not ranked and day >= date_trunc('week', _day())::date),
    'free_top', (select coalesce(jsonb_agg(_run_view(r) order by r.score desc), '[]') from (
      select distinct on (user_id) * from carriere_runs where not ranked and day >= date_trunc('week', _day())::date order by user_id, score desc) r
      where r.score > 0 limit 10));
end $$;
create or replace function carriere_submit(p_ranked boolean, p_choices jsonb, p_result jsonb, p_flags jsonb default '[]', p_token uuid default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); bad text; reg jsonb; fin text := left(coalesce(p_result ->> 'fin', 'carriere'), 30); r carriere_runs; give bigint := 0; rk int; cnt int; b bigint; f jsonb; ref jsonb; mine jsonb; free_ok boolean := false; capped boolean := false;
begin
  perform _need('carriere');
  -- Parties libres (non classées) : 40 par jour au plus, pour ne pas remplir la base
  if not coalesce(p_ranked, false) and (select count(*) from carriere_runs where user_id = u and day = _day() and not ranked) >= 40 then
    perform _err('40 parties libres par jour au plus : reviens demain.');
  end if;
  select carriere_reg into reg from profiles where id = u for update;
  reg := jsonb_set(reg, '{parties}', to_jsonb(coalesce((reg ->> 'parties')::int, 0) + 1));
  -- Fins et badges : listes bornées (60 et 400) et textes courts, sinon un script gonflerait le profil sans fin
  if not reg -> 'fins' @> to_jsonb(fin) and coalesce(jsonb_array_length(reg -> 'fins'), 0) < 60 then reg := jsonb_set(reg, '{fins}', (reg -> 'fins') || to_jsonb(fin)); end if;
  if fin = 'direction' and not reg -> 'debloques' @> '"direction"' then reg := jsonb_set(reg, '{debloques}', (reg -> 'debloques') || '"direction"'); end if;
  for f in select * from jsonb_array_elements(case when jsonb_typeof(p_flags) = 'array' then p_flags else '[]' end) limit 40 loop
    exit when coalesce(jsonb_array_length(reg -> 'badges'), 0) >= 400;
    if jsonb_typeof(f) = 'string' and not reg -> 'badges' @> to_jsonb(left(f #>> '{}', 40)) then reg := jsonb_set(reg, '{badges}', (reg -> 'badges') || to_jsonb(left(f #>> '{}', 40))); end if;
  end loop;
  update profiles set carriere_reg = reg where id = u;
  if p_ranked and exists (select 1 from carriere_runs where user_id = u and day = _day() and ranked) then perform _err('Tu as déjà joué la carrière du jour.'); end if;
  if coalesce(p_ranked, false) then
    bad := _session_check(u, 'carriere', p_token, coalesce((p_result ->> 'score')::int, 0), 30);
    if bad is not null then return jsonb_build_object('error', bad); end if;
    -- le score ne peut pas dépasser ce que permettent les décisions prises
    if coalesce((p_result ->> 'score')::int, 0) > 200 + 150 * jsonb_array_length(coalesce(p_choices, '[]')) then
      insert into cheat_flags (user_id, game, score, reason) values (u, 'carriere', (p_result ->> 'score')::int, 'fiche incohérente');
      return jsonb_build_object('error', 'Fiche de carrière incohérente : elle n’a pas été classée.');
    end if;
    -- Dossier du jour : tout le monde part avec les mêmes 4 choix.
    select coalesce(jsonb_agg(x order by x ->> 'ev'), '[]') into mine from jsonb_array_elements(coalesce(p_choices, '[]')) x where x ->> 'ev' like 'creation:%';
    -- (la référence du jour est gardée dans meta : la première carrière classée envoyée la fixe)
    select value into ref from meta where key = 'carriere_dossier' for update;
    if ref is null or ref ->> 'day' is distinct from _day()::text then
      insert into meta (key, value) values ('carriere_dossier', jsonb_build_object('day', _day()::text, 'choices', mine))
        on conflict (key) do update set value = excluded.value;
      ref := jsonb_build_object('choices', mine);
    end if;
    ref := ref -> 'choices';
    if jsonb_array_length(mine) = 0 or mine <> ref then
      insert into cheat_flags (user_id, game, score, reason) values (u, 'carriere', (p_result ->> 'score')::int, 'dossier du jour différent');
      return jsonb_build_object('error', 'Ton dossier d’embauche ne correspond pas à celui du jour : recharge la page.');
    end if;
  elsif p_token is not null then
    -- Mode libre : la partie doit être réelle (jeton, 30 s au moins) et cohérente pour rapporter des Pomels
    bad := _session_check(u, 'carriere', p_token, coalesce((p_result ->> 'score')::int, 0), 30);
    free_ok := bad is null and coalesce((p_result ->> 'score')::int, 0) <= 200 + 150 * jsonb_array_length(coalesce(p_choices, '[]'));
  end if;
  insert into carriere_runs (user_id, day, ranked, choices, score, fin, fin_label, note, years, service, salary, poste)
  values (u, _day(), coalesce(p_ranked, false), coalesce((select jsonb_agg(x) from (select x from jsonb_array_elements(coalesce(p_choices, '[]')) x limit 40) y), '[]'),
    greatest(0, least(coalesce((p_result ->> 'score')::int, 0), 5000)), fin, left(coalesce(p_result ->> 'fin_label', ''), 40),
    greatest(0, least(coalesce((p_result ->> 'note')::int, 0), 100)), greatest(0, least(coalesce((p_result ->> 'years')::int, 0), 40)),
    left(coalesce(p_result ->> 'service', ''), 30), greatest(0, least(coalesce((p_result ->> 'salary')::int, 0), 500)), left(coalesce(p_result ->> 'poste', ''), 60))
  returning * into r;
  if r.ranked then
    give := _earn_today(u, 'carriere', r.score * 2);
    if give > 0 then perform _credit(u, give, 'carriere', 'Carrière du jour — ' || coalesce(nullif(r.fin_label, ''), 'fiche de sortie')); end if;
    update carriere_runs set reward = give where id = r.id returning * into r;
    perform _feed('carriere', u, 'a fini sa carrière du jour : ' || coalesce(nullif(r.fin_label, ''), '—') || ' (' || r.score || ' pts).');
    select count(*) + 1 into rk from carriere_runs where day = _day() and ranked and score > r.score;
  elsif free_ok then
    -- 1 Pomel pour 4 points, 1 000 par jour au plus en mode libre
    -- dans le plafond Carrière de 5 000 par jour (partagé avec la classée), dont 1 000 au plus en libre
    give := _earn_today(u, 'carriere', least(r.score / 4, greatest(0, 1000 - coalesce(((select earn_day from profiles where id = u) ->> 'm_carr_libre')::bigint, 0))));
    perform _house_cap(u, 'm_carr_libre', give, 1000);
    capped := give < r.score / 4;
    if give > 0 then perform _credit(u, give, 'carriere', 'Carrière libre — ' || coalesce(nullif(r.fin_label, ''), 'fiche de sortie')); end if;
    update carriere_runs set reward = give where id = r.id returning * into r;
  end if;
  select count(*) into cnt from carriere_runs where day = _day() and ranked;
  select balance into b from profiles where id = u;
  return jsonb_build_object('run', to_jsonb(r), 'rank', rk, 'count', cnt, 'balance', b, 'registry', reg, 'capped', capped,
    'free_rank', case when not r.ranked then (select count(*) + 1 from (select user_id, max(score) m from carriere_runs where not ranked and day >= date_trunc('week', _day())::date and user_id <> u group by user_id) x
      where x.m > (select max(score) from carriere_runs where user_id = u and not ranked and day >= date_trunc('week', _day())::date)) end);
end $$;
create or replace function carriere_stats(p_day date default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare d date := coalesce(p_day, _day()); ev jsonb := '{}'; r record;
begin
  perform _uid();
  for r in select c ->> 'ev' e, c ->> 'i' i, count(*) n from carriere_runs, jsonb_array_elements(choices) c where day = d and ranked group by 1, 2 loop
    ev := jsonb_set(ev, array[r.e], coalesce(ev -> r.e, '{}') || jsonb_build_object(r.i, r.n));
  end loop;
  return jsonb_build_object('count', (select count(*) from carriere_runs where day = d and ranked), 'events', ev,
    'fins', (select coalesce(jsonb_object_agg(fin, n), '{}') from (select fin, count(*) n from carriere_runs where day = d and ranked group by fin) x),
    'exits', (select coalesce(jsonb_agg(jsonb_build_object('pseudo', p.pseudo, 'fin', c.fin, 'fin_label', c.fin_label, 'years', c.years, 'score', c.score) order by c.score desc), '[]')
              from carriere_runs c join profiles p on p.id = c.user_id where c.day = d and c.ranked));
end $$;
create or replace function carriere_lb(p_period text default 'week') returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(_pubid(x.user_id) || jsonb_build_object('total', x.total, 'best', x.best, 'runs', x.runs) order by x.total desc), '[]')
  from (select user_id, sum(score) total, max(score) best, count(*) runs from carriere_runs
        where ranked and (p_period = 'all' or _week(day) = _week()) and auth.uid() is not null
          and user_id not in (select id from profiles where banned) group by user_id order by sum(score) desc limit 30) x
$$;

-- ── Conquête ────────────────────────────────────────────────────
create or replace function _assign_team(u uuid) returns text language plpgsql as $$
declare t text;
begin
  select team into t from profiles where id = u;
  if t is not null then return t; end if;
  select tm.id into t from teams tm left join profiles p on p.team = tm.id group by tm.id order by count(p.id), random() limit 1;
  update profiles set team = t where id = u;
  perform _feed('conquete', u, 'a rejoint ' || (select name from teams where id = t) || '.');
  return t;
end $$;
create or replace function conquete_state() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); c conquete_state; p profiles;
begin
  perform _tick();
  perform _assign_team(u);
  update profiles set conquete = conquete || jsonb_build_object('day', _day()::text, 'used', 0) where id = u and coalesce(conquete ->> 'day', '') <> _day()::text;
  select * into c from conquete_state where id = 1;
  select * into p from profiles where id = u;
  return jsonb_build_object('stations', c.stations, 'points', c.points,
    'held', (select jsonb_object_agg(t.id, (select count(*) from jsonb_each(c.stations) e where e.value ->> 'team' = t.id)) from teams t),
    'members', (select jsonb_object_agg(t.id, (select count(*) from profiles x where x.team = t.id)) from teams t),
    -- Ce qui a changé de mains depuis le matin du dernier jour joué
    'since', jsonb_build_object('day', c.snap_prev ->> 'day', 'changes', (select coalesce(jsonb_agg(jsonb_build_object('id', e.key, 'from', c.snap_prev -> 'stations' -> e.key ->> 'team', 'to', e.value ->> 'team') order by e.key), '[]')
      from jsonb_each(c.stations) e where c.snap_prev is not null and e.value ->> 'team' is distinct from c.snap_prev -> 'stations' -> e.key ->> 'team')),
    'incident', c.incident, 'log', (select coalesce(jsonb_agg(x), '[]') from (select x from jsonb_array_elements(c.log) x limit 25) y),
    'my_team', p.team, 'actions_left', 3 - coalesce((p.conquete ->> 'used')::int, 0), 'my_captures', coalesce((p.conquete ->> 'captures')::int, 0),
    'top', (select coalesce(jsonb_agg(_pub(x) || jsonb_build_object('captures', (x.conquete ->> 'captures')::int) order by (x.conquete ->> 'captures')::int desc), '[]')
            from (select * from profiles where coalesce((conquete ->> 'captures')::int, 0) > 0 order by (conquete ->> 'captures')::int desc limit 8) x));
end $$;
create or replace function conquete_action(p_station text, p_kind text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); c conquete_state; p profiles; s jsonb; st stations; inc jsonb; on_inc boolean; cost int; used int; adj boolean; prev text; tname text; out jsonb; stren int;
begin
  perform _need('conquete');
  perform _tick();
  perform _assign_team(u);
  update profiles set conquete = conquete || jsonb_build_object('day', _day()::text, 'used', 0) where id = u and coalesce(conquete ->> 'day', '') <> _day()::text;
  select * into c from conquete_state where id = 1 for update;
  select * into p from profiles where id = u for update;
  select * into st from stations where id = p_station;
  if st.id is null then perform _err('Gare inconnue.'); end if;
  s := c.stations -> p_station; inc := c.incident; used := coalesce((p.conquete ->> 'used')::int, 0);
  if inc ->> 'frozen' = p_station then perform _err('Colis suspect : gare gelée aujourd’hui.'); end if;
  on_inc := (inc ->> 'line') is not null and (inc ->> 'line') = any(st.lines);
  select name into tname from teams where id = p.team;
  if p_kind = 'renforcer' then
    if s ->> 'team' is distinct from p.team then perform _err('Tu ne peux renforcer que les gares de ton équipe.'); end if;
    if inc ->> 'kind' = 'travaux' and on_inc then perform _err('Travaux : pas de renfort sur cette ligne aujourd’hui.'); end if;
    if (s ->> 'strength')::int >= 5 then perform _err('Gare déjà au maximum.'); end if;
    if used >= 3 then perform _err('Plus d’actions aujourd’hui.'); end if;
    stren := (s ->> 'strength')::int + 1;
    update conquete_state set stations = jsonb_set(stations, array[p_station, 'strength'], to_jsonb(stren)),
      log = jsonb_build_array(jsonb_build_object('at', now(), 'team', p.team, 'user', p.pseudo, 'text', 'renforce ' || st.name || ' (' || stren || '/5)')) || log where id = 1;
    update profiles set conquete = conquete || jsonb_build_object('used', used + 1, 'reinforce', coalesce((conquete ->> 'reinforce')::int, 0) + 1) where id = u;
    return conquete_state();
  end if;
  if p_kind <> 'racheter' then perform _err('Action inconnue.'); end if;
  if s ->> 'team' = p.team then perform _err('Cette gare est déjà à ton équipe.'); end if;
  select exists (select 1 from edges e where (e.a = p_station and c.stations -> e.b ->> 'team' = p.team) or (e.b = p_station and c.stations -> e.a ->> 'team' = p.team)) into adj;
  if not adj then perform _err('Il faut tenir une gare voisine sur la ligne.'); end if;
  cost := case when inc ->> 'kind' = 'greve' and on_inc then 2 else 1 end;
  if used + cost > 3 then perform _err(case when cost > 1 then 'Grève : il te faut 2 actions pour cette gare.' else 'Plus d’actions aujourd’hui.' end); end if;
  update profiles set conquete = conquete || jsonb_build_object('used', used + cost) where id = u;
  if inc ->> 'kind' = 'signal' and on_inc and random() < 0.5 then
    update conquete_state set log = jsonb_build_array(jsonb_build_object('at', now(), 'team', p.team, 'user', p.pseudo, 'text', 'tente ' || st.name || '… panne de signalisation, échec')) || log where id = 1;
    return conquete_state() || '{"failed":true}';
  end if;
  stren := (s ->> 'strength')::int - 1;
  if stren <= 0 then
    prev := s ->> 'team';
    update conquete_state set stations = jsonb_set(stations, array[p_station], jsonb_build_object('team', p.team, 'strength', 1)),
      log = jsonb_build_array(jsonb_build_object('at', now(), 'team', p.team, 'user', p.pseudo, 'text', 'rachète ' || st.name)) || log where id = 1;
    update profiles set conquete = conquete || jsonb_build_object('captures', coalesce((conquete ->> 'captures')::int, 0) + 1) where id = u;
    if st.hub or st.terminus then perform _feed('conquete', u, 'a pris ' || st.name || ' pour ' || tname || '.'); end if;
    return conquete_state() || '{"captured":true}';
  end if;
  update conquete_state set stations = jsonb_set(stations, array[p_station, 'strength'], to_jsonb(stren)),
    log = jsonb_build_array(jsonb_build_object('at', now(), 'team', p.team, 'user', p.pseudo, 'text', 'fragilise ' || st.name || ' (' || stren || ')')) || log where id = 1;
  return conquete_state();
end $$;

-- ── Wrapped & liaison saison 3 ──────────────────────────────────
create or replace function wrapped(p_season text default 's4') returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); p profiles; fav text; rk int; n int;
begin
  select * into p from profiles where id = u;
  if p_season = 's3' then
    if p.s3 is null then perform _err('Relie d’abord ton compte de la saison 3.'); end if;
    return jsonb_build_object('season', 's3', 'pseudo', p.s3 ->> 'pseudo') || coalesce(p.s3 -> 'wrapped', '{}');
  end if;
  select type into fav from tx where user_id = u and amount > 0 group by type order by sum(amount) desc limit 1;
  select count(*) + 1 into rk from profiles where total_earned > p.total_earned;
  select count(*) into n from profiles;
  return jsonb_build_object('season', 's4', 'pseudo', p.pseudo, 'earned', p.total_earned, 'spent', p.total_spent, 'balance', p.balance, 'rank', rk, 'players', n,
    'spins', coalesce((p.stats ->> 'spins')::int, 0), 'games', coalesce((p.stats ->> 'games')::int, 0),
    'best', (select coalesce(jsonb_object_agg(key, value -> 'best'), '{}') from jsonb_each(p.scores)), 'fav_source', fav,
    'bp', (p.bp ->> 'palier')::int, 'streak', _streak_days(p),
    'titles', (select count(*) from jsonb_array_elements_text(p.owned) x where x like 'c\_%' or exists (select 1 from catalog c where c.id = x and c.type = 'title')),
    'captures', coalesce((p.conquete ->> 'captures')::int, 0), 'team', p.team,
    'carriere', (select count(*) from carriere_runs where user_id = u and ranked),
    'top_fin', (select fin_label from carriere_runs where user_id = u group by fin_label order by count(*) desc limit 1));
end $$;

-- Applique un compte S3 archivé à un joueur S4 (titres, avatar, 5 000 Pomels)
create or replace function _s3_apply(u uuid, a s3_archive) returns void language plpgsql security definer set search_path = public as $$
declare v_rank int := coalesce((a.wrapped ->> 'rank')::int, 0); v_titles jsonb;
begin
  update s3_archive set linked_to = u where pseudo_lower = a.pseudo_lower;
  v_titles := '["v_s3","v_badge"]'::jsonb
    || case when v_rank between 1 and 10 then '["v_s3_top10"]'::jsonb else '[]'::jsonb end
    || case when v_rank between 1 and 3 then '["v_s3_podium"]'::jsonb else '[]'::jsonb end
    || case when v_rank = 1 then '["v_s3_champion"]'::jsonb else '[]'::jsonb end;
  update profiles set s3 = jsonb_build_object('pseudo', a.pseudo, 'wrapped', a.wrapped, 'linked_at', now()),
    owned = owned || (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(v_titles) x where not owned @> jsonb_build_array(x)),
    -- L'avatar S3 remplace seulement un avatar encore vide
    avatar = case when jsonb_typeof(a.wrapped -> 'avatar') = 'object' and coalesce(jsonb_array_length(avatar -> 'shapes'), 0) = 0 then a.wrapped -> 'avatar' else avatar end
    where id = u;
  delete from s3_link_attempts where user_id = u;
  perform _credit(u, 5000, 'veteran', 'Retour d’un vétéran de la saison 3');
  perform _feed('veteran', u, case when v_rank between 1 and 3 then 'a relié son compte S3. Un membre du podium All Star est de retour.' else 'a relié son compte de la saison 3. Un vétéran est de retour.' end);
end $$;
create or replace function s3_link(p_pseudo text, p_password text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare u uuid := _uid(); a s3_archive; v_target text := left(lower(trim(coalesce(p_pseudo, ''))), 100);
begin
  -- Verrou sur le joueur : deux demandes simultanées ne doivent pas relier (et payer) deux fois
  perform 1 from profiles where id = u for update;
  if (select s3 from profiles where id = u) is not null then perform _err('Ton compte S3 est déjà relié.'); end if;
  -- 5 essais par heure : les anciens mots de passe sont parfois très courts
  if (select count(*) from s3_link_attempts where user_id = u and at > now() - interval '1 hour') >= 5 then
    perform _err('Trop d’essais. Réessaie dans une heure.');
  end if;
  -- … et 10 essais par heure sur un même compte S3, tous joueurs confondus (contre les comptes multiples)
  if (select count(*) from s3_link_attempts where target = v_target and at > now() - interval '1 hour') >= 10 then
    perform _err('Trop d’essais sur ce compte S3. Réessaie dans une heure, ou demande à un admin.');
  end if;
  select * into a from s3_archive where pseudo_lower = v_target for update;
  if a.pseudo_lower is null or a.pw_hash <> crypt(coalesce(p_password, ''), a.pw_hash) then
    -- Pas d'exception ici : elle annulerait l'enregistrement de l'essai
    insert into s3_link_attempts (user_id, target) values (u, v_target);
    return jsonb_build_object('error', 'Compte S3 introuvable ou mot de passe incorrect.');
  end if;
  if a.linked_to is not null then perform _err('Ce compte S3 est déjà relié à un autre joueur.'); end if;
  perform _s3_apply(u, a);
  return _me_view(u);
end $$;
-- Admin : les pseudos S3 archivés (jamais les mots de passe), pour relier un joueur qui a oublié le sien
create or replace function admin_s3_list() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _admin();
  return coalesce((select jsonb_agg(jsonb_build_object('pseudo', a.pseudo, 'linked', a.linked_to is not null, 'linked_to', _pubid(a.linked_to)) order by a.linked_to is not null, lower(a.pseudo)) from s3_archive a), '[]');
end $$;
create or replace function admin_s3_link(p_user uuid, p_s3 text) returns jsonb language plpgsql security definer set search_path = public as $$
declare ad uuid := _admin(); a s3_archive; who text;
begin
  select pseudo into who from profiles where id = p_user for update;
  if who is null then perform _err('Joueur introuvable.'); end if;
  if (select s3 from profiles where id = p_user) is not null then perform _err('Son compte S3 est déjà relié.'); end if;
  select * into a from s3_archive where pseudo_lower = lower(trim(coalesce(p_s3, ''))) for update;
  if a.pseudo_lower is null then perform _err('Compte S3 introuvable.'); end if;
  if a.linked_to is not null then perform _err('Ce compte S3 est déjà relié à un autre joueur.'); end if;
  perform _s3_apply(p_user, a);
  insert into admin_log (admin_id, target_id, action, detail) values (ad, p_user, 'compte S3 relié', a.pseudo);
  perform _notify(p_user, 'admin', 'L’équipe a relié ton compte de la saison 3 (' || a.pseudo || ') : Wrapped, titres et 5 000 Pomels récupérés.', '#/profil');
  return jsonb_build_object('ok', true, 's3', a.pseudo);
end $$;
-- Admin : mot de passe provisoire (les comptes n'ont pas de vrai e-mail, donc pas de lien de récupération)
create or replace function admin_set_password(p_user uuid, p_password text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare ad uuid := _admin(); t profiles;
begin
  select * into t from profiles where id = p_user;
  if t.id is null then perform _err('Joueur introuvable.'); end if;
  if t.id = ad then perform _err('Pour toi-même, passe par ton profil.'); end if;
  if t.is_admin then perform _err('C’est un admin : retire-lui d’abord le rôle.'); end if;
  if length(coalesce(p_password, '')) not between 6 and 72 then perform _err('Mot de passe : 6 à 72 caractères.'); end if;
  -- bcrypt coût 10, comme les mots de passe créés par Supabase
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf', 10)), updated_at = now() where id = p_user;
  insert into admin_log (admin_id, target_id, action) values (ad, p_user, 'mot de passe provisoire');
  return jsonb_build_object('ok', true);
end $$;


-- ═══════════ Feuille de route (déblocage progressif) ═══════════
create or replace function _launch_at() returns timestamptz language sql stable as $$
  select coalesce((select (value #>> '{}')::timestamptz from meta where key = 'launch_at'), now())
$$;
create or replace function _collective() returns bigint language sql stable as $$
  select coalesce(sum(amount), 0)::bigint from tx
  where amount > 0 and at >= _launch_at()
    and not (type = any (coalesce((select array(select jsonb_array_elements_text(value)) from meta where key = 'collective_excluded'), '{}')))
$$;
create or replace function _feature_open(p_id text, p_coll bigint default null) returns boolean language plpgsql stable as $$
declare f features; forced jsonb;
begin
  select * into f from features where id = p_id;
  if f.id is null then return true; end if;
  forced := (select value -> p_id from meta where key = 'features_forced');
  if forced is not null and jsonb_typeof(forced) = 'boolean' then return forced::text::boolean; end if;
  if f.after is not null and not _feature_open(f.after, p_coll) then return false; end if;
  if now() >= _launch_at() + make_interval(days => f.day) then return true; end if;
  return coalesce(p_coll, _collective()) >= f.goal;
end $$;
-- Avant le jour J, on ne peut que tourner la roulette, valider sa série et préparer son profil (les admins testent tout)
create or replace function _live() returns void language plpgsql stable security definer set search_path = public as $$
begin
  if now() < _launch_at() and not coalesce((select is_admin from profiles where id = _uid()), false) then
    perform _err('Pomel ouvre le ' || to_char(_launch_at() at time zone 'Europe/Paris', 'DD/MM à HH24"h"MI') || '. Encore un peu de patience !');
  end if;
end $$;
create or replace function _need(p_id text) returns void language plpgsql stable as $$
begin
  if not _feature_open(p_id) then
    perform _err(coalesce((select name from features where id = p_id), 'Cette fonctionnalité') || ' n’est pas encore ouvert. Patience, ça arrive.');
  end if;
end $$;

create or replace function features_state() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); coll bigint := _collective(); launch timestamptz := _launch_at(); out jsonb := '[]'; f features; op boolean; forced jsonb; ann jsonb;
begin
  forced := coalesce((select value from meta where key = 'features_forced'), '{}');
  ann := coalesce((select value from meta where key = 'features_announced'), '[]');
  for f in select * from features order by ord loop
    op := _feature_open(f.id, coll);
    out := out || jsonb_build_object('id', f.id, 'open', op, 'opens_at', launch + make_interval(days => f.day), 'goal', f.goal,
      'forced', case when jsonb_typeof(forced -> f.id) = 'boolean' then forced -> f.id else null end);
    -- Première ouverture : on l'annonce dans le fil (une seule fois)
    if op and not ann ? f.id then
      ann := ann || to_jsonb(f.id);
      perform _feed('feature', null, f.name || ' : c’est ouvert !');
    end if;
  end loop;
  insert into meta (key, value) values ('features_announced', ann) on conflict (key) do update set value = excluded.value;
  return jsonb_build_object('launch_at', launch, 'now', now(), 'collective', coll, 'features', out,
    'is_admin', coalesce((select is_admin from profiles where id = u), false), 'games_closed', coalesce((select value from meta where key = 'games_closed'), '[]'::jsonb), 'eco', _eco());
end $$;

create or replace function admin_feature(p_id text, p_mode text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); forced jsonb;
begin
  if not coalesce((select is_admin from profiles where id = u), false) then perform _err('Réservé aux admins.'); end if;
  if not exists (select 1 from features where id = p_id) then perform _err('Fonctionnalité inconnue.'); end if;
  forced := coalesce((select value from meta where key = 'features_forced'), '{}');
  forced := case p_mode when 'open' then forced || jsonb_build_object(p_id, true) when 'closed' then forced || jsonb_build_object(p_id, false) else forced - p_id end;
  insert into meta (key, value) values ('features_forced', forced) on conflict (key) do update set value = excluded.value;
  insert into admin_log (admin_id, action, detail) values (u, 'nouveauté', p_id || ' : ' || coalesce(p_mode, 'auto'));
  return features_state();
end $$;

create or replace function admin_launch(p_at timestamptz) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  if not coalesce((select is_admin from profiles where id = u), false) then perform _err('Réservé aux admins.'); end if;
  insert into meta (key, value) values ('launch_at', to_jsonb(coalesce(p_at, now()))) on conflict (key) do update set value = excluded.value;
  insert into admin_log (admin_id, action, detail) values (u, 'date d’ouverture', coalesce(p_at, now())::text);
  return features_state();
end $$;

-- ── Événements d'équipe ──────────────────────────────────────────
create or replace function _events_tick() returns void language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Europe/Paris')::date; fri date; g text; e events; r record; i int; tot bigint;
begin
  -- Tournoi du vendredi : chaque semaine, sur un jeu qui tourne
  fri := d + ((5 - extract(isodow from d)::int + 7) % 7);
  g := (array['snake', 'tetris', 'g2048', 'flappy', 'rer'])[1 + (extract(week from fri)::int % 5)];
  if _game_closed(g) then g := (select x from unnest(array['snake', 'tetris', 'g2048', 'flappy', 'rer']) x where not _game_closed(x) limit 1); end if;
  insert into events (kind, title, game, starts_at, ends_at, prize, auto)
  values ('tournoi', 'Tournoi du vendredi', g, (fri::timestamp at time zone 'Europe/Paris'), ((fri + 1)::timestamp at time zone 'Europe/Paris') - interval '1 second', 3000, 'fri-' || fri)
  on conflict (auto) do nothing;
  -- Clôture des événements terminés
  for e in select * from events where not settled and ends_at < now() for update skip locked loop
    if e.kind = 'tournoi' then
      i := 0;
      -- Les comptes suspendus (tricheurs) ne sont pas récompensés
      for r in select s.user_id, s.best from event_scores s join profiles p on p.id = s.user_id where s.event_id = e.id and s.best > 0 and not p.banned order by s.best desc limit 3 loop
        i := i + 1;
        perform _credit(r.user_id, (e.prize * (array[1, 0.6, 0.35])[i])::int, 'event', e.title || ' — ' || i || case i when 1 then 'er' else 'e' end);
        perform _notify(r.user_id, 'event', e.title || ' : tu finis ' || i || case i when 1 then 'er' else 'e' end || ' !', '#/accueil');
        if i = 1 then perform _feed('event', r.user_id, 'remporte « ' || e.title || ' » avec ' || _nf(r.best) || '.'); end if;
      end loop;
    elsif e.kind = 'objectif' then
      select coalesce(sum(amount), 0) into tot from tx where amount > 0 and at between e.starts_at and e.ends_at and type not in (select jsonb_array_elements_text(coalesce((select value from meta where key = 'collective_excluded'), '[]')));
      if tot >= e.goal then
        for r in select distinct t.user_id from tx t join profiles p on p.id = t.user_id where t.amount > 0 and t.at between e.starts_at and e.ends_at and not p.banned loop
          perform _credit(r.user_id, e.prize, 'event', e.title || ' — objectif atteint');
        end loop;
        perform _feed('event', null, 'L’étage a atteint l’objectif « ' || e.title || ' » : ' || _nf(e.prize) || ' Pomels pour chaque participant !');
      end if;
    end if;
    update events set settled = true where id = e.id;
  end loop;
end $$;
create or replace function _event_view(e events) returns jsonb language sql stable as $$
  select jsonb_build_object('id', e.id, 'kind', e.kind, 'title', e.title, 'game', e.game, 'starts_at', e.starts_at, 'ends_at', e.ends_at, 'goal', e.goal, 'prize', e.prize, 'auto', e.auto is not null,
    'live', now() between e.starts_at and e.ends_at, 'ended', e.ends_at < now(),
    'top', case when e.kind = 'tournoi' then coalesce((select jsonb_agg(jsonb_build_object('player', _pubid(s.user_id), 'best', s.best) order by s.best desc) from (select * from event_scores where event_id = e.id order by best desc limit 5) s), '[]') end,
    'mine', case when e.kind = 'tournoi' then (select best from event_scores where event_id = e.id and user_id = auth.uid()) end,
    'progress', case when e.kind = 'objectif' then (select coalesce(sum(amount), 0) from tx where amount > 0 and at between e.starts_at and least(e.ends_at, now()) and type not in (select jsonb_array_elements_text(coalesce((select value from meta where key = 'collective_excluded'), '[]')))) end)
$$;
create or replace function events_list() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _uid();
  perform _events_tick();
  return coalesce((select jsonb_agg(_event_view(e) order by e.starts_at) from events e where e.ends_at > now() - interval '1 day' and e.starts_at < now() + interval '7 days'), '[]');
end $$;
create or replace function admin_event_create(p_kind text, p_title text, p_game text default null, p_starts timestamptz default null, p_ends timestamptz default null, p_goal bigint default null, p_prize int default 0) returns jsonb language plpgsql security definer set search_path = public as $$
declare a uuid := _admin(); e events;
begin
  if p_kind not in ('double', 'tournoi', 'objectif') then perform _err('Type d’événement inconnu.'); end if;
  if length(trim(coalesce(p_title, ''))) < 3 then perform _err('Donne un titre.'); end if;
  if p_kind = 'tournoi' and not exists (select 1 from games where id = p_game) then perform _err('Choisis un jeu pour le tournoi.'); end if;
  if coalesce(p_game, '') <> '' and not exists (select 1 from games where id = p_game) then perform _err('Jeu inconnu.'); end if;
  if p_kind = 'objectif' and coalesce(p_goal, 0) < 1000 then perform _err('Objectif trop petit.'); end if;
  if p_starts is null or p_ends is null or p_ends <= p_starts then perform _err('Dates invalides.'); end if;
  insert into events (kind, title, game, starts_at, ends_at, goal, prize, created_by) values (p_kind, left(trim(p_title), 60), nullif(p_game, ''), p_starts, p_ends, p_goal, greatest(0, least(coalesce(p_prize, 0), 100000)), a) returning * into e;
  insert into admin_log (admin_id, action, detail) values (a, 'événement créé', e.title);
  perform _feed('event', null, 'Nouvel événement : « ' || e.title || ' ».');
  return _event_view(e);
end $$;
create or replace function admin_event_delete(p_id bigint) returns boolean language plpgsql security definer set search_path = public as $$
declare a uuid := _admin();
begin
  delete from events where id = p_id and not settled;
  insert into admin_log (admin_id, action, detail) values (a, 'événement supprimé', p_id::text);
  return true;
end $$;
-- ── Économie : réglages et tableau de bord ──────────────────────
create or replace function admin_economy() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _admin();
  return jsonb_build_object('eco', _eco(),
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'in', i, 'out', o) order by d) from (select (at at time zone 'Europe/Paris')::date d, sum(greatest(amount, 0)) i, sum(greatest(-amount, 0)) o from tx where at > now() - interval '14 days' group by 1) t), '[]'),
    'median', (select percentile_cont(0.5) within group (order by balance) from profiles),
    'richest', coalesce((select jsonb_agg(jsonb_build_object('player', _pub(p))) from (select * from profiles order by balance desc limit 5) p), '[]'),
    'sinks', coalesce((select jsonb_object_agg(type, s) from (select type, sum(-amount) s from tx where amount < 0 and at > now() - interval '7 days' group by type) t), '{}'));
end $$;
create or replace function admin_eco(p_gain numeric, p_shop numeric, p_daily_total bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare a uuid := _admin(); v jsonb;
begin
  v := jsonb_build_object('gain', greatest(0.25, least(2, coalesce(p_gain, 1))), 'shop', greatest(0.25, least(3, coalesce(p_shop, 1))), 'daily_total', greatest(0, least(1000000, coalesce(p_daily_total, 0))));
  insert into meta (key, value) values ('eco', v) on conflict (key) do update set value = excluded.value;
  insert into admin_log (admin_id, action, detail) values (a, 'économie', v::text);
  return v;
end $$;

-- ── Administration ───────────────────────────────────────────────
create or replace function _admin() returns uuid language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  if not coalesce((select is_admin from profiles where id = u), false) then perform _err('Réservé aux admins.'); end if;
  return u;
end $$;
-- Vrai si p_target est un admin dont le compte est plus ancien que celui de p_me.
-- L'ancienneté protège le premier admin (Adr) : aucun co-admin ne peut le suspendre ni lui retirer le rôle.
create or replace function _senior(p_target uuid, p_me uuid) returns boolean language sql stable as $$
  select exists (select 1 from profiles t, profiles m where t.id = p_target and m.id = p_me and t.is_admin and (t.created_at, t.id) < (m.created_at, m.id))
$$;
create or replace function admin_stats() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _admin();
  return jsonb_build_object(
    'players', (select count(*) from profiles), 'active_today', (select count(*) from profiles where last_seen >= (now() at time zone 'Europe/Paris')::date),
    'active_week', (select count(*) from profiles where last_seen >= now() - interval '7 days'), 'banned', (select count(*) from profiles where banned),
    'money', (select coalesce(sum(balance), 0) from profiles), 'earned_today', (select coalesce(sum(amount), 0) from tx where amount > 0 and at >= (now() at time zone 'Europe/Paris')::date),
    'messages_today', (select count(*) from chat_messages where at >= (now() at time zone 'Europe/Paris')::date), 'flags_week', (select count(*) from cheat_flags where at >= now() - interval '7 days'),
    'by_kind', coalesce((select jsonb_object_agg(type, s) from (select type, sum(amount) s from tx where amount > 0 and at >= now() - interval '7 days' group by type) t), '{}'));
end $$;
-- Économie jour par jour (déc. 2026) : Pomels créés / dépensés, joueurs actifs, sources, semaines
create or replace function admin_daily(p_days int default 30) returns jsonb language plpgsql security definer set search_path = public as $$
declare n int := greatest(1, least(coalesce(p_days, 30), 120)); since timestamptz;
begin
  perform _admin();
  since := ((now() at time zone 'Europe/Paris')::date - (n - 1))::timestamp at time zone 'Europe/Paris';
  return jsonb_build_object(
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'created', c, 'spent', sp, 'players', pl) order by d) from (
      select (at at time zone 'Europe/Paris')::date d, coalesce(sum(amount) filter (where amount > 0), 0) c, coalesce(sum(-amount) filter (where amount < 0), 0) sp, count(distinct user_id) pl
      from tx where at >= since group by 1) t), '[]'),
    'sources', coalesce((select jsonb_object_agg(type, v) from (select type, sum(amount) v from tx where amount > 0 and at >= since group by type) t), '{}'),
    'spend', coalesce((select jsonb_object_agg(type, v) from (select type, sum(-amount) v from tx where amount < 0 and at >= since group by type) t), '{}'),
    'weeks', coalesce((select jsonb_agg(jsonb_build_object('week', w, 'active', a, 'median', m, 'p10', p10, 'p90', p90) order by w) from (
      select w, count(*) a, round(percentile_cont(0.5) within group (order by g)) m, round(percentile_cont(0.1) within group (order by g)) p10, round(percentile_cont(0.9) within group (order by g)) p90 from (
        select user_id, to_char((at at time zone 'Europe/Paris')::date, 'IYYY-"S"IW') w, sum(amount) filter (where amount > 0 and type not in ('welcome', 'veteran', 'noel', 'admin')) g
        from tx where at >= since group by 1, 2) x where g > 0 group by w) t), '[]'));
end $$;
-- Export des transactions (CSV côté navigateur) : date, joueur, type, libellé, montant
create or replace function admin_tx_export(p_days int default 30) returns jsonb language plpgsql security definer set search_path = public as $$
declare n int := greatest(1, least(coalesce(p_days, 30), 120));
begin
  perform _admin();
  return coalesce((select jsonb_agg(jsonb_build_array(to_char(t.at at time zone 'Europe/Paris', 'YYYY-MM-DD HH24:MI'), p.pseudo, t.type, t.label, t.amount) order by t.id)
    from tx t join profiles p on p.id = t.user_id where t.at >= ((now() at time zone 'Europe/Paris')::date - (n - 1))::timestamp at time zone 'Europe/Paris'), '[]');
end $$;
create or replace function admin_users(p_q text default '') returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _admin();
  return coalesce((select jsonb_agg(x order by lower(x ->> 'pseudo')) from (
    select _pub(p) || jsonb_build_object('banned', p.banned, 'is_admin', p.is_admin, 'last_seen', p.last_seen, 's3', p.s3 ->> 'pseudo', 'flags', (select count(*) from cheat_flags c where c.user_id = p.id)) x
    from profiles p where coalesce(p_q, '') = '' or p.pseudo ilike '%' || p_q || '%' limit 200) t), '[]');
end $$;
create or replace function admin_adjust(p_user uuid, p_amount bigint, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare a uuid := _admin(); b bigint;
begin
  if p_amount is null or p_amount = 0 or abs(p_amount) > 1000000 then perform _err('Montant invalide.'); end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then perform _err('Indique une raison.'); end if;
  b := _credit(p_user, p_amount, 'admin', 'Ajustement de l’équipe — ' || left(p_reason, 60));
  insert into admin_log (admin_id, target_id, action, detail) values (a, p_user, 'solde', p_amount || ' · ' || left(p_reason, 120));
  perform _notify(p_user, 'admin', 'L’équipe a ajusté ton solde de ' || _nf(p_amount) || ' Pomels : ' || left(p_reason, 80), '#/banque');
  return jsonb_build_object('balance', b);
end $$;
-- Tricheur repéré : efface ses scores de jeux (classements de la semaine, records) et ses scores de tournois en cours
-- Efface les scores d'un joueur : un seul jeu (p_game) ou tous (p_game null)
drop function if exists admin_score_reset(uuid);
create or replace function admin_score_reset(p_user uuid, p_game text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare a uuid := _admin();
begin
  if not exists (select 1 from profiles where id = p_user) then perform _err('Joueur introuvable.'); end if;
  if p_game is not null and not exists (select 1 from games where id = p_game) then perform _err('Jeu inconnu.'); end if;
  update profiles set scores = case when p_game is null then '{}' else scores - p_game end where id = p_user;
  delete from ecurie_runs where user_id = p_user and (p_game is null or mode = p_game);
  if p_game is null or p_game in ('drive', 'drivedefi') then delete from drive_records where user_id = p_user; delete from drive_ghosts where user_id = p_user; end if;
  delete from event_scores s using events e where s.event_id = e.id and s.user_id = p_user and not e.settled and (p_game is null or e.game = p_game);
  insert into admin_log (admin_id, target_id, action, detail) values (a, p_user, 'scores effacés', coalesce((select name from games where id = p_game), 'tous les jeux'));
  perform _notify(p_user, 'admin', case when p_game is null then 'L’équipe a effacé tes scores de jeux.' else 'L’équipe a effacé ton score à ' || (select name from games where id = p_game) || '.' end, '#/classements');
  return jsonb_build_object('ok', true);
end $$;
create or replace function admin_flag_resolve(p_id bigint, p_ok boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare a uuid := _admin(); f cheat_flags; r jsonb;
begin
  select * into f from cheat_flags where id = p_id for update;
  if f.id is null or f.status is distinct from 'gelé' then perform _err('Ce score n’est plus en attente.'); end if;
  update cheat_flags set status = case when p_ok then 'validé' else 'rejeté' end where id = f.id;
  insert into admin_log (admin_id, target_id, action, detail) values (a, f.user_id, case when p_ok then 'score validé' else 'score rejeté' end, f.game || ' · ' || f.score);
  if p_ok then
    r := _score_apply(f.user_id, f.game, f.score);
    perform _notify(f.user_id, 'admin', 'L’équipe a validé ton score de ' || _score_txt(f.game, f.score) || ' à ' || (select name from games where id = f.game) || coalesce(' : +' || _nf(nullif((r ->> 'reward')::bigint, 0)) || ' Pomels.', '.'), '#/classements');
  else
    perform _notify(f.user_id, 'admin', 'L’équipe a refusé ton score de ' || _score_txt(f.game, f.score) || ' à ' || (select name from games where id = f.game) || '.', null);
  end if;
  return jsonb_build_object('ok', true, 'reward', coalesce((r ->> 'reward')::bigint, 0));
end $$;
create or replace function admin_ban(p_user uuid, p_on boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare a uuid := _admin();
begin
  if p_user = a then perform _err('Pas sur toi-même.'); end if;
  -- Un admin ne peut pas suspendre un admin plus ancien que lui (le compte d'Adr, créé en premier, est intouchable)
  if coalesce(p_on, false) and _senior(p_user, a) then perform _err('C’est un admin plus ancien que toi : tu ne peux pas le suspendre.'); end if;
  update profiles set banned = coalesce(p_on, false) where id = p_user;
  insert into admin_log (admin_id, target_id, action) values (a, p_user, case when p_on then 'suspension' else 'levée de suspension' end);
  return jsonb_build_object('banned', p_on);
end $$;
create or replace function admin_set_admin(p_user uuid, p_on boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare a uuid := _admin();
begin
  if p_user = a then perform _err('Pas sur toi-même.'); end if;
  -- Retirer le rôle : seulement à un admin plus récent. Sinon un co-admin retirerait le rôle d'Adr,
  -- puis lui donnerait un mot de passe provisoire et prendrait son compte.
  if not coalesce(p_on, false) and _senior(p_user, a) then perform _err('C’est un admin plus ancien que toi : tu ne peux pas lui retirer le rôle.'); end if;
  update profiles set is_admin = coalesce(p_on, false) where id = p_user;
  insert into admin_log (admin_id, target_id, action) values (a, p_user, case when p_on then 'admin donné' else 'admin retiré' end);
  return jsonb_build_object('is_admin', p_on);
end $$;
create or replace function admin_chat(p_channel text default null) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'channel', m.channel, 'text', m.text, 'at', m.at, 'deleted', m.deleted, 'author', _pubid(m.user_id)) order by m.id desc)
    from (select * from chat_messages where p_channel is null or channel = p_channel order by id desc limit 80) m), '[]');
end $$;
create or replace function admin_chat_delete(p_id bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare a uuid := _admin(); m chat_messages;
begin
  update chat_messages set deleted = true, text = '', drawing = null where id = p_id returning * into m;
  if m.id is null then perform _err('Message introuvable.'); end if;
  insert into admin_log (admin_id, target_id, action, detail) values (a, m.user_id, 'message supprimé', m.channel);
  return jsonb_build_object('ok', true);
end $$;
create or replace function admin_flags() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _admin();
  return jsonb_build_object(
    'flags', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'game', c.game, 'score', c.score, 'secs', c.secs, 'reason', c.reason, 'at', c.at, 'player', _pubid(c.user_id), 'details', c.details, 'status', c.status) order by c.id desc) from (select * from cheat_flags order by id desc limit 60) c), '[]'),
    'log', coalesce((select jsonb_agg(jsonb_build_object('action', l.action, 'detail', l.detail, 'at', l.at, 'admin', _pubid(l.admin_id), 'target', _pubid(l.target_id)) order by l.id desc) from (select * from admin_log order by id desc limit 40) l), '[]'));
end $$;

-- ── Pomel Drive : fantôme du n°1 (course libre : de la semaine ; défi du jour : du jour) ──
-- Le jeu envoie le tracé de son tour (une position toutes les 0,1 s) juste après un score. On ne le garde que s'il
-- correspond exactement au meilleur chrono de la période déjà validé par score_submit, et si sa durée colle au chrono.
-- Le tracé ne sert qu'à afficher un fantôme : il ne change jamais le classement.
-- Clé de période (colonne week) : la semaine ('2026-W51') pour drive, 'D' + la date pour drivedefi.
drop function if exists drive_ghost_save(text, text, bigint, jsonb);
drop function if exists drive_ghost_top(text);
create or replace function _ghost_key(p_game text) returns text language sql stable as $$ select case when p_game = 'drivedefi' then 'D' || _day()::text else _week() end $$;
create or replace function drive_ghost_save(p_track text, p_car text, p_score bigint, p_frames jsonb, p_game text default 'drive') returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); sc jsonb; tb bigint; n int; secs numeric; old bigint; k text;
begin
  if p_game not in ('drive', 'drivedefi') or p_track !~ '^[a-z]{2,16}$' or p_car !~ '^[a-z]{2,16}$' then return jsonb_build_object('saved', false); end if;
  select scores -> p_game into sc from profiles where id = u;
  if _lb_val(sc, case when p_game = 'drivedefi' then 'day' else 'week' end) is distinct from p_score then return jsonb_build_object('saved', false); end if;
  if jsonb_typeof(p_frames) <> 'array' or length(p_frames::text) > 90000 then return jsonb_build_object('saved', false); end if;
  select time_base into tb from games where id = p_game;
  n := jsonb_array_length(p_frames); secs := (tb - p_score) / 100.0;
  if n < 300 or abs(n - floor(secs * 10)) > 3 or jsonb_typeof(p_frames -> 0) <> 'array' or jsonb_array_length(p_frames -> 0) <> 4 then return jsonb_build_object('saved', false); end if;
  delete from drive_ghosts where week <> _week() and week <> 'D' || _day()::text; -- seulement la semaine et le jour en cours
  k := _ghost_key(p_game);
  select score into old from drive_ghosts where week = k and user_id = u;
  if old is not null and old >= p_score then return jsonb_build_object('saved', false); end if;
  insert into drive_ghosts (week, user_id, track, score, car, frames) values (k, u, p_track, p_score, p_car, p_frames)
  on conflict (week, user_id) do update set track = excluded.track, score = excluded.score, car = excluded.car, frames = excluded.frames, at = now();
  return jsonb_build_object('saved', true);
end $$;
-- n°1 de la période (hors bannis) et son fantôme s'il en a un pour son meilleur tour
create or replace function drive_ghost_top(p_track text, p_game text default 'drive') returns jsonb language plpgsql security definer set search_path = public as $$
declare top profiles; v bigint; gh drive_ghosts; per text := case when p_game = 'drivedefi' then 'day' else 'week' end;
begin
  perform _uid();
  if p_game not in ('drive', 'drivedefi') then return jsonb_build_object('leader', null); end if;
  select p.* into top from profiles p where not p.banned and _lb_val(p.scores -> p_game, per) > 0 order by _lb_val(p.scores -> p_game, per) desc, p.created_at limit 1;
  if top.id is null then return jsonb_build_object('leader', null); end if;
  v := _lb_val(top.scores -> p_game, per);
  select * into gh from drive_ghosts where week = _ghost_key(p_game) and user_id = top.id and track = p_track and score = v;
  return jsonb_build_object('leader', jsonb_build_object('id', top.id, 'pseudo', top.pseudo, 'score', v),
    'ghost', case when gh.user_id is null then null else jsonb_build_object('car', gh.car, 'score', gh.score, 'f', gh.frames) end);
end $$;

-- ── Pomel Drive : records par circuit, entraînement et choix du fantôme (janvier 2027) ──
-- p_mode : 'drive' (semaine), 'drivedefi' (défi du jour), 'libre' (entraînement : ni Pomels ni classement de la semaine).
-- Dans les trois cas, le tour compte pour le record du circuit. Mêmes contrôles que score_submit (jeton, durée, maximum).
create or replace function drive_submit(p_mode text, p_track text, p_car text, p_score bigint, p_token uuid default null, p_trace jsonb default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); r jsonb; bad text; old bigint; mx bigint;
begin
  if coalesce(p_mode, '') not in ('drive', 'drivedefi', 'libre') then perform _err('Mode inconnu.'); end if;
  if not exists (select 1 from drive_tracks where id = p_track) or coalesce(p_car, '') !~ '^[a-z]{2,16}$' then perform _err('Circuit inconnu.'); end if;
  p_score := greatest(0, least(coalesce(p_score, 0), 10000000));
  if p_mode = 'libre' then
    perform _live();
    if _game_closed('drive') then return jsonb_build_object('error', 'Ce jeu est fermé temporairement : la partie n’est pas comptée.'); end if;
    perform set_config('pomel.trace', case when p_trace is not null and jsonb_typeof(p_trace) = 'object' and length(p_trace::text) <= 8000 then p_trace::text else '' end, true);
    select max_score into mx from games where id = 'drive';
    if p_score > mx then
      perform _flag(u, 'drive', p_score, null, 'au-delà du maximum');
      return jsonb_build_object('error', 'Score refusé : impossible sur ce circuit. L’équipe est prévenue.', 'cheat', true);
    end if;
    bad := _session_check(u, 'drive', p_token, p_score, 30);
    if bad is not null then return jsonb_build_object('error', bad || ' L’équipe est prévenue.', 'cheat', true); end if;
    r := jsonb_build_object('reward', 0);
  else
    r := score_submit(p_mode, p_score, p_token, p_trace);
    if r ? 'error' then return r; end if;
  end if;
  if p_score = 0 then return r; end if;
  select score into old from drive_records where track = p_track and user_id = u;
  insert into drive_records (track, user_id, score, car) values (p_track, u, p_score, p_car)
  on conflict (track, user_id) do update set score = excluded.score, car = excluded.car, frames = null, at = now() where excluded.score > drive_records.score;
  return r || jsonb_build_object('track_record', old is null or p_score > old, 'track_best', greatest(coalesce(old, 0), p_score),
    'track_rank', (select 1 + count(*) from drive_records d join profiles p on p.id = d.user_id where d.track = p_track and not p.banned and d.user_id <> u and d.score > greatest(coalesce(old, 0), p_score)));
end $$;
-- Tracé du record (une position toutes les 0,1 s) : gardé seulement s'il colle au chrono déjà validé
create or replace function drive_record_ghost(p_track text, p_score bigint, p_frames jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); n int; tb bigint;
begin
  if jsonb_typeof(p_frames) is distinct from 'array' or length(p_frames::text) > 90000 then return jsonb_build_object('saved', false); end if;
  select time_base into tb from games where id = 'drive';
  n := jsonb_array_length(p_frames);
  if n < 300 or abs(n - floor((tb - p_score) / 10.0)) > 3 or jsonb_typeof(p_frames -> 0) <> 'array' or jsonb_array_length(p_frames -> 0) <> 4 then return jsonb_build_object('saved', false); end if;
  update drive_records set frames = p_frames where track = p_track and user_id = u and score = p_score and frames is null;
  return jsonb_build_object('saved', found);
end $$;
-- Classement d'un circuit
create or replace function drive_lb(p_track text) returns jsonb language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(_pub(p) || jsonb_build_object('score', d.score, 'car', d.car) order by d.score desc, d.at), '[]')
  from (select * from drive_records where track = p_track and user_id in (select id from profiles where not banned) order by score desc, at limit 30) d
  join profiles p on p.id = d.user_id where auth.uid() is not null
$$;
-- Tous les circuits d'un coup : mon record et le n°1 (écran de choix de l'entraînement)
create or replace function drive_records_all() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  return coalesce((select jsonb_object_agg(t.track, jsonb_build_object('me', (select score from drive_records where track = t.track and user_id = u), 'top', t.score, 'pseudo', t.pseudo))
    from (select distinct on (d.track) d.track, d.score, p.pseudo from drive_records d join profiles p on p.id = d.user_id where not p.banned order by d.track, d.score desc, d.at) t), '{}');
end $$;
-- Fantômes au choix : la liste (sans les tracés), puis le tracé d'un joueur
create or replace function _drive_ghosts(p_track text, p_game text) returns table (user_id uuid, score bigint, car text, frames jsonb, at timestamptz) language sql stable security definer set search_path = public as $$
  select d.user_id, d.score, d.car, d.frames, d.at from drive_records d join profiles p on p.id = d.user_id where p_game = 'libre' and d.track = p_track and not p.banned
  union all
  select p.id, x.v, g.car, g.frames, coalesce(g.at, p.created_at) from profiles p
    cross join lateral (select _lb_val(p.scores -> p_game, case when p_game = 'drivedefi' then 'day' else 'week' end) v) x
    left join drive_ghosts g on g.week = _ghost_key(p_game) and g.user_id = p.id and g.track = p_track and g.score = x.v
    where p_game in ('drive', 'drivedefi') and not p.banned and x.v > 0
$$;
create or replace function drive_ghost_list(p_track text, p_game text default 'drive') returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _uid();
  return coalesce((select jsonb_agg(jsonb_build_object('id', g.user_id, 'pseudo', p.pseudo, 'score', g.score, 'car', g.car, 'has', g.frames is not null) order by g.score desc, g.at)
    from (select * from _drive_ghosts(p_track, p_game) order by score desc, at limit 50) g join profiles p on p.id = g.user_id), '[]');
end $$;
create or replace function drive_ghost_of(p_user uuid, p_track text, p_game text default 'drive') returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _uid();
  return (select jsonb_build_object('car', g.car, 'score', g.score, 'f', g.frames) from _drive_ghosts(p_track, p_game) g where g.user_id = p_user and g.frames is not null limit 1);
end $$;
-- Première installation : les tours de la semaine et du jour encore valables deviennent les premiers records de circuit
insert into drive_records (track, user_id, score, car, frames, at)
select distinct on (g.track, g.user_id) g.track, g.user_id, g.score, g.car, g.frames, g.at from drive_ghosts g join profiles p on p.id = g.user_id join drive_tracks t on t.id = g.track
where (g.week = _week() and _lb_val(p.scores -> 'drive', 'week') = g.score) or (g.week = 'D' || _day()::text and _lb_val(p.scores -> 'drivedefi', 'day') = g.score)
order by g.track, g.user_id, g.score desc
on conflict (track, user_id) do nothing;

-- ── TCG Pomel ────────────────────────────────────────────────────
-- Mêmes règles que src/games/tcg/collection.js. Fermé aux joueurs tant que la nouveauté « tcg » n'est pas ouverte ; un admin peut l'essayer avant,
-- en mode test (state.test) : boosters gratuits, aucun Pomel touché, collection effacée à l'ouverture.
create or replace function _tcg_in() returns uuid language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); ouvert boolean := _feature_open('tcg');
begin
  perform _live();
  if not coalesce((select is_admin from profiles where id = u), false) then perform _need('tcg'); end if;
  if ouvert and exists (select 1 from tcg_state where user_id = u and state ? 'test') then
    delete from tcg_state where user_id = u; delete from tcg_openings where user_id = u;
  end if;
  insert into tcg_state (user_id, state) values (u, '{"v":1,"owned":{},"holo":{},"confettis":0,"pityCount":0,"opened":0,"lastFreeWeek":null,"decks":[],"stats":{"wins":0,"losses":0,"draws":0},"botWins":{"day":null,"n":0},"titles":[]}') on conflict do nothing;
  if not ouvert then update tcg_state set state = state || '{"test":true}' where user_id = u and not state ? 'test' and state -> 'owned' = '{}'; end if;
  return u;
end $$;
create or replace function _tcg_n(p jsonb, k text) returns int language sql immutable as $$ select coalesce((p ->> k)::int, 0) $$;
-- Titres d'album : une faction complète = un titre
create or replace function _tcg_titles(s jsonb) returns jsonb language sql stable as $$
  select jsonb_set(s, '{titles}', (s -> 'titles') || coalesce((select jsonb_agg(t.title order by t.f) from (values
    ('Prod', 'Toute la Prod'), ('SSI/Dev', 'Root du SSI'), ('Projet', 'Maître du Gantt'), ('Conformité', 'Gardien du Règlement'), ('Créa', 'Directeur de Création'),
    ('Formation', 'Formateur Certifié'), ('RSE', 'Service à Lui Seul'), ('Légendes', 'Légende de la Maison')) t(f, title)
    where not s -> 'titles' ? t.title and not exists (select 1 from tcg_cards c where c.faction = t.f and not c.hors and _tcg_n(s -> 'owned', c.id) = 0)), '[]'))
$$;
create or replace function _tcg_out(u uuid, s jsonb, extra jsonb default '{}') returns jsonb language plpgsql security definer set search_path = public as $$
begin
  update tcg_state set state = s, updated_at = now() where user_id = u;
  return jsonb_build_object('state', s, 'balance', (select balance from profiles where id = u)) || extra;
end $$;
create or replace function tcg_load() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _tcg_in();
begin return (select jsonb_build_object('state', t.state, 'balance', p.balance) from tcg_state t join profiles p on p.id = t.user_id where t.user_id = u); end $$;
create or replace function tcg_open(p_kind text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _tcg_in(); s jsonb; price int; packs jsonb := '[]'; pack jsonb; pity int; r text; x float8; slot int; cid text; h boolean; n int;
begin
  if coalesce(p_kind, '') not in ('single', 'box', 'free') then perform _err('Type de booster inconnu.'); end if;
  select state into s from tcg_state where user_id = u for update;
  if p_kind = 'free' and not s ? 'test' and s ->> 'lastFreeWeek' = _week() then perform _err('Ton booster gratuit de la semaine est déjà pris.'); end if;
  price := case when s ? 'test' then 0 when p_kind = 'single' then 3000 when p_kind = 'box' then 13500 else 0 end;
  if price > 0 then perform _credit(u, -price, 'tcg', case p_kind when 'box' then 'TCG Pomel — coffret de 5 boosters' else 'TCG Pomel — booster' end);
  elsif not s ? 'test' then s := s || jsonb_build_object('lastFreeWeek', _week()); end if;
  pity := _tcg_n(s, 'pityCount'); n := case p_kind when 'box' then 5 else 1 end;
  for k in 1..n loop
    pity := pity + 1; pack := '[]';
    for slot in 1..5 loop
      if slot <= 2 then r := 'Commune'; elsif slot <= 4 then r := 'Peu commune';
      else x := random(); r := case when pity >= 30 or x >= 0.95 then 'Légendaire' when x >= 0.75 then 'Épique' else 'Rare' end; if r = 'Légendaire' then pity := 0; end if; end if;
      select id into cid from tcg_cards where rarity = r and not hors order by random() limit 1;
      h := random() < 0.02;
      pack := pack || jsonb_build_object('id', cid, 'rarete', r, 'holo', h, 'isNew', _tcg_n(s -> 'owned', cid) = 0);
      s := jsonb_set(s, array['owned', cid], to_jsonb(_tcg_n(s -> 'owned', cid) + 1));
      if h then s := jsonb_set(s, array['holo', cid], to_jsonb(_tcg_n(s -> 'holo', cid) + 1)); end if;
    end loop;
    packs := packs || jsonb_build_array(pack);
  end loop;
  s := _tcg_titles(s || jsonb_build_object('pityCount', pity, 'opened', _tcg_n(s, 'opened') + n));
  insert into tcg_openings (user_id, kind, price, cards) values (u, p_kind, price, packs);
  return _tcg_out(u, s, jsonb_build_object('packs', packs));
end $$;
create or replace function tcg_craft(p_card text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _tcg_in(); s jsonb; c tcg_cards;
begin
  select state into s from tcg_state where user_id = u for update;
  select * into c from tcg_cards where id = p_card and not hors;
  if c.id is null then perform _err('Cette carte ne se fabrique pas.'); end if;
  if _tcg_n(s, 'confettis') < c.craft then perform _err('Il faut ' || c.craft || ' Confettis.'); end if;
  s := jsonb_set(s || jsonb_build_object('confettis', _tcg_n(s, 'confettis') - c.craft), array['owned', c.id], to_jsonb(_tcg_n(s -> 'owned', c.id) + 1));
  return _tcg_out(u, _tcg_titles(s));
end $$;
-- Une carte précise (il en reste toujours 1), ou tous les doubles si p_card est vide (il en reste toujours 2). Les holos sont gardées.
create or replace function tcg_shred(p_card text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _tcg_in(); s jsonb; c record; k int; n int := 0; gain int := 0;
begin
  select state into s from tcg_state where user_id = u for update;
  for c in select * from tcg_cards where p_card is null or id = p_card loop
    k := least(_tcg_n(s -> 'owned', c.id) - case when p_card is null then 2 else 1 end, _tcg_n(s -> 'owned', c.id) - _tcg_n(s -> 'holo', c.id));
    if p_card is not null then k := least(k, 1); end if;
    if k > 0 then s := jsonb_set(s, array['owned', c.id], to_jsonb(_tcg_n(s -> 'owned', c.id) - k)); n := n + k; gain := gain + k * c.shred; end if;
  end loop;
  if p_card is not null and n = 0 then perform _err('Rien à déchiqueter : le dernier exemplaire et les holos se gardent.'); end if;
  return _tcg_out(u, s || jsonb_build_object('confettis', _tcg_n(s, 'confettis') + gain), jsonb_build_object('cards', n, 'gain', gain));
end $$;
-- Decks : 12 au plus, 20 cartes au plus (un deck incomplet se garde comme brouillon), cartes connues, 2 exemplaires et 1 Légendaire au plus
create or replace function tcg_decks(p_decks jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _tcg_in(); s jsonb; d jsonb; out jsonb := '[]';
begin
  if jsonb_typeof(p_decks) is distinct from 'array' or length(p_decks::text) > 20000 then perform _err('Decks invalides.'); end if;
  if jsonb_array_length(p_decks) > 12 then perform _err('12 decks au maximum.'); end if;
  for d in select * from jsonb_array_elements(p_decks) loop
    if jsonb_typeof(d) <> 'object' or jsonb_typeof(d -> 'cards') is distinct from 'array' or jsonb_array_length(d -> 'cards') > 20
      or exists (select 1 from jsonb_array_elements_text(d -> 'cards') x left join tcg_cards c on c.id = x and not c.hors group by x, c.id having c.id is null or count(*) > 2)
      or (select count(*) from jsonb_array_elements_text(d -> 'cards') x join tcg_cards c on c.id = x where c.rarity = 'Légendaire') > 1 then perform _err('Deck invalide.'); end if;
    out := out || jsonb_build_object('name', left(coalesce(nullif(trim(d ->> 'name'), ''), 'Deck'), 30), 'cards', d -> 'cards');
  end loop;
  select state into s from tcg_state where user_id = u for update;
  return _tcg_out(u, s || jsonb_build_object('decks', out));
end $$;
-- Duel contre le bot : 5 Confettis par victoire, 3 fois par jour, pour une partie d'au moins 40 secondes lancée par tcg_duel_start
create or replace function tcg_duel_start() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _tcg_in();
begin update tcg_state set duel_at = now() where user_id = u; return jsonb_build_object('ok', true); end $$;
create or replace function tcg_duel_end(p_result text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _tcg_in(); t tcg_state; s jsonb; w int; gain int := 0; k text := case p_result when 'win' then 'wins' when 'loss' then 'losses' when 'draw' then 'draws' end;
begin
  if k is null then perform _err('Résultat inconnu.'); end if;
  select * into t from tcg_state where user_id = u for update; s := t.state;
  if t.duel_at is null or (p_result = 'win' and t.duel_at > now() - interval '40 seconds') then return _tcg_out(u, s, jsonb_build_object('reward', 0)); end if;
  update tcg_state set duel_at = null where user_id = u;
  s := jsonb_set(s, array['stats', k], to_jsonb(_tcg_n(s -> 'stats', k) + 1));
  if p_result = 'win' then
    w := case when s -> 'botWins' ->> 'day' = _day()::text then _tcg_n(s -> 'botWins', 'n') else 0 end;
    if w < 3 then gain := 5; s := s || jsonb_build_object('confettis', _tcg_n(s, 'confettis') + 5, 'botWins', jsonb_build_object('day', _day(), 'n', w + 1)); end if;
  end if;
  return _tcg_out(u, s, jsonb_build_object('reward', gain));
end $$;

-- ═══ Janvier 2027 ═══════════════════════════════════════════════

-- ── Groupes : objectif commun de la semaine ─────────────────────
-- 20 points + 20 par membre (2 membres au moins). Dès qu'il est atteint, chaque membre qui a marqué des points cette
-- semaine reçoit 750 Pomels, une seule fois par semaine même en changeant de groupe. Versé tout seul, rien à réclamer.
create or replace function _group_goal_check(g uuid) returns void language plpgsql security definer set search_path = public as $$
declare n int; tot int; r record;
begin
  if g is null or not _feature_open('groupes') then return; end if;
  select count(*) into n from profiles where group_id = g;
  if n < 2 or not exists (select 1 from profiles p where p.group_id = g and not p.banned and not exists (select 1 from group_goals x where x.week = _week() and x.user_id = p.id)) then return; end if;
  select coalesce(sum(_group_pts(id)), 0) into tot from profiles where group_id = g;
  if tot < 20 + 20 * n then return; end if;
  for r in select id from profiles where group_id = g and not banned and _group_pts(id) > 0 order by id loop
    insert into group_goals (week, user_id, group_id) values (_week(), r.id, g) on conflict do nothing;
    if found then
      perform _credit(r.id, 750, 'group', 'Objectif de groupe de la semaine');
      perform _notify(r.id, 'prime', 'Objectif de groupe atteint : +750 Pomels pour chacun de vous.', '#/groupes');
    end if;
  end loop;
end $$;

-- ── Verger : le grand arbre de l'étage ──────────────────────────
-- Il grandit avec tous les arbres plantés dans la semaine. À chaque étape, tous ceux qui ont planté sont payés ;
-- celui qui plante plus tard touche aussi les étapes déjà passées.
create or replace function _orchard_pay() returns void language plpgsql security definer set search_path = public as $$
declare tot int; s jsonb; r record;
begin
  select count(*) into tot from orchard_trees where week = _week();
  for s in select x from jsonb_array_elements(_orchard_steps()) x where (x ->> 'n')::int <= tot loop
    for r in select distinct t.user_id from orchard_trees t join profiles p on p.id = t.user_id where t.week = _week() and not p.banned order by t.user_id loop
      insert into orchard_steps (week, step, user_id) values (_week(), (s ->> 'n')::int, r.user_id) on conflict do nothing;
      if found then
        perform _credit(r.user_id, (s ->> 'gain')::bigint, 'jardin', 'Grand arbre — étape ' || (s ->> 'n') || ' arbres');
        if r.user_id <> _uid() then perform _notify(r.user_id, 'prime', 'Le grand arbre a grandi (' || (s ->> 'n') || ' arbres plantés) : +' || (s ->> 'gain') || ' Pomels.', '#/verger'); end if;
      end if;
    end loop;
  end loop;
end $$;

-- ── Carrière : qui a choisi quoi (seulement après avoir joué) ───
create or replace function carriere_compare() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); mine carriere_runs;
begin
  select * into mine from carriere_runs where user_id = u and day = _day() and ranked;
  if mine.id is null then perform _err('Joue d’abord la carrière du jour.'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('ev', x.ev, 'i', x.i, 'who', x.who)) from (
    select c ->> 'ev' ev, (c ->> 'i')::int i, jsonb_agg(distinct p.pseudo) who
    from carriere_runs r join profiles p on p.id = r.user_id, jsonb_array_elements(r.choices) c
    where r.day = _day() and r.ranked and not p.banned and r.user_id <> u
      and c ->> 'ev' in (select m ->> 'ev' from jsonb_array_elements(mine.choices) m where m ->> 'ev' not like 'creation:%')
    group by 1, 2) x), '[]');
end $$;

-- ── PokePom : « je cherche / je donne » ─────────────────────────
create or replace function pokepom_wish_set(p_want jsonb, p_give jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); l jsonb;
begin
  perform _need('pokepom');
  foreach l in array array[p_want, p_give] loop
    if l is null or jsonb_typeof(l) <> 'array' or jsonb_array_length(l) > 6
      or exists (select 1 from jsonb_array_elements(l) e where jsonb_typeof(e) <> 'string' or e #>> '{}' !~ '^[a-zA-Z0-9_-]{1,40}$') then perform _err('Liste invalide : 6 PokePoms au plus.'); end if;
  end loop;
  insert into pokepom_wishes (user_id, want, give, at) values (u, p_want, p_give, now()) on conflict (user_id) do update set want = excluded.want, give = excluded.give, at = now();
  return pokepom_wishes();
end $$;
create or replace function pokepom_wishes() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  return jsonb_build_object(
    'mine', coalesce((select jsonb_build_object('want', want, 'give', give) from pokepom_wishes where user_id = u), '{"want":[],"give":[]}'),
    'others', coalesce((select jsonb_agg(jsonb_build_object('player', _pub(p), 'want', w.want, 'give', w.give) order by w.at desc) from pokepom_wishes w join profiles p on p.id = w.user_id
      where w.user_id <> u and not p.banned and w.want || w.give <> '[]'), '[]'));
end $$;

-- ── Notifications sur le téléphone, même site fermé ─────────────
-- Une notification de la cloche part vers les appareils inscrits, par la fonction Edge « push ». Limites : seulement ce qui
-- attend le joueur, de 8 h à 22 h, 6 par jour, et rien s'il est déjà sur le site.
insert into push_config (id, secret) values (1, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict (id) do nothing;
create or replace function push_key() returns text language sql security definer set search_path = public as $$
  select case when url is null then null else pub end from push_config where id = 1 and auth.uid() is not null
$$;
create or replace function push_subscribe(p_endpoint text, p_p256dh text, p_auth text) returns boolean language plpgsql security definer set search_path = public as $$
declare u uuid := _uid();
begin
  -- Uniquement les services des navigateurs : personne ne doit pouvoir faire appeler une autre adresse par le serveur
  if coalesce(p_endpoint, '') !~ '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/' or length(p_endpoint) > 1000
    or coalesce(p_p256dh, '') !~ '^[A-Za-z0-9_-]{80,100}$' or coalesce(p_auth, '') !~ '^[A-Za-z0-9_-]{16,40}$' then perform _err('Cet appareil n’est pas compatible.'); end if;
  insert into push_subs (endpoint, user_id, p256dh, auth) values (p_endpoint, u, p_p256dh, p_auth) on conflict (endpoint) do update set user_id = u, p256dh = excluded.p256dh, auth = excluded.auth, at = now();
  delete from push_subs where user_id = u and endpoint not in (select endpoint from push_subs where user_id = u order by at desc limit 5);
  return true;
end $$;
create or replace function push_unsubscribe(p_endpoint text) returns boolean language plpgsql security definer set search_path = public as $$
begin delete from push_subs where endpoint = p_endpoint and user_id = _uid(); return true; end $$;
create or replace function _push_send() returns trigger language plpgsql security definer set search_path = public as $$
declare c push_config; h int := extract(hour from now() at time zone 'Europe/Paris'); k int;
begin
  if new.kind not in ('quete', 'mission', 'pfc', 'pokepom', 'defi', 'mention', 'prime', 'depasse') or h < 8 or h >= 22 then return new; end if;
  if not exists (select 1 from push_subs where user_id = new.user_id) then return new; end if;
  if exists (select 1 from profiles where id = new.user_id and last_seen > now() - interval '1 minute') then return new; end if;
  select * into c from push_config where id = 1;
  if c.url is null or to_regnamespace('net') is null then return new; end if;
  insert into push_count (user_id, day, n) values (new.user_id, _day(), 1)
    on conflict (user_id) do update set n = case when push_count.day = _day() then push_count.n + 1 else 1 end, day = _day() returning n into k;
  if k > 6 then return new; end if;
  execute 'select net.http_post(url := $1, body := $2)' using c.url, jsonb_build_object('id', new.id, 'secret', c.secret);
  return new;
exception when others then return new; -- une notification perdue ne doit jamais bloquer un jeu ou un échange
end $$;
drop trigger if exists push_send on inbox;
create trigger push_send after insert on inbox for each row execute function _push_send();
-- Les trois fonctions suivantes sont appelées par la fonction Edge, qui prouve qui elle est avec le mot de passe interne
create or replace function push_job(p_secret text, p_id bigint default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare c push_config; n inbox;
begin
  select * into c from push_config where id = 1;
  if p_secret is null or p_secret <> c.secret then return null; end if;
  select * into n from inbox where id = p_id;
  return jsonb_build_object('pub', c.pub, 'priv', c.priv, 'text', n.text, 'link', n.link, 'kind', n.kind,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth)) from push_subs where user_id = n.user_id), '[]'));
end $$;
create or replace function push_keys_set(p_secret text, p_pub text, p_priv text) returns boolean language plpgsql security definer set search_path = public as $$
begin update push_config set pub = p_pub, priv = p_priv where id = 1 and secret = p_secret and pub is null; return found; end $$;
create or replace function push_gone(p_secret text, p_endpoints text[]) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from push_config where secret = p_secret) then return false; end if;
  delete from push_subs where endpoint = any(p_endpoints); return true;
end $$;

-- ── Droits d'exécution ──────────────────────────────────────────
-- Pomels gagnés : recalculé depuis l'historique (même résultat si on relance)
update profiles p set won = coalesce((select sum(_won(t.type, t.amount, t.label)) from tx t where t.user_id = p.id), 0);

-- ── Pomel Drive : la guerre des écuries (nouveauté « drive_ecuries ») ──
-- Une écurie = un groupe. Chaque partie vaut 1 à 100 points. Par mode : les 3 meilleurs résultats de chaque pilote,
-- et les 3 meilleurs pilotes de l'écurie (un groupe de 5 ne gagne pas juste parce qu'il est plus nombreux).
-- Mêmes règles que src/games/drive/ecuries.js. Un résultat reste à l'écurie pour laquelle il a été couru.
create or replace function _ecurie_pts(p_mode text, p_score bigint) returns int language sql immutable as $$
  select case when coalesce(p_score, 0) <= 0 then 0 else greatest(1, least(100, round(p_score / case p_mode when 'drivedrift' then 400.0 when 'drivechase' then 150.0 when 'drivecourse' then 90.0 when 'drivepomelo' then 80.0 else 1e9 end)))::int end
$$;
create or replace function _ecurie_table(p_week text) returns table (group_id uuid, mode text, user_id uuid, pts int, n int, counted boolean) language sql stable as $$
  select x.group_id, x.mode, x.user_id, x.pts, x.n, row_number() over (partition by x.group_id, x.mode order by x.pts desc, x.at, x.user_id) <= 3
  from (select r.group_id, r.mode, r.user_id, sum(r.pts)::int pts, count(*)::int n, max(r.at) at
    from (select e.*, row_number() over (partition by e.group_id, e.mode, e.user_id order by e.pts desc, e.id) k from ecurie_runs e join profiles p on p.id = e.user_id where e.week = p_week and not p.banned) r
    where r.k <= 3 group by r.group_id, r.mode, r.user_id) x
$$;
create or replace function _ecurie_rank(p_week text) returns table (group_id uuid, pts int, pilots int, rk int) language sql stable as $$
  select t.group_id, t.pts, t.pilots, row_number() over (order by t.pts desc, t.at, t.group_id)::int
  from (select e.group_id, coalesce(sum(e.pts) filter (where e.counted), 0)::int pts, count(distinct e.user_id)::int pilots,
    (select max(r.at) from ecurie_runs r where r.week = p_week and r.group_id = e.group_id) at from _ecurie_table(p_week) e group by e.group_id) t
$$;
-- Fin de partie d'un mode de la guerre des écuries : le score passe par score_submit (jeton, durée, plafonds, triche), puis rapporte à l'écurie
create or replace function drive_mode_submit(p_mode text, p_score bigint, p_token uuid default null, p_trace jsonb default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); r jsonb; gid uuid; v int; before int; after int; rk int;
begin
  if coalesce(p_mode, '') not in ('drivedrift', 'drivechase', 'drivecourse', 'drivepomelo') then perform _err('Mode inconnu.'); end if;
  perform _need(case when p_mode = 'drivepomelo' then 'drive_pomelos' else 'drive_ecuries' end);
  r := score_submit(p_mode, p_score, p_token, p_trace);
  if r ? 'error' then return r; end if;
  select group_id into gid from profiles where id = u;
  v := _ecurie_pts(p_mode, p_score);
  if gid is null or v = 0 then return r || jsonb_build_object('ecurie', case when gid is null then jsonb_build_object('pts', v) end); end if;
  select e.pts into before from _ecurie_rank(_week()) e where e.group_id = gid;
  insert into ecurie_runs (week, group_id, user_id, mode, score, pts) values (_week(), gid, u, p_mode, p_score, v);
  delete from ecurie_runs where id in (select id from (select id, row_number() over (order by pts desc, id) k from ecurie_runs where week = _week() and group_id = gid and user_id = u and mode = p_mode) x where k > 3);
  select e.pts, e.rk into after, rk from _ecurie_rank(_week()) e where e.group_id = gid;
  return r || jsonb_build_object('ecurie', jsonb_build_object('name', (select name from groups where id = gid), 'pts', v, 'gain', after - coalesce(before, 0), 'total', after, 'rank', rk));
end $$;
-- Tableau des écuries. Fermé aux joueurs tant que la nouveauté n'est pas ouverte ; un admin peut le regarder avant.
create or replace function ecurie_board() returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); wk text := _week();
begin
  if not coalesce((select is_admin from profiles where id = u), false) then perform _need('drive_ecuries'); end if;
  return jsonb_build_object('week', wk, 'group_id', (select group_id from profiles where id = u),
    'list', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'equip', g.equip, 'livery', g.livery, 'owner_id', g.owner_id, 'pts', coalesce(k.pts, 0), 'rank', k.rk,
        'members', (select coalesce(jsonb_agg(_pub(m) order by m.pseudo), '[]') from profiles m where m.group_id = g.id),
        'modes', coalesce((select jsonb_object_agg(x.mode, x.p) from (select e.mode, sum(e.pts) p from _ecurie_table(wk) e where e.group_id = g.id and e.counted group by e.mode) x), '{}'),
        'pilots', coalesce((select jsonb_agg(jsonb_build_object('user_id', e.user_id, 'pseudo', p.pseudo, 'mode', e.mode, 'pts', e.pts, 'n', e.n, 'counted', e.counted) order by e.pts desc) from _ecurie_table(wk) e join profiles p on p.id = e.user_id where e.group_id = g.id), '[]'))
      order by k.pts desc nulls last, k.rk, g.created_at) from groups g left join _ecurie_rank(wk) k on k.group_id = g.id), '[]'),
    'mine', coalesce((select jsonb_agg(jsonb_build_object('mode', r.mode, 'score', r.score, 'pts', r.pts) order by r.pts desc) from ecurie_runs r where r.week = wk and r.user_id = u and r.group_id = (select group_id from profiles where id = u)), '[]'),
    'champion', (select jsonb_build_object('week', c.week, 'group_id', c.group_id, 'name', coalesce(g.name, c.name), 'pts', c.pts, 'livery', coalesce(g.livery, c.livery), 'equip', g.equip, 'mine', _drive_champion(u)) from ecurie_champions c left join groups g on g.id = c.group_id where c.at >= date_trunc('week', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris' order by c.week desc limit 1));
end $$;
-- Couleurs de l'écurie : choisies par le chef, portées par les voitures des pilotes
create or replace function ecurie_livery(p_c1 text, p_c2 text, p_motif text) returns jsonb language plpgsql security definer set search_path = public as $$
declare u uuid := _uid(); g groups;
begin
  if not coalesce((select is_admin from profiles where id = u), false) then perform _need('drive_ecuries'); end if;
  select g2.* into g from groups g2 join profiles p on p.group_id = g2.id where p.id = u for update of g2;
  if g.id is null or g.owner_id is distinct from u then perform _err('Réservé au chef de groupe.'); end if;
  if coalesce(p_c1, '') !~ '^#[0-9A-Fa-f]{6}$' or coalesce(p_c2, '') !~ '^#[0-9A-Fa-f]{6}$' or coalesce(p_motif, '') not in ('diagonale', 'bandes', 'damier') then perform _err('Couleurs inconnues.'); end if;
  update groups set livery = jsonb_build_object('c1', p_c1, 'c2', p_c2, 'motif', p_motif) where id = g.id;
  return jsonb_build_object('c1', p_c1, 'c2', p_c2, 'motif', p_motif);
end $$;
-- Lundi : l'écurie en tête (2 pilotes au moins) gagne 10 000 Pomels dans sa cagnotte et devient championne pour la semaine
create or replace function _ecurie_settle(p_week text) returns void language plpgsql security definer set search_path = public as $$
declare w record; g groups; m record;
begin
  select * into w from _ecurie_rank(p_week) where pilots >= 2 and pts > 0 order by rk limit 1;
  if w.group_id is not null then
    insert into ecurie_champions (week, group_id, name, pts, livery, pilots) select p_week, id, name, w.pts, livery, array(select p.id from profiles p where p.group_id = groups.id and not p.banned) from groups where id = w.group_id on conflict (week) do nothing;
    if found then
      update groups set cagnotte = cagnotte + 10000 where id = w.group_id returning * into g;
      for m in select id from profiles where group_id = g.id and not banned loop
        perform _notify(m.id, 'prime', 'Ton écurie ' || g.name || ' est championne de la semaine : +10 000 Pomels dans la cagnotte du groupe, et la voiture de championne dans ton garage jusqu’à lundi.', '#/pomel-drive-ecuries');
      end loop;
      perform _feed('group', null, 'L’écurie ' || g.name || ' gagne la guerre des écuries de la semaine.');
    end if;
  end if;
  delete from ecurie_runs where week <> _week() and week <> p_week;
end $$;


do $$
declare f record;
begin
  for f in select p.oid::regprocedure sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' loop
    if f.proname like '\_%' then
      execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    elsif f.proname in ('pseudo_available', 'push_job', 'push_keys_set', 'push_gone') then
      execute format('grant execute on function %s to anon, authenticated', f.sig);
    else
      execute format('revoke all on function %s from public, anon', f.sig);
      execute format('grant execute on function %s to authenticated', f.sig);
    end if;
  end loop;
end $$;

-- ── Droits sur les tables ───────────────────────────────────────
-- Supabase donne d'office tous les droits sur les tables aux rôles du navigateur (anon, authenticated) :
-- on les retire tous, le navigateur passe uniquement par les fonctions ci-dessus. Seule exception, la
-- lecture utile au temps réel : chat, fil, et Pierre-Feuille-Ciseaux SANS la main de celui qui lance
-- le défi (sinon l'adversaire pourrait la lire avant de jouer).
do $$
declare t record;
begin
  if (select count(*) from pg_roles where rolname in ('anon', 'authenticated')) < 2 then return; end if;
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke all on table public.%I from public, anon, authenticated', t.tablename);
  end loop;
  grant select on chat_messages, feed to authenticated;
  grant select (id, from_id, to_id, to_hand, status, result, winner_id, created_at, resolved_at) on pfc to authenticated;
end $$;

