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
