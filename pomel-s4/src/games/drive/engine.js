// POMEL DRIVE — contre-la-montre en 3D (Three.js) dans une ville réaliste.
// Branché sur la page générique des jeux (src/pages/game.js) : HUD, chrono envoyé au serveur,
// classements, Battle Pass. Physique « bicyclette » : adhérence, frein à main, transferts de masse.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { icon } from '../../lib/icons.js';
import { GAMES, SHOP, scoreText } from '../../data/catalog.js';
import { CARS, loadSetup, carStats } from './cars.js';
import { buildTrack, buildWorld, loadScenery, HW, CURB, N } from './world.js';
import { loadCar, ghostOf } from './car.js';
import { smokeFx, sparkFx, tailLights } from './fx.js';
import { createPost } from './post.js';
import { floraDispose } from './flora.js';
import { trackOfWeek, nextChange, AMBIANCES, defiOfDay, TRACKS } from './tracks.js';
let raceHudExtra = null;

// Une course = un seul tour, coupé en 3 secteurs chronométrés (temps intermédiaires comparés au fantôme)
export const LAPS = 1;
const SECTORS = [1 / 3, 2 / 3];
const TIME_BASE = GAMES.drive.timeBase;
const W = 960, H = 540;
const G = 9.81;
const BASE = new URL('drive/', document.baseURI).href; // modèles 3D dans public/drive/
// un fantôme par circuit (v3 = course en 1 tour ; les fantômes 3 tours des versions d'avant sont effacés)
const ghostKey = (id) => `pomel-drive-ghost-v3-${id}`;
try { Object.keys(localStorage).filter((k) => /^pomel-drive-ghost-v[12]/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch {}
let GHOST_KEY = ghostKey(trackOfWeek().id);
let lastResult = null;

const fmt = (t) => { const cs = Math.round(t * 100); return `${Math.floor(cs / 6000)}:${String(Math.floor(cs / 100) % 60).padStart(2, '0')},${String(cs % 100).padStart(2, '0')}`; };
const fmtD = (d) => `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2).replace('.', ',')}`;
const loadGhost = () => { try { return JSON.parse(localStorage.getItem(GHOST_KEY) || 'null'); } catch { return null; } };

const ENGINE = {
  title: 'Pomel <b>Drive</b>', kicker: 'Contre-la-montre · 3D', width: W, height: H, swap: true,
  get intro() {
    const t = trackOfWeek(), d = nextChange().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    return `Circuit de la semaine : <b>${t.name}</b> (${AMBIANCES[t.amb].name.toLowerCase()}). ${t.text} Un tour, bats ton fantôme. Nouveau circuit ${d}.`;
  },
  controls: '↑ ACCÉLÉRER · ↓ FREINER · ← → DIRIGER · ESPACE FREIN À MAIN · R REPLACER · C CAMÉRA · M SON · P PAUSE · MANETTE ACCEPTÉE',
  rewardText: 'Plus ton chrono est bas, plus tu gagnes (environ 3,6 Pomels par seconde gagnée sur 2 minutes).',
  fmt: (score) => scoreText('drive', score),
  overTitle: () => (lastResult ? `<b>${fmt(lastResult.time)}</b>${lastResult.best ? ' · record perso' : lastResult.delta != null ? ` · ${fmtD(lastResult.delta)}` : ''}` : 'Course <b>abandonnée</b>'),
  garage: (host, ctx) => import('./garage.js').then((m) => m.mountGarage(host, ctx)),

  create(canvas, api) {
    // l'anticrénelage se fait dans le rendu HDR du post-traitement (post.js)
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    let pixelRatio = Math.min(devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(pixelRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.78;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, W / H, 0.1, 6000);
    const D = api.defi ? defiOfDay() : null;
    const TRK = D ? D.track : trackOfWeek(), amb = AMBIANCES[TRK.amb];
    GHOST_KEY = D ? `pomel-drive-defi-${D.key}-1t` : ghostKey(TRK.id);
    // les fantômes des défis passés ne servent plus
    if (D) try { Object.keys(localStorage).filter((k) => k.startsWith('pomel-drive-defi-') && k !== GHOST_KEY).forEach((k) => localStorage.removeItem(k)); } catch {}
    const track = buildTrack(TRK.ctrl, TRK.len);
    const { P, T, NR } = track;
    // Signature de la forme du circuit : un fantôme enregistré sur un tracé qui a changé depuis est jeté
    const SIG = `${N}:${Math.round(track.length)}:${Math.round(P[0].x)}:${Math.round(P[0].z)}:${Math.round(P[(N / 3) | 0].x)}:${Math.round(P[(N / 2) | 0].z)}`;
    const GDT = 0.05; // fantôme enregistré 20 fois par seconde (10 avant déc. 2026)
    const okGhost = (g) => {
      if (!g || !Array.isArray(g.f) || !g.f.length) return null;
      if (g.sig ? g.sig !== SIG : Math.hypot(g.f[0][0] - P[4].x, g.f[0][1] - P[4].z) > 8) { try { localStorage.removeItem(GHOST_KEY); } catch {} return null; }
      return g;
    };
    const readGhost = () => okGhost(loadGhost());
    const theme = TRK.theme || 'ville';
    const { sunLight, sun, sky } = buildWorld(renderer, scene, track, amb, theme, TRK.amb);
    const post = createPost(renderer, scene, camera, TRK.amb, amb.exposure);
    let sceneryUpdate = null;
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const frame = canvas.parentElement;

    // Taille : suit l'élément (y compris en plein écran)
    const resize = () => { const w = canvas.clientWidth || W, h = canvas.clientHeight || H; renderer.setSize(w, h, false); post.setSize(w, h, pixelRatio); camera.aspect = w / h; viewOffset?.(); camera.updateProjectionMatrix(); fxScale?.(h * pixelRatio); };
    let fxScale = null, viewOffset = null;
    const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

    // ── HUD (HTML par-dessus le canvas), façon jeu de course ──
    // chrono et secteurs en haut à gauche, écart en direct avec le fantôme en haut au centre, compte-tours
    // en bas à droite, minicarte tournante en bas à gauche (en haut à droite au doigt)
    const hud = document.createElement('div');
    hud.className = 'dh';
    // arc de jauge (270°, ouvert en bas) ; pathLength = 100 pour doser au pourcentage
    const arc = (r) => { const p = (a) => `${(100 + r * Math.cos(a * Math.PI / 180)).toFixed(1)} ${(100 + r * Math.sin(a * Math.PI / 180)).toFixed(1)}`; return `M ${p(135)} A ${r} ${r} 0 1 1 ${p(45)}`; };
    hud.innerHTML = `<style>
      .dh { position: absolute; inset: 0; pointer-events: none; font-family: var(--mono, monospace); color: #F4EFE6; --g: rgba(7, 10, 12, .62); }
      .dh-box { background: var(--g); border: 1px solid rgba(255, 255, 255, .08); border-radius: 14px; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); }
      .dh-tl { position: absolute; top: 12px; left: 12px; padding: 10px 14px 12px; min-width: 168px; }
      .dh-lbl { font-size: 10px; letter-spacing: .16em; color: #A3B4A8; display: flex; justify-content: space-between; gap: 10px; }
      .dh-time { font: 700 30px/1.05 var(--font, sans-serif); font-variant-numeric: tabular-nums; letter-spacing: -.01em; margin: 2px 0 8px; }
      .dh-secs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
      .dh-secs i { height: 5px; border-radius: 3px; background: rgba(255, 255, 255, .14); transition: background .3s; }
      .dh-secs i.on { background: #F4EFE6; } .dh-secs i.good { background: #4fe08a; } .dh-secs i.bad { background: #ff5a6a; } .dh-secs i.cur { background: linear-gradient(90deg, #F5CF4A, rgba(245, 207, 74, .25)); }
      .dh-rec { font-size: 10px; letter-spacing: .12em; color: #A3B4A8; margin-top: 7px; }
      .dh-delta { position: absolute; top: 14px; left: 50%; transform: translateX(-50%); padding: 5px 14px; border-radius: 999px; font: 700 18px var(--mono, monospace); font-variant-numeric: tabular-nums; display: none; }
      .dh-delta.good { background: rgba(34, 160, 90, .82); } .dh-delta.bad { background: rgba(200, 50, 64, .82); }
      .dh-speedo { position: absolute; right: 10px; bottom: 6px; width: 184px; height: 184px; }
      .dh-speedo svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 2px 10px rgba(0, 0, 0, .6)); }
      .dh-speedo .bg { fill: rgba(7, 10, 12, .55); }
      .dh-speedo .trk { fill: none; stroke: rgba(255, 255, 255, .13); stroke-width: 7; stroke-linecap: round; }
      .dh-speedo .rpm { fill: none; stroke: #F5CF4A; stroke-width: 7; stroke-linecap: round; transition: stroke .15s; }
      .dh-speedo .rpm.red { stroke: #ff5a6a; }
      .dh-spd { position: absolute; left: 0; right: 0; top: 58px; text-align: center; font: 800 46px/1 var(--font, sans-serif); font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
      .dh-kmh { position: absolute; left: 0; right: 0; top: 108px; text-align: center; font-size: 10px; letter-spacing: .18em; color: #A3B4A8; }
      .dh-gear { position: absolute; left: 50%; top: 128px; transform: translateX(-50%); width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; font: 800 16px var(--font, sans-serif); background: rgba(255, 255, 255, .1); }
      .dh .dh-map { position: absolute; left: 12px; bottom: 12px; width: 132px; height: 132px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, .12); background: rgba(7, 10, 12, .6); }
      .dh-center { position: absolute; top: 30%; left: 0; right: 0; text-align: center; font: 800 96px/1 var(--font, sans-serif); text-shadow: 0 6px 30px rgba(0, 0, 0, .6); }
      .dh-center.pop { animation: dhPop .9s cubic-bezier(.2, .9, .25, 1.2) both; }
      .dh-center.go { color: #F5CF4A; }
      .dh-msg { position: absolute; top: 19%; left: 50%; transform: translateX(-50%) skewX(-10deg); padding: 8px 22px; font: 800 20px var(--font, sans-serif); letter-spacing: .02em; white-space: nowrap; background: rgba(7, 10, 12, .72); border-left: 4px solid #F5CF4A; display: none; }
      .dh-msg > span { display: inline-block; transform: skewX(10deg); }
      .dh-msg.good { border-color: #4fe08a; } .dh-msg.bad, .dh-msg.warn { border-color: #ff5a6a; } .dh-msg.warn { color: #ff8a96; }
      .dh-msg.show { display: block; animation: dhIn .28s cubic-bezier(.2, .9, .25, 1) both; }
      .dh-title { position: absolute; left: 0; right: 0; bottom: 16%; text-align: center; display: none; text-shadow: 0 4px 24px rgba(0, 0, 0, .7); }
      .dh-title.show { display: block; animation: dhIn .5s cubic-bezier(.2, .9, .25, 1) both; }
      .dh-title b { display: block; font: 800 clamp(26px, 4.6vw, 52px)/1 var(--font, sans-serif); letter-spacing: -.02em; }
      .dh-title span { display: block; margin-top: 8px; font-size: 11px; letter-spacing: .2em; color: #F5CF4A; }
      .dh-title small { display: block; margin-top: 14px; font-size: 10px; letter-spacing: .16em; color: rgba(244, 239, 230, .6); }
      .dh-fin { position: absolute; inset: 0; display: none; place-content: center; text-align: center; background: radial-gradient(60% 50% at 50% 45%, rgba(0, 0, 0, .45), transparent 70%); }
      .dh-fin.show { display: grid; animation: dhFade .4s ease both; }
      .dh-fin b { font: 800 clamp(30px, 6vw, 68px)/1 var(--font, sans-serif); letter-spacing: -.02em; font-style: italic; }
      .dh-fin .t { font: 700 clamp(22px, 3.4vw, 38px) var(--font, sans-serif); font-variant-numeric: tabular-nums; margin-top: 10px; }
      .dh-fin .s { font-size: 12px; letter-spacing: .16em; margin-top: 10px; }
      .dh-fin .s.good { color: #4fe08a; } .dh-fin .s.bad { color: #ff8a96; } .dh-fin .s.rec { color: #F5CF4A; }
      .dh-fs { position: absolute; top: 12px; right: 12px; width: 36px; height: 36px; border-radius: 10px; border: 1px solid rgba(255, 255, 255, .12); background: rgba(8, 10, 14, .62); color: #F4EFE6; pointer-events: auto; cursor: pointer; font-size: 16px; }
      .dh-load { position: absolute; inset: 0; display: grid; place-items: center; background: #0b0f12; font: 600 13px var(--mono, monospace); letter-spacing: .12em; color: #F5CF4A; }
      .dh.touch .dh-map { left: auto; right: 10px; bottom: auto; top: 56px; width: 96px; height: 96px; }
      .dh.compact .dh-tl { transform: scale(.66); transform-origin: top left; top: 8px; left: 8px; }
      .dh.compact .dh-speedo { transform: scale(.52); transform-origin: bottom right; right: 4px; bottom: 2px; }
      .dh.compact .dh-map { width: 76px; height: 76px; left: 8px; bottom: 8px; }
      .dh.compact.touch .dh-map { left: auto; right: 8px; bottom: auto; top: 50px; width: 60px; height: 60px; }
      .dh.compact .dh-title b { font-size: 22px; } .dh.compact .dh-title { bottom: 10%; }
      .dh.compact .dh-fin b { font-size: 28px; } .dh.compact .dh-fin .t { font-size: 20px; margin-top: 4px; } .dh.compact .dh-fin .s { font-size: 10px; }
      .dh.compact .dh-delta { top: 8px; font-size: 13px; padding: 3px 10px; }
      .dh.compact .dh-center { font-size: 60px; }
      .dh.compact .dh-msg { font-size: 12px; padding: 5px 12px; white-space: normal; width: max-content; max-width: 82%; text-align: center; top: 26%; }
      .dh.compact .dh-fs { top: 8px; right: 8px; }
      /* Tactile : on braque en glissant au pouce gauche, FREIN et FAM sous le pouce droit, le compteur passe à gauche.
         Gaucher (.lefty, bouton ⇄ de la page) : tout s'inverse. */
      .dh-pad { right: 12px; flex-direction: row; }
      .lefty .dh-pad { right: auto; left: 12px; flex-direction: row-reverse; }
      .dh.touch .dh-speedo { right: auto; left: 10px; }
      .lefty .dh.touch .dh-speedo { left: auto; right: 10px; }
      .dh.compact .dh-pad { transform: scale(.74); transform-origin: bottom right; left: auto !important; right: 6px !important; bottom: 6px !important; }
      .lefty .dh.compact .dh-pad { transform-origin: bottom left; right: auto !important; left: 6px !important; }
      .dh.compact.touch .dh-speedo { transform-origin: bottom left; right: auto; left: 4px; }
      .lefty .dh.compact.touch .dh-speedo { transform-origin: bottom right; left: auto; right: 4px; }
      .dh-snd { position: absolute; top: 12px; right: 56px; width: 36px; height: 36px; border-radius: 10px; border: 1px solid rgba(255, 255, 255, .12); background: rgba(8, 10, 14, .62); color: #F4EFE6; pointer-events: auto; cursor: pointer; display: grid; place-items: center; padding: 0; }
      .dh-snd svg { width: 18px; height: 18px; } .dh-snd.off { color: #ff8a95; border-color: rgba(255, 124, 134, .45); }
      .dh.compact .dh-snd { top: 8px; right: 50px; }
      @keyframes dhPop { 0% { transform: scale(1.9); opacity: 0; } 30% { transform: scale(1); opacity: 1; } 80% { opacity: 1; } 100% { transform: scale(.9); opacity: 0; } }
      @keyframes dhIn { from { opacity: 0; transform: translateX(-50%) skewX(-10deg) translateY(-10px); } }
      @keyframes dhFade { from { opacity: 0; } }
      @media (prefers-reduced-motion: reduce) { .dh-center.pop, .dh-msg.show, .dh-title.show, .dh-fin.show { animation: none; } }
      </style>
      <div data-h="tl" class="dh-tl dh-box"><div class="dh-lbl"><span>CHRONO</span><span data-h="lap">SECTEUR 1/${SECTORS.length + 1}</span></div><div data-h="time" class="dh-time">0:00,00</div>
        <div class="dh-secs">${[0, 1, 2].map((k) => `<i data-h="s${k}"></i>`).join('')}</div><div data-h="rec" class="dh-rec"></div></div>
      <div data-h="delta" class="dh-delta" aria-hidden="true"></div>
      <div data-h="speedo" class="dh-speedo"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="bg" cx="100" cy="100" r="78"/>
        <path class="trk" d="${arc(90)}" pathLength="100"/><path data-h="rpm" class="rpm" d="${arc(90)}" pathLength="100" stroke-dasharray="0 100"/></svg>
        <div data-h="speed" class="dh-spd">0</div><div class="dh-kmh">KM/H</div><div data-h="gear" class="dh-gear">N</div></div>
      <canvas data-h="map" class="dh-map" width="264" height="264"></canvas>
      <div data-h="center" class="dh-center"></div>
      <div data-h="msg" class="dh-msg" role="status"><span></span></div>
      <div data-h="title" class="dh-title"></div>
      <div data-h="fin" class="dh-fin" role="status"></div>
      <button data-h="fs" class="dh-fs" title="Plein écran" aria-label="Plein écran">⤢</button>
      <button data-h="snd" class="dh-snd" title="Couper le son (M)" aria-label="Couper le son" aria-pressed="false"></button>
      <div data-h="loading" class="dh-load">CHARGEMENT DU CIRCUIT…</div>`;
    frame.appendChild(hud);
    // Essais en local uniquement (jamais en ligne) : choisir n'importe quel circuit
    raceHudExtra = null;
    if (import.meta.env.DEV && !api.defi) {
      const pick = document.createElement('select');
      pick.style.cssText = 'position:absolute;top:12px;left:50%;transform:translateX(-50%);pointer-events:auto;z-index:2;padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(8,10,14,.8);color:#F4EFE6;font:600 12px var(--mono, monospace)';
      pick.innerHTML = TRACKS.map((t) => `<option value="${t.id}"${t.id === TRK.id ? ' selected' : ''}>Essai · ${t.name}</option>`).join('');
      pick.addEventListener('change', () => { globalThis.__driveTrack = pick.value; const h = location.hash; location.hash = '#/jouer'; setTimeout(() => (location.hash = h), 50); });
      pick.addEventListener('keydown', (e) => e.stopPropagation());
      hud.appendChild(pick);
      raceHudExtra = pick;
    }
    const $h = (k) => hud.querySelector(`[data-h="${k}"]`);
    const H$ = Object.fromEntries(['time', 'lap', 'rec', 'delta', 'speedo', 'rpm', 'speed', 'gear', 'center', 'msg', 'title', 'fin', 's0', 's1', 's2'].map((k) => [k, $h(k)]));
    const raceHud = ['tl', 'speedo', 'map'].map($h);
    const showRaceHud = (on) => { raceHud.forEach((e) => (e.style.display = on ? '' : 'none')); if (!on) H$.delta.style.display = 'none'; if (raceHudExtra) raceHudExtra.style.display = on ? 'none' : ''; };
    showRaceHud(false);
    // HUD compact sur petit écran (sinon il cache la voiture)
    const compactHud = () => hud.classList.toggle('compact', canvas.clientWidth < 560);
    const ro2 = new ResizeObserver(compactHud); ro2.observe(canvas); compactHud();
    $h('fs').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else frame.requestFullscreen?.(); });

    // ── Conduite au doigt (téléphone, tablette) ──
    // Glisser à gauche ou à droite n'importe où sur l'image pour braquer (plus on glisse, plus on tourne),
    // l'accélération est automatique ; deux boutons : FREIN (et marche arrière) et frein à main.
    const touch = { on: matchMedia('(pointer: coarse)').matches, id: null, x0: 0, axis: 0 };
    const pad = document.createElement('div');
    const tbtn = 'pointer-events:auto;touch-action:none;width:64px;height:64px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(8,10,14,.55);color:#F4EFE6;font:700 11px var(--mono, monospace);letter-spacing:.08em;backdrop-filter:blur(6px);user-select:none;-webkit-user-select:none';
    pad.style.cssText = 'position:absolute;bottom:12px;display:none;gap:10px;align-items:flex-end';
    pad.innerHTML = `<button data-t="hand" style="${tbtn};width:52px;height:52px;font-size:10px">FAM</button><button data-t="brake" style="${tbtn};width:72px;height:72px">FREIN</button>`;
    pad.classList.add('dh-pad');
    hud.appendChild(pad);
    const knob = document.createElement('div'); // repère du doigt : montre le braquage
    knob.style.cssText = 'position:absolute;bottom:22px;left:50%;width:120px;height:6px;margin-left:-60px;border-radius:3px;background:rgba(255,255,255,.14);display:none';
    knob.innerHTML = '<i style="position:absolute;top:-5px;left:50%;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:#F5CF4A;box-shadow:0 2px 8px rgba(0,0,0,.4)"></i>';
    hud.appendChild(knob);
    const showTouch = () => { const on = touch.on && st.phase !== 'idle'; pad.style.display = on ? 'flex' : 'none'; knob.style.display = on ? 'block' : 'none'; hud.classList.toggle('touch', touch.on); };
    pad.querySelectorAll('[data-t]').forEach((b) => {
      const set = (v) => (e) => { e.preventDefault(); keys[b.dataset.t] = v; b.style.background = v ? 'rgba(245,207,74,.45)' : 'rgba(8,10,14,.55)'; };
      b.addEventListener('pointerdown', set(true)); b.addEventListener('pointerup', set(false)); b.addEventListener('pointercancel', set(false)); b.addEventListener('pointerleave', set(false));
    });
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || touch.id != null || garage) return;
      touch.on = true; touch.id = e.pointerId; touch.x0 = e.clientX; touch.axis = 0; canvas.setPointerCapture?.(e.pointerId); showTouch();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== touch.id) return;
      const span = Math.max(50, Math.min(110, canvas.clientWidth * 0.14)); // course du doigt pour braquer à fond
      touch.axis = Math.max(-1, Math.min(1, -(e.clientX - touch.x0) / span));
      knob.firstElementChild.style.left = `${50 - touch.axis * 50}%`;
    });
    const lift = (e) => { if (e.pointerId !== touch.id) return; touch.id = null; touch.axis = 0; knob.firstElementChild.style.left = '50%'; };
    canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);

    // Minicarte ronde qui tourne avec la voiture (le haut = devant), environ 280 m de rayon
    const mg = $h('map').getContext('2d'), MAP = 264, MR = 280, mk = (MAP / 2 - 10) / MR;
    function drawMap() {
      const g = mg, c = MAP / 2;
      g.clearRect(0, 0, MAP, MAP); g.save();
      g.beginPath(); g.arc(c, c, c - 2, 0, 7); g.clip();
      g.translate(c, c + 26); g.rotate(Math.PI + st.head); g.scale(mk, mk); g.translate(-st.x, -st.z);
      g.lineJoin = 'round'; g.lineCap = 'round';
      for (const [w, col] of [[HW * 2 + 10, 'rgba(0,0,0,.35)'], [HW * 2, 'rgba(244,239,230,.88)']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i <= N; i += 4) { const p = P[i % N]; i ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z); } g.closePath(); g.stroke(); }
      const s0 = P[0], n0 = NR[0]; g.strokeStyle = '#F5CF4A'; g.lineWidth = 7; g.beginPath(); g.moveTo(s0.x - n0.x * 12, s0.z - n0.z * 12); g.lineTo(s0.x + n0.x * 12, s0.z + n0.z * 12); g.stroke();
      if (ghostMesh?.visible) { g.fillStyle = 'rgba(159,224,255,.95)'; g.beginPath(); g.arc(ghostMesh.position.x, ghostMesh.position.z, 9, 0, 7); g.fill(); }
      g.restore();
      g.fillStyle = '#FF7C86'; g.strokeStyle = '#16191a'; g.lineWidth = 3; g.beginPath(); g.moveTo(c, c + 26 - 14); g.lineTo(c + 9, c + 26 + 10); g.lineTo(c, c + 26 + 5); g.lineTo(c - 9, c + 26 + 10); g.closePath(); g.stroke(); g.fill();
    }

    // ── État ──
    let disposed = false, paused = false, ready = false, wantStart = false, camMode = 0, msgT = 0;
    let car = null, carStatsCur = null, ghostMesh = null, carToken = 0;
    const keys = { gas: false, brake: false, left: false, right: false, hand: false };
    const st = { phase: 'idle', x: 0, z: 0, head: 0, vx: 0, vz: 0, vl: 0, yaw: 0, steer: 0, idx: 4, prog: 0, cps: new Set(), sec: [], t: 0, prevF: 0, count: 3.5, roll: 0, pitch: 0, along: 0, shake: 0, gear: 'N', frames: [], frameT: 0, ghost: readGhost(), orbit: 0, introT: 0 };
    if (import.meta.env.DEV) { window.__drive = st; window.__driveDbg = { camera, scene, renderer, post, get car() { return car; } }; } // inspection (tests en local)
    // bandeau de message (secteurs, alertes) : kind = 'good' | 'bad' | 'warn'
    const flash = (text, s = 1.6, kind = '') => { const m = H$.msg; m.firstElementChild.textContent = text; m.className = 'dh-msg'; if (text) { void m.offsetWidth; m.classList.add('show'); if (kind) m.classList.add(kind); } msgT = s; };
    const sectorFlash = (k, t, d) => {
      flash(`SECTEUR ${k}   ${fmt(t)}${d != null ? `   ${fmtD(d)}` : ''}`, 2.2, d == null ? '' : d < 0 ? 'good' : 'bad');
      const bar = H$[`s${k - 1}`]; if (bar) bar.className = d == null ? 'on' : d < 0 ? 'good' : 'bad';
    };
    const INTRO = 3.2; // survol du circuit avant le compte à rebours (passable)
    const place = (i) => { Object.assign(st, { x: P[i].x, z: P[i].z, head: Math.atan2(T[i].x, T[i].z), vx: 0, vz: 0, vl: 0, yaw: 0, steer: 0, idx: i }); };
    place(4);

    // Traces de pneus : petits rectangles sombres posés derrière les roues arrière quand ça glisse (anneau de 900)
    const SKID = 900;
    const skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.24, 0.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b0b0c, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), SKID);
    skid.count = 0; skid.frustumCulled = false; skid.renderOrder = 1; scene.add(skid);
    let skidK = 0, skidLast = null;
    const skidO = new THREE.Object3D();
    function skidMarks() {
      if (!(st.slip > 0.13) || st.phase === 'idle') { skidLast = null; return; }
      if (skidLast && Math.hypot(st.x - skidLast.x, st.z - skidLast.z) < 0.4) return;
      skidLast = { x: st.x, z: st.z };
      const c = carStatsCur || CARS[0], back = (c.length || 4.2) * 0.3, fx = Math.sin(st.head), fz = Math.cos(st.head), dir = Math.atan2(st.vx, st.vz);
      for (const sd of [0.75, -0.75]) {
        skidO.position.set(st.x - fx * back + fz * sd, 0.035, st.z - fz * back - fx * sd); skidO.rotation.set(0, dir, 0); skidO.updateMatrix();
        skid.setMatrixAt(skidK, skidO.matrix); skidK = (skidK + 1) % SKID; skid.count = Math.max(skid.count, skidK || SKID);
      }
      skid.instanceMatrix.needsUpdate = true;
    }

    // Fumée des pneus (glisse, patinage au départ) et étincelles contre le muret
    const smoke = smokeFx(scene, !!amb.night), sparks = sparkFx(scene);
    fxScale = (h) => { smoke.setScale(h); sparks.setScale(h); }; resize();
    let tails = null;
    function effects(dt) {
      const c = carStatsCur || CARS[0], back = (c.length || 4.2) * 0.32, fx = Math.sin(st.head), fz = Math.cos(st.head);
      const racing = st.phase === 'race' || st.phase === 'done';
      const spin = racing && st.inp?.gas && Math.abs(st.vl) < 9 && st.t < 2.5 ? 0.5 : 0; // départ arraché
      const s = Math.max(spin, racing ? Math.min(1, ((st.slip || 0) - 0.16) * 3) : 0);
      if (s > 0 && (st.smokeAcc = (st.smokeAcc || 0) + dt * 70 * s) >= 1) {
        for (; st.smokeAcc >= 1; st.smokeAcc--) for (const sd of [0.75, -0.75]) {
          smoke.emit(st.x - fx * back + fz * sd + (Math.random() - 0.5) * 0.3, 0.25, st.z - fz * back - fx * sd + (Math.random() - 0.5) * 0.3,
            st.vx * 0.25 + (Math.random() - 0.5) * 1.5, 0.6 + Math.random() * 0.8, st.vz * 0.25 + (Math.random() - 0.5) * 1.5,
            { life: 1.4 + Math.random() * 0.9, size: 0.9, grow: 3.4, alpha: 0.16 + 0.22 * s });
        }
      }
      if (st.scrape > 0) {
        const n = st.scrape, k = Math.ceil(dt * 160 * Math.min(1, n));
        for (let i = 0; i < k; i++) sparks.emit(st.scrapeX, 0.5 + Math.random() * 0.4, st.scrapeZ, st.vx * 0.6 + (Math.random() - 0.5) * 6, 1.5 + Math.random() * 3, st.vz * 0.6 + (Math.random() - 0.5) * 6, { life: 0.25 + Math.random() * 0.3, size: 0.14, grow: -0.1, alpha: 1 });
        st.scrape = 0;
      }
      smoke.update(dt, 1.3, -0.15); sparks.update(dt, 2.5, 9.81);
      tails?.set(racing && (st.inp?.brake || st.inp?.hand) && st.vl > 0.5, !!(amb.night || amb.headlights));
    }

    // ── Voiture ──
    // garage ouvert : { car, paint } = la voiture montrée dans la salle d'exposition (même pas encore achetée)
    let garage = null;
    const ZERO = { moteur: 0, boite: 0, pneus: 0, direction: 0 };
    async function setupCar(force = true) {
      const setup = D ? { car: CARS[D.car % CARS.length].id, tune: ZERO, paint: {} } : loadSetup(api.owned?.() || []);
      const cfg = CARS.find((c) => c.id === (garage ? garage.car : setup.car)) || CARS[0];
      const owned = api.owned?.() || [];
      const pid = garage ? garage.paint : setup.paint?.[cfg.id];
      const item = pid && (garage || owned.includes(pid)) ? SHOP.find((i) => i.id === pid) : null; // peinture achetée (sinon d'origine)
      const sig = `${cfg.id}|${item?.id || ''}`;
      carStatsCur = carStats(cfg.id === setup.car ? setup : { car: cfg.id, tune: ZERO });
      if (!force && car?.sig === sig) return;
      const token = ++carToken;
      const next = await loadCar(loader, cfg, BASE + cfg.file);
      if (disposed || token !== carToken) return;
      if (car) scene.remove(car.root);
      if (ghostMesh) { scene.remove(ghostMesh); ghostMesh = null; }
      car = next; car.id = cfg.id; car.sig = sig;
      car.paints.forEach((m, k) => m.color.copy(item ? new THREE.Color(item.value) : car.defaultColors[k]));
      if (amb.headlights) { // phares : un seul projecteur, sans ombre (léger)
        const hl = new THREE.SpotLight(0xfff2d8, 60, 70, 0.5, 0.55, 1.2);
        hl.position.set(0, 0.8, cfg.length / 2 - 0.2); hl.target.position.set(0, 0, cfg.length / 2 + 20);
        car.root.add(hl, hl.target);
      }
      scene.add(car.root);
      tails = tailLights(car, cfg);
      if (st.ghost && !garage) { ghostMesh = ghostOf(car); ghostMesh.visible = false; scene.add(ghostMesh); }
    }
    // Salle d'exposition : podium lumineux sous la voiture, lumière d'appoint, caméra lente qu'on fait tourner au doigt
    const podium = new THREE.Group();
    podium.add(new THREE.Mesh(new THREE.RingGeometry(3.25, 3.36, 128).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xF5CF4A).multiplyScalar(1.5), fog: false })));
    podium.add(new THREE.Mesh(new THREE.CircleGeometry(3.25, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.22, metalness: 0.6, transparent: true, opacity: 0.8 })));
    podium.children.forEach((m, k) => (m.position.y = 0.05 + k * 0.005));
    podium.visible = false; scene.add(podium);
    const keyLight = new THREE.PointLight(0xfff2e0, 0, 16, 1.5); scene.add(keyLight);
    const drag = { on: false, x: 0, t: 0 };
    canvas.addEventListener('pointerdown', () => { if (st.phase === 'intro') st.introT = 0; }); // toucher l'image passe le survol
    canvas.addEventListener('pointerdown', (e) => { if (!garage) return; drag.on = true; drag.x = e.clientX; drag.t = 3; canvas.setPointerCapture?.(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (garage && drag.on) { st.orbit -= (e.clientX - drag.x) * 0.009; drag.x = e.clientX; } });
    for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => (drag.on = false));
    // la voiture se décale à gauche quand le panneau du garage occupe la droite de l'image
    viewOffset = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (garage && w >= 620) camera.setViewOffset(w, h, w * 0.16, 0, w, h); else camera.clearViewOffset(); };
    Promise.all([setupCar(), loadScenery(loader, BASE, scene, track, amb, renderer, theme, TRK.amb)]).then(([, city]) => {
      if (disposed) return;
      sceneryUpdate = city.update || null;
      // de nuit, les façades s'allument (la texture sert aussi de lumière : fenêtres claires)
      if (amb.cityGlow) for (const m of [...city.ville, ...city.immeubles]) for (const mat of [].concat(m.material)) if (mat.map) { mat.emissiveMap = mat.map; mat.emissive = new THREE.Color(0xffd7a0); mat.emissiveIntensity = amb.cityGlow; mat.needsUpdate = true; }
      ready = true; $h('loading').remove();
      if (wantStart) begin();
    }).catch((e) => { console.error(e); const l = $h('loading'); if (l) l.textContent = 'IMPOSSIBLE DE CHARGER LE JEU'; });

    // ── Physique ──
    // Manette (Xbox, PlayStation…) : stick gauche pour diriger, gâchettes pour accélérer / freiner (dosables),
    // A ou RB frein à main, Y replacer, X caméra. Prend la main dès qu'on la touche ; le clavier la reprend pareil.
    const padBtn = {};
    let padOn = false;
    function gamepad() {
      const gp = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected && g.axes.length >= 2);
      if (!gp) return null;
      const b = (i) => gp.buttons[i]?.value || (gp.buttons[i]?.pressed ? 1 : 0);
      const sx = gp.axes[0] || 0, steer = Math.abs(sx) < 0.1 ? 0 : Math.sign(sx) * ((Math.abs(sx) - 0.1) / 0.9) ** 1.4;
      const thr = b(7), brk = b(6);
      const edge = (i, fn) => { const on = b(i) > 0.5; if (on && !padBtn[i]) fn(); padBtn[i] = on; };
      edge(3, () => { if (st.phase === 'race') { place(st.idx); flash('VOITURE REPLACÉE', 1); } });
      edge(2, () => (camMode = (camMode + 1) % 3));
      if (thr > 0.05 || brk > 0.05 || steer || b(0) || b(5)) padOn = true;
      if (!padOn) return null;
      if (st.phase === 'intro' && (thr > 0.3 || b(0) > 0.5)) st.introT = 0;
      return { gas: thr > 0.05, throttle: thr, brake: brk > 0.05, brakeV: brk, hand: b(0) > 0.5 || b(5) > 0.5, left: false, right: false, axis: -steer };
    }
    const input = () => {
      if (import.meta.env.DEV && window.__driveAuto) return autopilot(); // tests en local uniquement
      const gp = gamepad();
      if (gp) return gp;
      // au doigt : accélération automatique, braquage progressif
      if (touch.on) return { gas: !keys.brake && !keys.hand, brake: keys.brake, hand: keys.hand, left: false, right: false, axis: touch.axis };
      return keys;
    };
    // Modèle « bicyclette » dynamique : chaque essieu a son adhérence, qui sature au-delà d'un angle de dérive
    // (≈ 6°) puis retombe : on peut glisser, contre-braquer, faire survirer au lever de pied ou au frein à main.
    // Le poids passe sur l'avant au freinage (l'arrière s'allège) et sur l'arrière à l'accélération.
    const tyre = (alpha) => Math.sin(1.5 * Math.atan(17 * alpha)); // 1 au pic, ≈ 0,7 en pleine glisse
    function physics(dt) {
      const racing = st.phase === 'race';
      const inp = racing ? input() : { gas: false, brake: st.phase === 'done', left: false, right: false, hand: false };
      const c = carStatsCur || CARS[0];
      const L = (c.length || 4.2) * 0.6, la = L * 0.48, lb = L * 0.52, hcg = 0.32, m = 1200, Iz = m * la * lb;
      const fx = Math.sin(st.head), fz = Math.cos(st.head), rx = fz, rz = -fx;
      let u = st.vx * fx + st.vz * fz, v = st.vx * rx + st.vz * rz, r = st.yaw;
      const speed = Math.abs(u), mu = c.grip * (st.curb ? 0.94 : 1); // vibreurs : un peu moins d'adhérence
      // Braquage : limité à ce que l'avant peut tenir (aide au clavier), plus vif à basse vitesse.
      // Le volant revient plus vite qu'il ne part, et se fait plus doux à haute vitesse (moins de coups de volant).
      const maxSteer = Math.min(0.6 * c.steer, (L * mu * G / Math.max(speed * speed, 1) + 0.11) * c.steer);
      const want = (inp.axis ?? ((inp.left ? 1 : 0) - (inp.right ? 1 : 0))) * maxSteer;
      const rate = (want && Math.sign(want) === Math.sign(st.steer) ? 8 : 12) * (1.15 - Math.min(0.35, speed / 160));
      st.steer += (want - st.steer) * Math.min(1, dt * rate);
      const d = st.steer;
      // Longitudinal : moteur, freins, frottements (gâchettes de manette : dosables)
      let ax = 0;
      // après un vrai choc contre un muret, le moteur cafouille un instant (on ne repart pas pied au plancher)
      st.stun = Math.max(0, (st.stun || 0) - dt);
      const stunK = st.stun > 0 ? 0.25 : 1;
      if (inp.gas) ax = (u < -0.5 ? 9 : c.accel * Math.max(0.12, 1 - u / c.top)) * (inp.throttle ?? 1) * stunK;
      else if (inp.brake) ax = (u > 0.5 ? -10.5 : (racing ? -3.2 * Math.max(0, 1 + u / 9) : -Math.sign(u) * 6)) * Math.max(0.25, inp.brakeV ?? 1);
      ax -= 0.0016 * u * Math.abs(u) + (speed > 0.1 ? 0.18 * Math.sign(u) : 0);
      if (inp.hand) ax -= Math.sign(u) * 2.6;
      // Charges par essieu (transfert longitudinal)
      const fzF = Math.max(0.15, (lb - (ax * hcg) / G) / L) * m * G, fzR = m * G - fzF;
      // l'usage longitudinal du pneu réduit sa réserve latérale (cercle d'adhérence, adouci pour rester jouable)
      const use = Math.min(0.9, Math.abs(ax) / (mu * G));
      const capF = mu * fzF * Math.sqrt(1 - 0.5 * use * use);
      const capR = mu * 1.06 * fzR * Math.sqrt(1 - 0.5 * use * use) * (inp.hand ? 0.42 / c.hand : 1);
      const uu = Math.max(Math.abs(u), 1.5), sg = u < 0 ? -1 : 1;
      const aF = Math.atan2(v + la * r, uu) - d * sg, aR = Math.atan2(v - lb * r, uu);
      const Ff = -capF * tyre(aF), Fr = -capR * tyre(aR);
      let du = ax + v * r - (Ff * Math.sin(d)) / m;
      let dv = (Ff * Math.cos(d) + Fr) / m - u * r;
      let dr = (la * Ff * Math.cos(d) - lb * Fr) / Iz;
      // Aide à la stabilité (au clavier, le braquage est tout ou rien) : ramène doucement la rotation vers ce que
      // demande le volant. Coupée au frein à main et pendant la glisse qui suit, pour laisser drifter.
      st.handT = inp.hand ? 0.7 : Math.max(0, (st.handT || 0) - dt);
      if (!st.handT) { const rk = Math.max(-mu * G / Math.max(speed, 2), Math.min(mu * G / Math.max(speed, 2), (u * Math.tan(d)) / L)); dr += (rk - r) * (4.5 / c.hand); }
      u += du * dt; v += dv * dt; r += dr * dt;
      if (!inp.gas && Math.abs(u) < 0.3) u = 0;
      // À basse vitesse, le modèle dynamique laisse la place à une géométrie simple (pas de dérive à l'arrêt)
      const w = Math.min(1, Math.max(0, (Math.abs(u) - 2) / 4));
      if (w < 1) { const rk = (u * Math.tan(d)) / L; r = r * w + rk * (1 - w); v *= w + (1 - w) * Math.exp(-12 * dt); }
      st.slip = Math.max(Math.abs(aR), Math.abs(aF + d * sg) * 0.4) * w * (speed > 4 ? 1 : 0);
      st.head += r * dt;
      const nfx = Math.sin(st.head), nfz = Math.cos(st.head);
      st.vx = nfx * u + nfz * v; st.vz = nfz * u - nfx * v; st.yaw = r;
      st.x += st.vx * dt; st.z += st.vz * dt;
      // Muret (déc. 2026) : le choc coûte d'autant plus cher qu'il est de face, frotter freine fort,
      // et le moteur cafouille après un vrai choc. Se servir des murs pour tourner doit toujours être
      // plus lent que freiner (vérifié : pilote auto qui freine vs pilote auto qui ne freine jamais).
      let best = 1e12, bi = st.idx;
      for (let k = -60; k <= 60; k++) { const i = (st.idx + k + N) % N, dx = P[i].x - st.x, dz = P[i].z - st.z, dd = dx * dx + dz * dz; if (dd < best) { best = dd; bi = i; } }
      let di = bi - st.idx; if (di > N / 2) di -= N; else if (di < -N / 2) di += N;
      st.prog += di; st.idx = bi; // progression depuis le départ (en points de piste), pour l'écart avec le fantôme
      const p = P[bi], n = NR[bi], off = (st.x - p.x) * n.x + (st.z - p.z) * n.z, lim = HW + CURB - 0.9;
      st.curb = Math.abs(off) > HW - 0.6;
      const gap = lim - Math.abs(off);
      if (Math.abs(off) > lim) {
        const s2 = Math.sign(off);
        st.x -= n.x * (Math.abs(off) - lim) * s2; st.z -= n.z * (Math.abs(off) - lim) * s2;
        const vn = (st.vx * n.x + st.vz * n.z) * s2;
        if (vn > 0) {
          const tx = -n.z, tz = n.x, vt = st.vx * tx + st.vz * tz;
          const a = vn / Math.max(6, Math.hypot(st.vx, st.vz));  // ≈ sinus de l'angle d'arrivée
          const keep = 1 - Math.min(0.92, 0.08 + 2.2 * a);        // frôler ≈ -15 %, en biais ≈ -60 à -80 %, de face ≈ -90 %
          const vt2 = vt * keep, vn2 = -vn * 0.25;
          st.vx = tx * vt2 + n.x * vn2 * s2; st.vz = tz * vt2 + n.z * vn2 * s2;
          st.yaw *= 0.6;
          if (vn > 3) { st.shake = Math.min(1, vn / 12); thump(vn); st.stun = Math.max(st.stun || 0, Math.min(1.2, 0.4 + vn / 12)); if (import.meta.env.DEV) { st.dbgHits = (st.dbgHits || 0) + 1; (st.dbgLog = st.dbgLog || []).push([+st.t.toFixed(1), st.idx, +vn.toFixed(1), +a.toFixed(2), +keep.toFixed(2), Math.round(Math.hypot(vt, vn) * 3.6)]); } }
        }
        // frottement contre le muret : étincelles côté contact
        if (speed > 5) { st.scrape = Math.min(1, speed / 25); st.scrapeX = st.x + n.x * s2 * 0.95; st.scrapeZ = st.z + n.z * s2 * 0.95; }
        // en appui contre le mur : léger frottement continu
        st.vx *= 1 - 2.2 * dt; st.vz *= 1 - 2.2 * dt;
        if (import.meta.env.DEV) st.dbgWall = (st.dbgWall || 0) + dt;
      }
      // coincé contre le muret à l'arrêt plus d'une seconde et demie : la voiture est replacée sur la piste
      // (comme la touche R), sinon on peut rester bloqué dans le fond d'une épingle
      st.stuckT = racing && Math.abs(off) > lim - 0.4 && speed < 2.5 ? (st.stuckT || 0) + dt : 0;
      if (st.stuckT > 1.5) { st.stuckT = 0; place(st.idx); flash('VOITURE REPLACÉE', 1); }
      if (st.curb && speed > 8) st.shake = Math.max(st.shake, 0.12);
      const lat = u * r;
      st.roll += (Math.max(-0.08, Math.min(0.08, -lat * 0.009)) - st.roll) * Math.min(1, dt * 6);
      st.pitch += (Math.max(-0.05, Math.min(0.05, -ax * 0.006)) - st.pitch) * Math.min(1, dt * 6);
      st.shake = Math.max(0, st.shake - dt * 3);
      st.along += u * dt; st.vl = u; st.inp = inp;
    }
    // Temps du fantôme au même point du circuit (écart en direct) : ses images gardent sa progression
    function ghostTimeAt(prog) {
      const f = st.ghost?.f;
      if (!f?.length || f[0].length < 4 || prog <= 0) return null;
      let lo = 0, hi = f.length - 1;
      if (f[hi][3] < prog) return null;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (f[m][3] < prog) lo = m; else hi = m; }
      const a = f[lo][3], b = f[hi][3];
      return (lo + 1 + (b > a ? (prog - a) / (b - a) : 0)) * (st.ghost.dt || 0.1);
    }
    function race(dt) {
      if (st.phase === 'intro') { st.introT -= dt; if (st.introT <= 0) { st.phase = 'count'; st.count = 3.5; H$.title.className = 'dh-title'; updateCamera(0, true); } return; }
      if (st.phase === 'count') {
        st.count -= dt;
        const n = Math.ceil(st.count);
        if (n !== st.lastN && n >= 1 && n <= 3) { st.lastN = n; beep(620, 0.14); pop(String(n)); }
        if (st.count <= 0) { st.phase = 'race'; st.t = 0; st.lastN = 0; beep(1240, 0.38); pop('GO !', true); if (touch.on) flash('GLISSE POUR TOURNER · ÇA ACCÉLÈRE TOUT SEUL', 3); }
        return;
      }
      if (st.phase !== 'race') return;
      st.t += dt;
      st.frameT += dt;
      while (st.frameT >= GDT) { st.frameT -= GDT; st.frames.push([+st.x.toFixed(2), +st.z.toFixed(2), +st.head.toFixed(3), st.prog]); }
      const f = st.idx / N;
      // secteurs : temps intermédiaire et écart avec le fantôme
      SECTORS.forEach((c, k) => {
        if (st.cps.has(c) || f < c || f > c + 0.1) return;
        st.cps.add(c); st.sec.push(st.t);
        const g = st.ghost?.sec?.[k];
        sectorFlash(k + 1, st.t, g != null ? st.t - g : null);
      });
      if (st.prevF > 0.9 && f < 0.1 && st.cps.size === SECTORS.length) return finish();
      // mauvais sens : la voiture remonte la piste depuis près d'une seconde
      const T0 = T[st.idx], back = st.vx * T0.x + st.vz * T0.z < -4;
      st.wrongT = back ? (st.wrongT || 0) + dt : 0;
      if (st.wrongT > 0.8 && msgT <= 0) flash('MAUVAIS SENS', 1, 'warn');
      st.prevF = f;
      if (st.t > TIME_BASE / 100) { st.phase = 'done'; st.doneT = 0; lastResult = null; flash('TEMPS ÉCOULÉ', 3, 'warn'); setTimeout(() => api.over(0), 1500); }
    }
    function finish() {
      st.phase = 'done'; st.doneT = 0;
      const time = st.t, prev = st.ghost;
      const best = !prev || time < prev.time;
      if (best) { try { localStorage.setItem(GHOST_KEY, JSON.stringify({ time, car: car?.id, sec: st.sec, f: st.frames, dt: GDT, sig: SIG })); } catch {} }
      lastResult = { time, best: best && !!prev, first: !prev, delta: prev ? time - prev.time : null, sec: st.sec.slice(), ghostSec: prev?.sec || null, ghostTime: prev?.time ?? null };
      // arrivée : ralenti, caméra qui tourne autour de la voiture, bandeau avec le temps
      const sub = !prev ? ['', 'PREMIER CHRONO · TON FANTÔME T’ATTEND'] : best ? ['rec', `NOUVEAU RECORD · ${fmtD(time - prev.time)}`] : ['bad', `RECORD ${fmt(prev.time)} · ${fmtD(time - prev.time)}`];
      H$.fin.innerHTML = `<div><b>ARRIVÉE</b><div class="t">${fmt(time)}</div><div class="s ${sub[0]}">${sub[1]}</div></div>`; H$.fin.className = 'dh-fin show';
      flash('', 0.01); H$.delta.style.display = 'none'; H$.center.className = 'dh-center'; H$.center.textContent = '';
      H$.s2.className = !prev ? 'on' : time < prev.time ? 'good' : 'bad';
      beep(880, 0.16); setTimeout(() => beep(1320, 0.4), 160);
      const score = Math.max(0, TIME_BASE - Math.round(time * 100));
      api.score(score);
      setTimeout(() => { if (!disposed) { H$.fin.className = 'dh-fin'; api.over(score); } }, 2700);
    }
    // Pilote automatique (tests) : vise un point plus loin et module sa vitesse selon le virage
    function autopilot() {
      const ahead = P[(st.idx + 22) % N];
      let diff = Math.atan2(ahead.x - st.x, ahead.z - st.z) - st.head;
      while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
      let turn = 0;
      const AP = window.__driveAutoP || { f: 26, la: 90, min: 11 }; // tests : réglages du pilote auto
      for (let k = 0; k < AP.la; k += 6) { const a1 = T[(st.idx + k) % N], a2 = T[(st.idx + k + 6) % N]; turn += Math.abs(Math.atan2(a1.x * a2.z - a1.z * a2.x, a1.x * a2.x + a1.z * a2.z)); }
      const vT = Math.max(AP.min, 54 - turn * AP.f);
      // tests : 'mur' = pied au plancher sans jamais freiner (on se sert des murets pour tourner)
      if (window.__driveAuto === 'mur') return { gas: true, brake: false, left: diff > 0.03, right: diff < -0.03, hand: false };
      return { gas: st.vl < vT, brake: st.vl > vT + 3, left: diff > 0.03, right: diff < -0.03, hand: false };
    }

    // ── Caméra ──
    const camPos = new THREE.Vector3(), look = new THREE.Vector3();
    function updateCamera(dt, snap) {
      const fx = Math.sin(st.head), fz = Math.cos(st.head);
      if (import.meta.env.DEV && st.devCam) { // caméra libre pour les captures en local : [x, y, z, visée x, y, z]
        const [x, y, z, lx, ly, lz] = st.devCam; camera.position.set(x, y, z); camera.lookAt(lx, ly, lz); camera.fov = 55; camera.updateProjectionMatrix(); camPos.copy(camera.position);
      } else if (garage) {
        drag.t = Math.max(0, drag.t - dt);
        if (!drag.on && !drag.t) st.orbit += dt * 0.16;
        const R = (carStatsCur?.length || 4.4) * 1.05 + 3.4;
        camera.position.set(st.x + Math.sin(st.orbit) * R, 1.35, st.z + Math.cos(st.orbit) * R);
        camera.lookAt(st.x, 0.62, st.z); camera.fov = 34; camera.updateProjectionMatrix();
        camPos.copy(camera.position);
        keyLight.position.set(st.x + Math.sin(st.orbit + 0.7) * 4, 4.2, st.z + Math.cos(st.orbit + 0.7) * 4);
      } else if (st.phase === 'intro') { // survol : de haut et devant, la caméra plonge derrière la voiture
        const k = 1 - Math.max(0, st.introT) / INTRO, e = k * k * (3 - 2 * k), i = (st.idx + 80) % N, j = st.idx;
        const A = [P[i].x + NR[i].x * 30, 26, P[i].z + NR[i].z * 30], M = [P[j].x + NR[j].x * 16 + fx * 14, 7, P[j].z + NR[j].z * 16 + fz * 14], B = [st.x - fx * 6.6, 2.35, st.z - fz * 6.6];
        const q = (a, m, b) => (1 - e) * (1 - e) * a + 2 * (1 - e) * e * m + e * e * b;
        camera.position.set(q(A[0], M[0], B[0]), q(A[1], M[1], B[1]), q(A[2], M[2], B[2]));
        camera.lookAt(st.x + fx * 3 * e, 1 + (1 - e) * 0.5, st.z + fz * 3 * e); camera.fov = 50 + 8 * e; camera.updateProjectionMatrix();
        camPos.copy(camera.position); st.camYaw = st.head;
      } else if (st.phase === 'done' && (st.doneT || 0) < 2.7) { // arrivée : la caméra tourne autour de la voiture
        const a = st.head + 2.2 + (st.doneT || 0) * 0.55, R = 8;
        camPos.lerp(new THREE.Vector3(st.x + Math.sin(a) * R, 1.9, st.z + Math.cos(a) * R), snap ? 1 : 1 - Math.exp(-dt * 5));
        camera.position.copy(camPos); camera.lookAt(st.x, 0.8, st.z); camera.fov = 48; camera.updateProjectionMatrix();
      } else if (st.phase === 'idle') { // vitrine : la caméra tourne autour de la voiture
        st.orbit += dt * 0.25;
        camera.position.set(st.x + Math.sin(st.orbit) * 7.5, 2.2, st.z + Math.cos(st.orbit) * 7.5);
        camera.lookAt(st.x, 0.8, st.z); camera.fov = 45; camera.updateProjectionMatrix();
        camPos.copy(camera.position);
      } else {
        const [back, up, ahead] = [[6.6, 2.35, 3], [4.8, 1.75, 3], [-0.3, 1.05, 12]][camMode];
        // Caméra poursuite : elle suit le cap avec un léger retard et glisse vers la trajectoire réelle
        // quand la voiture dérape (on voit l'angle de la glisse au lieu d'une caméra collée au capot).
        const sp = Math.hypot(st.vx, st.vz), velYaw = sp > 3 ? Math.atan2(st.vx, st.vz) : st.head;
        let slideA = velYaw - st.head; while (slideA > Math.PI) slideA -= 2 * Math.PI; while (slideA < -Math.PI) slideA += 2 * Math.PI;
        const target = st.head + (st.vl > 0 ? Math.max(-0.5, Math.min(0.5, slideA)) * 0.55 : 0);
        if (snap || st.camYaw == null) st.camYaw = st.head;
        let dy = target - st.camYaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
        st.camYaw += dy * (camMode === 2 ? 1 : 1 - Math.exp(-dt * 6));
        const cfx = camMode === 2 ? fx : Math.sin(st.camYaw), cfz = camMode === 2 ? fz : Math.cos(st.camYaw);
        const want = new THREE.Vector3(st.x - cfx * back, up, st.z - cfz * back);
        if (snap) camPos.copy(want); else camPos.lerp(want, camMode === 2 ? 1 : 1 - Math.exp(-dt * 10));
        camera.position.copy(camPos);
        if (st.shake) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * st.shake * 0.25, (Math.random() - 0.5) * st.shake * 0.2, 0));
        look.set(st.x + fx * ahead, camMode === 2 ? 1.0 : 1.1, st.z + fz * ahead);
        camera.lookAt(look);
        camera.fov = 58 + Math.min(14, Math.abs(st.vl) * 0.28); camera.updateProjectionMatrix();
      }
      sunLight.position.set(st.x + sun.x * 160, sun.y * 160, st.z + sun.z * 160);
      sunLight.target.position.set(st.x, 0, st.z);
    }

    // ── Son moteur (Web Audio, synthétisé) ──
    // Son coupé : bouton haut-parleur (ou touche M), retenu d'une partie à l'autre sur cet appareil
    let audio = null, muted = (() => { try { return localStorage.getItem('pomel-drive-mute') === '1'; } catch { return false; } })();
    const SND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
    const SND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
    const syncSnd = () => { const b = $h('snd'); if (!b) return; b.innerHTML = muted ? SND_OFF : SND_ON; b.classList.toggle('off', muted); b.setAttribute('aria-pressed', String(muted)); b.title = muted ? 'Remettre le son (M)' : 'Couper le son (M)'; b.setAttribute('aria-label', b.title); };
    function setMuted(m) {
      muted = m;
      try { localStorage.setItem('pomel-drive-mute', m ? '1' : '0'); } catch {}
      if (audio) audio.master.gain.setTargetAtTime(0, audio.ac.currentTime, 0.02);
      if (!m) audioStart();
      syncSnd();
    }
    syncSnd();
    $h('snd').addEventListener('click', (e) => { e.stopPropagation(); setMuted(!muted); });
    const GEARS = [0, 11, 19, 27, 35, 43, 99];
    function audioStart() {
      if (audio || muted) return;
      try {
        const ac = new AudioContext(), master = ac.createGain(), lp = ac.createBiquadFilter();
        master.gain.value = 0.14; master.connect(ac.destination); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(master);
        const o1 = ac.createOscillator(), o2 = ac.createOscillator(), g1 = ac.createGain(), g2 = ac.createGain();
        o1.type = 'sawtooth'; o2.type = 'square'; g1.gain.value = 0.5; g2.gain.value = 0.18;
        o1.connect(g1).connect(lp); o2.connect(g2).connect(lp); o1.start(); o2.start();
        // crissement : bruit blanc filtré, monté avec la glisse
        const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), ch = nb.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
        const ns = ac.createBufferSource(), bp = ac.createBiquadFilter(), sq = ac.createGain();
        ns.buffer = nb; ns.loop = true; bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 6; sq.gain.value = 0;
        ns.connect(bp).connect(sq).connect(master); ns.start();
        audio = { ac, o1, o2, lp, master, sq };
      } catch {}
    }
    function thump(v) {
      if (!audio || muted) return;
      const { ac } = audio, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = 70; g.gain.setValueAtTime(Math.min(0.5, v / 20), ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.25);
      o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.3);
    }
    function beep(f, d) {
      if (!audio || muted) return;
      const { ac } = audio, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0.07, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d);
      o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d + 0.02);
    }
    const pop = (t, go) => { const c = H$.center; c.textContent = t; c.className = 'dh-center'; void c.offsetWidth; c.className = `dh-center pop${go ? ' go' : ''}`; };
    function shift() {
      if (!audio || muted) return;
      const { ac } = audio, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'square'; o.frequency.value = 140; g.gain.setValueAtTime(0.05, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.07);
      o.connect(g).connect(audio.master); o.start(); o.stop(ac.currentTime + 0.08);
      audio.master.gain.setValueAtTime(0.05, ac.currentTime); // coupure d'allumage le temps du passage
    }
    function updateAudio() {
      const v = Math.abs(st.vl);
      let g = 1; while (g < 5 && v > GEARS[g]) g++;
      if (st.gearN && g > st.gearN && st.phase === 'race') shift(); // passage de rapport : petit claquement
      st.gearN = g;
      st.gear = st.vl < -0.5 ? 'R' : v < 0.5 ? 'N' : g;
      // régime : remonte vers le haut du rapport, et monte à vide au départ quand on appuie
      const rpmT = st.phase === 'count' ? (st.inp?.gas || keys.gas ? 0.85 : 0.12) : Math.min(1, Math.max(0.08, (v - GEARS[g - 1]) / (GEARS[g] - GEARS[g - 1])));
      st.rpm = (st.rpm || 0) + (rpmT - (st.rpm || 0)) * 0.25;
      H$.rpm.setAttribute('stroke-dasharray', `${(st.rpm * 100).toFixed(1)} 100`); H$.rpm.classList.toggle('red', st.rpm > 0.9);
      if (!audio) return;
      const on = st.phase === 'count' || st.phase === 'race' || st.phase === 'done';
      audio.master.gain.setTargetAtTime(on && !muted && !paused ? 0.14 : 0, audio.ac.currentTime, 0.1);
      const rpm = st.rpm;
      const f = 38 + rpm * 120 + (st.phase === 'count' ? 14 : 0);
      audio.o1.frequency.setTargetAtTime(f, audio.ac.currentTime, 0.05);
      audio.o2.frequency.setTargetAtTime(f * 2.01, audio.ac.currentTime, 0.05);
      audio.lp.frequency.setTargetAtTime(500 + (st.inp?.gas ? 900 : 300) + rpm * 600, audio.ac.currentTime, 0.08);
      audio.sq.gain.setTargetAtTime(Math.min(1.4, Math.max(0, (st.slip || 0) - 0.1) * 6), audio.ac.currentTime, 0.06);
    }

    // ── Boucle ──
    const clock = new THREE.Clock();
    let acc = 0, raf = 0, fpsN = 0, fpsT = 0, quality = 2, scoreT = 0, warmup = 2, slowN = 0, deltaT = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, clock.getDelta());
      if (!ready || !car) { if (ready) { sky.update(dt, camera.position); post.render(dt); } return; }
      if (!paused) {
        if (st.phase === 'done') st.doneT = (st.doneT || 0) + dt;
        const ts = st.phase === 'done' && st.doneT < 1.4 ? 0.35 : 1; // ralenti à l'arrivée
        acc += dt * ts * ((import.meta.env.DEV && window.__driveFF) || 1);
        let steps = 0;
        while (acc >= 1 / 120 && steps < 2400) { physics(1 / 120); race(1 / 120); acc -= 1 / 120; steps++; }
      }
      car.root.position.set(st.x, 0, st.z); car.root.rotation.y = st.head;
      car.body.rotation.set(st.pitch, 0, st.roll);
      skidMarks();
      if (!paused) { effects(dt); sceneryUpdate?.(dt); }
      for (const w of car.wheels) { w.spin.rotation.x = st.along / car.radius; if (w.front) w.steer.rotation.y = st.steer; }
      if (ghostMesh) {
        // Fantôme lissé : on glisse entre deux images enregistrées (position et cap par le plus court chemin)
        const f = st.ghost.f, gdt = st.ghost.dt || 0.1, on = st.phase === 'race' || st.phase === 'done';
        const q = Math.max(0, st.t / gdt - 1), i = Math.min(f.length - 1, Math.floor(q)), j = Math.min(f.length - 1, i + 1), k = Math.min(1, q - i);
        const A = f[i], B = f[j];
        ghostMesh.visible = on && !!A;
        if (on && A) {
          let dh = B[2] - A[2]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
          const gx = A[0] + (B[0] - A[0]) * k, gz = A[1] + (B[1] - A[1]) * k;
          ghostMesh.position.set(gx, 0, gz); ghostMesh.rotation.y = A[2] + dh * k;
          // tout près de toi il s'efface presque au lieu de clignoter
          const d = Math.hypot(gx - st.x, gz - st.z), mat = ghostMesh.userData.mat;
          if (mat) mat.opacity = 0.28 * Math.min(1, Math.max(0.15, (d - 1.5) / 4));
        }
      }
      updateCamera(dt);
      if (msgT > 0) { msgT -= dt; if (msgT <= 0) H$.msg.className = 'dh-msg'; }
      updateAudio();
      // HUD
      if (st.phase !== 'idle') {
        H$.time.textContent = fmt(st.phase === 'race' || st.phase === 'done' ? st.t : 0);
        H$.lap.textContent = `SECTEUR ${Math.min(SECTORS.length + 1, st.sec.length + 1)}/${SECTORS.length + 1}`;
        if (st.phase === 'race') { const bar = H$[`s${st.sec.length}`]; if (bar && !bar.className) bar.className = 'cur'; }
        if (st.phase === 'race' && st.t > 1.2 && H$.center.textContent) { H$.center.textContent = ''; H$.center.className = 'dh-center'; }
        H$.speed.textContent = Math.round(Math.abs(st.vl) * 3.6);
        H$.gear.textContent = st.gear;
        // écart en direct avec le fantôme, au même point du circuit
        if ((deltaT += dt) > 0.1) {
          deltaT = 0;
          const gt = st.phase === 'race' && st.t > 1 ? ghostTimeAt(st.prog) : null, el = H$.delta;
          if (gt == null) el.style.display = 'none';
          else { const d = st.t - gt; el.style.display = 'block'; el.textContent = fmtD(d); el.className = `dh-delta ${d < 0 ? 'good' : 'bad'}`; }
        }
        drawMap();
      }
      if (st.phase === 'race' && (scoreT += dt) > 0.1) { scoreT = 0; api.score(Math.max(0, TIME_BASE - Math.round(st.t * 100))); }
      sky.update(dt, camera.position);
      post.render(dt, Math.abs(st.vl) / ((carStatsCur || CARS[0]).top || 60));
      // Qualité automatique : on allège si l'ordinateur peine
      // (on ignore les 2 premières mesures, faussées par le chargement, et il faut 2 mesures lentes de suite)
      if (document.hidden) { fpsN = 0; fpsT = 0; } else { fpsN++; fpsT += dt; }
      if (fpsT > 3) {
        const fps = fpsN / fpsT; fpsN = 0; fpsT = 0;
        if (warmup > 0) { warmup--; return; }
        slowN = fps < 40 ? slowN + 1 : 0;
        if (slowN < 2) return;
        slowN = 0;
        if (fps < 40 && quality === 2) { quality = 1; pixelRatio = 1; renderer.setPixelRatio(1); post.setQuality(1); resize(); }
        else if (fps < 28 && quality === 1) { quality = 0; post.setQuality(0); renderer.shadowMap.enabled = false; scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); }); }
      }
    };
    loop();
    updateCamera(0, true);
    if (import.meta.env.DEV) window.__drivePlace = (i) => { place(i); st.stun = 0; st.stuckT = 0; };
    if (import.meta.env.DEV) window.__driveSim = (sec) => { for (let i = 0; i < sec * 120 && st.phase !== 'done'; i++) { physics(1 / 120); race(1 / 120); } return { phase: st.phase, t: st.t, sec: st.sec }; }; // tests : simule sans attendre l'affichage

    function begin() {
      st.ghost = readGhost();
      if (ghostMesh) { scene.remove(ghostMesh); ghostMesh = null; }
      if (st.ghost && car) { ghostMesh = ghostOf(car); ghostMesh.visible = false; scene.add(ghostMesh); }
      Object.assign(st, { phase: 'intro', introT: INTRO, count: 3.5, lastN: 0, cps: new Set(), sec: [], t: 0, prevF: 0, prog: 0, frames: [], frameT: 0, wrongT: 0, doneT: 0 });
      H$.title.innerHTML = `<b>${TRK.name}</b><span>${AMBIANCES[TRK.amb].name.toUpperCase()} · ${(track.length / 1000).toFixed(2).replace('.', ',')} KM · 1 TOUR</span><small>${touch.on ? 'TOUCHE L’IMAGE' : 'UNE TOUCHE'} POUR PASSER</small>`;
      H$.title.className = 'dh-title show'; H$.fin.className = 'dh-fin'; H$.center.className = 'dh-center'; H$.center.textContent = '';
      H$.rec.textContent = st.ghost ? `RECORD ${fmt(st.ghost.time)}` : 'PREMIER ESSAI';
      for (let k = 0; k < 3; k++) H$[`s${k}`].className = '';
      if (garage) { garage = null; podium.visible = false; keyLight.intensity = 0; $h('fs').style.display = ''; viewOffset(); setupCar(false); }
      place(4); lastResult = null; skid.count = skidK = 0; showRaceHud(true); showTouch(); updateCamera(0, true);
      api.score(TIME_BASE);
    }
    return {
      idle() { st.phase = 'idle'; place(4); showRaceHud(false); showTouch(); H$.title.className = 'dh-title'; },
      start() { if (document.activeElement?.tagName === 'SELECT') document.activeElement.blur(); audioStart(); Object.keys(keys).forEach((k) => (keys[k] = false)); paused = false; if (ready) begin(); else wantStart = true; },
      refresh() { setupCar(); },
      // garage : sel = { car, paint } montre cette voiture sur le podium ; null referme la salle d'exposition
      showroom(sel) {
        const was = !!garage; garage = sel || null;
        if (garage && !was) { st.phase = 'idle'; place(4); showRaceHud(false); st.orbit = 0.95; }
        podium.visible = !!garage; podium.position.set(st.x, 0, st.z);
        keyLight.intensity = garage ? (amb.night || amb.headlights ? 22 : 6) : 0;
        if (raceHudExtra) raceHudExtra.style.display = garage ? 'none' : '';
        $h('fs').style.display = garage ? 'none' : '';
        viewOffset(); setupCar(false);
      },
      key(e, down) {
        const k = e.code || e.key;
        if (['ArrowUp', 'KeyW', 'KeyZ'].includes(k) || e.key === 'ArrowUp') keys.gas = down;
        if (['ArrowDown', 'KeyS'].includes(k) || e.key === 'ArrowDown') keys.brake = down;
        if (['ArrowLeft', 'KeyA', 'KeyQ'].includes(k) || e.key === 'ArrowLeft') keys.left = down;
        if (['ArrowRight', 'KeyD'].includes(k) || e.key === 'ArrowRight') keys.right = down;
        if (k === 'Space' || e.key === ' ') keys.hand = down;
        if (!down) return;
        if (st.phase === 'intro') st.introT = 0; // n'importe quelle touche passe le survol
        if (k === 'KeyR') { place(st.idx); flash('VOITURE REPLACÉE', 1); }
        if (k === 'KeyC') camMode = (camMode + 1) % 3;
        if (k === 'KeyM') setMuted(!muted);
        audioStart();
      },
      pause() { if (!paused) { paused = true; flash('PAUSE · P POUR REPRENDRE', 9999); } }, togglePause() { paused = !paused; flash(paused ? 'PAUSE' : '', paused ? 9999 : 0.01); },
      dispose() {
        disposed = true; cancelAnimationFrame(raf); ro.disconnect(); ro2.disconnect(); hud.remove();
        audio?.ac.close();
        if (document.fullscreenElement === frame) document.exitFullscreen?.();
        scene.traverse((o) => { o.geometry?.dispose?.(); [].concat(o.material || []).forEach((m) => { Object.values(m).forEach((v) => v?.isTexture && v.dispose()); m.dispose?.(); }); });
        scene.environment?.dispose(); post.dispose(); floraDispose();
        renderer.dispose();
      },
    };
  },
};

// Défi du jour (#/pomel-drive-defi) : même moteur, circuit et voiture imposés, pas de garage
const DEFI = {
  ...ENGINE,
  title: 'Drive · <b>défi du jour</b>', kicker: 'Défi du jour · à armes égales',
  get intro() {
    const D = defiOfDay(), c = CARS[D.car % CARS.length];
    return `Aujourd’hui : <b>${D.track.name}</b> en <b>${c.name}</b>, réglages d’origine. La même voiture pour tout le monde : seul ton pilotage compte. Nouveau défi demain.`;
  },
  rewardText: 'Classement du jour à part : à minuit, le top 3 gagne 1 000 / 600 / 300 Pomels. Gains par course plus petits que la course libre.',
  garage: null,
  create: (canvas, api) => ENGINE.create(canvas, { ...api, defi: true }),
};
ENGINE.variant = (game) => (game === 'drivedefi' ? DEFI : ENGINE);
export default ENGINE;
