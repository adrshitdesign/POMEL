// Les pages de Pomel Drive, reliées par des onglets. Drift et Écuries n'apparaissent qu'une fois la nouveauté ouverte (ou pour un admin).
import { lockedFeatureForRoute, features, seesAll } from '../../lib/features.js';
import { FEATURE_BY_ROUTE } from '../../data/roadmap.js';

const LIST = [['pomel-drive', 'drive', 'Semaine'], ['pomel-drive-defi', 'drivedefi', 'Défi du jour'], ['pomel-drive-drift', 'drivedrift', 'Drift'], ['pomel-drive-ecuries', 'ecuries', 'Écuries'], ['pomel-drive-libre', 'libre', 'Entraînement']];
const shown = (r) => !FEATURE_BY_ROUTE[r]?.later || (features.loaded && (seesAll() || !lockedFeatureForRoute(r)));
export const ecuriesShown = () => shown('pomel-drive-ecuries');
export const modesHtml = (on) => `<div class="pills game-modes" role="tablist">${LIST.filter(([r]) => shown(r)).map(([r, g, l]) => `<a class="pill ${g === on ? 'on' : ''}" role="tab" aria-selected="${g === on}" href="#/${r}">${l}</a>`).join('')}</div>`;
