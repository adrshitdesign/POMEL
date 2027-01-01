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
- **Tests** : `npm run sql && npm run test:sql`. Ils tournent sur PGlite, un Postgres embarqué avec pgcrypto, et font environ 980 vérifications. Ils doivent rester à 0 échec.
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
  - **Trailer** (`lib/trailer.js`, vidéos dans `public/trailers/`) : fenêtre montrée une seule fois par compte, quand la nouveauté est vraiment ouverte. Vu = `stats.vu_<id>` (`trailer_seen`), donc pas deux fois sur un autre appareil. Jamais pendant une partie.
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
13. **RER fermé temporairement** (déc. 2026) via l'interrupteur ci-dessus. Le rythme anti-triche du RER était passé de 1,6 à 8 pts/s ; voir le point 19 pour la refonte.
14. **PokePom en « fausse 3D » façon DS** (`legacy/pommon-hd.js`) :
    - `PMHD.tilt(canvas)` redessine l'image finie par bandes horizontales : le haut est tassé (au loin), le bas agrandi (tout près). Appelé dans `pmRenderMap` (pommon-s4) après le décor et les lumières, avant la météo et `PMHD.grade`. `PMHD.P3.TILT = 0` coupe l'effet.
    - `PMHD.untilt()` fait le calcul inverse : `tapMove` (toucher pour avancer) l'utilise. Tout nouveau calcul « écran → case » doit passer par lui.
    - Bâtiments : ombre portée vers le bas à droite et mur de côté qui apparaît selon la place à l'écran (parallaxe). Personnages 15 % plus grands (`PS`). Brume de profondeur en haut, lumière chaude en haut à gauche.
    - Bug corrigé : 3 × 0,4 ne fait pas exactement 1,2 en flottant, les sprites faisaient 49 px au lieu de 48 et laissaient une ligne vide sous chaque case (la grille visible).
    - Rendu « façon DS » (2e passe) : chaque élément est un sprite en cache (`sprite3`) avec un contour sombre (`outline`) et des ombres au sol dessous. Hautes herbes en 4 rangs de lames sur une masse sombre ; arbres en étages de feuillage dentelés (`clump`, `scallop`) ; persos chibi ombrés, plus grands (`PS` = 1,25), mis en cache par tenue et pose ; bâtiments en volume (`building` : mur de face, fenêtres en renfoncement, porte avec marche, toit à quatre pans pour les maisons, toit-terrasse avec volume central et emblème pour les bâtiments publics). Blé (`PMHD.wheat`), champs (`crop`), lave et glace refaits.
    - Les petits décors de zone restés en 16 px (rochers, souches, colonnes…) passent par `PMHD.deco` : agrandis, éclairés, contourés. Liste dans `PROP3D` (pommon-s4).
    - Les chemins se raccordent aux PNJ et aux portes. Les lampadaires ne sont plus dessinés comme des arbres (`window.pmDecoAt`).
    - `vite.config.js` : `pommon-hd.js` doit figurer dans `LEGACY`, sinon PokePom ne se charge pas après le build.
15. **PokePom, 3e passe (retours d'Adr après le site de test)** :
    - **Déplacements fluides** : `pmPlayerPos()` (pommon.js) donne la position interpolée du joueur pendant un pas (`PM_STEP_COOLDOWN` = 165 ms) ; la caméra suit cette position au pixel près (`window.PM_CAM` = décalage de la caméra, à ajouter dans tout calcul écran → case, voir `tapMove`). Touche maintenue = marche continue (`walkHeld` dans pommon-s4). Canevas en K = 4 sur écran Retina.
    - **Bâtiments** : boîtes vues de 3/4 dessus (`building` dans pommon-hd) : la façade a une hauteur fixe (`ROOFH`) en bas de l'emprise, le toit est l'emprise remontée d'autant. Plus de murs de côté ni d'angles de fuite. Maisons : toit à deux pans ; bâtiments publics : toit métal + bloc central avec l'emblème.
    - **Dresseurs** : ils te repèrent (4 cases dans l'axe), « ! », marchent jusqu'à toi, parlent, puis transition de combat (`battleIntro`, classe `.pm-vs`). `window.PM_LOCK` bloque le joueur pendant ce temps. 6 / 8 / 7 dresseurs par région.
    - **Intérieurs** (`legacy/pommon-int.js`, nouveau fichier chargé après pommon-s4, listé dans `LEGACY` de vite.config.js) : pièce dessinée + hôte + bulle de dialogue + menu façon DS pour Centre, Boutique, Dojo, Arènes, Ligue, Pension, Tour de combat, Salle des échanges. La boîte de dialogue des PNJ passe au style DS (texte qui s'écrit).
    - **Centre et équipe** (`legacy/pommon-team.js`, chargé après pommon-int, listé dans `LEGACY`) : `pmCentreHtml`/`pmBindCentre` (équipe + soin d'abord) et `pmRenderTeamManager` remplacé : équipe, réserve en pages, fiche du PokePom touché (colonne à droite sur grand écran, panneau du bas sinon) avec ajouter / remplacer / retirer / passer en tête / objet. Règles inchangées (1 à 3, jamais deux fois la même espèce). « Soigner » n'apparaît dans l'équipe que si on vient du Centre. Rien ne doit défiler en plein écran : la réserve calcule ses rangées.
    - **Cartes agrandies** : R1 66 × 50, R2 92 × 64, R3 84 × 58 (zones proportionnelles). Lieux spéciaux : portes 27 Pension, 28 Tour de combat, 29 Salle des échanges (`addPlace`), parc à fontaine en R1 et marché en R2 (`addPlaza`, décors `plaza`, `fountain`, `bench`, `bed`, `stall`). Les cases d'obstacle décorées ne reçoivent plus un chêne par-dessus.
    - **Cache** : les fichiers `legacy/` portent `?v=<empreinte>` (`__LEGACY_V__`, calculé dans vite.config.js) et le service worker passe à `pomel-s4-v2`. Avant, le service worker gardait l'ancien PokePom en cache, même après une mise à jour.
    - **Version de test** : `npx vite build --mode test --outDir dist-test` (fichier `.env.test`, `VITE_TEST_ALL=1`, seulement en mode démo). Tout est ouvert, `window.PM_TEST_ALL` lève les verrous de régions et de passages, barre « Version de test » sur la carte (aller en Région 1/2/3, rencontres oui/non). Le site de test est le dépôt GitHub `POMEL-test`.
16. **PokePom, 4e passe** :
    - **On entre dans toutes les maisons** (porte = case 30, posée par `decorateCountryside`, avec un bout de chemin devant). Intérieurs `house` (salon) et `flat` (bureaux, Région 3) dans pommon-int.js (`pmEnterHouse`). Chaque maison a 1 ou 2 habitants, tirés d'après sa position : bavard (phrases et indices), quête (type de PokePom, taille du PomeDex, dresseurs battus, niveau : récompense payée une fois, état dans `p.s4.quests`), ou dresseur (combat comme ceux de la carte, id `house:…` dans `beaten`).
    - **Sol sous les PNJ** : les dresseurs (case 26) ont de l'herbe, ou du chemin s'ils ont marché dessus ; les panneaux (13) et PNJ (14) dans une zone ont le sol de la zone.
    - **Zones organiques** : `organicZones` arrondit les coins et fait onduler les bords (bruit lissé) des zones des 3 régions, avant le décor.
    - `PM_S4` exporte aussi `trainerTeam`, `beaten`, `reward`, `s4`, `battleIntro`, `sfx` (utilisés par pommon-int.js).
17. **PokePom, 5e passe** :
    - **Profondeur** : arbres, façades, PNJ, dresseurs, passants et joueur passent tous par `PMHD.later(y, fn)` et sont dessinés par `PMHD.flush` du fond vers l'avant (appelé dans `pmRenderMap` de pommon-s4, après la boucle des PNJ). Plus de perso dessiné par-dessus un toit ou un arbre placé devant lui.
    - **Sol des PNJ** : en Région 3, le sol sous un PNJ ou un panneau vient de `r3Tile` (pavé ou rue), via `groundUnder`. Les panneaux restés dans une zone rognée par `organicZones` prennent l'herbe de la campagne.
    - **Passants** : ils ne piétinent plus sur place quand ils sont bloqués, ne traversent plus le joueur, et le joueur ne leur passe plus dessus. Les PNJ d'histoire ne sont plus collés à un autre PNJ (2 cases d'écart).
    - **Portes** : `clearDoors` dégage 2 cases devant chaque porte (1 case de chaque côté pour les passages), sur les 3 régions, après tout le décor.
    - **Sprites des PokePoms** (pommon-int.js, `cleanSprite`) : à l'affichage, retrait des fonds (aura translucide ou cadre plein), contour sombre d'un pixel, léger éclairage des bords. Fulgurion et Sentinhelm gardent leur cadre lumineux (c'est leur corps).
    - **Nouveaux lieux** (pommon-s4, `findSpot` + `linkToRoad`, posés avant le décor des zones) : Plage du Lac (zone `plage`, R1), Moulin (R1), Grand lac avec l'Île du Phare et un pont (zone `ile_phare`, R2), Grande Roue (R3), et une clairière cachée par région (`lucioles`, `source`, `toit_secret`) dont l'entrée est un fourré qu'on traverse (`thicket`). `carvePocket` cherche maintenant dans toute la zone (les coins arrondis faisaient disparaître les poches secrètes).

18. **PokePom, 6e passe (les 6 améliorations proposées)** :
    - **Cartes figées** : `legacy/pommon-maps.js` (window.PM_MAPS, version `v`) contient la photo de toutes les cartes (R1 à R4 et les 2 donjons), chargée à la place du générateur. Pour changer une carte : modifier le générateur, lancer le site, puis `node scripts/freeze-maps.cjs http://localhost:4173/ --bump` (demande Playwright, outil hors du site). À chaque nouvelle version, `checkMapVersion` remet une fois à zéro les progrès liés aux positions (dresseurs battus, objets, passages, quêtes des habitants), avec un message.
    - **Combat façon DS** (pommon-int.js) : décor selon la zone (`ARENA`, `ZONE_ARENA`), socles, adversaire en haut à droite, ton PokePom en bas à gauche, cadres d'info clairs, journal en bulle. Mêmes boutons et mêmes animations qu'avant.
    - **Journal des quêtes** : section « Quêtes des habitants » dans le Journal (`pmQuestJournal`).
    - **Donjons** : `DUNGEONS` (pommon-s4) : Profondeurs du Crépuscule (entrée dans la Grotte, R1) et Galeries d'Orichal (Mines, R2). 3 salles, 3 dresseurs, un coffre (case 37), dans le noir avec une lanterne. Entrée et sortie : case 36. `window.PM_DG` garde le point de retour.
    - **Graphismes légers** : bouton dans la barre PokePom (`localStorage['pm-gfx-lite']`), recharge la page : K = 3, pas d'inclinaison ni de voile.
    - **Région 4, l'Archipel des Agrumes** : île principale (Centre, village, ponton) et 4 îles (Île Citron, Jungle Bergamote, Récif, Volcan du Cédrat) reliées par des ponts. Chapitre 4 de l'histoire (5 étapes, la Capitaine Clémentine sur l'Île du Phare débloque le ferry : case 34 en R2, case 35 au retour). Rencontres niveau 24 à 50.

19. **RER Runner refait (déc. 2026, 2e version)** — des joueurs dépassaient 3 000 :
    - `src/games/rer-core.js` : score = **distance** (1 point / 360 px, `PX_PER_POINT`) + 1 par tranche. Vitesse `580 + 520 × (1 − e^(−t/25))`, jamais plus de 1 100 (3e réglage : Adr veut des parties courtes, « c'est des mini-jeux »). Chaque obstacle est posé avec un écart minimum selon l'enchaînement (`minGap` : saut→saut, saut→glisse, etc.) + une marge qui fond avec la difficulté (`TUNE`). Tous les obstacles sont là dès 10 s (`intro`) ; de 25 s à 1 min 40, les écarts minimums fondent aussi (`lateAt`, `late0`/`lateT`).
    - Calibrage avec `node scripts/test-rer.mjs` (bot « humain ») : parfait ≈ 330 en 1 min 35 (max ≈ 540), bons réflexes ≈ 250-300 en 1 min 15, maladroit ≈ 40-170. Un `TUNE` JSON en variable d'env permet d'essayer d'autres réglages.
    - Graphismes : obstacles dessinés (valise, carton, sièges, barrière Vauban, écran d'info qui défile, pigeon), voie au premier plan, traînées de vitesse, compteur km/h. En mode test (`VITE_TEST_ALL`), `window.__rer` donne la partie pour les captures.
    - Serveur : `_score_rate` rer 5, `_suspect_limit` rer 1 500, `_bp_threshold` rer `20 + 1,6 × palier` (22 au départ, 180 au palier 100 ; avant 63 → 360, trop dur), **1 Pomel par point** (3 au départ : trop généreux, 209 points rapportaient 627 Pomels). Fichier à coller : `rer-reequilibrage.sql` (fonctions + remise à zéro des scores RER). Le jeu reste fermé tant qu'Adr ne le rouvre pas.
20. **PokePom, 7e passe** :
    - **12 PokePoms de l'Archipel + Cédralis** (`ART4`, `NEW4`, région 4) : Citronin/Citroluxe, Lianou/Lianodor, Bergamouk/Bergamandrill, Oursinelle/Oursiroi, Sorbétoile/Sorbestral, Cédraton/Cédragon. On ne les croise que dans l'Archipel (2 rencontres sur 3) et chez ses dresseurs. Onglet « Archipel » dans le PokéDex.
    - **Histoire étoffée** : 8 étapes de plus dans les chapitres 1 à 4 (`1b2`, `1d2`, `2b2`, `2d2`, `3b2`, `3c2`, `4b2`, `4c2`) et un **chapitre 5 « Le Cœur du Cédrat »** (`5a` à `5f`) : Héritière, Kiwi, Conseil d'administration, Présidente Grisaille (niv. 46-48), puis Cédralis offert (`gift`).
    - Qui avait fini l'histoire reprend à l'étape suivante (`story()`). Les étapes insérées plus tôt comptent comme passées.
    - Les nouveaux personnages sont posés par `lateStory` sur les cartes figées (sol libre, jamais sur un passage d'une case, près du centre de la zone), puis la photo `pommon-maps.js` a été réécrite **sans changer de version** : aucune remise à zéro chez les joueurs. Script : `scripts/rebake-maps.cjs` (site de test sur le port 4192), qui exporte les cartes chargées au lieu de les regénérer.

21. **Retours d'Adr du 16 déc. 2026** :
    - **Missions** (`src/pages/missions.js`) : Quêtes et Missions fusionnées en une page. Une mission est pour tout le monde (table `missions`) ou pour un joueur (table `quetes`). **1 nouvelle par jour** en tout (`profiles.mission_day`), plus d'étape « accepter » : on clique « C'est fait » (`mission_complete` depuis `open`, `quete_done`), le créateur valide. Bonus créateur 50 % partout, plafonds du jour partagés (`m_quete`, `m_quete_bonus`). La route `#/quetes` mène à la même page.
    - **Social** : 4 onglets (Classement d'abord, Chat et direct, Missions, Paris & Groupes). `parent` dans `routes.js` rattache une page cachée à un onglet (Joueurs → Classement, Proverbe → Chat, Groupes → Paris). `pair`/`pairLabel` fusionne deux onglets ; `lib/pageswitch.js` affiche les boutons Paris / Groupes. Sur téléphone, un sous-menu de 5 onglets ou moins tient en entier (`.subnav.few`).
    - **Plein écran des jeux** (`game.js`) : bouton dans la barre des scores (et « Plein écran » sur l'écran de départ sur téléphone). Vrai plein écran quand le navigateur le permet, sinon le plateau couvre la page (iPhone). Les touches sont dans le plein écran ; en paysage, elles passent à côté du jeu. Correction : sur téléphone, le bouton Jouer du RER était caché sous le texte d'intro.
    - **Pause** (31 déc.) : quitter l'appli met le jeu en pause ; `held` dans `game.js` la fait repartir en touchant le jeu ou ses touches, ou avec Espace / Entrée / P. Un nouveau moteur renvoie l'état depuis `togglePause()` et dessine `pauseScreen` (common.js). Au clavier, une partie ne se lance que sur un nouvel appui, 0,5 s après la fin.
    - **Monop'** (ex-« Marché ») : raretés (`lib/rarity.js`, d'après le prix : commun ≤ 5 k, rare ≤ 30 k, épique ≤ 90 k, légendaire au-delà ; Battle Pass = exclusif ; titres inventés = unique), visibles sur les titres et badges partout sur le site. Vitrine du jour (`_shop_deals`, 3 objets de types différents à -25 %, appliqué par `shop_buy`) et colis mystère (`shop_mystery`, 7 500, un objet de 3 000 à 25 000 que tu n'as pas, 1 par jour). Garage ouvert (`drive_garage`) : une fois sur deux, le colis donne une pièce esthétique de la voiture (`car_d_*`, `car_k_*`, jamais une voiture ni un kit ; le fanion attend `drive_ecuries`) ; aperçu et montage dans `lib/car-item.js`, photos `public/drive/vignettes/<id>.webp` (360 × 225, prises au garage ; sans photo, une icône). Animation d'achat : `lib/unbox.js` (colis qui tombe, tremble, s'ouvre).
    - SQL à coller : `maj-16-dec.sql`.

22. **Monop', 2e passe (validée par Adr)** :
    - `src/styles/cosmetics.css` : tout ce qui était figé bouge (bannières unies, Quartiers, Rails, Grille, Trame, Demi-teinte, Ticket t+, Gabarit, Coucher sur les voies refait avec soleil + traverses + RER qui passe ; pseudos de couleur avec reflet, curseur de la Machine à écrire ; une animation par badge via la classe `pb-<badge>`).
    - 33 nouveaux objets (fin de `SHOP`) : 8 titres, 6 pseudos (`ink`, `pixel`, `drip`, `aurora`, `board`, `holo`), 5 bannières (`drift`, `rain`, `quai`, `offset`, `fireworks`), 5 cadres (`film`, `bubbles`, `clock`, `peel`, `eclipse`), 6 badges (`hourglass`, `paw`, `shield`, `flag`, `skull`, `cyclone`).
    - Éditions limitées : champ `until` (catalogue et colonne SQL `catalog.until`). Après la date, `shop_buy` refuse, la boutique ne les montre plus qu'à ceux qui les ont ; exclues de la vitrine et du colis mystère. Noël : `x_noel_b`, `x_noel_f`, `x_noel_t` jusqu'au 5 janvier 2027.
    - **Lore commun avec le TCG (30 déc.)** : `games/carriere/lore.js` (55 événements, 14 légendes `leg_*`, badges, fins `rc` et `legende` à partir de 5 légendes). **Choix d'Adr** : pas de service jouable en plus (Formation et RSE n'existent que dans des événements), les tunnels sont un simple événement commun, le logiciel s'appelle « POPOdoc ».
    - **Carrières plus variées (31 déc.)** : `games/carriere/varie.js`. Jamais deux fois la même situation dans une carrière, thèmes espacés (`THEMES` : ajouter tout nouvel événement au bon thème), convocations qui reviennent = autre situation (`SUITES`). 19 événements, dont 10 pour la Direction (`exclusif` : il lui en faut au moins 22 à elle). En classée à partir de `VARIE_DES` ; toute règle de tirage nouvelle doit passer par une date, sinon l'étage ne joue plus la même carrière le jour de la mise en ligne.
    - **Équilibre des services** : `REGLAGES` et `MULT` dans `engine.js`. Un bon joueur doit marquer à peu près pareil partout (autour de 600 à 630) ; la Production est plus risquée, pas plus payante.
    - **Janvier 2027** : Chat et En direct sur la même page (`chat.js` + `mountFeed` de `fil.js`, `#/fil` ouvre le deuxième volet). Le fil ne s'écrit **jamais** dans le chat, et `groupFeed` regroupe les répétitions (×3). Accueil replié sur téléphone (`.fold`). Objectif de groupe versé tout seul (`_group_goal_check`, appelé par `notifs`), grand arbre du Verger (`_orchard_pay`), « Je cherche, je donne » (`pokepom_wishes`), choix comparés (`carriere_compare`), Conquête « Depuis hier » (`snap_prev`).
    - **Notifications sur téléphone** : cloche → déclencheur `push_send` (pg_net) → fonction Edge `supabase/functions/push` → `sw.js`. Éteint tant que `push_config.url` est vide. Pas de clé `service_role` : la fonction passe par `push_job` avec le mot de passe interne de `push_config`. Limites : 8 h à 22 h, 6 par jour, rien si le joueur est sur le site. Test : `npm run test:push`.
    - Le logiciel s'appelle **POPOdoc** dans Carrière (choix d'Adr, 30 déc.), même si les cartes du TCG disent autrement. Ne pas renommer.
    - `NOUVEAU_DES` (lore.js) : date à partir de laquelle la carrière **classée** utilise ce contenu ; le mode libre l'a tout de suite. À la mise en ligne, elle doit être un jour futur : le serveur garde le dossier du jour, un tirage différent serait refusé.
    - `carriere_submit` : plafond des distinctions 120 → 400 (SQL et démo), il y en a 253.
    - Téléphone : pendant la partie (`.cr-play`), stats compactes pour garder la question à l'écran.
    - SQL à coller : `maj-17-dec.sql` (ex-`maj-monop.sql`). Idées pas encore faites : bulles de chat, packs à -20 %.

23. **Carrière (17 déc. 2026)** :
    - **Dossier du jour** : en classée, les 4 choix de départ (service, domicile, tempérament, rapport à POPOdoc) sont tirés de la graine du jour (`dossierDuJour` dans `games/carriere/engine.js`, jamais un service verrouillé, domicile dans le budget). Affichés sur l'accueil Carrière et sur un écran « Ton profil d'embauche » avant de commencer. Le serveur garde la référence du jour dans `meta.carriere_dossier` (fixée par la première carrière classée envoyée) et refuse un dossier différent.
    - **Mode libre** : on choisit son dossier ; partie réelle (jeton, 30 s mini, score cohérent) → 1 Pomel pour 4 points, 1 000 par jour au plus (`_house_cap` 'm_carr_libre'). Classement de la semaine à part (meilleur score de chacun depuis lundi, `free_top` / `free_best` dans `carriere_today`).
    - Plafond Carrière : 5 000 Pomels par jour, classée et libre confondues (`_earn_today` 'carriere', dont 1 000 au plus en libre). Le SQL du 17 déc. remet les scores Carrière à zéro (`carriere_runs` vidé, registres gardés).
    - SQL à coller : `maj-17-dec.sql` (contient aussi les objets du Monop' et le seuil Battle Pass du RER ; remplace `maj-monop.sql`).

24. **Correctif « partie inconnue » (17 déc. 2026)** : dans `game.js`, relancer une partie pendant l'envoi du score précédent effaçait le jeton de la nouvelle partie (`token = null` après l'envoi), qui était ensuite refusée (« partie inconnue »), surtout au RER où on relance vite. Chaque partie garde maintenant son jeton (`cur.tokenP`, 3 essais si le réseau coupe). Si aucun jeton n'a pu être obtenu, message clair au lieu d'une alerte triche.
    - **Mise à jour automatique** (`lib/autoupdate.js`, appelé dans `main.js`) : chaque build écrit `version.json` (`__BUILD_ID__`, plugin dans `vite.config.js`). Au retour sur l'appli ou au changement de page (hors partie), le site se recharge tout seul s'il y a une nouvelle version ; pendant une partie, une pastille « Nouvelle version · mettre à jour ».
    - `rendre-scores-rer.sql` (facultatif) : valide les parties RER refusées pour ce bug dans les 7 derniers jours.

31. **Confort (28 déc.)** — styles dans `src/styles/confort.css` :
    - **Arrivée** (`lib/welcome.js`) : 3 étapes (relier la S3, une partie, un titre parmi `STARTERS`, `starter_pick`). L'état se lit sur le compte (`me.s3`, `stats.games`, `stats.starter`). La carte « Récupère tes 5 000 Pomels » reste à l'accueil jusqu'à la liaison ou « Je n'y jouais pas » (retenu sur l'appareil) ; le lien reste au profil.
    - **Accueil** : carte « À faire maintenant » = première ligne non faite (`todayList().now`, roulette exclue car le pomelo est à côté). Les lignes qui comptent viennent du serveur (`_day_items` → `day_state`) ; missions, Conquête et arcade sont « bonus ». **Coffre du jour** : 750 Pomels, `day_chest`, type `coffre`, hors objectif collectif.
    - **Pomels gagnés** : `profiles.won`, tenu par `_credit` via `_won(type, montant, libellé)`. Tout compte sauf les virements (choix d'Adr) et les remboursements ; paris et défis en net. Nouveau type qui rembourse → l'exclure dans `_won` (SQL) **et** `wonOf` (démo). C'est le classement général par défaut.
    - **Battle Pass** : un rattrapage par semaine (`bp_catchup`, `bp.catch`). La page montre 5 paliers, la grille est derrière « Tout voir ».
    - **Arrivée sur l'accueil** (`lib/recap.js`) : bilan de la semaine (lundi à mercredi, une fois), « Pendant ton absence » après 2 jours (`stats.away`, posé par `me()`).
    - **Jeux** : règles en images (`lib/pictos.js`, une entrée par jeu), fin de partie avec place et écart (`showEnd` dans game.js), gain dans l'écran de fin et plus en message. Vignettes `public/vignettes/<route>.webp` (640 × 400), une par nouveau jeu.
    - **Défi** : `openDuel(joueur, jeu)` (`lib/duel.js`) partout. **Partage** : `score_share` écrit `:score:jeu:valeur:` ; `chat_send` neutralise ce code s'il est tapé à la main. **Dépassé** : `_passed`, top 5 de la semaine, une fois par jeu et par jour.
    - **Boutique** : épingle (`lib/pin.js`, sur l'appareil), essai (`tryOn`), objets trop chers repliés.
    - **Menus** : barre du dessous cachée s'il n'y a qu'une page ; groupe d'une seule page = nom de cette page ; sur téléphone, `.gn-menu` (« Tetris ▾ ») remplace les pastilles. En-têtes courts et « ? » : `lib/help.js`. Modèles de missions et paris : `data/templates.js`.
    - **PokePom** : hors plein écran, seulement la carte, la croix et « ☰ Menu ».

## Prochaines améliorations possibles

1. Une vraie ouverture de l'Archipel sur le site : texte dans le guide et l'écran d'accueil PokePom.
2. Des animations d'entrée de porte (fondu) et des sons dans les pièces.
3. RER : suivre les premiers scores après la réouverture et ajuster `TUNE` si les records dépassent 1 000.

## Pomel Drive (`src/games/drive/`)

- 12 circuits (`tracks.js`, `TRACKS`), chacun aussi en version inversée (`<id>inv`, générée : `ALL_TRACKS`, 24 tracés). Un par semaine : `ROTATION` jusqu'au 3 janv. 2027, puis `ROTATION2` (12 circuits, puis les 12 inversés). Chaque circuit a une ambiance (`amb`) et un décor (`theme`) :
  - `ville` : quartiers 3D en .glb (public/drive) ;
  - `verger`, `vignes`, `port`, `corniche`, `foret`, `neige`, `desert` : décors procéduraux dans `scenery.js`, sans rien à télécharger.
- Une course = **un tour**, en 3 secteurs (temps intermédiaires et écart en direct avec le fantôme). Score = `timeBase` (12 000, soit 2:00) − chrono en centièmes.
- La longueur `len` règle le chrono. Pour vérifier, en local : `globalThis.__driveTrack = 'id'`, `__driveAuto = true`, puis `__driveSim(150)` après « Jouer » (la simulation passe aussi le survol et le compte à rebours). Avec la Citadine, le tour doit prendre entre 1:03 et 1:17 environ.
  - Le serveur refuse tout tour sous 0:30 (`max` 9 000) et toute partie de moins de 30 s (`score_submit` et la démo). Les voitures se débloquent à 1:30, 1:15, 1:10 et 1:05.
- Relief : les 5 circuits de janvier 2027 montent et descendent (3e valeur des points de `ctrl` = altitude ; les 7 anciens restent plats). `buildTrack` lisse le profil et donne `H` (altitude), `SL` (pente), `KV` (courbure) et `roadY(i, x, z)`. La route est toujours à plat en travers.
  - Tout ce qui se pose sur la route doit ajouter `roadY` ou `H[i]` : voiture et fantôme (`sit()`), caméras, traces, fumée, lampadaires, podium du garage.
  - Physique : `env.gx/gz` (poids dans la pente) et `env.load` (voiture allégée en haut d'une bosse, écrasée dans un creux) ; absents sur un circuit plat, où rien ne change.
  - Terrain : `liftField` (terrain.js) suit la route. Ville et port : sol plat, la route passe sur remblai puis viaduc (`buildDeck`, world.js).
  - Garder des pentes sous 12 % et environ 0 m à la ligne de départ (tribune et portique). Altitude changée = mettre à jour `climb` et `REF`.
- Rendu façon jeu de course réaliste :
  - `post.js` : rendu HDR anticrénelé, halo lumineux, flou de vitesse, étalonnage par ambiance (`GRADE`) ;
  - `sky.js` : ciel, nuages, nuit étoilée, lumière d'environnement des reflets ;
  - `terrain.js` : relief autour du circuit (champ de distance à la piste, collines, montagnes au loin), grande texture du sol peinte par le thème ;
  - `flora.js` : arbres, herbes et fleurs « à cartes » (une seule texture peinte au canvas), balancés par le vent.
- Garage (`garage.js`) : salle d'exposition dans l'image du jeu, ouverte par le bouton « Garage » de l'écran de départ. Le moteur montre la voiture choisie sur un podium (`showroom()`). Sur un cadre étroit, le panneau passe sous l'image.
- Course : survol du circuit (passable), compte à rebours, HUD (chrono, secteurs, écart en direct, compte-tours, minicarte tournante), arrivée au ralenti.
- Pas de nitro : Adr l'a fait retirer (déc. 2026).
- Physique (`physics.js`, sans Three.js, 240 pas/s) : fiches techniques par voiture (`SPEC` : masse, empattement, voie, centre de gravité, traction ou propulsion, rapports), courbe de couple (atmo ou turbo), boîte auto qui passe au meilleur moment, embrayage au départ, pneus « magic formula » avec sensibilité à la charge et cercle d'adhérence, transferts de charge, ABS, antipatinage, frein à main qui bloque l'arrière. La puissance vient de `accel` et la traînée est calculée pour atteindre `top`. Le garage s'en sert pour le 0 à 100. Après un changement, refaire les chronos en Citadine (1:03–1:18).
- Son (`audio.js`) : moteur synthétisé cylindre par cylindre dans un AudioWorklet (ordre d'allumage, échappement, admission, turbo, pétarades), régime et charge venus de la physique ; pneus, roulement, vibreurs, vent, chocs. Un profil par voiture (`PROFILES`).
- Réglages du son (`mixer.js`, bouton haut-parleur du HUD) : six curseurs (général, moteur, pneus, route et vent, chocs et bips, autoradio), retenus dans localStorage `pomel-drive-vol`, 100 % = volume d'origine. Chaque son d'`audio.js` se branche sur une voie de `bus`, jamais sur `out` directement. La course se met en pause (`api.paused` prévient la page pour la trace), le curseur touché fait entendre son bruit seul, reprise 1,2 s après la fermeture. M coupe toujours tout.
- Plein écran immersif (`immersive: true`) : le jeu prend tout l'écran sans colonnes autour (bouton ⤢ de l'image, ou téléphone tourné à l'horizontale). Vrai plein écran du navigateur quand il existe ; sur iPhone (Safari ne sait pas), le jeu couvre la page et un message conseille d'ajouter Pomel à l'écran d'accueil.
- Au doigt : joystick qui se place sous le pouce gauche (droit en gaucher), gauche/droite dosable pour tourner, vers le bas pour freiner ; accélération automatique ; FREIN et FAM sous l'autre pouce, compteur au-dessus.
- Aides de conduite (physics.js) : contre-braquage assisté (les roues suivent la glisse, plafonné à 20°, amorti par la rotation ; on sort d'une dérive en accélérant). L'aide à la stabilité vise le braquage du pilote seul (`st.sd`), jamais le contre-braquage assisté, sinon la voiture repart dans l'autre sens en fin de dérive, cercle d'adhérence adouci et antipatinage qui laisse au moins 60 % de la motricité en virage.
- Relance de dérive (`DRIFT`, physics.js) : une vraie glisse au frein à main (8 à 45°) charge `st.dq` ; frein à main lâché et gaz remis, elle pousse la voiture et donne un peu d'adhérence. Toucher le mur, freiner ou partir en tête-à-queue la vide. Compteur vert pendant l'effet. Ne pas monter `grip`/`push` sans vérifier que zigzaguer en ligne droite reste perdant.
- Recommencer tout de suite : bouton ↻ du HUD, Entrée (ou Retour arrière), Start ou Select sur la manette. Sur l'écran de départ, Start ou A lance la course (`padMenu()`). Le moteur appelle `api.restart()`, la page relance une partie neuve.
- Trois pages (onglets de `games/drive/modes.js`) : `pomel-drive` (semaine), `pomel-drive-defi` (défi du jour), `pomel-drive-libre/<circuit>` (entraînement : ni Pomels ni classement de la semaine, mais records et médailles). Choix du circuit : `circuits.js` (sans Three.js).
- Records par circuit : le jeu envoie ses chronos par `drive_submit` (mode drive, drivedefi ou libre ; il appelle `score_submit` pour les deux premiers), puis le tracé par `drive_record_ghost`. Table `drive_records` (un meilleur tour par joueur et par circuit, jamais remis à zéro, effacé par « Effacer ses scores »). Lecture : `drive_lb`, `drive_records_all`. La table `drive_tracks` vient de `tracks.js` par build-sql : nouveau circuit = `npm run sql` et relancer le schéma.
- Médailles (`REF`, `MEDAL_K` dans tracks.js) : or 91 %, argent 97,5 %, bronze 106 % du temps d'un pilote simulé en Citadine. Nouveau tracé ou physique changée = refaire `REF`.
- Adhérence par circuit : `grip` dans tracks.js (neige 0.86, chaussée humide 0.95), appliqué à la fiche de la voiture dans `setupCar()`, jamais dans physics.js. Changer `grip` périme les fantômes du circuit (il est dans `SIG`), mais pas les records.
- Fantôme : sur l'écran de départ, « Mon record » (gardé sur l'appareil), « N°1 », « Juste devant » ou un joueur au choix (`drive_ghost_list`, puis `drive_ghost_of` pour le tracé choisi ; de la semaine, du jour ou du circuit selon la page ; flèches de la manette pour changer). Après un score accepté, le jeu envoie le tracé du tour (`drive_ghost_save`) : le serveur ne le garde que s'il colle au meilleur chrono de la semaine (une image par 0,1 s). `drive_ghost_top` renvoie le n°1 et son tracé (`p_game` : drive ou drivedefi ; colonne `week` = semaine, ou 'D' + date pour le défi) ; le fantôme prend la voiture du tour enregistré.
- Réglages du garage (`TUNING`, cars.js) : chaque point agit par `up` (top, accel, grip, steer), et `carStats` additionne. La vitesse de pointe seule ne sert à rien (elle allonge les rapports) : le Moteur donne aussi de la puissance. Repère mesuré : un réglage à 4 points = 1,2 à 2,8 s au tour, tous les kits (8 points) = 4 à 5 s.
- `cockpit.js` : vue conducteur (3e vue, touche C ou X à la manette). Réglages par voiture dans `pov` (cars.js, commentés en tête de cockpit.js) : place des yeux, volant détaché du modèle qui tourne, compteurs réels posés sur ceux du modèle, caches sur les marques. La Citadine n'a pas de planche de bord dans son modèle : elle est fabriquée ici.
  - Autoradio (`radio.js`) : touche T ou bouton ♪, N morceau suivant, croix de la manette. Pour ajouter un morceau, déposer un fichier `Artiste - Titre.mp3` dans `public/drive/radio/` puis refaire un build : la liste vient de `virtual:drive-radio` (vite.config.js). Dossier vide : une boucle fabriquée par le code. Seulement des morceaux dont on a les droits, le site est public.
  - Vitres, pilote et rétroviseurs ne changent que dans cette vue (`car.pov.show`) ; intro, arrivée et garage restent vus de l'extérieur. Une nouvelle voiture sans `pov` prend la vue rapprochée.
- `fx.js` : fumée des pneus (quatre volutes dans `public/drive/fumee.webp`, qui tournent, s'effilochent avec l'âge et se fondent dans le sol), étincelles contre le muret, feux arrière. Manette gérée dans `engine.js` (`gamepad()`). En local, `__drive.devCam = [x, y, z, visée x, y, z]` fixe la caméra pour les captures.
- **La guerre des écuries** (nouveauté `drive_ecuries`, `later` : cachée jusqu'à Admin → Ouvertures ; un admin peut l'essayer, rien n'est compté) :
  - Un groupe = une écurie. Chaque partie vaut 1 à 100 points (`ECURIE_MODES` de `ecuries.js`, à garder identique à `_ecurie_pts` en SQL). Comptent les 3 meilleurs résultats par mode et par pilote, et les 3 meilleurs pilotes. Lundi (`_ecurie_settle`, appelé par `_tick`) : 10 000 Pomels dans la cagnotte de la première, s'il y a eu au moins 2 pilotes.
  - Le jeu envoie ses scores par `drive_mode_submit` (qui appelle `score_submit`), le classement vient de `ecurie_board`, les couleurs de `ecurie_livery` (chef seulement). Page `pages/ecuries.js` ; onglets communs dans `games/drive/modes.js`.
  - **Drift** (`drivedrift`, `api.drift` dans engine.js) : `driftSheet()` (physics.js) passe la voiture en propulsion avec le bloc `GLISSE` ; les autres modes ne passent jamais par là. Points dans `drift/score.js` (sans Three, donc testable avec node). Test en local : `__driveAuto = 'glisse'`, série en cours dans `__drift`.
  - **Poursuite** (`#/pomel-drive-poursuite`, jeu `drivechase`) : `chase/brain.js` décide de tout (voitures de la Brigade des Contrôleurs, barrages, jauge « contrôle », points ; sans Three.js, donc testable avec node), `chase/brigade.js` montre. Fin à l'amende ou après 150 s (`SERVICE`). Un barrage laisse toujours un passage et personne n'est jamais renversé : le contrôleur saute de côté. Replacer la voiture fait monter la jauge. Maximum d'écurie à 15 000 points.
  - **Course en direct** (`#/pomel-drive-course`, jeu `drivecourse`) : un tour à six. `race/salon.js` (salon `api.room`, 12 s d'attente, 45 s après un appel dans le chat ; un hôte tire la grille, l'orage et l'heure de départ ; tout ce qui vient du réseau passe par `cleanLook`), `race/field.js` (peloton, aspiration, contacts, points ; sans Three, testable avec node), `race/pilots.js` (pilotes du jeu qui complètent la grille), `race/rivals.js` (voitures et noms), `race/podium.js`.
    - Chacun simule sa voiture, l'hôte simule aussi les pilotes du jeu ; si l'hôte part, un autre reprend. Le chrono est l'heure réelle depuis le feu vert : pas de pause en direct. Un joueur muet trop longtemps sort du classement.
    - L'aspiration baisse la traînée sur la fiche (`V.CdA`), jamais dans `physics.js`. Maximum d'écurie à 9 000 points. Test à plusieurs : deux onglets. `__field` = état du peloton.
  - **Voiture de championne** (`championne` dans cars.js, `prize: true`) : prêtée jusqu'au lundi suivant aux pilotes de l'écurie qui a gagné. `_ecurie_settle` note les pilotes dans `ecurie_champions`, `_me_view` renvoie `drive_champion`, `ownedCars(me)` l'ajoute aux voitures. Jamais vendue, pas tirée au défi du jour (`SHOP_CARS`), aussi bonne que la meilleure du garage mais pas plus. Vitrine 3D sur la page des écuries : `vitrine.js`. Modèle « Car Concept » (Khronos, CC-BY 4.0), refait avec `scripts/voiture-championne.py`, `voiture-legere.py` (réglages `1 0.3`) puis `glb-compacter.mjs` ; ses logos ne sont pas couverts par la licence, ils sont retirés.
  - **Orage** (`storm.js`) : environ une partie sur deux, dans tous les modes d'écurie ; neige sur les circuits enneigés. L'adhérence baisse sur la fiche de la voiture (`setSheet`), jamais dans `physics.js`.
  - **Ralenti télé** (`replay.js`) : la partie est enregistrée 20 fois par seconde ; à la fin, `endParty` rejoue le meilleur moment (ou les dernières secondes si on s'est fait prendre), puis l'écran de score. Une touche passe. « Animations réduites » : caméra fixe, éclairs sans flash.
  - **Voitures légères** (`public/drive/leger/`, faites avec `scripts/voiture-legere.py` dans Blender) : à utiliser dès qu'il y a plusieurs voitures à l'écran, avec `mergeCar` (`light.js`) qui réunit les pièces par matière.
  - En local : `__driveAuto = 'fuite'` ou `'glisse'` ou `'1'` (pilote automatique), `__driveStorm = 10` (orage à 10 s), `__chase` (état de la poursuite).
  - Ajouter un mode : chercher `drivechase` partout (ecuries, modes, engine, pictos, game, routes, catalog, roadmap, demo-server, SQL, tests).
  - **Déco** (`livery.js`, objets `car_d_*`, réglage `setup.deco`) : motif, numéro et couleurs d'écurie dessinés au canvas puis projetés sur la carrosserie (dessus et côtés) dans le shader des peintures, donc valable pour n'importe quel modèle. Jantes = rond intérieur de la roue. Un nouveau motif = une entrée dans `MOTIFS` + un objet du catalogue + son prix en SQL (`npm run sql`).
- **La Course aux Pomelos** (formule de l'onglet « En direct », pas un onglet à part : `LIVE` dans modes.js ; `#/pomel-drive-pomelos`, jeu `drivepomelo`, nouveauté `drive_pomelos`, `later`, après `drive_ecuries`) : la course en direct (`api.pomelos` dans engine.js, même salon, même peloton) avec des cagettes à ramasser et des objets.
  - `race/items.js` : toutes les règles (tirage selon la place, effets, barrage, points ; sans Three.js, testable avec node). Chacun décide pour sa voiture, le meneur pour les pilotes du jeu ; tout passe par de courts évènements (`take`, `put`, `hit`…) nettoyés par `cleanEvent`. `race/items3d.js` montre la piste, `race/items-hud.js` la case d'objet et les mails.
  - Aucun objet n'accélère : ils ralentissent, font glisser, gênent ou protègent. Toutes les voitures ont la même fiche (Compacte d'origine, `EVEN` dans `setSheet`) : le garage n'y change que le style. Le jus baisse l'adhérence sur la fiche, jamais dans `physics.js`.
  - Pas de chrono ni de médaille : place + 150 par adversaire touché (10 au plus) + collègues battus. Maximum d'écurie à 8 000 points. Niveau des pilotes du jeu : 4e argument de `makeGrid`.
  - En local : `__itemForce = 'peau'` force mon tirage, `__items` = état des objets. Un onglet jamais affiché ne démarre pas sa course : le montrer une fois avant un test à deux.
- **Carrosserie** (`kit.js`, objets `car_k_*`, nouveauté `drive_garage`) : bas de caisse, aileron, avant, arrière, toit. Pièces dessinées par le code à partir des mesures `kit` de chaque voiture (cars.js), finition gratuite (`setup.deco.fini`). Esthétique seulement. Nouvelle pièce = `KIT_IDS` + son dessin + un objet du catalogue + `npm run sql`. **Objets de toit** : vrais modèles 3D (`toit.js`, `public/drive/toit/*.glb`, 90 à 180 ko), faits en local : une image sur fond uni (Z-Image), passée en 3D par ComfyUI (TRELLIS.2) avec `scripts/objet-3d.py`, puis allégée par `scripts/objet-3d-alleger.py`. Un nouveau = le fichier + une ligne dans `TOITS` (taille, sens) + un objet `car_k_t*`. Chargés à la demande ; `createLivery().set()` attend qu'ils soient posés (à attendre avant `mergeCar`).
- **Grande personnalisation** (nouveauté à part `drive_garage`, `later`, après `drive` : elle ouvre TOUTE la déco, `car_d_*` et `car_k_*`, sans les modes ; voiture de championne, fanion et autocollant d'écurie attendent `drive_ecuries` ; objets `car_k_*`, esthétique seulement) : au garage, quatre onglets Méca / Déco / Pièces / Effets rangés par familles (`SUBS` dans garage.js ; l'ancien garage reste tel quel tant que la nouveauté est fermée). Un clic essaie, la barre du bas achète (`tryHtml`), la vue tourne vers la pièce (`LOOK`, `showroom({ look, demo })`). `extras.js` : plaque, jantes, antenne, rétroviseur, tableau de bord, phares, vitres, hauteur ; `cleanExtras` filtre tout ce qui vient du réseau. `plaque.js` : 8 caractères, mots interdits vérifiés à la saisie ET à la réception. `stickers.js` : autocollants, images détourées dans `public/drive/stickers/` (un nouveau = un webp transparent de 512 px au plus + une entrée dans `STICKERS` avec son rapport largeur/hauteur + un objet `car_k_s_*`) ; les `hidden` se gagnent (`earnedStickers`, calculé depuis le profil, jamais en vente). Ils se posent où l'on veut : `setup.stk[voiture]` (8 au plus), `decal.js` les projette sur les triangles de la caisse (position en fraction des mesures : même rendu sur le modèle léger des adversaires), `sticker-edit.js` gère le geste au garage, `cleanStickers` filtre le réseau. `marks.js` : traces de pneus, un ruban par roue, un style = une entrée dans `STYLES` + un objet `car_k_u*` (catégorie `traces`) ; joueur, adversaires et ralenti. `bits.js` : traînées et effets d'arrivée (un appel de dessin par sorte) ; avec un effet, l'arrivée passe devant la voiture (`.dh.fete`). Klaxons : `honk` dans audio.js, touche H, message `h` du salon (un par seconde au plus). Nouveau choix = l'identifiant dans le module + une ligne dans catalog.js + `npm run sql`. Les mesures par voiture sont dans cars.js (`kit`, `pov`, `plaque`).

## Économie (repères)

- **Cadeau de Noël 2026** : 25 000 Pomels, une fois, à partir du 25 décembre à minuit (`me.noel` = 'soon' avant, compte à rebours sur l'accueil), pour les inscrits avant le 25, jusqu'au 5 janvier inclus (`noel_claim`, `_noel_state`, `me.noel` ; écran `src/lib/noel.js`, ouvert depuis l'accueil). Type `noel` hors objectif collectif. À retirer ensuite.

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
25. **Pomel Drive — couper le son** : bouton haut-parleur `.dh-snd` dans le HUD (à gauche du plein écran) + touche M, état retenu dans localStorage `pomel-drive-mute` (`setMuted()` dans `src/games/drive/engine.js`).
26. **Touches tactiles & paysage (18 déc.)** : les jeux déclarent `pad: { kind, l, r }` (games/common.js : `PAD_CROSS`, `padBtn`) — l = pouce gauche (déplacements), r = pouce droit (actions). game.js range `.dpad > .dp-l / .dp-r` ; CSS « Touches tactiles » dans pages.css (portrait : sous le jeu, coins ; paysage : grille scores | jeu | boutons, `.game-hud`/`.dpad` en `display: contents`). Téléphone tourné à l'horizontale (`(hover:none) and (orientation:landscape) and (max-height:520px)`) → plein écran auto (`setFs(true, soft)`), retour en portrait → page normale. Bouton ⇄ gaucher (`.lefty`, localStorage `pomel-gaucher`, partagé avec PokePom et Drive). Partie en cours sur tel : `html.game-run` cache la barre du bas et remonte les toasts sans bloquer les doigts. Drive : FREIN/FAM au pouce droit, compteur à gauche (inversé en gaucher). PokePom : croix sur tout appareil tactile, marche en continu au doigt maintenu, mode paysage `html.pm-land` (barres masquées, carte à la hauteur, croix fixe sur le côté, `pmS4Fit()` recadre la carte).
27. **22 déc. — Drive, économie, menu, admin** :
   - Drive : murs (choc selon l'angle `keep = 1 − min(0.92, 0.02 + 3.2·sin^1.4)`, frottement 1.8/s, moteur qui cafouille `st.stun`, voiture replacée après 1,5 s coincée) ; validé avec le pilote auto (`window.__driveAuto = 'mur'` vs pilote propre, DEV seulement) : taper les murs est plus lent sur tous les circuits testés. Fantôme : 20 images/s (`GDT`), lissé (position + cap), s'efface près de toi, lié à la forme du circuit (`SIG`) ; les vieux fantômes sans signature sont gardés s'ils partent bien de la ligne.
   - Défi du jour : top 3 de la veille payé dans `_tick` (meta `day`, type `defi_jour`, 1 000 / 600 / 300) + notification `prime`. Primes hebdo 3 000 / 2 000 / 1 500 / 750 + une notification récap par joueur.
   - Économie : gains des jeux +25 à +60 %, plafonds 6 500 (défi 2 600), roulette même moyenne (≈ 2 140) mais 2 500 à 28 % au lieu de 52 %. Objectif : un gros joueur (10 % du haut) s'offre tout le catalogue en ~1 an.
   - Menu : `GROUPS` dans routes.js (Arcade, Aventures, Progression, Détente) → un onglet par groupe + pastilles en haut de page (`groupNav` dans le shell) ; l'onglet mène à la dernière page visitée du groupe. Univers « Groupes » (Mon groupe, PFC, Marché Noir), visible dès qu'une de ses pages est sortie. Missions passe dans Jouer › Progression. Accueil : liste « Aujourd'hui » (`todayList`), en premier sur téléphone.
   - Admin › Statistiques : `admin_daily` (créés/dépensés par jour, semaines, sources) + `admin_tx_export` (CSV).
28. **23 déc. — fusion Drive** : le lot 27 était parti d'une version d'avant `physics.js` / `audio.js` et les avait débranchés ; tout est refusionné. Toujours repartir du dernier `main` avant de modifier Drive. Le muret reste dans `engine.js`, la conduite dans `physics.js` (pas de multiplicateur d'adhérence). Fantôme : 20 images/s sur l'appareil, une sur deux envoyée au serveur (`drive_ghost_save` attend 10 images/s).
29. **Retours de joueurs (23 déc.)** :
    - **Roulette** : `holdMe()` (lib/store.js) retient l'affichage du profil et du solde pendant le tirage ; `release()` à l'arrêt du fruit, en cas d'erreur ou si on quitte la page. À réutiliser pour toute animation dont le serveur donne le résultat d'avance.
    - **PokePom, défilement** : `window.PM_SCROLL` garde la position de la page sur la carte ; `pmGoTo('home')` y revient (combats, bâtiments).
    - **PokePom, plein écran** : classe `html.pm-fs` (pages/pokepom.js + fin de pokepom.css). Vrai plein écran demandé sur `<html>` (les dialogues sont dans `<body>`), repli CSS sur iPhone. Taille de la vue : `camSize()`.
    - **PokePom, guide d'histoire** (`guide`, `guideTarget`, `questMark` dans pommon-s4.js) : objectif sur la carte, bulle « ! » sur le personnage, flèche avec le nombre de cases vers la cible ou vers le passage de la bonne région.
    - **Fantôme de Drive** : remettre les 3 axes de `rotation` (une copie de voiture tournée de plus de 90° arrive avec x et z à 180°).
30. **PokePom : santé, objets, pension, joueurs visibles, décors peints (23 déc.)** :
    - **Santé** : `inst.hpr` (part de vie, 0 à 1, absent = pleine forme) sur chaque PokePom. Combats sauvages, arènes et histoire (`bs.keepHp`) la lisent (`pmTeamFighters`) et l'écrivent (`pmKeepHp`). Ligue, Tour, raids et PvP : équipe toujours au complet. Soin : `pmS4Heal()` (Centre) ou baies. Équipe entière K.O. : réveil au Centre (`wakeUp`).
    - **Objets au sol** : `hiddenKind` limite chaque carte à 1 objet + 3 bourses (20 à 60 Pomels, une fois) + 4 buissons de baies (soin de 35 %, repoussent chaque jour, 12 par jour au plus). Le plafond de 5 000 Pomels par jour pour tout PokePom reste dans `_earn_today` (SQL) ; un message prévient quand il est atteint.
    - **Pension** : `EGG_EVERY` 1 200 pas, `EGG_HATCH` 2 000 pas, `EGG_DAY` 3 œufs par jour.
    - **Joueurs sur la même carte** : `api.room(nom, onMsg, onReady)` = salon Realtime « broadcast » (aucune écriture en base ; entre onglets en local). Côté jeu : `netTick`, `drawPeers` ; un message au plus toutes les 300 ms, seulement si on bouge, et un rappel toutes les 12 s.
    - **Décors peints** : images dans `public/legacy/art/` (`t_` sols, `s_` arbres, `b_` bâtiments, `p_` décors, `a_` fonds de combat), générées en local avec ComfyUI (z_image_turbo) puis détourées. Dessinées à la fin de `pommon-hd.js`, chargées à la demande ; sans image ou en graphismes légers, l'ancien dessin sert de repli. Image modifiée = monter `ART_V`. Nouvelle couleur de sol = l'ajouter à `TEXOF`.
    - **Personnages peints** : `c_hero`, `c_man`, `c_woman`, `c_prof` (trois vues de 300 px : face, profil gauche, dos). `person()` choisit l'image (`kindOf` : casquette = joueur, sinon `look.g` 'f' / 'm' / 'prof', donné par `whoIs(nom)` dans pommon-s4.js), reteint haut, cheveux et casquette (`dye`) et fabrique la marche (`figure`). Tout nouveau PNJ : ajouter `g` à son `look`, ou son nom dans `whoIs`.
    - **Perspective** : tout ce qui est debout est vu bien de face, un peu d'en haut, toit compris ; jamais de bâtiment en biais (vue isométrique). Pour générer un nouveau bâtiment, partir d'un dessin simple de la forme (img2img) : sans guide, l'IA le met de travers. Objets : tables `PROPS` et `DECO` ; moulin et grande roue = une partie fixe + une partie qui tourne.
    - **Région 3 (ville)** : `PMHD.city()` dessine tous les quartiers (rails, toits, canal, catacombes, serres) ; `r3Tile` l'appelle d'abord et garde l'ancien dessin en repli. Wagons et péniche : une seule image, dessinée par leur première case visible.
    - **PokePoms en 3D** (`legacy/pommon-mon.js`) : une image par PokePom dans `public/legacy/mon/<id>.webp` (320 × 320, fond transparent, **tournée vers la gauche**, pieds en bas). Remplace `drawPokePom` et `drawPokePomSilhouette` partout ; ton PokePom est retourné en combat ; le chromatique est calculé (teinte tournée). Nouveau PokePom = ajouter son image, sinon l'ancien dessin en pixels revient. Image modifiée = monter `MON_V`. Le fichier doit rester dans `LEGACY` (`vite.config.js`).
    - **Animations de combat** (`legacy/pommon-fx.js`, chargé en dernier) : table `FX`, **une entrée par attaque de `PM_MOVES`** (nouvelle attaque = nouvelle entrée, sinon elle prend celle de Lutte). Le moteur calcule tout le tour d'un coup ; `pmExecuteMove` et `pmApplyEndOfTurnEffects` sont enregistrés (`REC`) puis rejoués : barre de vie, journal, K.O., PokePom suivant et écran de fin attendent l'impact (**ne jamais montrer le résultat avant**). Toucher le terrain = passer. En combat entre joueurs, le tour est relu dans le journal (`readLog`) : ne pas changer les phrases de `pmEventToText` sans l'adapter. Animations réduites : effets gardés, sans secousse, éclair blanc ni élan. Sons par type : `FXS` dans pommon-s4. Dessins : effets peints par l'IA locale (`public/legacy/fx/*.webp`, fond noir détouré), animés par `pic` (image posée), `stream` (jet lanceur → cible), `fly`, `boom`, `cutp` ; chargés au début du combat pour les seules attaques présentes (`preload`). **Image remplacée sous le même nom = incrémenter `FXV`.**
    - **Fluidité de la carte** : toujours lancer la boucle par `pmMapLoopStart()` (jamais un `requestAnimationFrame(pmRenderMap)` à part : les boucles s'ajouteraient). Le monde est dessiné dans `PMHD.scene`, puis incliné vers l'écran ; après `tilt`, l'échelle est celle de l'écran, pas de la scène. `PM_SLOW` (0 à 3, gardé dans `sessionStorage`) baisse seul la qualité si l'appareil ne suit pas. Ne jamais redessiner à chaque image depuis une toile `willReadFrequently` (lente sur Mac) : la recopier d'abord sur une toile normale. `hiddenFloor` saute les sols qui seront recouverts.
    - **Plein écran sans défilement** : `lib/pokepom-fit.js` resserre l'écran, ou le tourne en pages si c'est une longue liste ; le combat et les bâtiments ont leur mise en page dans `pokepom.css`. Un nouvel écran du jeu en profite tout seul.
    - **Familles** : une évolution garde l'espèce, les couleurs et le signe distinctif de sa petite forme, en plus grand et plus orné. À vérifier côte à côte avant d'ajouter une image.
    - **Le type se lit tout de suite** : `pommon-mon.js` dessine autour de chaque PokePom un halo de couleur et des particules selon son type (`AURA`, `DRAW`), plus des rayons derrière les légendaires. Fixe dans les listes, animé en combat, coupé si le réglage « animations » est sur « réduites » (`data-motion`).
    - Changer une image de `public/legacy/mon` = monter `MON_V`.
    - **Portes toujours visibles** : `openFronts` (pommon-s4, au chargement des cartes figées r1–r4) déplace une maison qui en masque une autre et retire les arbres plantés devant une porte ; `h.k0` garde l'ancienne position pour les habitants. `TALL` = hauteur peinte / largeur de chaque bâtiment, à mettre à jour si une image change.
    - Ce qui passe devant ton personnage devient transparent (`veil` dans pommon-hd, position dans `window.PM_SEE`).
- **TCG Pomel (28 déc., pas encore sorti)** : jeu dans `src/games/tcg/` (moteur pur, collection, interface dans un shadow root), page `src/pages/tcg.js`, images dans `public/tcg/cartes/`. Tout ce qui touche à la collection passe par les fonctions SQL `tcg_*` (tirage, Pomels, Confettis, decks). Nouveauté `tcg` avec `later: true` : invisible pour les joueurs, essayable par un admin ; pour la sortir : Admin, Ouvertures, « Ouvert ». Cartes modifiées = relancer `npm run sql`. Tests des bots : `node scripts/tcg/bots.mjs 30`. Adr a validé la mise en ligne des cartes le 28 déc.
  - **30 déc.** : habillage refait dans le style des cartes (plaques, violet nuit et or ; visuels `public/tcg/{booster,coffret,accueil}.webp` et `_dos.webp`), `opening.js` (ouverture animée), `demo.js` (démo guidée écrite d'avance, sans récompense), duel en plein écran avec flèches d'attaque (`forecast` dans le moteur) et tour du bot rejoué action par action (`aiPlan`). Dans l'album, une carte pas obtenue ne montre que son dos et son numéro. Avant l'ouverture, un admin joue en **mode test** (`state.test`) : gratuit, effacé à la sortie. Animations : la classe `calm` suit le réglage du site (`data-motion`).
- **Retours des joueurs (29 déc.)** :
  - Groupes : 5 membres au plus (`group_join`), le chef peut renommer (`group_rename`, 5 fois par jour).
  - PFC : une seule partie par jour et par joueur. `_pfc_used` (SQL) / `pfcUsed` (local) : un défi lancé compte le jour de l'envoi (rendu s'il est annulé), un défi accepté le jour de la réponse. `pfc_last` ne sert plus à limiter.
  - Proverbe du jour : grand bloc sur l'accueil (`quoteHtml`, `.quote-day`), réactions sur place.
  - Drive : `light` sur un circuit (tracks.js) surcharge son ambiance, plus `vignette`, `beam`, `beamFar` (phares). Autoradio : `SOUNDCLOUD` (radio.js) = morceaux joués par le lecteur officiel dans un cadre invisible ; pas de téléchargement, pas de filtre possible, retirés si le navigateur refuse, et jamais proposés sur iPhone/iPad (Safari exige un doigt sur le lecteur).
  - PokePom, touches : `pmKeyDir(e)` lit `e.key` (la lettre), jamais `e.code`, sinon ZQSD devient WASD en AZERTY.
  - PokePom, joueurs : `legacy/pommon-joueurs.js` (listé dans `LEGACY`) : bulles, échange, défi amical, profil. Messages par `window.PMNET.send`, reçus par `pmPeerMsg` : ne jamais faire confiance à leur contenu (listes fermées, `esc`). Celui qui propose crée le combat (`pvpInitChallenge`) ; l'autre attend que son `currentBattleId` arrive du serveur.
  - PokePom, combats entre joueurs (31 déc.) : `legacy/pommon-duel.js` (listé dans `LEGACY`). Même écran que le combat classique (`_pmBattleState` en mode `pvp` → `pmRenderBattle`). Choix simultanés dans `pokepom_battles_actions/<id>/<p1|p2>`, combat dans `pokepom_battles/<id>` (`v: 2`, `step`). Un navigateur calcule l'étape (`compute`), l'autre la **rejoue** : tout hasard passe par `Math.random` graine `id:step`, et le moteur ne doit rien lire d'autre que les deux équipes, sinon les écrans divergent. `live` (défi accepté sur la carte) : 60 s par choix, 3 absences de suite = fin.
