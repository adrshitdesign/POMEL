// Voitures de Pomel Drive. Modèles 3D Sketchfab (CC-BY 4.0), optimisés dans public/drive/.
// Noms génériques en jeu (pas de marques), crédits obligatoires affichés dans le garage.
// Classées par rang, de la moins bonne (D, offerte) à la meilleure (S) : elles s'achètent dans l'ordre (voir SHOP).
// Réglages physiques : vitesse de pointe (m/s), accélération (m/s²), adhérence, braquage.
export const CARS = [
  { id: 'citadine', file: '106.glb', name: 'Citadine Rallye', length: 3.68, paint: /^carclr$/i,
    rank: 'D', top: 52, accel: 4.7, grip: 1.0, steer: 1.08, hand: 1.0, text: 'Ta première voiture : légère et vive, mais vite à court de souffle.',
    credit: { title: 'Peugeot 106 Rallye', author: 'Ricy', url: 'https://sketchfab.com/3d-models/peugeot-106-rallye-30aac6cc818745878a5b5a0054264c5b' } },
  { id: 'familiale', file: 'passat.glb', name: 'Berline Familiale', length: 4.77, paint: /1018010001/i,
    rank: 'C', top: 56, accel: 4.9, grip: 1.02, steer: 0.98, hand: 0.9, text: 'Stable et rassurante, pardonne les erreurs.',
    credit: { title: '2019 Volkswagen Passat 2.0 TSI', author: '007', url: 'https://sketchfab.com/3d-models/2019-volkswagen-passat-20-tsi-a043500349fc4f61973793a5b23984f9' } },
  { id: 'compacte', file: 'focus.glb', name: 'Compacte ST', length: 4.36, paint: /^body1$/i,
    rank: 'B', top: 60, accel: 5.2, grip: 1.05, steer: 1.04, hand: 1.0, text: 'Sportive polyvalente, bonnes reprises.',
    credit: { title: '2013 Ford Focus ST', author: '007', url: 'https://sketchfab.com/3d-models/2013-ford-focus-st-3895f5de52254c73b34ffe295990ec54' } },
  { id: 'limousine', file: 'classe-s.glb', name: 'Limousine', length: 5.11, paint: /^paint$/i,
    rank: 'A', top: 65, accel: 5.5, grip: 1.07, steer: 0.96, hand: 1.0, text: 'Lourde mais très rapide en ligne droite.',
    credit: { title: 'Mercedes S-Class', author: 'dmas', url: 'https://sketchfab.com/3d-models/mercedes-s-class-581e6ce2ba48448a96dc3512d9385bc2' } },
  { id: 'jdm', file: 'celsior.glb', name: 'Berline JDM', length: 5.0, paint: /body_n_matte_unblend(_0)?$/i, noPaint: /^man_|glass|numberplate/i,
    rank: 'S', top: 68, accel: 5.9, grip: 1.1, steer: 1.06, hand: 1.25, text: 'La meilleure : préparée pour la glisse, frein à main redoutable.',
    credit: { title: 'Toyota Celsior UCF10 SS Mach', author: 'Nieve5677', url: 'https://sketchfab.com/3d-models/toyota-celsior-ucf10-ss-mach-inital-d-wangan-b456a5df085a4dfc8486bf89ad03e71f' } },
];
export const SCENERY_CREDITS = [
  { title: 'Big City', author: 'LiquidFlea9184', license: 'CC-BY 4.0', url: 'https://sketchfab.com/3d-models/big-city-b018d7dffd31460a91cd27d7b26ffdb7' },
  { title: 'Street City Buildings 8', author: 'dasy444', license: 'Sketchfab Standard', url: 'https://sketchfab.com/3d-models/street-city-buildings-8-873c5f14ec464966a11a4d772d187270' },
];

// Réglages : chaque point donne un bonus. 2 points au départ, puis 4, 6, 8 avec les kits de préparation (SHOP).
export const TUNING = [
  { id: 'moteur', name: 'Moteur', text: 'Vitesse de pointe', k: 0.025 },
  { id: 'boite', name: 'Boîte', text: 'Accélération', k: 0.04 },
  { id: 'pneus', name: 'Pneus', text: 'Adhérence', k: 0.03 },
  { id: 'direction', name: 'Direction', text: 'Braquage', k: 0.05 },
];
export const TUNING_MAX = 4, KITS = ['car_kit_1', 'car_kit_2', 'car_kit_3'];
export const tuningBudget = (owned = []) => 2 + 2 * KITS.filter((k) => owned.includes(k)).length;
export const carItem = (id) => `car_m_${id}`;
export const hasCar = (id, owned = []) => id === CARS[0].id || owned.includes(carItem(id));
const DEFAULT = { car: 'citadine', tune: { moteur: 0, boite: 0, pneus: 0, direction: 0 }, paint: {} };
const KEY = 'pomel-drive-setup-v2';
export function loadSetup(owned = []) {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  s = { ...DEFAULT, ...(s || {}), tune: { ...DEFAULT.tune, ...(s?.tune || {}) }, paint: { ...(s?.paint || {}) } };
  if (!CARS.some((c) => c.id === s.car) || !hasCar(s.car, owned)) s.car = DEFAULT.car;
  const vals = TUNING.map((t) => s.tune[t.id]);
  if (vals.some((v) => !(v >= 0 && v <= TUNING_MAX)) || vals.reduce((a, b) => a + b, 0) > tuningBudget(owned)) s.tune = { ...DEFAULT.tune };
  return s;
}
export function saveSetup(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
// Caractéristiques finales : base de la voiture + bonus des réglages
export function carStats(setup) {
  const c = CARS.find((x) => x.id === setup.car) || CARS[0];
  const t = setup.tune, b = (id) => 1 + t[id] * TUNING.find((x) => x.id === id).k;
  return { ...c, top: c.top * b('moteur'), accel: c.accel * b('boite'), grip: c.grip * b('pneus'), steer: c.steer * b('direction') };
}
