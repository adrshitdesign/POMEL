// Une pièce du garage de Pomel Drive hors du garage (colis mystère du Monop') : aperçu, famille et montage.
// Aperçus : photos prises dans le garage du jeu (public/drive/vignettes/<id>.webp, 360 × 225), autocollants : leur propre image.
// Nouvelle pièce sans photo : l'icône de voiture la remplace, rien ne casse.
import { icon } from './icons.js';
import { esc } from './dom.js';
import { store } from './store.js';
import { toast } from './ui.js';
import { DECO_SLOTS, loadSetup, saveSetup, ownedCars } from '../games/drive/cars.js';
import { stickerUrl } from '../games/drive/stickers.js';

const CATS = { paint: 'Peinture', motif: 'Motif', num: 'Numéro', jantes: 'Couleur de jantes', roues: 'Jantes', neon: 'Néon', fumee: 'Fumée', bas: 'Bas de caisse', aileron: 'Aileron', avant: 'Avant', arriere: 'Arrière', toit: 'Objet de toit', finition: 'Finition', hauteur: 'Suspension', vitres: 'Vitres', phares: 'Phares', antenne: 'Antenne', miroir: 'Rétroviseur', tableau: 'Tableau de bord', trainee: 'Traînée', victoire: 'Effet d’arrivée', klaxon: 'Klaxon', traces: 'Traces de pneus', plaque: 'Plaque', sticker: 'Autocollant' };
export const carKind = (i) => `Garage · ${CATS[i.cat] || 'Voiture'}`;

export function carPreview(i) {
  if (i.cat === 'sticker') return `<img class="car-stk" src="${stickerUrl(i.value)}" alt="">`;
  if (i.cat === 'num') return '<span class="car-num">12</span>';
  if (i.cat === 'plaque') return '<span class="car-plq">POMELO</span>';
  if (i.cat === 'klaxon') return `<span class="car-ico">${icon('sound')}</span>`;
  return `<span class="car-pic">${icon('car')}<img src="${esc(new URL(`drive/vignettes/${i.id}.webp`, document.baseURI).href)}" alt="" onerror="this.remove()"></span>`;
}

// Une pièce se monte tout de suite (même réglage que le garage) ; numéro, plaque et autocollants se règlent au garage
export function carEquip(i) {
  if (i.cat === 'paint' || DECO_SLOTS.includes(i.cat)) return { label: 'Monter sur ma voiture', run() {
    const s = loadSetup(ownedCars(store.me));
    if (i.cat === 'paint') s.paint[s.car] = i.id; else s.deco[i.cat] = i.id;
    saveSetup(s); toast(`<b>${esc(i.name)}</b> : monté sur ta voiture.`, { ico: 'car' });
  } };
  return { label: 'Ouvrir le garage', run() { try { sessionStorage.setItem('pomel-garage', '1'); } catch {} location.hash = '#/pomel-drive'; } };
}
