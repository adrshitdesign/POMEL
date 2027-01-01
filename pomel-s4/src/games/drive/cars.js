// Voitures de Pomel Drive. Modèles 3D Sketchfab (CC-BY 4.0), optimisés dans public/drive/.
// Noms génériques en jeu (pas de marques), crédits obligatoires affichés dans le garage.
// Classées par rang, de la moins bonne (D, offerte) à la meilleure (S) : elles s'achètent dans l'ordre (voir SHOP).
// kit : où se posent les pièces de carrosserie (kit.js), mesuré sur chaque modèle, en mètres.
// pov : vue conducteur (voir cockpit.js). Réglages physiques : vitesse de pointe (m/s), accélération (m/s²), adhérence, braquage.
import { cleanStickers, earnedStickers } from './stickers.js';
export const CARS = [
  { id: 'citadine', file: '106.glb', name: 'Citadine Rallye', length: 3.68, paint: /^carclr$/i,
    kit: { bas: { x: 0.79, y: 0.2, z0: -0.93, z1: 0.77 }, aile: { y: 1.29, z: -1.38, w: 0.56, h: 0.14 }, nez: { y: 0.2, zc: 1.8, zs: 1.53, w: 0.76 }, cul: { y: 0.27, zc: -1.79, zs: -1.64, w: 0.74 }, toit: { y: 1.34, z: -0.45 } },
    pov: { eye: [0.33, 1.07, -0.14], dash: true, wheel: { at: [0.33, 0.785, 0.4], tilt: 0.42, make: 0.18, accent: 0xf5cf4a } },
    rank: 'D', top: 52, accel: 4.7, grip: 1.0, steer: 1.08, hand: 1.0, text: 'Ta première voiture : légère et vive, mais vite à court de souffle.',
    credit: { title: 'Peugeot 106 Rallye', author: 'Ricy', url: 'https://sketchfab.com/3d-models/peugeot-106-rallye-30aac6cc818745878a5b5a0054264c5b' } },
  { id: 'familiale', file: 'passat.glb', name: 'Berline Familiale', length: 4.77, paint: /1018010001/i,
    kit: { bas: { x: 0.83, y: 0.36, z0: -0.89, z1: 1.08 }, aile: { y: 1.21, z: -2.16, w: 0.76, h: 0.24 }, nez: { y: 0.39, zc: 2.34, zs: 2.11, w: 0.8 }, cul: { y: 0.46, zc: -2.28, zs: -2.1, w: 0.78 }, toit: { y: 1.425, z: -0.35 } },
    pov: { eye: [0.36, 1.16, 0], wheel: { at: [0.36, 0.9, 0.53], r: 0.185, tilt: 0.42 }, cap: [0.034, 0.03],
      screen: { at: [0.365, 0.944, 0.81], w: 0.29, h: 0.118, tilt: 0.75 }, plate: [-0.027, 0.943, 0.768, 0.07, 0.046], radio: { at: [-0.036, 0.84, 0.678], w: 0.19, h: 0.096, tilt: 0.5, yaw: -0.041 } },
    rank: 'C', top: 56, accel: 4.9, grip: 1.02, steer: 0.98, hand: 0.9, text: 'Stable et rassurante, pardonne les erreurs.',
    credit: { title: '2019 Volkswagen Passat 2.0 TSI', author: '007', url: 'https://sketchfab.com/3d-models/2019-volkswagen-passat-20-tsi-a043500349fc4f61973793a5b23984f9' } },
  { id: 'compacte', file: 'focus.glb', name: 'Compacte ST', length: 4.36, paint: /^body1$/i,
    kit: { bas: { x: 0.83, y: 0.24, z0: -0.96, z1: 0.88 }, aile: { y: 1.4, z: -1.73, w: 0.6, h: 0.14 }, nez: { y: 0.23, zc: 2.1, zs: 1.8, w: 0.78 }, cul: { y: 0.32, zc: -2.08, zs: -1.9, w: 0.76 }, toit: { y: 1.48, z: -0.45 } },
    pov: { eye: [0.33, 1.21, -0.17], wheel: { at: [0.33, 0.935, 0.36], r: 0.19, tilt: 0.45 }, cap: [0.034, 0.03],
      dials: { at: [[0.449, 0.932, 0.63], [0.228, 0.932, 0.63]], r: [0.053, 0.053], tilt: 0.39 }, radio: { at: [-0.003, 0.972, 0.546], w: 0.155, h: 0.085, tilt: 0.6 } },
    rank: 'B', top: 60, accel: 5.2, grip: 1.05, steer: 1.04, hand: 1.0, text: 'Sportive polyvalente, bonnes reprises.',
    credit: { title: '2013 Ford Focus ST', author: '007', url: 'https://sketchfab.com/3d-models/2013-ford-focus-st-3895f5de52254c73b34ffe295990ec54' } },
  { id: 'limousine', file: 'classe-s.glb', name: 'Limousine', length: 5.11, paint: /^paint$/i,
    kit: { bas: { x: 0.86, y: 0.25, z0: -0.99, z1: 1.27 }, aile: { y: 1.06, z: -2.38, w: 0.8, h: 0.24 }, nez: { y: 0.24, zc: 2.44, zs: 2.28, w: 0.82 }, cul: { y: 0.37, zc: -2.44, zs: -2.38, w: 0.8 }, toit: { y: 1.48, z: -0.4 } },
    pov: { eye: [0.395, 1.2, -0.14], wheel: { at: [0.395, 0.93, 0.465], r: 0.205, tilt: 0.16 }, light: 5, cap: [0.036, -0.014],
      dials: { at: [[0.319, 1.003, 0.683], [0.41, 1.006, 0.683]], r: [0.036, 0.05], tilt: 0.12 } },
    rank: 'A', top: 65, accel: 5.5, grip: 1.07, steer: 0.96, hand: 1.0, text: 'Lourde mais très rapide en ligne droite.',
    credit: { title: 'Mercedes S-Class', author: 'dmas', url: 'https://sketchfab.com/3d-models/mercedes-s-class-581e6ce2ba48448a96dc3512d9385bc2' } },
  { id: 'jdm', file: 'celsior.glb', name: 'Berline JDM', length: 5.0, paint: /body_n_matte_unblend(_0)?$/i, noPaint: /^man_|glass|numberplate/i,
    kit: { bas: { x: 0.88, y: 0.13, z0: -0.85, z1: 1.22 }, aile: { y: 0.93, z: -2.28, w: 0.8, h: 0.26 }, nez: { y: 0.12, zc: 2.43, zs: 2.28, w: 0.84 }, cul: { y: 0.17, zc: -2.43, zs: -2.36, w: 0.84 }, toit: { y: 1.37, z: -0.35 } }, plaque: { ar: 0.71 }, // plaque : hauteur de la plaque personnalisée, quand elle n'est pas juste au-dessus du pare-chocs
    pov: { eye: [-0.338, 1.1, 0.06], matte: [[-0.8, 0.3, -1.6], [0.8, 1.0, 1.05]], wheel: { at: [-0.338, 0.84, 0.6], r: 0.16, ring: 0.1, back: 0.1, tilt: 0.24, make: 0.165, accent: 0x1fbf7a }, hide: /^man_|^glass/i,
      screen: { at: [-0.338, 0.893, 0.765], w: 0.2, h: 0.075, tilt: 0.28 } },
    rank: 'S', top: 68, accel: 5.9, grip: 1.1, steer: 1.06, hand: 1.25, text: 'La meilleure : préparée pour la glisse, frein à main redoutable.',
    credit: { title: 'Toyota Celsior UCF10 SS Mach', author: 'Nieve5677', url: 'https://sketchfab.com/3d-models/toyota-celsior-ucf10-ss-mach-inital-d-wangan-b456a5df085a4dfc8486bf89ad03e71f' } },
  // Voiture de championne : pas à vendre. Prêtée une semaine aux pilotes de l'écurie qui gagne (serveur : drive_champion).
  // Aussi bonne que la meilleure du garage, pas plus : c'est un trophée, pas un avantage.
  { id: 'championne', prize: true, file: 'championne.glb', name: 'La Championne', length: 4.55, gold: '#C9A227', paint: /^peinture$/i, num: [0.5, 0.13, 0.12],
    kit: { bas: { x: 1.09, y: 0.18, z0: -1.22, z1: 0.93 }, aile: { y: 1.0, z: -2.02, w: 0.9, h: 0.24 }, nez: { y: 0.17, zc: 2.23, zs: 2.1, w: 0.94 }, cul: { y: 0.3, zc: -2.23, zs: -2.15, w: 0.9 }, toit: { y: 1.21, z: -0.45 } },
    pov: { eye: [0, 1.075, 0.06], wheel: { at: [0, 0.675, 0.722], r: 0.185, tilt: 0.35 }, cap: [0.03, 0.02], screen: { at: [0, 0.79, 1.0], w: 0.3, h: 0.1, tilt: 0.25 } }, // un seul siège conducteur, au centre
    rank: 'S', top: 68.5, accel: 5.9, grip: 1.1, steer: 1.05, hand: 1.05, text: 'Elle ne s’achète pas. L’écurie qui gagne la semaine la garde jusqu’au lundi suivant.',
    credit: { title: 'Car Concept', author: 'Eric Chadwick, Darmstadt Graphics Group (d’après Unity Fan)', url: 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept' } },
];
export const CHAMPION = CARS.find((c) => c.prize);
export const SHOP_CARS = CARS.filter((c) => !c.prize); // celles du garage et du défi du jour
export const SCENERY_CREDITS = [
  { title: 'Big City', author: 'LiquidFlea9184', license: 'CC-BY 4.0', url: 'https://sketchfab.com/3d-models/big-city-b018d7dffd31460a91cd27d7b26ffdb7' },
  { title: 'Street City Buildings 8', author: 'dasy444', license: 'Sketchfab Standard', url: 'https://sketchfab.com/3d-models/street-city-buildings-8-873c5f14ec464966a11a4d772d187270' },
];

// Réglages : chaque point donne un bonus. 2 points au départ, puis 4, 6, 8 avec les kits de préparation (SHOP).
export const TUNING = [
  // up : bonus par point sur chaque caractéristique (top, accel, grip, steer). Le moteur doit aussi donner de la
  // puissance : la vitesse de pointe seule allonge les rapports, et la voiture tourne moins vite.
  { id: 'moteur', name: 'Moteur', up: { top: 0.03, accel: 0.06 } },
  { id: 'boite', name: 'Boîte', up: { accel: 0.08 } },
  { id: 'pneus', name: 'Pneus', up: { grip: 0.045 } },
  { id: 'direction', name: 'Direction', up: { steer: 0.06, grip: 0.025 } },
];
export const UP_NAMES = { top: 'Vitesse de pointe', accel: 'Puissance', grip: 'Adhérence', steer: 'Braquage' };
export const TUNING_MAX = 4, KITS = ['car_kit_1', 'car_kit_2', 'car_kit_3'];
export const tuningBudget = (owned = []) => 2 + 2 * KITS.filter((k) => owned.includes(k)).length;
export const carItem = (id) => `car_m_${id}`;
// Ce que le joueur peut conduire : ses achats, et la voiture de championne si son écurie a gagné la semaine passée
export const ownedCars = (me) => [...(me?.owned || []), ...earnedStickers(me), ...(me?.drive_champion ? [carItem(CHAMPION.id)] : [])];
export const hasCar = (id, owned = []) => id === CARS[0].id || owned.includes(carItem(id));
const DEFAULT = { car: 'citadine', tune: { moteur: 0, boite: 0, pneus: 0, direction: 0 }, paint: {}, deco: {}, stk: {} }; // stk : autocollants posés, voiture par voiture (stickers.js)
// Déco (livery.js), la même sur toutes les voitures : motif, c2 (sa couleur), num (0 à 99), jantes, neon, fumee, team (couleurs de l'écurie), bas, aileron, avant, arriere, toit (pièces, kit.js), fini (leur finition)
// Et (extras.js) : roues (forme), finition, hauteur, vitres, phares, antenne, miroir, tableau, trainee, victoire, klaxon, traces (de pneus), plaque (texte) et pstyle
export const DECO_SLOTS = ['motif', 'jantes', 'neon', 'fumee', 'bas', 'aileron', 'avant', 'arriere', 'toit', 'roues', 'finition', 'hauteur', 'vitres', 'phares', 'antenne', 'miroir', 'tableau', 'trainee', 'victoire', 'klaxon', 'traces'];
const KEY = 'pomel-drive-setup-v2';
export function loadSetup(owned = []) {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  s = { ...DEFAULT, ...(s || {}), tune: { ...DEFAULT.tune, ...(s?.tune || {}) }, paint: { ...(s?.paint || {}) }, deco: { ...(s?.deco || {}) }, stk: Object.fromEntries(Object.entries(s?.stk || {}).filter(([k]) => CARS.some((c) => c.id === k)).map(([k, l]) => [k, cleanStickers(l)])) };
  if (!CARS.some((c) => c.id === s.car) || !hasCar(s.car, owned)) s.car = DEFAULT.car;
  const vals = TUNING.map((t) => s.tune[t.id]);
  if (vals.some((v) => !(v >= 0 && v <= TUNING_MAX)) || vals.reduce((a, b) => a + b, 0) > tuningBudget(owned)) s.tune = { ...DEFAULT.tune };
  return s;
}
export function saveSetup(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
// Caractéristiques finales : base de la voiture + bonus des réglages
export function carStats(setup) {
  const c = CARS.find((x) => x.id === setup.car) || CARS[0];
  const b = (k) => c[k] * (1 + TUNING.reduce((n, x) => n + (setup.tune[x.id] || 0) * (x.up[k] || 0), 0));
  return { ...c, top: b('top'), accel: b('accel'), grip: b('grip'), steer: b('steer') };
}
