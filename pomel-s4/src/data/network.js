// Réseau de la Conquête : RER C + Transilien L, N, U, V autour de Versailles.
// Coordonnées schématiques (viewBox 1000 × 640), pas géographiques.

export const LINES = {
  C: { name: 'RER C', color: '#F5CF4A' },
  L: { name: 'Ligne L', color: '#C9A6D9' },
  N: { name: 'Ligne N', color: '#3FB59D' },
  U: { name: 'Ligne U', color: '#E0517F' },
  V: { name: 'Ligne V', color: '#A9C95A' },
};

export const STATIONS = [
  // Cœur
  { id: 'VCH', name: 'Versailles-Chantiers', x: 420, y: 380, lines: ['C', 'N', 'U', 'V'], hub: true, label: [0, 34, 'middle'] },
  { id: 'VRG', name: 'Versailles-Château', x: 360, y: 300, lines: ['C'], hub: true, label: [-18, 4, 'end'] },
  { id: 'VRD', name: 'Versailles-Rive-Droite', x: 395, y: 215, lines: ['L'], hub: true, label: [-18, 4, 'end'] },
  // RER C vers Paris
  { id: 'PCF', name: 'Porchefontaine', x: 470, y: 300, lines: ['C'] },
  { id: 'VFG', name: 'Viroflay-Rive-Gauche', x: 540, y: 330, lines: ['C', 'N'] },
  { id: 'CHV', name: 'Chaville-Vélizy', x: 610, y: 360, lines: ['C'] },
  { id: 'MVF', name: 'Meudon-Val-Fleury', x: 680, y: 375, lines: ['C'] },
  { id: 'ISY', name: 'Issy', x: 750, y: 360, lines: ['C'] },
  { id: 'JAV', name: 'Javel', x: 820, y: 330, lines: ['C'] },
  { id: 'INV', name: 'Invalides', x: 900, y: 300, lines: ['C'], terminus: true, label: [0, -18, 'end'] },
  // Ligne N vers Montparnasse
  { id: 'CRG', name: 'Chaville-Rive-Gauche', x: 600, y: 430, lines: ['N'] },
  { id: 'SRG', name: 'Sèvres-Rive-Gauche', x: 660, y: 455, lines: ['N'] },
  { id: 'BLV', name: 'Bellevue', x: 720, y: 470, lines: ['N'] },
  { id: 'MEU', name: 'Meudon', x: 780, y: 480, lines: ['N'] },
  { id: 'CLA', name: 'Clamart', x: 840, y: 470, lines: ['N'] },
  { id: 'MTP', name: 'Paris-Montparnasse', x: 910, y: 440, lines: ['N'], terminus: true, label: [0, -18, 'end'] },
  // Ligne L (+ U) vers Saint-Lazare / La Défense
  { id: 'MTR', name: 'Montreuil (Versailles)', x: 455, y: 185, lines: ['L'] },
  { id: 'VRD2', name: 'Viroflay-Rive-Droite', x: 520, y: 205, lines: ['L', 'U'] },
  { id: 'CRD', name: 'Chaville-Rive-Droite', x: 585, y: 180, lines: ['L', 'U'] },
  { id: 'SVA', name: 'Sèvres-Ville-d’Avray', x: 645, y: 150, lines: ['L', 'U'] },
  { id: 'STC', name: 'Saint-Cloud', x: 705, y: 120, lines: ['L', 'U'] },
  { id: 'SUR', name: 'Suresnes-Mont-Valérien', x: 760, y: 90, lines: ['L', 'U'] },
  { id: 'PUT', name: 'Puteaux', x: 810, y: 70, lines: ['L', 'U'] },
  { id: 'LDF', name: 'La Défense', x: 860, y: 50, lines: ['L', 'U'], terminus: true, label: [-16, -6, 'end'] },
  { id: 'BEC', name: 'Bécon-les-Bruyères', x: 910, y: 95, lines: ['L'] },
  { id: 'SLZ', name: 'Paris-Saint-Lazare', x: 950, y: 150, lines: ['L'], terminus: true, label: [0, 26, 'end'] },
  // Vers l'ouest (C, N, U)
  { id: 'SCY', name: 'Saint-Cyr', x: 330, y: 420, lines: ['C', 'N', 'U'] },
  { id: 'SQY', name: 'Saint-Quentin-en-Yvelines', x: 250, y: 450, lines: ['C', 'N', 'U'], terminus: true, label: [0, 30, 'middle'] },
  { id: 'TRP', name: 'Trappes', x: 180, y: 480, lines: ['N', 'U'] },
  { id: 'LVR', name: 'La Verrière', x: 115, y: 520, lines: ['N', 'U'], terminus: true, label: [16, 4, 'start'] },
  { id: 'RBT', name: 'Rambouillet', x: 55, y: 580, lines: ['N'], terminus: true, label: [16, 4, 'start'] },
  // Ligne V vers Massy
  { id: 'JOU', name: 'Jouy-en-Josas', x: 470, y: 450, lines: ['V'] },
  { id: 'PJL', name: 'Petit-Jouy-les-Loges', x: 510, y: 500, lines: ['V'] },
  { id: 'BIE', name: 'Bièvres', x: 560, y: 540, lines: ['V'] },
  { id: 'IGN', name: 'Igny', x: 620, y: 570, lines: ['V'] },
  { id: 'MAS', name: 'Massy-Palaiseau', x: 690, y: 595, lines: ['V'], terminus: true, label: [16, 4, 'start'] },
];

// Arêtes : [a, b, ligne]
export const EDGES = [
  ['VRG', 'PCF', 'C'], ['PCF', 'VFG', 'C'], ['VCH', 'VFG', 'C'], ['VFG', 'CHV', 'C'], ['CHV', 'MVF', 'C'], ['MVF', 'ISY', 'C'], ['ISY', 'JAV', 'C'], ['JAV', 'INV', 'C'],
  ['VFG', 'CRG', 'N'], ['CRG', 'SRG', 'N'], ['SRG', 'BLV', 'N'], ['BLV', 'MEU', 'N'], ['MEU', 'CLA', 'N'], ['CLA', 'MTP', 'N'],
  ['VRD', 'MTR', 'L'], ['MTR', 'VRD2', 'L'], ['VRD2', 'CRD', 'L'], ['CRD', 'SVA', 'L'], ['SVA', 'STC', 'L'], ['STC', 'SUR', 'L'], ['SUR', 'PUT', 'L'], ['PUT', 'LDF', 'L'], ['LDF', 'BEC', 'L'], ['BEC', 'SLZ', 'L'],
  ['VCH', 'VRD2', 'U'],
  ['VCH', 'SCY', 'C'], ['SCY', 'SQY', 'C'], ['SQY', 'TRP', 'N'], ['TRP', 'LVR', 'N'], ['LVR', 'RBT', 'N'],
  ['VCH', 'JOU', 'V'], ['JOU', 'PJL', 'V'], ['PJL', 'BIE', 'V'], ['BIE', 'IGN', 'V'], ['IGN', 'MAS', 'V'],
];

export const TEAMS = {
  zestes: { name: 'Les Zestes', color: '#F5CF4A', home: ['INV', 'JAV'] },
  pulpes: { name: 'Les Pulpes', color: '#FF7C86', home: ['SLZ', 'BEC'] },
  pepins: { name: 'Les Pépins', color: '#86D19A', home: ['RBT', 'LVR'] },
  ecorces: { name: 'Les Écorces', color: '#9DB6FF', home: ['MAS', 'IGN'] },
};
export const TEAM_IDS = Object.keys(TEAMS);

export const ACTIONS_PER_DAY = 3;
export const MAX_STRENGTH = 5;

// Perturbations réalistes, une ligne touchée par jour (sauf jours calmes)
export const INCIDENTS = [
  { kind: 'greve', label: 'Mouvement social', text: 'Trafic très perturbé : les rachats de concession coûtent 2 actions sur cette ligne.' },
  { kind: 'travaux', label: 'Travaux', text: 'Travaux de nuit prolongés : impossible de renforcer les gares de cette ligne aujourd’hui.' },
  { kind: 'colis', label: 'Colis suspect', text: 'Bagage oublié : la gare la plus disputée de la ligne est gelée jusqu’à demain.' },
  { kind: 'signal', label: 'Panne de signalisation', text: 'Ralentissements : les rachats sur cette ligne ont une chance sur deux d’échouer.' },
  { kind: 'calme', label: 'Trafic normal', text: 'Rien à signaler. Profites-en.' },
];

export const adjacency = (() => {
  const m = {};
  STATIONS.forEach((s) => (m[s.id] = []));
  EDGES.forEach(([a, b, l]) => { m[a].push({ to: b, line: l }); m[b].push({ to: a, line: l }); });
  return m;
})();
export const STATION_BY_ID = Object.fromEntries(STATIONS.map((s) => [s.id, s]));
