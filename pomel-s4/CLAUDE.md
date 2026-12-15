# Pomel — Saison 4 « Agrume » · notes de passation

Site gaming/social interne de l'agence (environ 20 joueurs). La monnaie s'appelle les **Pomels**. Le propriétaire est **Adr** (adrshitdesign), DA et graphiste.

- Réponds en **français**, de façon concise et actionnable.
- Ne parle jamais de « mode demo » dans l'interface.
- Garde la DA : soignée, avec une touche artistique.

## Comment Adr travaille (important)

- Il n'a **pas de terminal**. Il met à jour le dépôt **uniquement par l'interface web de GitHub** : il glisse le dossier `pomel-s4` dans *Add file → Upload files* à la racine, puis *Commit*.
  - Si tu ne peux pas pousser toi-même, livre-lui un zip du dossier `pomel-s4` (sans `node_modules`, `dist`, `supabase/s3_import.sql` ni `.git`).
  - Donne-lui ensuite des consignes clic par clic.
- Côté base, il colle le SQL dans **Supabase → SQL Editor → Run**.
- Ouverture officielle : **vendredi 11 décembre 2026 à 9 h 15** (heure de Paris). Le lien a été envoyé aux joueurs le 9 décembre.

## Où vit le projet

| Quoi | Où |
|---|---|
| Dépôt | `github.com/adrshitdesign/POMEL` (public), branche `main`. **Le code est dans le sous-dossier `pomel-s4/`.** |
| Déploiement | GitHub Pages par Actions : `.github/workflows/deploy.yml` **à la racine du dépôt**, avec `working-directory: pomel-s4`. Il construit avec Vite et publie `pomel-s4/dist`. |
| Site | https://adrshitdesign.github.io/POMEL/ |
| Base | Supabase, projet `zrmybragwnbzkrlduqid` (`https://zrmybragwnbzkrlduqid.supabase.co`). |
| Clé publique | Clé « publishable » `sb_publishable_…`, en clair dans `deploy.yml` (normal : elle est publique). |

**Ne jamais demander ni utiliser la clé `service_role` ou le mot de passe de la base.**

Pas de variables `vars.*` sur GitHub : l'URL et la clé sont écrites directement dans le `env:` du workflow. Le dossier `pomel-s4/.github/` du sous-dossier ne sert pas.

## Pile technique

- **Vite 5**, JS vanilla en modules ES, routeur par hash (`src/routes.js`, `src/shell/shell.js`), `base: './'`.
- **Supabase** (`@supabase/supabase-js` ^2.120, nécessaire pour les clés publishable).
  - Toute la logique est dans des **fonctions SQL `security definer`** appelées en RPC. Paramètres préfixés `p_` : `api.call('nom', { x })` devient `p_x`.
  - RLS active partout.
  - Les fonctions `_privées` ne sont pas exécutables par les clients : une boucle de `revoke`/`grant` est placée en fin de schéma.
- **Mode démo** : sans URL ni clé, `src/api/demo-server.js` rejoue toutes les RPC dans `localStorage`, avec des joueurs bots. Tout joueur non-bot y est admin.
  - **Chaque nouvelle RPC doit être écrite dans les deux** : SQL et démo.
- Comptes : pseudo et mot de passe. L'e-mail est fabriqué (`p<hex>@joueurs.pomel.app`). « Confirm email » est désactivé dans Supabase. Il n'y a donc pas de lien « mot de passe oublié » : l'admin donne un mot de passe provisoire.
- PWA : `public/manifest.webmanifest`, `public/sw.js` et les icônes. La barre d'état de l'iPhone est gérée par `--safe-top`.

## Le SQL

- Les sources sont dans `supabase/parts/01_tables.sql` et `02_functions.sql`.
- `npm run sql` (`scripts/build-sql.mjs`) génère **`supabase/schema.sql`**.
  - Il recopie aussi le catalogue, la feuille de route, les jeux et le réseau depuis `src/data/*.js`, via `truncate` puis réinsertion.
  - **Relance-le après chaque changement de catalogue ou de `roadmap.js`.**
- `schema.sql` est **rejouable sans perte de données**. Pour Adr, on lui donne `1-installation.sql`, c'est-à-dire `schema.sql` plus une dernière ligne qui fixe le jour J :
  `insert into meta (key, value) values ('launch_at', to_jsonb('2026-12-11 09:15:00 Europe/Paris'::timestamptz)) on conflict (key) do update set value = excluded.value;`
  - Rejouer ce fichier remet le jour J à cette date.
- **Tests** : `npm run sql && npm run test:sql`. Ils tournent sur PGlite, un Postgres embarqué avec pgcrypto, et font environ 850 vérifications. Ils doivent rester à 0 échec.
- Les fonctions qui utilisent pgcrypto déclarent `set search_path = public, extensions` (sur Supabase, pgcrypto est dans `extensions`).

## Sécurité : à ne jamais casser

- `supabase/s3_import.sql` (27 anciens comptes S3, mots de passe **hachés bcrypt**) est dans `.gitignore`.
  - Il ne doit **jamais** aller dans le dépôt ni dans un zip : le dépôt est public.
  - Il a déjà été importé en base (table `s3_archive`).
- L'export Firebase de la S3 contient des mots de passe **en clair** : ne jamais les afficher ni en faire une liste.
  - Pour un joueur qui a oublié son mot de passe S3, l'admin utilise « Relier S3 » sans mot de passe.
  - Pour un oubli de mot de passe S4, l'admin utilise « Mot de passe » (mot de passe provisoire). Le joueur le change ensuite dans Profil → Sécurité.
- Anti-triche sur les jeux à score :
  - `game_start` donne un jeton (`game_sessions`), et `score_submit` / `carriere_submit` exigent `p_token`, une durée minimale et un plafond.
  - `_session_check` **renvoie un texte** au lieu de lever une erreur, pour que la ligne `cheat_flags` ne soit pas annulée. L'appelant renvoie `{error}`.
  - Une partie compte **2 h au plus** dans le calcul du score maximum ; Snake plafonne à 400 (grille 20 × 20). Un score qui demande plus de 20 min au rythme maximum est accepté mais signalé (« à vérifier »).
- Un `admin_set_password` ne peut viser ni soi-même ni un autre admin. Tout est noté dans `admin_log`.
- Ancienneté des admins (`_senior`) : un admin ne peut ni suspendre ni retirer le rôle d'un admin **inscrit avant lui**. Le compte d'Adr, le plus ancien, est intouchable.
- Inscription (`_on_signup`) : pseudo en lettres latines (accents permis) et adresse de connexion égale à celle que le site calcule à partir du pseudo. Pas de compte anonyme.
- Plafonds contre les comptes secondaires et les scripts : virements (`_p2p` : 10 000 envoyés et 20 000 reçus par jour), missions (5 000 par jour pour qui les réalise), anti-flood `_rl` (table `rl`), chat (400 messages et 40 dessins par 24 h), Verger (50 arbres par jour), carrière (40 parties libres par jour, 120 badges), PokePom partagé (200 Ko par entrée, 120 écritures par minute, 300 entrées par joueur).
- Les comptes suspendus sont exclus des classements, des primes de la semaine, des tournois et des objectifs collectifs.

## Admin

- Le rôle est le booléen `profiles.is_admin`. Le premier admin a été posé en SQL :
  `update profiles set is_admin = true where pseudo = '…';`
- La page `#/admin` a les onglets Ouvertures, Événements, Économie, Joueurs, Modération, Triche et journal, Statistiques.
  - **Ouvertures** : jour J, et pour chaque nouveauté un mode Auto / Ouvert / Fermé.
  - **Voir comme un joueur** (dans Ouvertures) : aperçu stocké dans `localStorage['pomel-preview-joueur']`. Une pastille bleue « revenir en admin » s'affiche pendant l'aperçu.
  - **Joueurs** : solde, suspension, admin, Relier S3, Mot de passe provisoire, Effacer ses scores (tricheur).
  - **Économie** : multiplicateur des gains, multiplicateur des prix, plafond quotidien.
  - **Ouvertures → Jeux** : un interrupteur Ouvert / Fermé par jeu (`admin_game(p_game, p_open)`, liste dans `meta 'games_closed'`). Un jeu fermé reste visible « Fermé pour travaux » : `game_start`, `score_submit` et `duel_create` le refusent, le Battle Pass, la relance de défi et le tournoi du vendredi l'évitent. Côté interface : `gameClosed(g)` dans `src/lib/features.js`.

## Ouverture et feuille de route

- **Avant le jour J** (`isPrelaunch()` dans `src/lib/features.js`) :
  - Les joueurs voient la page d'attente `src/pages/avant.js` : compte à rebours, roulette 3D, carte série, carte profil.
  - Routes permises : `accueil`, `roulette`, `profil`, `regles`, plus `wrapped/s3`.
  - Côté serveur, `_live()` bloque les RPC qui font gagner, dépenser ou parler : `gift_send`, `transfer`, `shop_buy`, `game_start`, `score_submit`, `duel_create`, `chat_*`, `feed_react`, `proverbe_*`. La démo a le même blocage (`LIVE_ONLY`).
  - Les admins passent partout (`seesAll()`), sauf en aperçu joueur.
- **Les nouveautés pas encore ouvertes sont invisibles** pour les joueurs : pas de page « Bientôt », pas de tuile mystère, pas d'indice ni de date.
  - Une route fermée renvoie à l'accueil.
  - `#/saison` et la page `bientot.js` sont réservées aux admins.
  - À l'ouverture d'une nouveauté : toast, plus une annonce dans le fil.
- **Calendrier sur 4 semaines** (`src/data/roadmap.js`, compté en jours depuis le lancement d'un vendredi, pour tomber en semaine). Chaque nouveauté peut aussi s'ouvrir plus tôt si l'objectif collectif de Pomels gagnés est atteint.

  | Nouveauté | Jour | Objectif collectif |
  |---|---|---|
  | Battle Pass | J+3 | 330 000 |
  | Quêtes et missions | J+4 | 440 000 |
  | Carrière classée | J+6 | 660 000 |
  | Paris | J+10 | 1 100 000 |
  | PokePom | J+12 | 1 300 000 |
  | Groupes | J+17 | 1 850 000 |
  | Pierre-Feuille-Ciseaux | J+18 | 2 000 000 |
  | Hôtel des Ventes | J+20 | 2 200 000 |
  | Conquête du réseau | J+24 | 2 600 000 |
  | Marché Noir | J+25 | 2 750 000 |
  | Verger | J+26 | 2 850 000 |
  | PokePom R3 (après PokePom) | J+27 | 3 000 000 |
  | Légendaires (après R3) | J+28 | 3 100 000 |

## Ce qui a été fait cette saison (dans l'ordre des commits)

1. Socle S4 : DA Agrume (tokens dans `src/styles/base.css`, jeu d'icônes maison `src/lib/icons.js`), pomelo 3D en WebGL (`src/three/`), import S3 pré-haché, Wrapped S3/S4.
2. Feuille de route progressive, avec l'admin.
3. **RER Runner** :
   - DA minimaliste (ciel sombre, obstacles saut en rose et baisse-toi en bleu, contour clair) ;
   - nouveau coureur épuré (bonnet et écharpe zeste) ;
   - parallaxe, gares de Versailles à Paris, jour et nuit.
4. **PokePom** :
   - Code : `legacy/pommon.js` (S3) plus `legacy/pommon-s4.js` (une IIFE qui surcharge les globales, minifiée au build). Le pont `window.pmS4Api` pointe vers `api.call`.
   - Contenu de base : 22 PokePoms en pixel art, Région 3 « La Grande Ceinture » avec un décor propre à chaque quartier, légendaires à horaires, histoire en 3 chapitres.
   - Monde : cartes redessinées (RNG à graines, habillage par zone, façades), mini-carte et carte du monde, barrières à badges, 3 zones secrètes avec leurs espèces, météo par tranches de 6 h.
   - Vie : dresseurs, passants, objets cachés, sons (coupés par défaut).
   - Collection : chromatiques (1/150), PokéDex à paliers, échanges entre joueurs, pension et œufs.
   - Progression : niveau max 30 puis 50 après la Ligue, Tour (3 essais par jour), raid hebdo à 1 500 PV.
   - Défis jour et semaine, animations de combat, confort mobile.
   - Ces derniers ajouts ont leurs RPC `pokepom_trade_*`, `pokepom_raid*`, `pokepom_challenges_done` et `pokepom_feed`.
5. Site :
   - Cloche de notifications (table `inbox`, `_notify`), alertes du navigateur, PWA installable.
   - Anti-triche, admin complet.
   - Chat : mentions avec @, stickers maison animés, suppression par la modération.
   - Fil : filtres et réactions.
   - Profils : humeur du jour, vitrine de 3 objets, dernière partie, en ligne.
   - Défis directs entre joueurs (`duels`).
   - Cadres d'avatar animés, Battle Pass à thème mensuel et saisonnier.
   - Événements : gains doublés, tournoi du vendredi, objectifs d'étage.
   - Réglages d'économie, accueil « Pour toi ».
6. **Confort** (`src/lib/prefs.js`, dans le menu de l'avatar) :
   - Thème sombre, clair ou auto. En clair, PokePom et le terminal restent en mode nuit.
   - Sons synthétisés en WebAudio (`src/lib/sfx.js`, coupés par défaut).
   - Animations réduites, lien d'évitement clavier, contrastes relevés.
7. Mise en ligne : supabase-js à jour, workflow placé à la racine pour le sous-dossier.
8. Admin « Relier S3 » sans mot de passe (`admin_s3_list`, `admin_s3_link`, via `_s3_apply` partagé avec `s3_link`), mot de passe provisoire (`admin_set_password`, qui met à jour `auth.users.encrypted_password` en bcrypt), changement de mot de passe dans le profil (`auth.updateUser`).
9. Avant-lancement, nouveautés masquées, calendrier sur 4 semaines (voir plus haut).
10. **Titres illimités** :
    - `equip.titles` (jsonb) contient les titres affichés sur le profil ; `equip.title` reste le **titre principal**, affiché à côté du pseudo partout.
    - Nouvelle RPC `title_show(p_item_id, p_on)`.
    - `_pub` renvoie `titles` (le principal en tête) via `_titles_shown`. Changer de principal garde l'ancien affiché.
    - Côté interface : `titlesHtml()` dans `src/lib/people.js`.
11. **Boutique refaite** (`src/data/catalog.js`, `SHOP`) :
    - 29 titres (clins d'œil imprimerie et RER), 14 effets de pseudo (dont `misreg` « Défaut de repérage » et `gold`), 19 bannières (dont `halftone`, `tickets`, `blueprint`, `cmyk`, `sunset`, `slice`), 9 cadres (dont `dashed`, `cmyk`, `slice`), 26 badges.
    - Prix par paliers : 1–5 k, 8–30 k, 40–90 k, puis 120 k à 1 M. Les anciens identifiants sont conservés.
    - Bug corrigé : les bannières n'apparaissaient pas en boutique, parce que `.shop-preview` écrasait le fond `.banner-*`.
12. Le Wrapped S3 est accessible avant l'ouverture. Dans l'appli iPhone installée, la barre du haut passait sous la barre d'état : corrigé avec `--safe-top`.
13. **RER fermé temporairement** (déc. 2026) via l'interrupteur ci-dessus. Le rythme anti-triche du RER est passé de 1,6 à 8 pts/s (`_score_rate`), après des vrais scores bloqués.
14. **PokePom en « fausse 3D » façon DS** (`legacy/pommon-hd.js`) :
    - `PMHD.tilt(canvas)` redessine l'image finie par bandes horizontales : le haut est tassé (au loin), le bas agrandi (tout près). Appelé dans `pmRenderMap` (pommon-s4) après le décor et les lumières, avant la météo et `PMHD.grade`. `PMHD.P3.TILT = 0` coupe l'effet.
    - `PMHD.untilt()` fait le calcul inverse : `tapMove` (toucher pour avancer) l'utilise. Tout nouveau calcul « écran → case » doit passer par lui.
    - Bâtiments : ombre portée vers le bas à droite et mur de côté qui apparaît selon la place à l'écran (parallaxe). Personnages 15 % plus grands (`PS`). Brume de profondeur en haut, lumière chaude en haut à gauche.
    - Bug corrigé : 3 × 0,4 ne fait pas exactement 1,2 en flottant, les sprites faisaient 49 px au lieu de 48 et laissaient une ligne vide sous chaque case (la grille visible).
    - Les chemins se raccordent aux PNJ et aux portes. Les lampadaires ne sont plus dessinés comme des arbres (`window.pmDecoAt`).
    - `vite.config.js` : `pommon-hd.js` doit figurer dans `LEGACY`, sinon PokePom ne se charge pas après le build.

## Pomel Drive (`src/games/drive/`)

- 7 circuits (`tracks.js`), un par semaine selon `ROTATION`, calée pour que Verger ouvre la semaine du 14 déc. 2026. Chaque circuit a une ambiance (`amb`) et un décor (`theme`) :
  - `ville` : quartiers 3D en .glb (public/drive) ;
  - `verger`, `port`, `corniche`, `foret` : décors procéduraux dans `scenery.js`, sans rien à télécharger.
- Une course = **un tour**, en 3 secteurs (temps intermédiaires et écart en direct avec le fantôme). Score = `timeBase` (12 000, soit 2:00) − chrono en centièmes.
- La longueur `len` règle le chrono. Pour vérifier, en local : `globalThis.__driveTrack = 'id'`, `__driveAuto = true`, puis `__driveSim(150)` après « Jouer » (la simulation passe aussi le survol et le compte à rebours). Avec la Citadine, le tour doit prendre entre 1:03 et 1:17 environ.
  - Le serveur refuse tout tour sous 0:30 (`max` 9 000) et toute partie de moins de 30 s (`score_submit` et la démo). Les voitures se débloquent à 1:30, 1:15, 1:10 et 1:05.
- Rendu façon jeu de course réaliste :
  - `post.js` : rendu HDR anticrénelé, halo lumineux, flou de vitesse, étalonnage par ambiance (`GRADE`) ;
  - `sky.js` : ciel, nuages, nuit étoilée, lumière d'environnement des reflets ;
  - `terrain.js` : relief autour du circuit (champ de distance à la piste, collines, montagnes au loin), grande texture du sol peinte par le thème ;
  - `flora.js` : arbres, herbes et fleurs « à cartes » (une seule texture peinte au canvas), balancés par le vent.
- Garage (`garage.js`) : salle d'exposition dans l'image du jeu, ouverte par le bouton « Garage » de l'écran de départ. Le moteur montre la voiture choisie sur un podium (`showroom()`). Sur un cadre étroit, le panneau passe sous l'image.
- Course : survol du circuit (passable), compte à rebours, HUD (chrono, secteurs, écart en direct, compte-tours, minicarte tournante), arrivée au ralenti.
- Pas de nitro : Adr l'a fait retirer (déc. 2026).
- `fx.js` : fumée des pneus, étincelles contre le muret, feux arrière. Manette gérée dans `engine.js` (`gamepad()`). En local, `__drive.devCam = [x, y, z, visée x, y, z]` fixe la caméra pour les captures.

## Économie (repères)

- Roulette : une fois par jour à partir de 9 h 15, environ 2 100 en moyenne (de 50 à 5 000).
- Série : 1 000 par jour, 2 500 le 5e jour.
- Jeux à score : plafond de 5 000 par jeu et par jour.
- Cadeau : jusqu'à 1 000.
- Bienvenue : 2 500. Liaison S3 : 5 000.
- Un joueur actif gagne entre 5 000 et 15 000 par jour.
- Les gains n'ont pas encore été retouchés. On ajustera avec les retours, de préférence par Admin → Économie.

## Questions encore ouvertes

- La vitrine du profil est limitée à 3 objets. Les titres, eux, sont illimités. Demander à Adr s'il veut aussi déplafonner la vitrine.
- Équilibrage de l'économie, à faire après les premiers jours de jeu.
- La partie « nouveaux jeux » (arcade, mode commun quotidien, roulette enrichie, succès) a été **volontairement écartée** par Adr pour l'instant.

## Vérifier un changement

1. `npm run sql && npm run test:sql` : doit finir à 0 échec.
2. `npm run build`, puis `npx vite preview`. Tester en démo (sans variables d'env) avec Playwright : bureau 1280×900 et mobile 390×844, thème sombre et clair.
   - Pour simuler l'avant-lancement en démo : dans `localStorage['pomel-s4-demo-v2']`, mettre `meta.launch_at` dans le futur, et mettre `localStorage['pomel-preview-joueur'] = '1'`.
3. Si le SQL a changé, Adr doit **rejouer `1-installation.sql`** dans Supabase.
