// Autocollants de la carrosserie : images découpées (public/drive/stickers/*.webp, faites à l'atelier), posées où l'on veut (decal.js).
// r : largeur / hauteur ; flip : peut se retourner (aucun texte dessus). Les « hidden » du catalogue se gagnent.
export const STICKERS = {
  pomelo: { r: 1.094, flip: 1 }, canard: { r: 0.99, flip: 1 }, cafe: { r: 1.161, flip: 1 }, chat: { r: 0.846, flip: 1 }, cible: { r: 1.045, flip: 1 }, rtt: { r: 0.975 }, reunion: { r: 1.228 }, lundi: { r: 1.219 }, turbo: { r: 4.231 }, bebe: { r: 1.006 },
  ctrlz: { r: 2.473 }, openspace: { r: 2.612 }, agrafeuse: { r: 1.753, flip: 1 }, mail: { r: 0.873 }, flammes: { r: 4, flip: 1 },
  collection: { r: 0.891, flip: 1 }, prepa: { r: 1.018 }, champion: { r: 1.111 }, allstar: { r: 1.296 },
};
export const STICKER_MAX = 8, SIZE_MIN = 0.12, SIZE_MAX = 1.5;
export const stickerUrl = (id) => new URL(`drive/stickers/${id}.webp`, document.baseURI).href;
// Un autocollant posé = [id, x, y, z (position, en fraction des mesures de la voiture), nx, ny, nz (vers où il regarde), taille (m), rotation (rad), options (1 : des deux côtés, 2 : retourné)]
export const BOTH = 1, FLIP = 2;
const r3 = (v) => Math.round(v * 1000) / 1000, ok = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
// Filtre : ce qui vient du réseau ou d'un vieux réglage
export function cleanStickers(l) {
  if (!Array.isArray(l)) return [];
  return l.slice(0, STICKER_MAX).filter((s) => Array.isArray(s) && Object.hasOwn(STICKERS, s[0]) && ok(s[1], -0.7, 0.7) && ok(s[2], -0.1, 1.2) && ok(s[3], -0.7, 0.7) && [4, 5, 6].every((i) => ok(s[i], -1, 1)) && Math.hypot(s[4], s[5], s[6]) > 0.5 && ok(s[7], SIZE_MIN, SIZE_MAX) && ok(s[8], -7, 7) && Number.isInteger(s[9]) && s[9] >= 0 && s[9] < 4)
    .map((s) => [s[0], ...s.slice(1, 9).map(r3), s[9]]);
}
// Se gagnent, ne s'achètent pas : calculés avec ce que le jeu sait déjà du joueur
const EARNED = [
  ['car_k_s_collection', (me) => me.owned?.includes('car_m_jdm'), 'Aie toutes les voitures du garage'],
  ['car_k_s_prepa', (me) => me.owned?.includes('car_kit_3'), 'Achète le Kit Course'],
  ['car_k_s_champion', (me) => !!me.drive_champion, 'Gagne la semaine avec ton écurie'],
  ['car_k_s_allstar', (me) => me.owned?.includes('v_badge'), 'Réservé aux joueurs de la saison 3'],
];
export const earnedStickers = (me) => (me ? EARNED.filter(([, ok2]) => ok2(me)).map(([id]) => id) : []);
export const earnHint = (id) => EARNED.find((e) => e[0] === id)?.[2] || '';
