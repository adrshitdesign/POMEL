// Trailer d'une nouveauté : montré une seule fois par compte, à l'ouverture de l'appli, et seulement quand la nouveauté est ouverte à tous.
// Vu = profil (me.stats.vu_<id>, donc valable sur tous ses appareils), doublé d'une note dans le navigateur si le serveur ne répond pas.
// Un nouveau trailer = une ligne ici + son id dans trailer_seen (02_functions.sql et demo-server.js) + public/trailers/<id>-16x9 et -9x16 (.mp4, .webp).
import { icon } from './icons.js';
import { store } from './store.js';
import { api } from '../api/index.js';
import { modal } from './ui.js';
import { features, isPrelaunch } from './features.js';

const TRAILERS = [
  { id: 'garage', feature: 'drive_garage', title: 'Nouveau <b>garage</b>', text: 'Plus de 130 pièces pour décorer ta voiture dans Pomel Drive.', cta: 'Voir le garage', go: openGarage },
];
const key = (id) => `pomel-trailer-${id}-${store.me.id}`;
const seen = (id) => { if (store.me.stats?.[`vu_${id}`]) return true; try { return localStorage.getItem(key(id)) === '1'; } catch { return false; } };
const open = (id) => !!features.state?.features.find((f) => f.id === id)?.open; // vraiment ouverte, même pour un admin
const todo = () => (store.me && !isPrelaunch() ? TRAILERS.find((t) => open(t.feature) && !seen(t.id)) : null);
const busy = () => document.hidden || document.documentElement.classList.contains('game-run') || document.querySelector('.modal-backdrop, .noel, .wl');

let timer = null;
export function maybeTrailer() {
  if (timer || !todo()) return;
  // jamais par-dessus une partie ou une autre fenêtre : on attend que ce soit libre
  timer = setInterval(() => { if (busy()) return; clearInterval(timer); timer = null; const t = todo(); if (t) show(t); }, 900);
}

function show(t) {
  try { localStorage.setItem(key(t.id), '1'); } catch {}
  api.call('trailer_seen', { id: t.id }).catch(() => {});
  const tall = matchMedia('(max-aspect-ratio: 1/1)').matches, src = `${import.meta.env.BASE_URL}trailers/${t.id}-${tall ? '9x16' : '16x9'}`;
  const calm = document.documentElement.dataset.motion === 'reduce' || navigator.connection?.saveData; // animations réduites ou économie de données : rien ne part tout seul
  const m = modal({
    title: t.title, wide: true,
    body: `<div class="tr-pop ${tall ? 'tall' : ''}"><video playsinline muted preload="${calm ? 'none' : 'auto'}" poster="${src}.webp" src="${src}.mp4"></video>
      <button class="btn btn-primary tr-play" data-action="sound"></button></div>
      <div class="tr-foot"><p class="muted">${t.text}</p><button class="btn btn-ghost" data-action="go">${t.cta}${icon('arrow')}</button></div>`,
    actions: {
      sound: () => { v.muted = false; v.controls = true; v.currentTime = 0; b.hidden = true; v.play().catch(() => { b.hidden = false; }); },
      go: (_, __, close) => { close(); t.go(); },
    },
    onClose: () => { v.pause(); v.removeAttribute('src'); v.load(); },
  });
  m.el.querySelector('.modal').classList.add('tr-modal');
  const v = m.el.querySelector('video'), b = m.el.querySelector('.tr-play'), say = (x) => { b.hidden = false; b.innerHTML = icon('play') + x; };
  v.addEventListener('ended', () => { v.controls = false; say('Revoir'); });
  if (calm) return say('Regarder');
  say('Mettre le son'); v.play().catch(() => say('Regarder')); // les navigateurs ne laissent partir seul que le son coupé
}

function openGarage() {
  const b = document.querySelector('[data-garage-open]'); if (b && /^#\/pomel-drive$/.test(location.hash)) return b.click();
  try { sessionStorage.setItem('pomel-garage', '1'); } catch {} location.hash = '#/pomel-drive';
}
