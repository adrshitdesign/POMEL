// Plan du site : univers → pages
export const ROUTES = {
  accueil: { u: 'accueil', label: 'Accueil', icon: 'home', load: () => import('./pages/accueil.js') },

  jouer: { u: 'jouer', label: 'Tous les jeux', icon: 'games', load: () => import('./pages/jouer.js') },
  roulette: { u: 'jouer', label: 'Roulette', icon: 'roulette', load: () => import('./pages/roulette.js') },
  'battle-pass': { u: 'jouer', label: 'Battle Pass', icon: 'star', load: () => import('./pages/battlepass.js') },
  carriere: { u: 'jouer', label: 'Carrière', icon: 'career', load: () => import('./pages/carriere.js') },
  conquete: { u: 'jouer', label: 'Conquête', icon: 'train', load: () => import('./pages/conquete.js') },
  pokepom: { u: 'jouer', label: 'PokePom', icon: 'pokepom', load: () => import('./pages/pokepom.js') },
  serpent: { u: 'jouer', label: 'Serpent', icon: 'snake', load: () => import('./pages/game.js'), params: { game: 'snake' } },
  'rer-runner': { u: 'jouer', label: 'RER Runner', icon: 'train', load: () => import('./pages/game.js'), params: { game: 'rer' } },
  flappy: { u: 'jouer', label: 'Flappy', icon: 'bird', load: () => import('./pages/game.js'), params: { game: 'flappy' } },
  tetris: { u: 'jouer', label: 'Tetris', icon: 'blocks', load: () => import('./pages/game.js'), params: { game: 'tetris' } },
  'jeu-2048': { u: 'jouer', label: '2048', icon: 'grid2048', load: () => import('./pages/game.js'), params: { game: 'g2048' } },
  'pomel-drive': { u: 'jouer', label: 'Pomel Drive', icon: 'car', load: () => import('./pages/game.js'), params: { game: 'drive' } },
  'pomel-drive-defi': { u: 'jouer', label: 'Drive · défi', icon: 'car', hidden: true, load: () => import('./pages/game.js'), params: { game: 'drivedefi' } },
  verger: { u: 'jouer', label: 'Verger', icon: 'sprout', load: () => import('./pages/verger.js') },
  pfc: { u: 'jouer', label: 'PFC', icon: 'rock', load: () => import('./pages/pfc.js') },

  // Social simplifié (déc. 2026) : 5 onglets. Classement en premier (les joueurs ne le trouvaient pas, 9e sur 9).
  // parent = page « cachée » rattachée à un onglet (l'onglet reste allumé quand on y est)
  classements: { u: 'social', label: 'Classement', icon: 'podium', load: () => import('./pages/classements.js') },
  chat: { u: 'social', label: 'Chat', icon: 'chat', load: () => import('./pages/chat.js') },
  fil: { u: 'social', label: 'En direct', icon: 'feed', load: () => import('./pages/fil.js') },
  missions: { u: 'social', label: 'Missions', icon: 'target', load: () => import('./pages/missions.js') },
  paris: { u: 'social', label: 'Paris', icon: 'dice', load: () => import('./pages/paris.js'), pair: 'groupes', pairLabel: 'Paris & Groupes' },
  groupes: { u: 'social', label: 'Groupes', icon: 'group', hidden: true, parent: 'paris', load: () => import('./pages/groupes.js') },
  joueurs: { u: 'social', label: 'Joueurs', icon: 'users', hidden: true, parent: 'classements', load: () => import('./pages/joueurs.js') },
  proverbe: { u: 'social', label: 'Proverbe', icon: 'quote', hidden: true, parent: 'fil', load: () => import('./pages/proverbe.js') },
  quetes: { u: 'social', label: 'Missions', icon: 'target', hidden: true, parent: 'missions', load: () => import('./pages/missions.js') },

  boutique: { u: 'marche', label: 'Boutique', icon: 'bag', load: () => import('./pages/boutique.js') },
  hotel: { u: 'marche', label: 'Hôtel des Ventes', icon: 'gavel', load: () => import('./pages/hotel.js') },
  'marche-noir': { u: 'marche', label: 'Marché Noir', icon: 'shades', load: () => import('./pages/marchenoir.js') },

  profil: { u: 'moi', label: 'Mon profil', icon: 'user', load: () => import('./pages/profil.js') },
  banque: { u: 'moi', label: 'Banque', icon: 'jar', load: () => import('./pages/banque.js') },
  wrapped: { u: 'moi', label: 'Wrapped', icon: 'wrapped', load: () => import('./pages/wrapped.js') },
  regles: { u: 'moi', label: 'Règles', icon: 'info', load: () => import('./pages/regles.js') },

  joueur: { u: 'social', label: 'Profil', icon: 'user', hidden: true, parent: 'classements', load: () => import('./pages/joueur.js') },
  saison: { u: 'accueil', label: 'La saison', icon: 'map', hidden: true, load: () => import('./pages/saison.js') },
  admin: { u: 'moi', label: 'Admin', icon: 'gear', hidden: true, load: () => import('./pages/admin.js') },
};

export const UNIVERS = [
  { id: 'accueil', label: 'Accueil', icon: 'home', home: 'accueil' },
  { id: 'jouer', label: 'Jouer', icon: 'games', home: 'jouer' },
  { id: 'social', label: 'Social', icon: 'users', home: 'classements' },
  { id: 'marche', label: 'Monop’', icon: 'bag', home: 'boutique' }, // ex-« Marché » (déc. 2026)
  { id: 'moi', label: 'Moi', icon: 'user', home: 'profil' },
];

export function parseHash() {
  const h = (location.hash || '#/accueil').replace(/^#\/?/, '');
  // Un lien mal formé (« % » seul, nom réservé…) ramène à l'accueil au lieu de bloquer le site
  const dec = (s) => { try { return decodeURIComponent(s); } catch { return ''; } };
  const [path, ...rest] = h.split('/');
  const name = Object.prototype.hasOwnProperty.call(ROUTES, dec(path)) ? dec(path) : 'accueil';
  return { name, arg: rest.map(dec).join('/') || null };
}
export const go = (name, arg) => { location.hash = `#/${name}${arg ? '/' + encodeURIComponent(arg) : ''}`; };
