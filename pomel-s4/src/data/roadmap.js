// ═══════════════════════════════════════════════════════════
// FEUILLE DE ROUTE DE LA SAISON
// Au lancement, seul le socle est ouvert. Chaque nouveauté s'ouvre :
//   1. à sa date (jour J + day), OU
//   2. plus tôt si l'étage atteint ensemble l'objectif de Pomels gagnés, OU
//   3. quand un admin la force (ouverte ou fermée).
// Les mêmes valeurs sont copiées côté serveur par scripts/build-sql.mjs.
// ═══════════════════════════════════════════════════════════

// Types de gains qui ne comptent pas pour l'objectif collectif
// (argent qui change juste de poche, ou cadeaux de bienvenue)
export const COLLECTIVE_EXCLUDED = ['transfer', 'welcome', 'veteran', 'marche', 'hotel'];

export const FEATURES = [
  { id: 'battlepass', hint: 'Cent marches. Une par jour, pas plus.', name: 'Battle Pass', icon: 'star', day: 4, goal: 300000, routes: ['battle-pass'],
    pitch: '100 paliers, un défi par jour, des titres et des effets qu’on ne peut pas acheter.' },
  { id: 'quetes', hint: 'Bientôt, tu pourras demander n’importe quoi à tes collègues.', name: 'Quêtes et missions', icon: 'sword', day: 8, goal: 700000, routes: ['quetes', 'missions'],
    pitch: 'Lance des défis à tes collègues. Le système paie, toi tu touches un bonus.' },
  { id: 'carriere', hint: 'Ton évaluation annuelle approche. Révise.', name: 'Carrière classée', icon: 'career', day: 12, goal: 1100000, routes: ['carriere'],
    pitch: 'L’évaluation annuelle, une graine par jour, la même pour tout l’étage. Qui finit au sommet ?' },
  { id: 'paris', hint: 'Quelqu’un a dit « je te parie que… » ?', name: 'Paris', icon: 'dice', day: 15, goal: 1500000, routes: ['paris'],
    pitch: 'Le RER C sera-t-il à l’heure vendredi ? Mise tes Pomels.' },
  { id: 'pokepom', hint: 'Quelque chose bouge dans les hautes herbes.', name: 'PokePom', icon: 'pokepom', day: 19, goal: 1900000, routes: ['pokepom'],
    pitch: '63 créatures, deux régions, une histoire en chapitres, des arènes et du PvP. La grande aventure de la saison.' },
  { id: 'groupes', hint: 'Seul on va vite. À six, on va loin.', name: 'Groupes', icon: 'group', day: 23, goal: 2400000, routes: ['groupes'],
    pitch: 'Six collègues, un score commun, une cagnotte et une boutique rien qu’à vous.' },
  { id: 'pfc', hint: 'Un, deux, trois…', name: 'Pierre-Feuille-Ciseaux', icon: 'rock', day: 26, goal: 2700000, routes: ['pfc'],
    pitch: 'Un duel par jour. Ta main reste secrète jusqu’à la réponse.' },
  { id: 'hotel', hint: 'Tout a un prix. Même les mots.', name: 'Hôtel des Ventes', icon: 'gavel', day: 30, goal: 3200000, routes: ['hotel'],
    pitch: 'Invente un titre et vends-le pendant 24 heures.' },
  { id: 'conquete', hint: 'Trente-six gares attendent un propriétaire.', name: 'Conquête du réseau', icon: 'train', day: 34, goal: 3700000, routes: ['conquete'],
    pitch: 'Quatre équipes, cinq lignes, trente-six gares. Tiens Versailles-Chantiers.' },
  { id: 'marche_noir', hint: 'Certaines choses s’échangent sous le manteau.', name: 'Marché Noir', icon: 'shades', day: 38, goal: 4200000, routes: ['marche-noir'],
    pitch: 'Les titres se revendent sous le manteau.' },
  { id: 'verger', hint: 'Ça pousse.', name: 'Le Verger', icon: 'sprout', day: 42, goal: 4700000, routes: ['verger'],
    pitch: 'Clique, récolte, plante ton arbre dans le verger commun.' },
  { id: 'pokepom_r3', hint: 'Plus à l’est, une ville entière autour des rails.', name: 'PokePom : la Grande Ceinture', icon: 'map', day: 50, goal: 6000000, routes: [], after: 'pokepom',
    pitch: 'Une troisième région autour des voies, 22 nouveaux PokePoms et le dernier chapitre de l’affaire Grisaille.' },
  { id: 'legendaires', hint: 'Certains ne sortent qu’à certaines heures.', name: 'PokePom : les légendaires', icon: 'crown', day: 58, goal: 7200000, routes: [], after: 'pokepom_r3',
    pitch: 'Yuzuvolt la nuit, Bergamaris le week-end, Kumquartz à la pause déjeuner. Bonne chasse.' },
];
// Tant qu'une nouveauté est fermée, on ne montre ni son nom ni sa description
export const teaserName = (f) => `Nouveauté n°${FEATURES.findIndex((x) => x.id === f.id) + 1}`;
export const FEATURE_BY_ID = Object.fromEntries(FEATURES.map((f) => [f.id, f]));
export const FEATURE_BY_ROUTE = Object.fromEntries(FEATURES.flatMap((f) => f.routes.map((r) => [r, f])));
