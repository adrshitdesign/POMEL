// Circuits de Pomel Drive : un par semaine (change le lundi, comme le classement hebdo).
// Une course = un tour. Chaque tracé est mis à une longueur `len` (m) réglée pour que le tour prenne à peu près
// le même temps partout (≈ 1:05–1:15 en Citadine, départ arrêté) : gains comparables d'une semaine à l'autre
// (le serveur refuse tout tour sous 0:30).

// Ambiances : soleil (élévation / azimut en degrés), ciel, brouillard, lumières, exposition.
export const AMBIANCES = {
  couchant: { name: 'Coucher de soleil', elev: 86.5, azim: 235, turbidity: 8, rayleigh: 2.8, fog: 0xd8a27c, fogNear: 160, fogFar: 950, sun: 0xffb27a, sunI: 3.4, hemiSky: 0x9fb6e6, hemiGround: 0x5a4636, hemiI: 0.45, exposure: 0.78, lamps: 2 },
  matin: { name: 'Petit matin', elev: 74, azim: 110, turbidity: 3, rayleigh: 1.2, fog: 0xbfd0dc, fogNear: 120, fogFar: 800, sun: 0xfff1dc, sunI: 3.0, hemiSky: 0xbcd4f0, hemiGround: 0x6b6458, hemiI: 0.7, exposure: 0.7, lamps: 0.4 },
  heureBleue: { name: 'Heure bleue', elev: 91.5, azim: 300, turbidity: 6, rayleigh: 3.5, fog: 0x4a5a80, fogNear: 110, fogFar: 750, sun: 0x8ea6ff, sunI: 1.0, hemiSky: 0x6f86c8, hemiGround: 0x2c2a3a, hemiI: 0.8, exposure: 0.95, lamps: 4, headlights: true, cityGlow: 0.25 },
  nuit: { name: 'Nuit néon', elev: 97, azim: 200, turbidity: 2, rayleigh: 0.4, fog: 0x0b1230, fogNear: 70, fogFar: 520, sun: 0x9fb4ff, sunI: 0.55, hemiSky: 0x3a4a8a, hemiGround: 0x1a1420, hemiI: 0.75, exposure: 1.1, lamps: 7, headlights: true, cityGlow: 0.55, night: true, neon: [0x2ee6ff, 0xff4fa3] },
  brume: { name: 'Jour de brume', elev: 62, azim: 160, turbidity: 14, rayleigh: 0.8, fog: 0xa9adb0, fogNear: 50, fogFar: 480, sun: 0xf2efe8, sunI: 1.6, hemiSky: 0xd6dadd, hemiGround: 0x5e5c58, hemiI: 1.0, exposure: 0.75, lamps: 1 },
};

// Points de contrôle (x, z) en mètres, sens de course ; le départ est entre le 1er et le 2e point.
export const TRACKS = [
  { id: 'verger', name: 'Boucle du Verger', amb: 'couchant', theme: 'verger', len: 1468, text: 'À travers les vergers de pomelos : grandes courbes et une épingle au fond.',
    ctrl: [[0, 0], [190, -6], [270, 40], [292, 150], [228, 232], [118, 236], [62, 312], [-70, 318], [-150, 232], [-118, 128], [-206, 64], [-170, -26], [-84, -18]] },
  { id: 'quais', name: 'Quais de nuit', amb: 'nuit', theme: 'port', len: 1696, text: 'Entre les conteneurs du port : deux longues lignes droites, une épingle et une chicane.',
    ctrl: [[0, 0], [300, 0], [380, 30], [392, 100], [330, 140], [230, 128], [180, 168], [120, 132], [20, 142], [-60, 110], [-72, 40]] },
  { id: 'belvedere', name: 'Lacets du Belvédère', amb: 'matin', theme: 'corniche', len: 1511, text: 'Sur la corniche, face à la mer : trois épingles en escalier, le frein à main est ton ami.',
    ctrl: [[0, 0], [200, 0], [250, 45], [205, 92], [70, 92], [24, 138], [70, 184], [210, 184], [258, 230], [210, 276], [0, 276], [-50, 220], [-50, 56]] },
  { id: 'centre', name: 'Carrés du Centre', amb: 'heureBleue', len: 1691, text: 'Des angles droits entre les immeubles : freine tard, relance tôt.',
    ctrl: [[0, 0], [240, 0], [272, 30], [272, 130], [242, 160], [160, 160], [130, 190], [130, 280], [100, 310], [0, 310], [-30, 280], [-30, 30]] },
  { id: 'zeste', name: 'Grand Zeste', amb: 'brume', theme: 'foret', len: 2140, text: 'En forêt, dans la brume : rapide et coulé, presque sans freiner. Ça passe ou ça casse.',
    ctrl: [[0, 0], [160, -40], [310, 0], [370, 120], [310, 230], [190, 205], [100, 270], [-30, 240], [-70, 120]] },
  { id: 'col', name: 'Col des Sapins', amb: 'couchant', theme: 'foret', len: 1450, text: 'Une route de montagne au soleil couchant : épingles serrées, relances courtes.',
    ctrl: [[0, 0], [220, 0], [300, 40], [310, 110], [250, 140], [150, 130], [110, 170], [160, 215], [280, 220], [330, 270], [290, 330], [160, 340], [40, 320], [-40, 250], [-60, 120], [-50, 40]] },
  { id: 'phare', name: 'Route du Phare', amb: 'heureBleue', theme: 'corniche', len: 2000, text: 'Le long de la mer à l’heure bleue : grandes courbes rapides et une chicane avant le phare.',
    ctrl: [[0, 0], [200, -30], [380, 0], [470, 90], [450, 200], [360, 250], [250, 230], [200, 270], [110, 300], [-20, 270], [-90, 180], [-80, 70]] },
];

// Ordre de passage des circuits de la semaine. Calé pour que la saison enchaîne des décors différents :
// semaine du 14 déc. 2026 (ouverture de Drive) Verger, puis Quais, Belvédère, Grand Zeste, Centre, Col, Phare.
const ROTATION = ['zeste', 'centre', 'col', 'phare', 'verger', 'quais', 'belvedere'];

// Semaine courante (commence le lundi, en UTC comme le classement hebdo du serveur)
export const weekIndex = (now = Date.now()) => Math.floor((now / 864e5 + 3) / 7);
export const trackOfWeek = (now = Date.now()) => {
  const dev = import.meta.env?.DEV && TRACKS.find((t) => t.id === globalThis.__driveTrack); // tests en local uniquement
  return dev || TRACKS.find((t) => t.id === ROTATION[weekIndex(now) % ROTATION.length]);
};
export const nextChange = (now = Date.now()) => new Date((weekIndex(now) + 1) * 7 * 864e5 - 3 * 864e5);

// Défi du jour : circuit et voiture tirés de la date (heure de Paris), les mêmes pour tout le monde.
// Réglages à zéro, peinture d'origine : seul le pilotage compte.
export const dayKey = (now = Date.now()) => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(now); // AAAA-MM-JJ
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const defiOfDay = (now = Date.now()) => {
  const key = dayKey(now);
  return { key, track: TRACKS[hash(key + '|circuit') % TRACKS.length], car: hash(key + '|voiture') }; // car : à ramener au nombre de voitures
};
