// Les pages de Pomel Drive, reliées par des onglets. Drift et Écuries n'apparaissent qu'une fois la nouveauté ouverte (ou pour un admin).
import { lockedFeatureForRoute, features, seesAll, isOpen } from '../../lib/features.js';
import { FEATURE_BY_ROUTE } from '../../data/roadmap.js';

const LIST = [['pomel-drive', 'drive', 'Semaine'], ['pomel-drive-defi', 'drivedefi', 'Défi du jour'], ['pomel-drive-course', 'drivecourse', 'En direct'], ['pomel-drive-drift', 'drivedrift', 'Drift'], ['pomel-drive-poursuite', 'drivechase', 'Poursuite'], ['pomel-drive-ecuries', 'ecuries', 'Écuries'], ['pomel-drive-libre', 'libre', 'Entraînement']];
// « En direct » a deux formules sur la même page : un choix sous les onglets, pas un onglet de plus
const LIVE = [['pomel-drive-course', 'drivecourse', 'Course'], ['pomel-drive-pomelos', 'drivepomelo', 'Pomelos']];
const liveHtml = (on) => (LIVE.some(([, g]) => g === on) && shown('pomel-drive-pomelos') ? `<div class="live-pick" role="group" aria-label="Formule de course">${LIVE.map(([r, g, l]) => `<a class="pill ${g === on ? 'on' : ''}" ${g === on ? 'aria-current="page"' : ''} href="#/${r}">${l}</a>`).join('')}</div>` : '');
const shown = (r) => !FEATURE_BY_ROUTE[r]?.later || (features.loaded && (seesAll() || !lockedFeatureForRoute(r)));
export const ecuriesShown = () => shown('pomel-drive-ecuries');
export const garageShown = () => features.loaded && (seesAll() || isOpen('drive_garage')); // toute la personnalisation (car_d_*, car_k_*)
export const modeShown = shown;
export const modesHtml = (on) => { requestAnimationFrame(() => { const b = document.querySelector('.game-modes'), a = b?.querySelector('.on'); if (a) b.scrollLeft = a.offsetLeft - b.offsetLeft - (b.clientWidth - a.offsetWidth) / 2; }); return `<div class="pills game-modes" role="tablist">${LIST.filter(([r]) => shown(r)).map(([r, g, l]) => { const o = g === (on === 'drivepomelo' ? 'drivecourse' : on); return `<a class="pill ${o ? 'on' : ''}" role="tab" aria-selected="${o}" href="#/${r}">${l}</a>`; }).join('')}</div>${liveHtml(on)}`; }; // sur téléphone, l'onglet ouvert est amené au milieu
