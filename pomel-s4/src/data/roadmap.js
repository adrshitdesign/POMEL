// ═══════════════════════════════════════════════════════════
// FEUILLE DE ROUTE DE LA SAISON
// Au lancement, seul le socle est ouvert. Sur 4 semaines, en jours ouvrés
// (lancement un vendredi : J+3 = lundi). Chaque nouveauté s'ouvre :
//   1. à sa date (jour J + day), OU
//   2. plus tôt si l'étage atteint ensemble l'objectif de Pomels gagnés, OU
//   3. quand un admin la force (ouverte ou fermée).
// Les mêmes valeurs sont copiées côté serveur par scripts/build-sql.mjs.
// ═══════════════════════════════════════════════════════════

// Types de gains qui ne comptent pas pour l'objectif collectif
// (argent qui change juste de poche, ou cadeaux de bienvenue)
export const COLLECTIVE_EXCLUDED = ['transfer', 'welcome', 'veteran', 'noel', 'marche', 'hotel', 'coffre'];

export const FEATURES = [
  { id: 'battlepass', hint: 'Cent marches. Une par jour, pas plus.', name: 'Battle Pass', icon: 'star', day: 3, goal: 330000, routes: ['battle-pass'],
    pitch: '100 paliers, un défi par jour, des titres et des effets qu’on ne peut pas acheter.' },
  { id: 'quetes', hint: 'Bientôt, tu pourras demander n’importe quoi à tes collègues.', name: 'Quêtes et missions', icon: 'sword', day: 4, goal: 440000, routes: ['quetes', 'missions'],
    pitch: 'Lance des défis à tes collègues. Le système paie, toi tu touches un bonus.' },
  { id: 'carriere', hint: 'Ton évaluation annuelle approche. Révise.', name: 'Carrière classée', icon: 'career', day: 6, goal: 660000, routes: ['carriere'],
    pitch: 'L’évaluation annuelle, une graine par jour, la même pour tout l’étage. Qui finit au sommet ?' },
  { id: 'drive', hint: 'Quelqu’un a laissé les clés sur le contact.', name: 'Pomel Drive', icon: 'car', day: 7, goal: 880000, routes: ['pomel-drive', 'pomel-drive-defi', 'pomel-drive-libre'],
    pitch: 'Contre-la-montre en 3D dans la ville : 5 circuits qui tournent chaque lundi, 5 voitures à débloquer, et un défi du jour à armes égales.' },
  { id: 'paris', hint: 'Quelqu’un a dit « je te parie que… » ?', name: 'Paris', icon: 'dice', day: 10, goal: 1100000, routes: ['paris'],
    pitch: 'Le RER C sera-t-il à l’heure vendredi ? Mise tes Pomels.' },
  { id: 'pokepom', hint: 'Quelque chose bouge dans les hautes herbes.', name: 'PokePom', icon: 'pokepom', day: 12, goal: 1300000, routes: ['pokepom'],
    pitch: '63 créatures, deux régions, une histoire en chapitres, des arènes et du PvP. La grande aventure de la saison.' },
  { id: 'groupes', hint: 'Seul on va vite. À cinq, on va loin.', name: 'Groupes', icon: 'group', day: 17, goal: 1850000, routes: ['groupes'],
    pitch: 'Cinq collègues, un score commun, une cagnotte et une boutique rien qu’à vous.' },
  { id: 'pfc', hint: 'Un, deux, trois…', name: 'Pierre-Feuille-Ciseaux', icon: 'rock', day: 18, goal: 2000000, routes: ['pfc'],
    pitch: 'Un duel par jour. Ta main reste secrète jusqu’à la réponse.' },
  { id: 'hotel', hint: 'Tout a un prix. Même les mots.', name: 'Hôtel des Ventes', icon: 'gavel', day: 20, goal: 2200000, routes: ['hotel'],
    pitch: 'Invente un titre et vends-le pendant 24 heures.' },
  { id: 'conquete', hint: 'Trente-six gares attendent un propriétaire.', name: 'Conquête du réseau', icon: 'train', day: 24, goal: 2600000, routes: ['conquete'],
    pitch: 'Quatre équipes, cinq lignes, trente-six gares. Tiens Versailles-Chantiers.' },
  { id: 'marche_noir', hint: 'Certaines choses s’échangent sous le manteau.', name: 'Marché Noir', icon: 'shades', day: 25, goal: 2750000, routes: ['marche-noir'],
    pitch: 'Les titres se revendent sous le manteau.' },
  { id: 'verger', hint: 'Ça pousse.', name: 'Le Verger', icon: 'sprout', day: 26, goal: 2850000, routes: ['verger'],
    pitch: 'Clique, récolte, plante ton arbre dans le verger commun.' },
  { id: 'pokepom_r3', hint: 'Plus à l’est, une ville entière autour des rails.', name: 'PokePom : la Grande Ceinture', icon: 'map', day: 27, goal: 3000000, routes: [], after: 'pokepom',
    pitch: 'Une troisième région autour des voies, 22 nouveaux PokePoms et le dernier chapitre de l’affaire Grisaille.' },
  { id: 'legendaires', hint: 'Certains ne sortent qu’à certaines heures.', name: 'PokePom : les légendaires', icon: 'crown', day: 28, goal: 3100000, routes: [], after: 'pokepom_r3',
    pitch: 'Yuzuvolt la nuit, Bergamaris le week-end, Kumquartz à la pause déjeuner. Bonne chasse.' },
  // later : prêt mais sans date. Invisible pour les joueurs (même dans « La saison ») tant qu'un admin ne l'ouvre pas (Admin, Ouvertures).
  { id: 'tcg', later: true, hint: 'Cinq cartes, une déchiqueteuse.', name: 'TCG Pomel', icon: 'cards', day: 3650, goal: 999999999999, routes: ['tcg'],
    pitch: '138 cartes sur la vie de bureau à collectionner, des decks à monter et des duels de cinq minutes.' },
  { id: 'drive_garage', later: true, hint: 'Ça sent la peinture fraîche.', name: 'Drive : le nouveau garage', icon: 'car', day: 3650, goal: 999999999999, routes: [], after: 'drive',
    pitch: 'Peintures, pièces, objets de toit, autocollants, klaxons : décore ta voiture comme tu veux.' },
  { id: 'drive_ecuries', later: true, hint: 'Ça sent le pneu chaud.', name: 'Drive : la guerre des écuries', icon: 'car', day: 3650, goal: 999999999999, routes: ['pomel-drive-course', 'pomel-drive-drift', 'pomel-drive-poursuite', 'pomel-drive-ecuries'], after: 'drive',
    pitch: 'Le mode Drift, la course en direct, la poursuite, et ton groupe qui devient une écurie de course.' },
  { id: 'drive_pomelos', later: true, hint: 'Attention où tu roules.', name: 'Drive : la Course aux Pomelos', icon: 'car', day: 3650, goal: 999999999999, routes: ['pomel-drive-pomelos'], after: 'drive_ecuries',
    pitch: 'Des cagettes, des peaux de pomelo et des pépins sur la piste.' },
];
// Tant qu'une nouveauté est fermée, on ne montre ni son nom ni sa description
export const teaserName = (f) => `Nouveauté n°${FEATURES.findIndex((x) => x.id === f.id) + 1}`;
export const FEATURE_BY_ID = Object.fromEntries(FEATURES.map((f) => [f.id, f]));
export const FEATURE_BY_ROUTE = Object.fromEntries(FEATURES.flatMap((f) => f.routes.map((r) => [r, f])));
