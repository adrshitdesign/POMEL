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
  zenith: { name: 'Plein soleil', elev: 38, azim: 145, turbidity: 5, rayleigh: 0.9, fog: 0xe6cfa6, fogNear: 200, fogFar: 1100, sun: 0xfff0d2, sunI: 4.0, hemiSky: 0xbfd6ee, hemiGround: 0xb98a55, hemiI: 0.75, exposure: 0.62, lamps: 0.4 },
  brume: { name: 'Jour de brume', elev: 62, azim: 160, turbidity: 14, rayleigh: 0.8, fog: 0xa9adb0, fogNear: 50, fogFar: 480, sun: 0xf2efe8, sunI: 1.6, hemiSky: 0xd6dadd, hemiGround: 0x5e5c58, hemiI: 1.0, exposure: 0.75, lamps: 1 },
};

// grip : adhérence de la chaussée (1 = sec) ; elle multiplie celle de la voiture avant physics.js. wet : route mouillée à l'image.
// light : réglages de lumière propres au circuit, par-dessus son ambiance (ville la nuit : plus claire que le port).
// Points de contrôle (x, z, altitude) en mètres (altitude facultative : 0 ; `climb` = dénivelé réel de la route, une fois lissée), sens de course ; le départ est entre le 1er et le 2e point.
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
  // ── Cinq circuits de janvier 2027 ──
  { id: 'dunes', name: 'Piste des Dunes', amb: 'zenith', theme: 'desert', len: 1750, climb: 21, text: 'Plein soleil sur le désert : la route monte et plonge de dune en dune, tout est dans le rythme.',
    ctrl: [[0, 0, 0], [170, 0, 0], [250, 45, 11], [330, 5, 3], [410, 50, 15], [440, 140, 23], [370, 200, 11], [280, 170, 19], [200, 215, 4], [120, 170, 15], [40, 210, 1], [-50, 180, 11], [-80, 80, 4]] },
  { id: 'periph', name: 'Périph de Minuit', amb: 'nuit', len: 2250, climb: 17, light: { exposure: 1.5, hemiI: 3, sunI: 2.4, fog: 0x1c2856, vignette: 0.28, beam: 130, beamFar: 110 }, text: 'La ville à fond, sous les néons : deux viaducs, de grandes courbes, et lever le pied coûte cher.',
    ctrl: [[0, 0, 0], [-260, 0, 0], [-400, 50, 8], [-450, 170, 15], [-390, 290, 15], [-250, 330, 4], [-130, 290, 1], [-30, 320, 10], [100, 300, 17], [150, 210, 17], [120, 90, 8], [80, 20, 1]] },
  { id: 'dock', name: 'Dock 13', amb: 'brume', theme: 'port', len: 1420, climb: 11, grip: 0.95, wet: true, text: 'Entre les conteneurs, dans la brume : court, nerveux et humide, avec deux ponts à avaler sans élan.',
    ctrl: [[0, 0, 0], [150, 0, 0], [185, 30, 0], [185, 85, 3], [220, 120, 8], [290, 120, 11], [320, 150, 11], [320, 215, 6], [285, 245, 0], [190, 245, 0], [155, 215, 0], [120, 185, 4], [60, 185, 8], [25, 215, 8], [-10, 245, 4], [-70, 245, 0], [-100, 215, 0], [-100, 40, 0], [-65, 0, 0]] },
  { id: 'cimes', name: 'Station des Cimes', amb: 'matin', theme: 'neige', len: 1600, climb: 49, grip: 0.86, text: 'Une longue montée enneigée, puis la descente : ça glisse, freine bien plus tôt qu’à la montée.',
    ctrl: [[0, 0, 0], [-180, 0, 0], [-270, 40, 8], [-290, 130, 18], [-220, 190, 28], [-120, 170, 38], [-60, 210, 44], [-90, 290, 50], [-30, 350, 45], [70, 330, 33], [110, 240, 20], [90, 150, 10], [130, 80, 4], [90, 15, 0]] },
  { id: 'vignes', name: 'Clos des Vignes', amb: 'couchant', theme: 'vignes', len: 1700, climb: 24, text: 'De coteau en coteau entre les rangs de vigne : garde ton élan pour les côtes.',
    ctrl: [[0, 0, 0], [-200, 10, 0], [-300, 70, 6], [-300, 180, 16], [-210, 230, 22], [-110, 190, 15], [-60, 110, 6], [10, 100, 11], [50, 160, 20], [20, 250, 25], [60, 330, 16], [170, 330, 8], [220, 240, 12], [200, 110, 9], [130, 20, 2]] },
];

// Versions inversées : le même décor dans l'autre sens, avec ses propres records (identifiant + « inv »).
// Le tracé repart du 2e point vers le 1er : la ligne de départ reste sur la même ligne droite.
const reverse = (t) => ({ ...t, id: `${t.id}inv`, base: t.id, inv: true, name: `${t.name} (inversé)`, text: `${t.name}, dans l’autre sens : tes repères ne valent plus rien.`, ctrl: [t.ctrl[1], t.ctrl[0], ...t.ctrl.slice(2).reverse()] });
export const INVERSES = TRACKS.map(reverse);
export const ALL_TRACKS = [...TRACKS, ...INVERSES];
// Dénivelé affiché (m) entre le point le plus bas et le plus haut de la route ; 0 = circuit plat
export const climbOf = (t) => t.climb || 0;
export const trackById = (id) => ALL_TRACKS.find((t) => t.id === id) || null;

// Temps de référence (s) : tour d'un pilote simulé, propre et sans dérive, en Citadine d'origine (rang D), avec physics.js.
// À recalculer si la physique ou un tracé change. Médailles réglées sur les vrais chronos de décembre 2026 :
// bronze = un tour propre, argent = bien piloté ou meilleure voiture, or = les meilleurs.
const REF = {
  verger: 65.22, quais: 66.72, belvedere: 65.48, centre: 64.96, zeste: 68.61, col: 63.01, phare: 65.62, dunes: 74.43, periph: 70.33, dock: 65.39, cimes: 71.92, vignes: 67.59,
  vergerinv: 65.07, quaisinv: 66.92, belvedereinv: 65.35, centreinv: 65.93, zesteinv: 69.32, colinv: 62.87, phareinv: 64.69, dunesinv: 72.95, periphinv: 71.40, dockinv: 64.82, cimesinv: 71.44, vignesinv: 67.53,
};
const MEDAL_K = [['or', 0.91], ['argent', 0.975], ['bronze', 1.06]];
export const MEDAL_NAMES = { or: 'Médaille d’or', argent: 'Médaille d’argent', bronze: 'Médaille de bronze' };
// temps à battre, arrondis à la demi-seconde : [['or', 59.5], ['argent', 63.5], ['bronze', 69]]
export const medalTimes = (id) => MEDAL_K.map(([m, k]) => [m, Math.round(REF[id] * k * 2) / 2]);
export const medalOf = (id, time) => (time > 0 && medalTimes(id).find(([, t]) => time <= t)?.[0]) || null;

// Ordre de passage des circuits de la semaine jusqu'au 3 janvier 2027. Calé pour que la saison enchaîne des décors
// différents : semaine du 14 déc. 2026 (ouverture de Drive) Verger, puis Quais, Belvédère.
const ROTATION = ['zeste', 'centre', 'col', 'phare', 'verger', 'quais', 'belvedere'];
// À partir du lundi 4 janvier 2027 : douze circuits, les nouveaux d'abord en alternance avec les anciens, puis les
// mêmes à l'envers. Le changement est daté : publier le site plus tôt ne change ni la semaine ni le défi en cours.
const SWITCH = '2027-01-04';
const ROTATION2 = ['dunes', 'zeste', 'periph', 'centre', 'cimes', 'col', 'dock', 'phare', 'vignes', 'quais', 'verger', 'belvedere'];
const SEQ2 = [...ROTATION2, ...ROTATION2.map((id) => `${id}inv`)];

// Semaine courante (commence le lundi, en UTC comme le classement hebdo du serveur)
export const weekIndex = (now = Date.now()) => Math.floor((now / 864e5 + 3) / 7);
const SWITCH_WEEK = weekIndex(Date.parse(`${SWITCH}T00:00:00Z`));
export const trackOfWeek = (now = Date.now()) => {
  const dev = import.meta.env?.DEV && trackById(globalThis.__driveTrack); // tests en local uniquement
  if (dev) return dev;
  const w = weekIndex(now);
  return trackById(w < SWITCH_WEEK ? ROTATION[w % ROTATION.length] : SEQ2[(w - SWITCH_WEEK) % SEQ2.length]);
};
export const nextChange = (now = Date.now()) => new Date((weekIndex(now) + 1) * 7 * 864e5 - 3 * 864e5);

// Défi du jour : circuit et voiture tirés de la date (heure de Paris), les mêmes pour tout le monde.
// Réglages à zéro, peinture d'origine : seul le pilotage compte. Dès le 4 janvier 2027, tous les circuits et leurs inverses.
export const dayKey = (now = Date.now()) => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(now); // AAAA-MM-JJ
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const defiOfDay = (now = Date.now()) => {
  const key = dayKey(now), pool = key < SWITCH ? TRACKS.slice(0, 7) : ALL_TRACKS;
  return { key, track: pool[hash(key + '|circuit') % pool.length], car: hash(key + '|voiture') }; // car : à ramener au nombre de voitures
};
