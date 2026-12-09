# Pomel — Saison 4 · Agrume

La plateforme de jeux interne, version 4. DA Agrume, nouveaux jeux (Carrière classée, Conquête du réseau, RER Runner), tous les jeux et modes de la S3, et une économie gérée côté serveur.

## Lancer en local

```bash
npm install
npm run dev
```

Sans configuration Supabase, le site tourne en **mode démo** : tout est simulé dans le navigateur, avec des joueurs fictifs. Pratique pour tester la DA et les jeux.

## Brancher Supabase (le vrai serveur)

1. Crée un projet gratuit sur [supabase.com](https://supabase.com).
2. **Authentication → Sign In / Providers → Email** : désactive « Confirm email » (les comptes utilisent un pseudo, pas un vrai e-mail).
3. **SQL Editor** : colle tout le contenu de `supabase/schema.sql`, puis Run. Le script peut être relancé sans perdre de données.
4. **Project Settings → API** : copie l’URL du projet et la clé `anon` (publique).
5. En local : copie `.env.example` en `.env.local` et colle les deux valeurs.
6. Sur GitHub : **Settings → Secrets and variables → Actions → Variables**, crée `SUPABASE_URL` et `SUPABASE_ANON_KEY`.

## Sortie progressive (feuille de route)

Au lancement, seul le socle est ouvert (roulette, arcade, chat, boutique, profil…). Le reste s’ouvre au fil de la saison, défini dans `src/data/roadmap.js` :

- **à sa date** : jour J + `day` (le jour J est fixé au premier passage de `schema.sql`) ;
- **plus tôt** si l’étage gagne ensemble `goal` Pomels (virements et bonus exclus) ;
- **à la main** : un admin force « Ouvert » ou « Fermé » depuis la page `#/admin`.

Pour devenir admin, une fois ton compte créé : SQL Editor → `update profiles set is_admin = true where pseudo = 'TonPseudo';`. Depuis `#/admin`, tu peux aussi changer le jour J (par exemple le matin du lancement). Après une modification de `roadmap.js`, relance `npm run sql` et recolle `schema.sql`.

## Déployer sur GitHub Pages

**Settings → Pages → Source : GitHub Actions**. Chaque push sur `main` construit et publie le site (`.github/workflows/deploy.yml`).

## Archive de la saison 3 (Wrapped S3 + liaison des comptes)

1. Console Firebase du projet `pomel-saison3` → Realtime Database → ⋮ → Exporter JSON.
2. `npm run import:s3 -- chemin/vers/export.json` → génère `supabase/s3_import.sql` (27 comptes, sans le compte système RoiPomel).
3. Colle ce fichier dans le SQL Editor de Supabase **après** `schema.sql`, puis Run. Les anciens mots de passe y sont déjà hachés (bcrypt) ; le fichier reste ignoré par git par précaution.

Ce que récupère un joueur qui relie son compte : son Wrapped S3 (records et rang par jeu, rival PokePom, titres maison…), son avatar S3 s’il n’en a pas encore dessiné un, le titre « Vétéran All Star » plus « Top 10 / Podium / Champion·ne All Star » selon son rang, et 5 000 Pomels. Cinq essais de mot de passe par heure maximum.

## Structure

```
src/
  api/          index.js (client unique) · demo-server.js (serveur démo) · rules.js
  data/         catalog.js (prix, objets, jeux) · network.js (gares, lignes, équipes)
  games/        snake, rer, flappy, tetris, g2048 · carriere/ (données + moteur)
  pages/        une page par écran
  three/        le pomelo 3D (procédural, WebGL pur, ~7 Ko gzip)
  shell/        barre du haut, navigation, badges
  styles/       DA Agrume (tokens, composants, pages)
legacy/        pommon.js : PokePom S3 · pommon-s4.js : extension S4 (Région 3, histoire, légendaires, 22 PokePoms en pixel art généré). Minifiés au build.
supabase/       schema.sql (généré) · parts/ (sources) 
scripts/        build-sql.mjs · test-sql.mjs · import-s3.mjs
```

## Sécurité

- Tous les gains et dépenses passent par des fonctions SQL `security definer` : le navigateur ne peut pas modifier un solde.
- Les tables sont en lecture seule côté client (RLS), sauf ce qu’il faut pour le temps réel du chat, du fil et du PFC.
- Les jeux à score et PokePom sont plafonnés à 5 000 Pomels par jeu et par jour.
- Limite connue : les scores d’arcade et de Carrière sont envoyés par le navigateur. Le plafond limite la triche, mais un score impossible peut encore arriver au classement. Étape suivante prévue : rejouer la Carrière côté serveur à partir de la graine et des choix.

## Tests

```bash
npm run sql        # régénère supabase/schema.sql après modification du catalogue
npm run test:sql   # rejoue ~180 vérifications sur un Postgres embarqué (pgcrypto inclus)
```
