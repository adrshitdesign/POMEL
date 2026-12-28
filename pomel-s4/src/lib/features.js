// État de la feuille de route côté navigateur : ce qui est ouvert, ce qui arrive.
import { api } from '../api/index.js';
import { bus, toast, zestBurst } from './ui.js';
import { FEATURES, FEATURE_BY_ID, FEATURE_BY_ROUTE, teaserName } from '../data/roadmap.js';
import { GAMES } from '../data/catalog.js';

export const features = { state: null, loaded: false };
let known = null; // ids ouverts au dernier passage, pour fêter les nouvelles ouvertures

export async function loadFeatures({ celebrate = true } = {}) {
  try {
    const st = await api.call('features_state');
    const open = new Set(st.features.filter((f) => f.open).map((f) => f.id));
    const fresh = known ? [...open].filter((id) => !known.has(id)) : [];
    known = open;
    st._fetchedAt = Date.now();
    features.state = st; features.loaded = true;
    bus.emit('features', st);
    if (celebrate && fresh.length) {
      fresh.forEach((id) => toast(`<b>${FEATURE_BY_ID[id]?.name}</b> : c’est ouvert !`, { ico: FEATURE_BY_ID[id]?.icon || 'sparkle' }));
      zestBurst();
    }
  } catch (e) { console.warn(e); }
  return features.state;
}

const row = (id) => features.state?.features.find((f) => f.id === id);
// Tant que l'état n'est pas chargé, on n'empêche rien (le serveur vérifie de toute façon)
export const isOpen = (id) => !features.loaded || !!row(id)?.open;
export const lockedFeatureForRoute = (route) => { const f = FEATURE_BY_ROUTE[route]; return f && !isOpen(f.id) && !(f.later && seesAll()) ? f : null; }; // later : un admin peut l'essayer avant tout le monde
export const isAdmin = () => !!features.state?.is_admin;
// Jeu fermé temporairement par un admin (onglet Ouvertures)
export const gameClosed = (g) => !!features.state?.games_closed?.includes(g);
// Un jeu lié à une nouveauté (Pomel Drive) reste invisible tant qu'elle n'est pas ouverte
export const gameShown = (g) => !GAMES[g]?.feature || (features.loaded && (seesAll() || !!row(GAMES[g].feature)?.open));
export const shownGames = () => Object.entries(GAMES).filter(([g]) => gameShown(g));
// Profils et classements : seulement les jeux sortis, même pour un admin (c'est ce que tout le monde voit)
export const releasedGames = () => Object.entries(GAMES).filter(([g]) => !GAMES[g]?.feature || (features.loaded && !!row(GAMES[g].feature)?.open));

// ── Avant le lancement : compte à rebours, roulette, série et profil seulement
// (un admin voit tout, sauf s'il active « voir comme un joueur » dans l'admin)
const PREVIEW_KEY = 'pomel-preview-joueur';
export const previewAsPlayer = () => { try { return localStorage.getItem(PREVIEW_KEY) === '1'; } catch { return false; } };
export const setPreviewAsPlayer = (on) => { try { if (on) localStorage.setItem(PREVIEW_KEY, '1'); else localStorage.removeItem(PREVIEW_KEY); } catch {} };
export const seesAll = () => isAdmin() && !previewAsPlayer();
export function msToLaunch() {
  const st = features.state;
  if (!st?.launch_at) return 0;
  const skew = Date.parse(st.now) - (st._fetchedAt || Date.now());
  return Date.parse(st.launch_at) - (Date.now() + skew);
}
export const isPrelaunch = () => features.loaded && msToLaunch() > 0 && !seesAll();
// Le Serpent est jouable dès la veille, avec des gains divisés par deux (voir score_submit)
export const PRELAUNCH_ROUTES = ['accueil', 'roulette', 'profil', 'regles', 'serpent'];
// Le Wrapped de la saison 3 reste visible avant l'ouverture (celui de la S4 n'a encore rien à raconter)
export const routeAllowed = (name, arg = null) => !isPrelaunch() || PRELAUNCH_ROUTES.includes(name) || (name === 'wrapped' && arg === 's3');

// Les nouveautés dans l'ordre où elles arrivent, avec leur état
export function roadmap() {
  const st = features.state;
  if (!st) return [];
  return FEATURES.map((f) => ({ ...f, ...row(f.id) })).filter((f) => !f.later || f.open).sort((a, b) => (a.open === b.open ? a.day - b.day : a.open ? -1 : 1));
}
export function nextFeature() {
  return roadmap().filter((f) => !f.open).sort((a, b) => a.day - b.day)[0] || null;
}
// Temps restant avant la date d'ouverture (en tenant compte de l'horloge du serveur)
export function msUntil(f) {
  const st = features.state;
  if (!st || !f?.opens_at) return 0;
  const skew = Date.parse(st.now) - (st._fetchedAt || Date.now());
  return Date.parse(f.opens_at) - (Date.now() + skew);
}

// Ce que les joueurs voient d'une nouveauté : le vrai nom une fois ouverte, un mystère avant
export const shownName = (f) => (f.open ? f.name : teaserName(f));
export const shownText = (f) => (f.open ? f.pitch : f.hint);
export const shownIcon = (f) => (f.open ? f.icon : 'lock');
