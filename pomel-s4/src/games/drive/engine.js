// POMEL DRIVE — contre-la-montre en 3D (Three.js) dans une ville réaliste.
// Branché sur la page générique des jeux (src/pages/game.js) : HUD, chrono envoyé au serveur,
// classements, Battle Pass. Physique « bicyclette » : adhérence, frein à main, transferts de masse.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { icon } from '../../lib/icons.js';
import { esc } from '../../lib/dom.js';
import { GAMES, SHOP, scoreText } from '../../data/catalog.js';
import { CARS, SHOP_CARS, loadSetup, carStats } from './cars.js';
import { buildTrack, buildWorld, loadScenery, HW, CURB, N } from './world.js';
import { loadCar, ghostOf } from './car.js';
import { mountCockpit } from './cockpit.js';
import { createRadio } from './radio.js';
import { vehicle, driftSheet, driveStep, resetDrive } from './physics.js';
import { createDrift } from './drift/score.js';
import { createLivery } from './livery.js';
import { createBits } from './bits.js';
import { createMarks } from './marks.js';
import { createStickerEdit } from './sticker-edit.js';
import { ARC, rainbow } from './extras.js';
import { ecuriePts, teamColors } from './ecuries.js';
import { createField, gridSlot, racePoints, SIZE } from './race/field.js';
import { createSalon, cleanLook } from './race/salon.js';
import { createItems, itemPoints, twirl, ITEMS } from './race/items.js';
import { createItems3d } from './race/items3d.js';
import { createItemHud } from './race/items-hud.js';
import { KIT_SLOTS } from './kit.js';
import { makeGrid, BOTS } from './race/pilots.js';
import { createRivals, colorOf } from './race/rivals.js';
import { createPodium } from './race/podium.js';
import { createChase, SERVICE } from './chase/brain.js';
import { createBrigade } from './chase/brigade.js';
import { createStorm } from './storm.js';
import { createReplay } from './replay.js';
import { createDriveAudio } from './audio.js';
import { createMixer, loadVolumes, gainOf } from './mixer.js';
import { smokeFx, sparkFx, tailLights } from './fx.js';
import { createPost } from './post.js';
import { floraDispose } from './flora.js';
import { trackOfWeek, nextChange, AMBIANCES, defiOfDay, ALL_TRACKS, trackById, climbOf, medalOf, medalTimes, MEDAL_NAMES } from './tracks.js';
import { targetsHtml } from './circuits.js';
let raceHudExtra = null;

// Une course = un seul tour, coupé en 3 secteurs chronométrés (temps intermédiaires comparés au fantôme)
export const LAPS = 1;
const SECTORS = [1 / 3, 2 / 3];
const TIME_BASE = GAMES.drive.timeBase;
const W = 960, H = 540;
const BASE = new URL('drive/', document.baseURI).href; // modèles 3D dans public/drive/
// un fantôme par circuit (v3 = course en 1 tour ; les fantômes 3 tours des versions d'avant sont effacés)
// v4 (déc. 2026) : nouvelle physique (murs, braquage) → les anciens fantômes et records repartent de zéro
const ghostKey = (id) => `pomel-drive-ghost-v4-${id}`;
try { Object.keys(localStorage).filter((k) => /^pomel-drive-ghost-v[123]-/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch {}
let GHOST_KEY = ghostKey(trackOfWeek().id);
let lastResult = null;

const fmt = (t) => { const cs = Math.round(t * 100); return `${Math.floor(cs / 6000)}:${String(Math.floor(cs / 100) % 60).padStart(2, '0')},${String(cs % 100).padStart(2, '0')}`; };
const fmtD = (d) => `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2).replace('.', ',')}`;
const loadGhost = () => { try { return JSON.parse(localStorage.getItem(GHOST_KEY) || 'null'); } catch { return null; } };

const ENGINE = {
  title: 'Pomel <b>Drive</b>', kicker: 'Contre-la-montre · 3D', width: W, height: H, swap: true, startExtra: true, immersive: true,
  get intro() {
    const t = trackOfWeek(), d = nextChange().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    return `Circuit de la semaine : <b>${t.name}</b> (${AMBIANCES[t.amb].name.toLowerCase()}). ${t.text} Un tour, bats ton fantôme. Nouveau circuit ${d}.`;
  },
  controls: '↑ ACCÉLÉRER · ↓ FREINER · ← → DIRIGER · ESPACE FREIN À MAIN (GLISSE PUIS RÉACCÉLÈRE : RELANCE) · R REPLACER · ENTRÉE RECOMMENCER · C CAMÉRA · M SON · P PAUSE · MANETTE : START POUR LANCER OU RECOMMENCER',
  rewardText: 'Plus ton chrono est bas, plus tu gagnes (environ 3,6 Pomels par seconde gagnée sur 2 minutes).',
  fmt: (score) => scoreText('drive', score),
  overTitle: () => (lastResult ? `<b>${fmt(lastResult.time)}</b>${lastResult.best ? ' · record perso' : lastResult.delta != null ? ` · ${fmtD(lastResult.delta)}` : ''}${lastResult.medal ? ` · ${MEDAL_NAMES[lastResult.medal].toLowerCase()}` : ''}` : 'Course <b>abandonnée</b>'),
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
    const D = api.defi ? defiOfDay() : null, DR = !!api.drift, CH = !!api.chase, PO = !!api.pomelos, RC = !!api.course || PO, EC = DR || CH || RC; // PO : Course aux Pomelos (une course en direct avec des objets, voitures toutes égales) ; DR : Drift ; CH : Poursuite ; RC : Course en direct ; EC : guerre des écuries (des points, pas de chrono)
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const TRK = D ? D.track : api.libre || trackOfWeek(), amb = { ...AMBIANCES[TRK.amb], ...TRK.light };
    GHOST_KEY = D ? `pomel-drive-defi-${D.key}-v4` : ghostKey(TRK.id);
    // les fantômes des défis passés ne servent plus
    if (D) try { Object.keys(localStorage).filter((k) => k.startsWith('pomel-drive-defi-') && k !== GHOST_KEY).forEach((k) => localStorage.removeItem(k)); } catch {}
    const track = buildTrack(TRK.ctrl, TRK.len);
    track.wet = !!TRK.wet;
    const { P, T, NR, H: ALT, SL, KV, roadY } = track;
    // Signature de la forme du circuit : un fantôme enregistré sur un tracé qui a changé depuis est jeté
    const SIG = `${N}:${Math.round(track.length)}:${Math.round(P[0].x)}:${Math.round(P[0].z)}:${Math.round(P[(N / 3) | 0].x)}:${Math.round(P[(N / 2) | 0].z)}${TRK.grip ? `:g${TRK.grip}` : ''}${track.alt ? `:a${TRK.ctrl.map((c) => c[2] || 0).join('.')}` : ''}`;
    const GDT = 0.05; // fantôme enregistré 20 fois par seconde (10 avant déc. 2026)
    const okGhost = (g) => {
      if (!g || !Array.isArray(g.f) || !g.f.length) return null;
      if (g.sig ? g.sig !== SIG : Math.hypot(g.f[0][0] - P[4].x, g.f[0][1] - P[4].z) > 8) { try { localStorage.removeItem(GHOST_KEY); } catch {} return null; }
      return g;
    };
    const readGhost = () => okGhost(loadGhost());
    const theme = TRK.theme || 'ville';
    const { sunLight, sun, sky, roadMat } = buildWorld(renderer, scene, track, amb, theme, TRK.amb);
    const post = createPost(renderer, scene, camera, TRK.amb, amb.exposure);
    if (amb.vignette) post.uniforms.vignette.value = amb.vignette;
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
      .dh-speedo.boost .dh-spd { color: #4fe08a; } .dh-speedo.boost .rpm { stroke: #4fe08a; }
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
      .dh-fin .m { display: none; align-items: center; justify-content: center; gap: 8px; margin-top: 12px; font: 700 15px var(--font, sans-serif); }
      .dh-fin .m.on { display: flex; } .dh-fin .m small { font: 500 12px var(--mono, monospace); opacity: .75; }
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
      /* survol du circuit : son nom, rien d'autre ; compteur, carte et touches arrivent au départ */
      .dh.survol > :not(.dh-title):not(.dh-load) { visibility: hidden; } .dh.survol .dh-title { bottom: 12%; }
      .dh-rs { right: 100px; font-size: 18px; }
      .dh.compact .dh-fs { top: 8px; right: 8px; }
      /* Tactile : joystick sous le pouce gauche, FREIN et FAM sous le pouce droit, le compteur au centre.
         Gaucher (.lefty, bouton ⇄ de la page) : tout s'inverse. */
      .dh-pad { right: 12px; flex-direction: row; }
      .lefty .dh-pad { right: auto; left: 12px; flex-direction: row-reverse; }
      .dh.compact .dh-pad { transform: scale(.74); transform-origin: bottom right; left: auto !important; right: 6px !important; bottom: 6px !important; }
      .lefty .dh.compact .dh-pad { transform-origin: bottom left; right: auto !important; left: 6px !important; }
      /* au doigt, le compteur monte au-dessus de FREIN / FAM (le joystick est sous l'autre pouce) ; petit cadre : sans minicarte */
      .dh.touch .dh-speedo { transform: scale(.7); transform-origin: bottom right; bottom: 96px; }
      .lefty .dh.touch .dh-speedo { right: auto; left: 10px; transform-origin: bottom left; }
      .dh.compact.touch .dh-speedo { transform: scale(.4); transform-origin: bottom right; right: 4px; bottom: 56px; }
      .lefty .dh.compact.touch .dh-speedo { right: auto; left: 4px; transform-origin: bottom left; }
      .dh.compact.touch .dh-map { display: none; }
      .dh-snd { position: absolute; top: 12px; right: 56px; width: 36px; height: 36px; border-radius: 10px; border: 1px solid rgba(255, 255, 255, .12); background: rgba(8, 10, 14, .62); color: #F4EFE6; pointer-events: auto; cursor: pointer; display: grid; place-items: center; padding: 0; }
      .dh-snd svg { width: 18px; height: 18px; } .dh-snd.off { color: #ff8a95; border-color: rgba(255, 124, 134, .45); }
      .dh.compact .dh-snd { top: 8px; right: 50px; }
      .dh.compact .dh-rs { right: 92px; }
      /* autoradio : ♪ et morceau suivant à gauche des autres boutons (2e rangée en petit cadre), titre affiché quelques secondes */
      .dh-snd.dh-radio { right: 144px; } .dh-snd.dh-next { right: 188px; } .dh-snd.dh-radio.on { color: #F5CF4A; border-color: rgba(245, 207, 74, .5); }
      .dh.compact .dh-snd.dh-radio { top: 50px; right: 8px; } .dh.compact .dh-snd.dh-next { top: 50px; right: 50px; }
      .dh.compact.touch :is(.dh-fs, .dh-snd) { width: 34px; height: 34px; right: 6px; } .dh.compact.touch .dh-snd { right: 43px; } .dh.compact.touch .dh-rs { right: 80px; }
      .dh.compact.touch .dh-snd.dh-radio { top: 8px; right: 117px; } .dh.compact.touch .dh-next { display: none !important; } /* éteindre puis rallumer change de morceau */
      .dh.expo .dh-snd { display: none !important; } .dh-snd.dh-horn { display: none; right: 188px; } .dh.klx .dh-horn { display: grid; } .dh.klx .dh-snd.dh-next { right: 232px; } .dh-horn svg path { stroke-linejoin: round; }
      .dh.compact .dh-snd.dh-horn { top: 50px; right: 50px; } .dh.klx.compact .dh-snd.dh-next { top: 50px; right: 92px; } .dh.compact.touch .dh-snd.dh-horn { top: 8px; right: 154px; }
      .dh-now { position: absolute; top: 52px; left: 50%; transform: translateX(-50%); max-width: 46%; padding: 6px 14px; border-radius: 999px; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: 0; transition: opacity .35s; }
      .dh-now.show { opacity: 1; }
      /* mode Drift : la série en cours, en haut au centre ; la jauge se vide quand on ne glisse plus */
      .dh-dr { position: absolute; top: 10px; left: 50%; transform: translateX(-50%); min-width: 210px; padding: 8px 18px 10px; text-align: center; opacity: 0; transition: opacity .25s; }
      .dh-dr.on { opacity: 1; } .dh-dr b { font: 800 38px/1 var(--font, sans-serif); font-variant-numeric: tabular-nums; letter-spacing: -.02em; } .dh-dr i { font: italic 800 26px/1 var(--font, sans-serif); color: #F5CF4A; margin-left: 10px; display: inline-block; }
      .dh-dr i.pop { animation: dhMul .35s cubic-bezier(.2, .9, .25, 1.4); } .dh-dr small { display: block; font-size: 10px; letter-spacing: .16em; color: #A3B4A8; margin-top: 5px; }
      .dh-dr u { display: block; height: 4px; border-radius: 2px; margin-top: 7px; background: linear-gradient(90deg, #F5CF4A, #FF7C86); transform-origin: left; }
      .dh-dr.near { border-color: #ff5a6a; } .dh.compact .dh-dr { transform: translateX(-50%) scale(.62); transform-origin: top center; top: 6px; }
      /* mode Poursuite : niveau, jauge de contrôle, haut-parleur ; bandes noires du ralenti */
      .dh-ch { position: absolute; top: 10px; left: 50%; transform: translateX(-50%); width: 250px; padding: 9px 16px 11px; text-align: center; }
      .dh-ch .lv { display: flex; justify-content: center; gap: 5px; margin-bottom: 7px; } .dh-ch .lv i { width: 26px; height: 13px; border-radius: 3px; background: rgba(255, 255, 255, .16); transition: background .3s; -webkit-mask: radial-gradient(circle 3px at 0 50%, transparent 98%, #000) left / 51% 100% no-repeat, radial-gradient(circle 3px at 100% 50%, transparent 98%, #000) right / 51% 100% no-repeat; mask: radial-gradient(circle 3px at 0 50%, transparent 98%, #000) left / 51% 100% no-repeat, radial-gradient(circle 3px at 100% 50%, transparent 98%, #000) right / 51% 100% no-repeat; } .dh-ch .lv i.on { background: #ff8a3c; }
      .dh-ch .bar { height: 8px; border-radius: 4px; background: rgba(255, 255, 255, .13); overflow: hidden; } .dh-ch .bar u { display: block; height: 100%; width: 100%; background: linear-gradient(90deg, #F5CF4A, #ff5a6a); transform-origin: left; transform: scaleX(0); }
      .dh-ch small { display: block; font-size: 10px; letter-spacing: .16em; color: #A3B4A8; margin-top: 6px; } .dh-ch.hot { border-color: #ff5a6a; } .dh-ch.hot small { color: #ff8a96; }
      .dh.compact .dh-ch { left: 9px; top: 72px; transform: scale(.42); transform-origin: top left; } .dh.compact .dh-rear { width: 130px; height: 36px; margin-left: -65px; bottom: -14px; } .dh.compact .dh-tv b { left: 12px; font-size: 10px; padding: 3px 7px; } .dh.compact .dh-tv small { right: 12px; font-size: 7px; }
      .dh-rear { position: absolute; bottom: -26px; width: 230px; height: 64px; margin-left: -115px; border-radius: 50%; background: radial-gradient(closest-side, rgba(255, 138, 60, .95), rgba(255, 90, 60, .4) 55%, transparent); opacity: 0; }
      .dh-hp { position: absolute; left: 50%; bottom: 12%; transform: translateX(-50%); max-width: 76%; padding: 9px 18px; border-radius: 12px; font: 700 16px/1.3 var(--font, sans-serif); text-align: center; color: #16202e; background: #ffb45c; opacity: 0; transition: opacity .2s; } .dh-hp.show { opacity: 1; } .dh.compact .dh-hp { font-size: 11px; padding: 5px 10px; bottom: 6%; }
      .dh-tv { position: absolute; inset: 0; opacity: 0; transition: opacity .25s; } .dh-tv::before, .dh-tv::after { content: ''; position: absolute; left: 0; right: 0; height: 9%; background: #05070a; } .dh-tv::before { top: 0; } .dh-tv::after { bottom: 0; } .dh-tv b { position: absolute; left: 22px; top: 13%; padding: 5px 12px; font: italic 800 15px var(--font, sans-serif); letter-spacing: .06em; background: #ff5a6a; color: #fff; } .dh-tv small { position: absolute; right: 22px; bottom: 12%; font-size: 10px; letter-spacing: .16em; color: rgba(244, 239, 230, .75); }
      .dh.tv .dh-tv { opacity: 1; } .dh.tv > :not(.dh-tv):not(style) { visibility: hidden; }
      /* Course en direct : salon d'attente, classement de la course */
      .dh-salon { position: absolute; inset: 0; display: none; align-items: center; justify-content: center; pointer-events: auto; background: radial-gradient(ellipse at center, rgba(6, 12, 10, .72), rgba(6, 12, 10, .35)); } .dh-salon.on { display: flex; }
      .dh-salon > div { width: min(430px, 90%); padding: 18px 22px 16px; text-align: center; } .dh-salon h3 { margin: 0; font: 800 21px/1.15 var(--font, sans-serif); letter-spacing: -.01em; } .dh-salon h3 b { color: #F5CF4A; font-variant-numeric: tabular-nums; }
      .dh-salon ul { list-style: none; margin: 14px 0 12px; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; text-align: left; } .dh-salon li { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 7px 10px; border-radius: 9px; background: rgba(255, 255, 255, .07); font: 600 13px var(--font, sans-serif); } .dh-salon li span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .dh-salon li.bot { color: #A3B4A8; background: rgba(255, 255, 255, .03); } .dh-salon li i, .dh-bd i { flex: none; width: 9px; height: 9px; border-radius: 3px; box-shadow: 0 0 0 1px rgba(255, 255, 255, .25); }
      .dh-salon p { margin: 0 0 12px; font: 500 12.5px/1.4 var(--font, sans-serif); color: #C6D2CA; } .dh-salon .r { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; } .dh-salon button { min-height: 40px; padding: 0 16px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, .22); background: transparent; color: #F4EFE6; font: 700 13px var(--font, sans-serif); cursor: pointer; } .dh-salon button.p { background: #F5CF4A; border-color: #F5CF4A; color: #16191a; } .dh-salon button:focus-visible { outline: 2px solid #F4EFE6; outline-offset: 2px; }
      .dh.compact .dh-salon > div { padding: 9px 12px; width: 94%; } .dh.compact .dh-salon h3 { font-size: 14px; text-align: left; } .dh.compact .dh-salon ul { margin: 7px 0; gap: 4px; } .dh.compact .dh-salon li { padding: 3px 7px; font-size: 10.5px; } .dh.compact .dh-salon p { display: none; } .dh.compact .dh-salon button { min-height: 38px; padding: 0 12px; font-size: 11.5px; } .dh.compact .dh-salon .r { flex-wrap: nowrap; white-space: nowrap; }
      .dh-bd { position: absolute; left: 14px; top: 118px; margin: 0; padding: 8px 10px; list-style: none; width: 196px; font: 600 12px/1 var(--font, sans-serif); } .dh-bd li { display: flex; align-items: center; gap: 7px; padding: 4px 2px; } .dh-bd li b { width: 12px; color: #A3B4A8; } .dh-bd li span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; line-height: 1.25; } .dh-bd li em { font-style: normal; font-variant-numeric: tabular-nums; color: #A3B4A8; } .dh-bd li.me { color: #F5CF4A; } .dh.compact .dh-bd { display: none; }
      .dh-asp { position: absolute; left: 50%; bottom: 17%; transform: translateX(-50%); font: 800 12px var(--mono, monospace); letter-spacing: .22em; color: #9fe0ff; text-shadow: 0 1px 6px rgba(0, 0, 0, .6); opacity: 0; transition: opacity .2s; }
      .dh.drift .dh-secs { display: none; } .dh.drift .dh-fin.show { background: radial-gradient(ellipse 62% 58% at center, rgba(6, 12, 10, .82), rgba(6, 12, 10, .45) 60%, transparent); } .dh.drift .dh-msg { top: 21%; } .dh.drift .dh-now { top: 108px; }
      @keyframes dhMul { from { transform: scale(2); } }
      .dh.compact .dh-now { top: 92px; font-size: 11px; max-width: 70%; }
      @keyframes dhPop { 0% { transform: scale(1.9); opacity: 0; } 30% { transform: scale(1); opacity: 1; } 80% { opacity: 1; } 100% { transform: scale(.9); opacity: 0; } }
      @keyframes dhIn { from { opacity: 0; transform: translateX(-50%) skewX(-10deg) translateY(-10px); } }
      @keyframes dhFade { from { opacity: 0; } }
      /* effet d'arrivée : le texte monte et perd son voile, on voit la voiture et la fête */
      .dh.fete .dh-fin.show { background: none; align-content: start; padding-top: 7%; text-shadow: 0 2px 16px rgba(0, 0, 0, .75), 0 1px 3px rgba(0, 0, 0, .6); } .dh.fete .dh-fin b { font-size: clamp(24px, 4vw, 44px); } .dh.fete .dh-fin .t { font-size: clamp(18px, 2.6vw, 28px); margin-top: 4px; } .dh.fete .dh-fin .s, .dh.fete .dh-fin .m { width: fit-content; margin: 5px auto 0; padding: 4px 12px; border-radius: 99px; background: rgba(6, 12, 10, .62); text-shadow: none; } .dh.fete .dh-fin .s:empty { display: none; }
      @media (prefers-reduced-motion: reduce) { .dh-center.pop, .dh-msg.show, .dh-title.show, .dh-fin.show, .dh-dr i.pop { animation: none; } }
      </style>
      <div data-h="tl" class="dh-tl dh-box"><div class="dh-lbl"><span>${RC ? 'POSITION' : EC ? 'POINTS' : 'CHRONO'}</span><span data-h="lap">SECTEUR 1/${SECTORS.length + 1}</span></div><div data-h="time" class="dh-time">${RC ? '–' : EC ? '0' : '0:00,00'}</div>
        <div class="dh-secs">${[0, 1, 2].map((k) => `<i data-h="s${k}"></i>`).join('')}</div><div data-h="rec" class="dh-rec"></div></div>
      <div data-h="delta" class="dh-delta" aria-hidden="true"></div>
      ${DR ? '<div data-h="dr" class="dh-dr dh-box" aria-hidden="true"><b>0</b><i>×1</i><small></small><u></u></div>' : ''}
      ${CH ? '<div data-h="ch" class="dh-ch dh-box" style="visibility:hidden" aria-hidden="true"><div class="lv"><i></i><i></i><i></i><i></i><i></i></div><div class="bar"><u></u></div><small>CONTRÔLE</small></div><div data-h="rear" class="dh-rear" aria-hidden="true"></div><div data-h="hp" class="dh-hp" role="status"></div>' : ''}
      ${RC ? '<ol data-h="bd" class="dh-bd dh-box" style="visibility:hidden" aria-label="Classement de la course"></ol><div data-h="asp" class="dh-asp" aria-hidden="true">ASPIRATION</div><div data-h="salon" class="dh-salon" role="dialog" aria-label="Salon de départ"><div class="dh-box"></div></div>' : ''}
      ${EC ? '<div class="dh-tv"><b>RALENTI</b><small>UNE TOUCHE POUR PASSER</small></div>' : ''}
      <div data-h="speedo" class="dh-speedo"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="bg" cx="100" cy="100" r="78"/>
        <path class="trk" d="${arc(90)}" pathLength="100"/><path data-h="rpm" class="rpm" d="${arc(90)}" pathLength="100" stroke-dasharray="0 100"/></svg>
        <div data-h="speed" class="dh-spd">0</div><div class="dh-kmh">KM/H</div><div data-h="gear" class="dh-gear">N</div></div>
      <canvas data-h="map" class="dh-map" width="264" height="264"></canvas>
      <div data-h="center" class="dh-center"></div>
      <div data-h="msg" class="dh-msg" role="status"><span></span></div>
      <div data-h="title" class="dh-title"></div>
      <div data-h="fin" class="dh-fin" role="status"></div>
      <button data-h="fs" class="dh-fs" title="Plein écran" aria-label="Plein écran">⤢</button>
      <button data-h="snd" class="dh-snd" title="Réglages du son" aria-label="Réglages du son" aria-haspopup="dialog"></button>
      <button data-h="radio" class="dh-snd dh-radio" title="Autoradio (T)" aria-label="Autoradio" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg></button>
      <button data-h="next" class="dh-snd dh-next" title="Morceau suivant (N)" aria-label="Morceau suivant"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5l10 7-10 7zM19 5v14"/></svg></button>
      <button data-h="horn" class="dh-snd dh-horn" title="Klaxon (H)" aria-label="Klaxon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10v4h4l9 4V6l-9 4z"/><path d="M8 14v4"/><path d="M19.5 9.5a4 4 0 0 1 0 5"/></svg></button>
      <div data-h="now" class="dh-now dh-box" role="status"></div>
      <button data-h="rs" class="dh-fs dh-rs" title="Recommencer (Entrée · Start sur la manette)" aria-label="Recommencer la course">↻</button>
      <div data-h="loading" class="dh-load">CHARGEMENT DU CIRCUIT…</div>`;
    hud.classList.toggle('drift', EC);
    frame.appendChild(hud);
    // Essais en local uniquement (jamais en ligne) : choisir n'importe quel circuit
    raceHudExtra = null;
    if (import.meta.env.DEV && !api.defi && !api.libre && !EC) {
      const pick = document.createElement('select');
      pick.style.cssText = 'position:absolute;top:12px;left:50%;transform:translateX(-50%);pointer-events:auto;z-index:2;padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(8,10,14,.8);color:#F4EFE6;font:600 12px var(--mono, monospace)';
      pick.innerHTML = ALL_TRACKS.map((t) => `<option value="${t.id}"${t.id === TRK.id ? ' selected' : ''}>Essai · ${t.name}</option>`).join('');
      pick.addEventListener('change', () => { globalThis.__driveTrack = pick.value; const h = location.hash; location.hash = '#/jouer'; setTimeout(() => (location.hash = h), 50); });
      pick.addEventListener('keydown', (e) => e.stopPropagation());
      hud.appendChild(pick);
      raceHudExtra = pick;
    }
    const $h = (k) => hud.querySelector(`[data-h="${k}"]`);
    const H$ = Object.fromEntries(['time', 'lap', 'rec', 'delta', 'speedo', 'rpm', 'speed', 'gear', 'center', 'msg', 'title', 'fin', 's0', 's1', 's2'].map((k) => [k, $h(k)]));
    const raceHud = ['tl', 'speedo', 'map', 'rs'].map($h);
    const showRaceHud = (on) => { raceHud.forEach((e) => (e.style.display = on ? '' : 'none')); if (!on) H$.delta.style.display = 'none'; if (raceHudExtra) raceHudExtra.style.display = on ? 'none' : ''; };
    showRaceHud(false);
    // HUD compact sur petit écran (sinon il cache la voiture)
    const compactHud = () => hud.classList.toggle('compact', canvas.clientWidth < 560);
    const ro2 = new ResizeObserver(compactHud); ro2.observe(canvas); compactHud();
    // Recommencer tout de suite (bouton, Entrée, Start ou Select sur la manette) : la page relance une partie neuve
    const restart = () => { if (st.phase === 'replay' || st.phase === 'podium') { skipReplay(); return; } if (RC && st.phase === 'salon') { if (SAL.alone) SAL.io?.now(); return; } if (RC && ['intro', 'count'].includes(st.phase)) return; if (RC && st.phase === 'race' && performance.now() - (SAL.quitT || -1e9) > 2500) { SAL.quitT = performance.now(); flash('ENCORE UNE FOIS POUR ABANDONNER', 2.4, 'warn'); return; } if (st.phase === 'intro' && !RC) { st.introT = 0; return; } if (!garage && st.phase !== 'idle') { $h('rs').blur(); api.restart?.(); } };
    $h('rs').addEventListener('click', restart);
    // plein écran : la page met le jeu sur tout l'écran (et demande le vrai plein écran quand le navigateur sait le faire)
    $h('fs').addEventListener('click', (e) => { e.stopPropagation(); if (api.toggleFs) return api.toggleFs(); if (document.fullscreenElement) document.exitFullscreen(); else frame.requestFullscreen?.(); });

    // ── Conduite au doigt (téléphone, tablette) ──
    // Joystick sous le pouce gauche (sous le droit en mode gaucher) : il se place là où on pose le pouce.
    // Gauche / droite = direction, dosable (plus on pousse, plus on tourne, avec une zone morte au centre) ;
    // vers le bas = frein (et marche arrière). L'accélération est automatique. FREIN et FAM restent sous l'autre pouce.
    const touch = { on: matchMedia('(pointer: coarse)').matches, id: null, x0: 0, y0: 0, axis: 0, brake: 0 };
    const pad = document.createElement('div');
    const tbtn = 'pointer-events:auto;touch-action:none;width:64px;height:64px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(8,10,14,.55);color:#F4EFE6;font:700 11px var(--mono, monospace);letter-spacing:.08em;backdrop-filter:blur(6px);user-select:none;-webkit-user-select:none';
    pad.style.cssText = 'position:absolute;bottom:12px;display:none;gap:10px;align-items:flex-end';
    pad.innerHTML = `<button data-t="hand" style="${tbtn};width:52px;height:52px;font-size:10px">FAM</button><button data-t="brake" style="${tbtn};width:72px;height:72px">FREIN</button>`;
    pad.classList.add('dh-pad');
    hud.appendChild(pad);
    let JR = 56; // rayon de course du joystick (px), plus petit sur un petit cadre
    const joySize = () => { JR = Math.round(Math.max(34, Math.min(60, canvas.clientHeight * 0.2))); joy.style.width = joy.style.height = `${JR * 2}px`; joy.style.margin = `-${JR}px 0 0 -${JR}px`; const k = joy.firstElementChild, d = Math.round(JR * 0.9); k.style.width = k.style.height = `${d}px`; k.style.margin = `-${d / 2}px 0 0 -${d / 2}px`; };
    const joy = document.createElement('div');
    joy.className = 'dh-joy';
    joy.style.cssText = `position:absolute;width:${JR * 2}px;height:${JR * 2}px;margin:-${JR}px 0 0 -${JR}px;border-radius:50%;border:2px solid rgba(255,255,255,.22);background:radial-gradient(circle, rgba(8,10,14,.25), rgba(8,10,14,.5));display:none;pointer-events:none;opacity:.55;transition:opacity .15s`;
    joy.innerHTML = '<i style="position:absolute;left:50%;top:50%;width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;background:rgba(245,207,74,.9);box-shadow:0 3px 12px rgba(0,0,0,.45)"></i>';
    hud.appendChild(joy);
    const lefty = () => !!canvas.closest('.lefty');
    const joyRest = () => { // position de repos : coin bas, côté direction
      joySize();
      const w = canvas.clientWidth, h = canvas.clientHeight, x = Math.max(JR + 10, Math.min(w * 0.2, 120)), y = h - JR - Math.min(h * 0.08, 30);
      joy.style.left = `${lefty() ? w - x : x}px`; joy.style.top = `${y}px`; joy.style.opacity = '.55';
      joy.firstElementChild.style.transform = '';
    };
    const showTouch = () => { const on = touch.on && !['idle', 'intro', 'salon', 'replay', 'podium'].includes(st.phase); hud.classList.toggle('survol', st.phase === 'intro'); pad.style.display = on ? 'flex' : 'none'; joy.style.display = on ? 'block' : 'none'; if (on && touch.id == null) joyRest(); hud.classList.toggle('touch', touch.on); };
    pad.querySelectorAll('[data-t]').forEach((b) => {
      const set = (v) => (e) => { e.preventDefault(); keys[b.dataset.t] = v; b.style.background = v ? 'rgba(245,207,74,.45)' : 'rgba(8,10,14,.55)'; };
      b.addEventListener('pointerdown', set(true)); b.addEventListener('pointerup', set(false)); b.addEventListener('pointercancel', set(false)); b.addEventListener('pointerleave', set(false));
    });
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || touch.id != null || garage) return;
      touch.on = true; showTouch();
      const r = canvas.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width;
      if (lefty() ? fx < 0.45 : fx > 0.55) return; // l'autre moitié : boutons FREIN / FAM
      touch.id = e.pointerId; touch.x0 = e.clientX; touch.y0 = e.clientY; touch.axis = 0; touch.brake = 0; canvas.setPointerCapture?.(e.pointerId);
      joy.style.left = `${e.clientX - r.left}px`; joy.style.top = `${e.clientY - r.top}px`; joy.style.opacity = '1';
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== touch.id) return;
      let dx = (e.clientX - touch.x0) / JR, dy = (e.clientY - touch.y0) / JR;
      const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
      joy.firstElementChild.style.transform = `translate(${dx * JR}px, ${dy * JR}px)`;
      const ax = Math.abs(dx) < 0.12 ? 0 : Math.sign(dx) * ((Math.abs(dx) - 0.12) / 0.88) ** 1.5; // zone morte, puis progressif
      touch.axis = -ax;
      touch.brake = dy > 0.45 ? Math.min(1, (dy - 0.45) / 0.4) : 0;
    });
    const lift = (e) => { if (e.pointerId !== touch.id) return; touch.id = null; touch.axis = 0; touch.brake = 0; joyRest(); };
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
      if (CH) { for (const a of CHS.cars) { g.fillStyle = '#ff8a3c'; g.beginPath(); g.arc(a.x, a.z, 9, 0, 7); g.fill(); } for (const b of CHS.blocks) { const p = P[b.idx], n = NR[b.idx]; g.strokeStyle = '#ff5a6a'; g.lineWidth = 8; g.beginPath(); for (const c of b.parked) { g.moveTo(p.x + n.x * (c.off - 2.4), p.z + n.z * (c.off - 2.4)); g.lineTo(p.x + n.x * (c.off + 2.4), p.z + n.z * (c.off + 2.4)); } g.stroke(); } }
      if (RC && FLD) for (const a of FLD.cars) if (a !== FLD.me && !a.gone) { g.fillStyle = colorOf(a.look); g.strokeStyle = '#16191a'; g.lineWidth = 3; g.beginPath(); g.arc(a.x, a.z, 10, 0, 7); g.fill(); g.stroke(); }
      if (PO && ITM) { for (const c of ITM.crates) if (c.back <= ITM.t) { g.fillStyle = '#F5CF4A'; g.fillRect(c.x - 5, c.z - 5, 10, 10); } for (const q of ITM.things.values()) { g.fillStyle = q.k === 'pepin' ? '#FFF3D2' : '#FF7A5C'; g.beginPath(); g.arc(q.x, q.z, 6, 0, 7); g.fill(); } for (const b of ITM.blocks) { const p = P[b.idx]; g.fillStyle = '#ff5a6a'; g.beginPath(); g.arc(p.x, p.z, 13, 0, 7); g.fill(); } }
      if (ghostMesh?.visible) { g.fillStyle = 'rgba(159,224,255,.95)'; g.beginPath(); g.arc(ghostMesh.position.x, ghostMesh.position.z, 9, 0, 7); g.fill(); }
      g.restore();
      g.fillStyle = '#FF7C86'; g.strokeStyle = '#16191a'; g.lineWidth = 3; g.beginPath(); g.moveTo(c, c + 26 - 14); g.lineTo(c + 9, c + 26 + 10); g.lineTo(c, c + 26 + 5); g.lineTo(c - 9, c + 26 + 10); g.closePath(); g.stroke(); g.fill();
    }

    // ── État ──
    let disposed = false, paused = false, ready = false, wantStart = false, camMode = 0, msgT = 0;
    let car = null, carStatsCur = null, VP = null, ghostMesh = null, carToken = 0;
    const keys = { gas: false, brake: false, left: false, right: false, hand: false };
    const st = { phase: 'idle', x: 0, z: 0, head: 0, vx: 0, vz: 0, vl: 0, yaw: 0, steer: 0, idx: 4, prog: 0, cps: new Set(), sec: [], t: 0, prevF: 0, count: 3.5, roll: 0, pitch: 0, along: 0, shake: 0, gear: 'N', frames: [], frameT: 0, ghost: EC ? null : readGhost(), orbit: 0, introT: 0 };
    if (import.meta.env.DEV) { window.__drive = st; window.__driveDbg = { track, camera, scene, renderer, post, get car() { return car; } }; } // inspection (tests en local)
    // bandeau de message (secteurs, alertes) : kind = 'good' | 'bad' | 'warn'
    const flash = (text, s = 1.6, kind = '') => { const m = H$.msg; m.firstElementChild.textContent = text; m.className = 'dh-msg'; if (text) { void m.offsetWidth; m.classList.add('show'); if (kind) m.classList.add(kind); } msgT = s; };
    const sectorFlash = (k, t, d) => {
      flash(`SECTEUR ${k}   ${fmt(t)}${d != null ? `   ${fmtD(d)}` : ''}`, 2.2, d == null ? '' : d < 0 ? 'good' : 'bad');
      const bar = H$[`s${k - 1}`]; if (bar) bar.className = d == null ? 'on' : d < 0 ? 'good' : 'bad';
    };
    const INTRO = 3.2; // survol du circuit avant le compte à rebours (passable)
    // Voiture posée sur la route : altitude, nez dans la pente, caisse qui suit quand elle est en travers
    const sit = (o, i, x, z, head) => {
      o.position.set(x, roadY(i, x, z), z); o.rotation.order = 'YXZ';
      if (!track.alt) { o.rotation.set(0, head, 0); return; }
      const c = Math.cos(head), sn = Math.sin(head), t = T[i];
      o.rotation.set(-Math.atan(SL[i] * (t.x * sn + t.z * c)), head, Math.atan(SL[i] * (t.x * c - t.z * sn)));
    };
    const place = (i) => { const e = st.erpm; resetDrive(st); Object.assign(st, { x: P[i].x, z: P[i].z, head: Math.atan2(T[i].x, T[i].z), vx: 0, vz: 0, vl: 0, yaw: 0, steer: 0, idx: i, erpm: e || 0 }); };
    place(4);

    // Traces de pneus (marks.js) : un ruban par roue arrière quand ça glisse ou que ça patine
    const marks = createMarks(scene, { dim: amb.night ? 0.4 : amb.headlights ? 0.65 : 1 });
    const inkOf = (slip, spin = 0) => Math.min(1, Math.max((slip - 0.11) * 4.5, (spin - 0.2) * 1.2));
    // deux roues arrière d'une voiture en (x, z) ; back, half : place des roues
    function markPair(key, style, k, { x, z, head, idx }, back, half) {
      const fx = Math.sin(head), fz = Math.cos(head);
      for (const sd of [half, -half]) { const X = x - fx * back + fz * sd, Z = z - fz * back - fx * sd; marks.draw(key + sd, style, X, 0.03 + roadY(idx, X, Z), Z, k); }
    }
    function tyreMarks() {
      const w = car.wheels.find((q) => !q.front)?.steer.position, on = ['race', 'done', 'replay'].includes(st.phase);
      markPair('moi', decoCur.traces || 'gomme', on ? inkOf(st.slip || 0, st.phase === 'replay' ? 0 : st.spin) : 0, st, w ? -w.z : 1.3, w ? Math.abs(w.x) : 0.75);
    }

    // Fumée des pneus (glisse, patinage au départ) et étincelles contre le muret
    const smoke = smokeFx(scene, !!amb.night), sparks = sparkFx(scene);
    fxScale = (h) => { smoke.setScale(h); sparks.setScale(h); }; resize();
    let tails = null, decoCur = {}; const bits = createBits(scene, { calm }), tint = new THREE.Color(), trAcc = {}, gDemo = { k: null, t: 0 };
    // effet d'arrivée choisi au garage, autour de la voiture
    const winAt = {}, follow = () => Object.assign(winAt, { x: st.x, y: roadY(st.idx, st.x, st.z), z: st.z, vx: st.vx, vz: st.vz, a: st.head }); // l'effet suit la voiture, qui file encore
    const celebrate = () => { hud.classList.toggle('fete', !!decoCur.victoire); st.feteS = 0; if (decoCur.victoire) bits.win(decoCur.victoire, st.x, roadY(st.idx, st.x, st.z), st.z, st.head, 5, true, follow); };
    function effects(dt) {
      const c = carStatsCur || CARS[0], back = (c.length || 4.2) * 0.32, fx = Math.sin(st.head), fz = Math.cos(st.head);
      const racing = st.phase === 'race' || st.phase === 'done' || st.phase === 'replay', gy = roadY(st.idx, st.x, st.z);
      const spin = racing ? Math.min(1, (st.spin || 0) * 1.2) : 0; // patinage (départ arraché, propulsion)
      const s = Math.max(spin, racing ? Math.min(1, ((st.slip || 0) - 0.16) * 3) : 0);
      if (s > 0 && (st.smokeAcc = (st.smokeAcc || 0) + dt * 46 * s) >= 1) {
        for (; st.smokeAcc >= 1; st.smokeAcc--) for (const sd of [0.75, -0.75]) {
          smoke.emit(st.x - fx * back + fz * sd + (Math.random() - 0.5) * 0.3, gy + 0.25, st.z - fz * back - fx * sd + (Math.random() - 0.5) * 0.3,
            st.vx * 0.25 + (Math.random() - 0.5) * 1.5, 0.6 + Math.random() * 0.8, st.vz * 0.25 + (Math.random() - 0.5) * 1.5,
            { floor: gy - 0.3, life: 1.5 + Math.random() * 1.1, size: 0.7, grow: (DR ? 4.4 : 3.2) + Math.random() * 1.4, alpha: (DR ? 0.26 : 0.2) + 0.28 * s });
        }
      }
      if (decoCur.fumee === ARC) smoke.setColor(rainbow(st.t * 3, tint)); // fumée arc-en-ciel
      if (decoCur.trainee && s > 0.12 && st.phase !== 'replay') bits.trail(decoCur.trainee, dt, s, { x: st.x - fx * back, y: gy, z: st.z - fz * back, vx: st.vx, vz: st.vz }, trAcc);
      if (gDemo.t > 0) { gDemo.t -= dt; const at = { x: st.x - fx * back * 1.25, y: gy, z: st.z - fz * back * 1.25, vx: -fx * 5, vz: -fz * 5 }; // essai au garage
        if (gDemo.k === 'trainee') bits.trail(decoCur.trainee, dt, 1, at, trAcc); else if (gDemo.k === 'traces') { const u = (gDemo.T - gDemo.t) * 2.3; for (const [i, r] of [2.35, 2.85].entries()) { const A = st.head + Math.PI / 2 + u; marks.draw(`demo${i}`, decoCur.traces, st.x + Math.sin(A) * r, gy + 0.075, st.z + Math.cos(A) * r, u < 6.3 ? 1 : 0, 0.16); } } else { if (decoCur.fumee === ARC) smoke.setColor(rainbow(gDemo.t * 4, tint)); for (const sd of [0.75, -0.75]) if (Math.random() < dt * 15) smoke.emit(at.x + fz * sd, gy + 0.25, at.z - fx * sd, -fx * 1.6, 0.7, -fz * 1.6, { floor: gy - 0.3, life: 2.1, size: 0.6, grow: 2.6, alpha: 0.5 }); } }
      bits.update(dt); marks.update(dt);
      if (storm?.k > 0.5 && racing && !storm.snow && st.vl > 14) for (const sd of [0.75, -0.75]) if (Math.random() < dt * 34) smoke.emit(st.x - fx * back + fz * sd, gy + 0.3, st.z - fz * back - fx * sd, st.vx * 0.5, 1 + Math.random(), st.vz * 0.5, { floor: gy - 0.3, life: 0.6, size: 0.7, grow: 3, alpha: 0.13 }); // gerbes d'eau
      if (st.scrape > 0) {
        const n = st.scrape, k = Math.ceil(dt * 160 * Math.min(1, n));
        for (let i = 0; i < k; i++) sparks.emit(st.scrapeX, gy + 0.5 + Math.random() * 0.4, st.scrapeZ, st.vx * 0.6 + (Math.random() - 0.5) * 6, 1.5 + Math.random() * 3, st.vz * 0.6 + (Math.random() - 0.5) * 6, { floor: gy - 0.2, life: 0.25 + Math.random() * 0.3, size: 0.14, grow: -0.1, alpha: 1 });
        st.scrape = 0;
      }
      smoke.update(dt, 1.3, -0.15); sparks.update(dt, 2.5, 9.81);
      tails?.set(racing && (st.inp?.brake || st.inp?.hand) && st.vl > 0.5, !!(amb.night || amb.headlights));
    }

    // ── Voiture ──
    // garage ouvert : { car, paint } = la voiture montrée dans la salle d'exposition (même pas encore achetée)
    let garage = null, brig = null, storm = null, wetStep = 0; // brig : la Brigade à l'écran ; storm : orage, wetStep : route humide (1) ou trempée (2)
    const ZERO = { moteur: 0, boite: 0, pneus: 0, direction: 0 };
    const neonPower = amb.night || amb.headlights ? 1 : 0.5; // de jour, une lueur plus discrète
    // déco choisie au garage : objets achetés seulement (ou celle qu'on essaie au garage), couleurs de l'écurie si on en a une
    function decoOf(setup, owned) {
      const stk = garage?.stk ? { stk: garage.stk.list, sel: garage.stk.sel } : { stk: (setup.stk?.[setup.car] || []).filter((s) => owned.includes(SHOP.find((i) => i.cat === 'sticker' && i.value === s[0])?.id)) };
      const d = garage?.deco || setup.deco || {}, free = !!garage?.deco, val = (slot, cat = slot) => { const i = d[slot] && SHOP.find((x) => x.id === d[slot] && x.cat === cat); return i && (free || owned.includes(i.id)) ? i.value : null; };
      return { motif: val('motif'), c2: d.c2, kit: { ...Object.fromEntries(KIT_SLOTS.map((s) => [s, val(s)])), fini: d.fini }, num: d.num != null && (free || owned.includes('car_d_num')) ? d.num : null, jantes: val('jantes'), neon: val('neon'), fumee: val('fumee'), ...Object.fromEntries(['roues', 'finition', 'hauteur', 'vitres', 'phares', 'antenne', 'miroir', 'tableau', 'trainee', 'victoire', 'klaxon', 'traces'].map((s) => [s, val(s)])), ...stk, plaque: d.plaque && (free || owned.includes('car_k_plaque')) ? d.plaque : null, pstyle: d.pstyle, team: d.team ? api.team?.() || null : null };
    }
    // fiche de conduite : l'orage enlève un peu d'adhérence
    // Course aux Pomelos : la même fiche pour tout le monde (la compacte d'origine), quels que soient la voiture et ses réglages ; une flaque de jus enlève de l'adhérence
    const EVEN = CARS.find((c) => c.id === 'compacte');
    const setSheet = () => { const c = PO ? { ...EVEN, grip: EVEN.grip * (TRK.grip || 1) * (st.slick > 0 ? 0.42 : 1) } : carStatsCur || CARS[0], g = c.grip * (1 - (storm && !D ? (wetStep || 0) * 0.05 : 0)); VP = (DR ? driftSheet : vehicle)({ ...c, grip: g }); };
    async function setupCar(force = true) {
      const setup = D ? { car: SHOP_CARS[D.car % SHOP_CARS.length].id, tune: ZERO, paint: {} } : loadSetup(api.owned?.() || []);
      const cfg = CARS.find((c) => c.id === (garage ? garage.car : setup.car)) || CARS[0];
      const owned = api.owned?.() || [];
      const pid = garage ? garage.paint : setup.paint?.[cfg.id];
      const item = pid && (garage || owned.includes(pid)) ? SHOP.find((i) => i.id === pid) : null; // peinture achetée (sinon d'origine)
      const sig = `${cfg.id}|${item?.id || ''}`;
      carStatsCur = carStats(cfg.id === setup.car ? setup : { car: cfg.id, tune: ZERO });
      if (TRK.grip) carStatsCur = { ...carStatsCur, grip: carStatsCur.grip * TRK.grip }; // chaussée enneigée ou humide
      setSheet();
      const deco = D ? {} : decoOf(setup, owned);
      decoCur = deco; smoke.setColor((deco.fumee !== ARC && deco.fumee) || (amb.night ? 0x9aa0b0 : 0xe8e4de));
      if (!force && car?.sig === sig) { car.livery.set(deco, neonPower); return; }
      const token = ++carToken;
      const next = await loadCar(loader, cfg, BASE + cfg.file);
      if (disposed || token !== carToken) return;
      if (car) scene.remove(car.root);
      if (ghostMesh) { scene.remove(ghostMesh); ghostMesh = null; }
      car = next; car.id = cfg.id; car.sig = sig; mountCockpit(car, cfg, amb.night || amb.headlights);
      car.paints.forEach((m, k) => m.color.copy(item ? new THREE.Color(item.value) : car.defaultColors[k]));
      if (amb.headlights) { // phares : un seul projecteur, sans ombre (léger)
        const hl = new THREE.SpotLight(0xfff2d8, amb.beam || 60, amb.beamFar || 70, 0.5, 0.55, 1.2);
        hl.position.set(0, 0.8, cfg.length / 2 - 0.2); hl.target.position.set(0, 0, cfg.length / 2 + 20);
        car.root.add(hl, hl.target); car.beam = hl;
      }
      car.livery = createLivery(car); car.livery.set(deco, neonPower);
      scene.add(car.root);
      tails = tailLights(car, cfg);
      buildGhostMesh();
    }
    // Salle d'exposition : podium lumineux sous la voiture, lumière d'appoint, caméra lente qu'on fait tourner au doigt
    const podium = new THREE.Group();
    podium.add(new THREE.Mesh(new THREE.RingGeometry(3.25, 3.36, 128).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xF5CF4A).multiplyScalar(1.5), fog: false })));
    podium.add(new THREE.Mesh(new THREE.CircleGeometry(3.25, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.22, metalness: 0.6, transparent: true, opacity: 0.8 })));
    podium.children.forEach((m, k) => (m.position.y = 0.05 + k * 0.005));
    podium.visible = false; scene.add(podium);
    const keyLight = new THREE.PointLight(0xfff2e0, 0, 16, 1.5); scene.add(keyLight);
    const drag = { on: false, x: 0, y: 0, t: 0 }, edit = createStickerEdit({ canvas, camera, car: () => car, task: () => (garage?.stk?.on ? garage.stk : null) });
    canvas.addEventListener('pointerdown', () => { if (st.phase === 'intro' && !RC) st.introT = 0; else if (st.phase === 'replay' || st.phase === 'podium') skipReplay(); }); // toucher l'image passe le survol
    canvas.addEventListener('pointerdown', (e) => { if (!garage) return; try { canvas.setPointerCapture?.(e.pointerId); } catch {} if (edit.down(e)) { drag.on = false; return; } drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.t = 3; });
    canvas.addEventListener('pointermove', (e) => { if (!garage || edit.move(e) || !drag.on) return; st.orbit -= (e.clientX - drag.x) * 0.009; if (garage.look !== 'in') st.camH = Math.max(0.35, Math.min(4.8, (st.camH ?? (garage.look === 'haut' ? 2.7 : 1.35)) + (e.clientY - drag.y) * 0.014)); drag.x = e.clientX; drag.y = e.clientY; }); // de haut en bas : la caméra monte ou descend
    canvas.addEventListener('wheel', (e) => { if (garage) edit.wheel(e); }, { passive: false });
    for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => { drag.on = false; if (garage) edit.up(e); });
    // la voiture se décale à gauche quand le panneau du garage occupe la droite de l'image
    viewOffset = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (garage && w >= 620) camera.setViewOffset(w, h, w * 0.16, 0, w, h); else camera.clearViewOffset(); };
    Promise.all([setupCar(), CH || PO ? createBrigade({ scene, loader, base: BASE, track, sit, night: !!(amb.night || amb.headlights) }).then((b) => { brig = b; }) : null, loadScenery(loader, BASE, scene, track, amb, renderer, theme, TRK.amb)]).then(([, , city]) => {
      if (disposed) return;
      sceneryUpdate = city.update || null;
      // de nuit, les façades s'allument (la texture sert aussi de lumière : fenêtres claires)
      if (amb.cityGlow) for (const m of [...city.ville, ...city.immeubles]) for (const mat of [].concat(m.material)) if (mat.map) { mat.emissiveMap = mat.map; mat.emissive = new THREE.Color(0xffd7a0); mat.emissiveIntensity = amb.cityGlow; mat.needsUpdate = true; }
      ready = true; $h('loading').remove();
      if (wantStart) begin();
    }).catch((e) => { console.error(e); const l = $h('loading'); if (l) l.textContent = 'IMPOSSIBLE DE CHARGER LE JEU'; });

    // ── Physique ──
    // Manette (Xbox, PlayStation…) : stick gauche pour diriger, gâchettes pour accélérer / freiner (dosables),
    // A ou RB frein à main, Y replacer, X caméra, croix haut autoradio, croix gauche / droite morceau. Prend la main dès qu'on la touche ; le clavier la reprend pareil.
    const padBtn = {};
    let padOn = false;
    function gamepad() {
      const gp = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected && g.axes.length >= 2);
      if (!gp) return null;
      const b = (i) => gp.buttons[i]?.value || (gp.buttons[i]?.pressed ? 1 : 0);
      const sx = gp.axes[0] || 0, steer = Math.abs(sx) < 0.1 ? 0 : Math.sign(sx) * ((Math.abs(sx) - 0.1) / 0.9) ** 1.4;
      const thr = b(7), brk = b(6);
      const edge = (i, fn) => { const on = b(i) > 0.5; if (on && !padBtn[i]) fn(); padBtn[i] = on; };
      edge(3, () => { if (st.phase === 'race') { if (DR) drift(DRV.hit()); if (CH) CHS.meter += 0.08; place(st.idx); flash('VOITURE REPLACÉE', 1); } });
      edge(1, useItem); edge(4, useItem); edge(10, honk);
      edge(2, () => (camMode = (camMode + 1) % 3));
      if (st.phase === 'race' || st.phase === 'count') { edge(12, toggleRadio); edge(15, () => radio.next()); edge(14, () => radio.next(-1)); }
      if (thr > 0.05 || brk > 0.05 || steer || b(0) || b(1) || b(4) || b(5)) padOn = true;
      if (!padOn) return null;
      if (st.phase === 'intro' && (thr > 0.3 || b(0) > 0.5)) st.introT = 0;
      return { gas: thr > 0.05, throttle: thr, brake: brk > 0.05, brakeV: brk, hand: b(0) > 0.5 || b(5) > 0.5, left: false, right: false, axis: -steer };
    }
    // Manette hors pilotage : Start ou A lance la course depuis l'écran de départ ; Start ou Select recommence
    const padMenuBtn = {};
    function padMenu() {
      const gp = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected && g.buttons.length > 9);
      if (!gp) return;
      const hit = (i) => { const on = !!gp.buttons[i]?.pressed; const e = on && !padMenuBtn[i]; padMenuBtn[i] = on; return e; };
      const start = hit(9), back = hit(8), a = hit(0);
      if (garage || mixer.open) return;
      const lr = hit(14) || hit(15);
      if (st.phase === 'idle' || (st.phase === 'done' && (st.doneT || 0) > 1)) { if (lr) cycleGhost(); if (start || a) { padOn = true; api.restart?.(); } }
      else if (start || back) restart();
    }
    const input = () => {
      if (import.meta.env.DEV && window.__driveAuto) return autopilot(); // tests en local uniquement
      const gp = gamepad();
      if (gp) return gp;
      // au doigt : accélération automatique, braquage progressif
      if (touch.on) { const br = keys.brake || touch.brake > 0; return { gas: !br && !keys.hand, brake: br, brakeV: keys.brake ? 1 : Math.max(0.3, touch.brake), hand: keys.hand, left: false, right: false, axis: touch.axis }; }
      return keys;
    };
    // Physique de la voiture : physics.js (moteur, boîte, pneus, transferts de charge), 240 pas par seconde
    function physics(dt) {
      const racing = st.phase === 'race';
      const live = racing || st.phase === 'count' ? input() : null;
      // après un vrai choc contre un muret, le moteur cafouille un instant (on ne repart pas pied au plancher)
      st.stun = Math.max(0, (st.stun || 0) - dt);
      if (PO) itemPhysics(dt, racing);
      const inp = racing ? (st.stun > 0 && live.gas ? { ...live, throttle: (live.throttle ?? 1) * (st.out > 0 ? 0 : 0.25) } : live) : { gas: false, brake: st.phase === 'done', left: false, right: false, hand: false };
      if (!VP) setSheet(); const V = VP;
      // compte à rebours : l'accélérateur fait monter le régime à l'arrêt
      const env = { racing, curb: st.curb, rev: st.phase === 'count' ? !!(live?.gas || keys.gas) : st.phase === 'race' || st.phase === 'done' ? undefined : false };
      // relief : le poids tire dans la pente ; en haut d'une bosse la voiture s'allège, dans un creux elle s'écrase
      if (track.alt && st.phase !== 'count') { const k = st.idx, g = -9.81 * SL[k]; env.gx = g * T[k].x; env.gz = g * T[k].z; env.load = Math.max(0.55, Math.min(1.4, 1 + KV[k] * st.vl * st.vl / 9.81)); }
      if (RC && FLD) { V.cda0 ??= V.CdA; V.CdA = V.cda0 * (1 - 0.4 * FLD.draft); } // aspiration : moins d'air à fendre derrière une autre voiture
      driveStep(st, inp, V, dt / 2, env); driveStep(st, inp, V, dt / 2, env);
      const speed = Math.abs(st.vl);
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
      if (Math.abs(off) > lim && !(import.meta.env.DEV && window.__driveNoWall)) {
        const s2 = Math.sign(off);
        st.x -= n.x * (Math.abs(off) - lim) * s2; st.z -= n.z * (Math.abs(off) - lim) * s2;
        const vn = (st.vx * n.x + st.vz * n.z) * s2;
        if (vn > 0) {
          const tx = -n.z, tz = n.x, vt = st.vx * tx + st.vz * tz;
          const a = vn / Math.max(6, Math.hypot(st.vx, st.vz));  // ≈ sinus de l'angle d'arrivée
          const keep = 1 - Math.min(0.92, 0.02 + 3.2 * a ** 1.4);  // frôler ≈ -5 %, en biais ≈ -25 à -60 %, de face ≈ -90 %
          const vt2 = vt * keep, vn2 = -vn * 0.25;
          st.vx = tx * vt2 + n.x * vn2 * s2; st.vz = tz * vt2 + n.z * vn2 * s2;
          st.yaw *= 0.6; if (vn > 1.5) st.dq = 0; // toucher le mur annule la relance de dérive
          if (DR && vn > 2.5) drift(DRV.hit());
          if (vn > 4) { st.shake = Math.min(1, vn / 12); thump(vn); st.stun = Math.max(st.stun || 0, Math.min(1.2, 0.4 + vn / 12)); if (import.meta.env.DEV) { st.dbgHits = (st.dbgHits || 0) + 1; (st.dbgLog = st.dbgLog || []).push([+st.t.toFixed(1), st.idx, +vn.toFixed(1), +a.toFixed(2), +keep.toFixed(2), Math.round(Math.hypot(vt, vn) * 3.6)]); } }
        }
        // frottement contre le muret : étincelles côté contact
        if (speed > 5) { st.scrape = Math.min(1, speed / 25); st.scrapeX = st.x + n.x * s2 * 0.95; st.scrapeZ = st.z + n.z * s2 * 0.95; }
        // en appui contre le mur : léger frottement continu
        st.vx *= 1 - 1.8 * dt; st.vz *= 1 - 1.8 * dt;
        if (import.meta.env.DEV) st.dbgWall = (st.dbgWall || 0) + dt;
      }
      // coincé contre le muret à l'arrêt plus d'une seconde et demie : la voiture est replacée sur la piste
      // (comme la touche R), sinon on peut rester bloqué dans le fond d'une épingle
      st.stuckT = racing && !(import.meta.env.DEV && window.__driveNoWall) && Math.abs(off) > lim - 0.4 && speed < 2.5 ? (st.stuckT || 0) + dt : 0;
      if (st.stuckT > 1.5) { st.stuckT = 0; if (DR) DRV.hit(); if (CH) CHS.meter += 0.08; place(st.idx); flash('VOITURE REPLACÉE', 1); }
      if (st.curb && speed > 8) st.shake = Math.max(st.shake, 0.12);
      st.shake = Math.max(0, st.shake - dt * 3);
      st.along += st.vl * dt; st.inp = inp;
      if (DR && racing) DRV.step(dt, { vx: st.vx, vz: st.vz, head: st.head, tx: T[bi].x, tz: T[bi].z, prog: st.prog, gap: Math.max(0, gap) }).forEach(drift);
      if (CH && racing) { st.off = Math.max(-lim, Math.min(lim, off)); CHS.wet = storm?.k > 0.5 ? 1 : 0; CHS.step(dt, st).forEach(chase); }
      if (RC && racing && FLD) { st.off = Math.max(-lim, Math.min(lim, off)); FLD.wet = storm?.k > 0.5 ? 1 : 0; FLD.step(dt, raceT(), st, SAL.io.owner()).forEach((e) => { chW += e.v / 4; bang(e); }); ITM?.step(dt, raceT(), st, SAL.io.owner()).forEach((e) => { chW += 2; bang(e); st.stun = Math.max(st.stun || 0, 0.5); }); }
      if (EC && racing) { const v = DR ? DRV.live() : chW; rep.rec(dt, st, DR ? Math.max(0, v - (st.liveW || 0)) : v, CH ? actors : RC ? () => ({ cars: copyCars(FLD.cars.filter((c) => c !== FLD.me && !c.gone).map((c) => ({ ...c, id: c.u, head: c.head + twirl(c.tw) }))), blocks: ITM ? ITM.blocks.map((b) => ({ ...b, parked: b.parked.map((c) => ({ ...c, idx: b.idx })) })) : [], items: ITM && itemView() }) : null); st.liveW = v; chW = 0; }
    }
    // choc avec une autre voiture : bruit, secousse, étincelles
    function bang(e) {
      thump(e.v * 1.3); st.shake = Math.max(st.shake, Math.min(0.9, e.v / 10)); const gy = roadY(st.idx, e.x, e.z);
      for (let i = 0; i < Math.min(26, e.v * 3); i++) sparks.emit(e.x, gy + 0.6, e.z, st.vx * 0.5 + (Math.random() - 0.5) * 8, 1.5 + Math.random() * 4, st.vz * 0.5 + (Math.random() - 0.5) * 8, { floor: gy - 0.2, life: 0.35, size: 0.16, grow: -0.1, alpha: 1 });
    }
    // ── Course en direct : le salon (race/salon.js), le peloton (race/field.js), le podium (race/podium.js) ──
    let FLD = null, GO = null, riv = null, pod = null, rivTok = 0, ITM = null, itm3 = null, itHud = null;
    const SAL = { io: null, alone: true, busy: 0, html: '', called: 0 }, raceT = () => (GO ? (performance.now() - GO.t0) / 1000 : 0);
    const myLook = () => {
      const owned = api.owned?.() || [], setup = loadSetup(owned), it = setup.paint?.[setup.car] && owned.includes(setup.paint[setup.car]) ? SHOP.find((i) => i.id === setup.paint[setup.car]) : null, d = decoOf(setup, owned), T0 = api.team?.();
      return { n: api.pseudo?.() || 'Pilote', c: setup.car, p: it?.value || null, g: T0?.name || '', b: loadGhost()?.time || 0, d: { ...d, team: d.team ? teamColors(d.team) : null } };
    };
    if (RC && api.room) {
      SAL.io = createSalon({ name: PO ? 'drive-pomelos' : 'drive-course', room: api.room, look: myLook, on: {
        item: (e, u, host) => ITM?.receive(e, u, host),
        honk: (u) => { const c = FLD?.cars.find((q) => q.u === u); if (c && !muted && !paused) sound.honk(c.look.d?.klaxon, Math.max(0, 1 - Math.hypot(c.x - st.x, c.z - st.z) / 75) ** 1.4); },
        list: drawSalon, join: (n) => { beep(880, 0.12); SAL.news = n; }, busy: (n) => { if (n !== SAL.busy) { SAL.busy = n; busyChip(); } },
        make: (L) => ({ grid: makeGrid(L, SIZE, medalTimes(TRK.id), PO ? 1.06 : 0), storm: Math.random() < (PO ? 0.25 : 0.5) ? Math.round(12 + Math.random() * 28) : 0 }),
        go: (m) => { GO = m; begin(); }, row: (row, t) => FLD?.unpack(row, t),
        bye: (u) => { const c = FLD?.cars.find((x) => x.u === u); if (c && !c.fin && !c.gone) { c.gone = true; if (st.phase === 'race') flash(`${c.look.n.toUpperCase()} A QUITTÉ LA COURSE`, 1.6); } },
      } });
      $h('salon').addEventListener('pointerdown', (e) => e.stopPropagation());
      $h('salon').addEventListener('click', (e) => {
        const b = e.target.closest('[data-s]'); if (!b) return; b.blur();
        if (b.dataset.s === 'now') SAL.io.now();
        else { SAL.called = Date.now(); SAL.io.wait(); api.invite?.(TRK.name); }
      });
    }
    function drawSalon(L, left, host) {
      SAL.alone = host && L.length === 1; const box = $h('salon'), s = Math.ceil(left), free = SIZE - L.length;
      const html = `<h3>Départ dans <b>${s}</b> s</h3><ul>${L.map((p) => `<li><i style="background:${colorOf(p.look)}"></i><span>${esc(p.look.n)}</span></li>`).join('')}${Array.from({ length: free }, () => '<li class="bot"><i style="background:#3b4a43"></i><span>Pilote du jeu</span></li>').join('')}</ul><p>${L.length > 1 ? 'Tout le monde part en même temps. Les places vides sont prises par les pilotes du jeu.' : 'Tu peux partir contre les pilotes du jeu, ou appeler tes collègues.'}</p>${host ? `<div class="r"><button class="p" data-s="now">Partir maintenant</button>${api.invite && Date.now() - SAL.called > 6e5 ? '<button data-s="call">Appeler dans le chat</button>' : ''}</div>` : ''}`;
      if (html !== SAL.html) { const f = box.contains(document.activeElement) ? document.activeElement.dataset.s : null; SAL.html = html; box.firstChild.innerHTML = html; if (f) box.querySelector(`[data-s="${f}"]`)?.focus(); }
      if (s <= 3 && s !== SAL.bip && s > 0) { SAL.bip = s; beep(520, 0.08); }
    }
    function busyChip() { const e = extraEl?.querySelector('[data-busy]'); if (e) { e.textContent = SAL.busy ? `${SAL.busy} ${SAL.busy > 1 ? 'pilotes attendent' : 'pilote attend'} dans le salon` : ''; e.style.display = SAL.busy ? '' : 'none'; } }
    function openSalon() { SAL.html = ''; SAL.bip = 0; closeRace(); st.phase = 'salon'; touch.id = null; st.rid = (st.rid || 0) + 1; place(4); showRaceHud(false); showTouch(); $h('salon').classList.add('on'); SAL.io.join(); }
    function closeRace() { rivTok++; riv?.dispose(); riv = null; pod?.hide(); FLD = null; ITM = null; itm3?.hide(); itHud?.mail(false); itHud?.meet(false); if (car) car.root.visible = true; $h('salon').classList.remove('on'); $h('bd').style.visibility = 'hidden'; $h('asp').style.opacity = 0; }
    // la grille est connue : on pose tout le monde, les voitures se chargent pendant le survol
    function setGrid() {
      closeRace(); const me = SAL.io.uid;
      const list = GO.grid.map((g) => { const b = String(g.u).startsWith('bot') ? BOTS[+String(g.u).slice(3)] : null; return { u: String(g.u), slot: Math.max(0, Math.min(SIZE - 1, g.slot | 0)), time: Math.max(40, Math.min(160, +g.time || 70)), kind: g.u === me ? 'me' : b ? 'bot' : 'peer', look: cleanLook(b ? (PO ? { ...b, d: { ...b.d, ...b.x } } : b) : g.look) }; });
      FLD = createField(track, list); SAL.place = FLD.me.slot + 1; SAL.bdT = SAL.plT = 0; const tok = rivTok;
      createRivals({ scene, loader, base: BASE, sit, night: !!(amb.night || amb.headlights), list: list.filter((c) => c.kind !== 'me') }).then((r) => { if (disposed || tok !== rivTok) r.dispose(); else riv = r; }).catch((e) => console.error(e));
      const s = gridSlot(FLD.me.slot, FLD.ds), i = ((Math.round(s.s) % N) + N) % N; place(i); st.x += NR[i].x * s.off; st.z += NR[i].z * s.off; st.prog = Math.round(s.s); st.off = s.off;
      if (PO) { ITM = createItems(track, FLD, { emit: (e) => SAL.io.item(e), on: itemEvent }); FLD.aim = ITM.aim; (itm3 ||= createItems3d({ scene, sit, night: !!(amb.night || amb.headlights), calm })).show(); Object.assign(st, { out: 0, slick: 0, twirl: 0, tw: null }); if (import.meta.env.DEV) window.__items = ITM; }
      if (import.meta.env.DEV) window.__field = FLD;
    }
    const ord = (n) => (n === 1 ? '1RE' : `${n}E`);
    function drawRace(dt) {
      if (!FLD) return; const on = st.phase === 'race', L = FLD.order(), k = L.indexOf(FLD.me), p = k + 1, me = FLD.me;
      $h('bd').style.visibility = on || st.phase === 'count' ? '' : 'hidden'; $h('asp').style.opacity = on && FLD.draft > 0.35 ? 1 : 0;
      H$.time.textContent = `${p}${p === 1 ? 're' : 'e'} / ${L.length}`; H$.lap.textContent = `${Math.max(0, Math.min(100, Math.round((st.prog / FLD.END) * 100)))} % DU TOUR`;
      const secs = (c) => Math.abs((c.s - me.s) * FLD.ds) / Math.max(12, me.v), f1 = (x) => x.toFixed(1).replace('.', ','), front = L[k - 1], back = L[k + 1];
      H$.rec.textContent = front ? `${front.look.n.toUpperCase()} À ${front.fin ? 'L’ARRIVÉE' : `${f1(secs(front))} S`}` : back ? `EN TÊTE · ${f1(secs(back))} S D’AVANCE` : 'EN TÊTE';
      if ((SAL.bdT -= dt) <= 0) { SAL.bdT = 0.25; $h('bd').innerHTML = L.map((c, i) => `<li class="${c === me ? 'me' : ''}"><b>${i + 1}</b><i style="background:${colorOf(c.look)}"></i><span>${esc(c.look.n)}</span><em>${c === me ? '' : c.fin ? 'fini' : `${c.s > me.s ? '−' : '+'}${f1(secs(c))}`}</em></li>`).join(''); }
      if (on && raceT() > 3 && (SAL.plT -= dt) <= 0) { SAL.plT = 0.4; if (p < SAL.place) { flash(`DÉPASSEMENT · ${ord(p)}`, 1.1, 'good'); beep(990, 0.09); chW += 3; } else if (p > SAL.place && front) flash(`${front.look.n.toUpperCase()} TE PASSE`, 1.1, 'bad'); SAL.place = p; }
    }
    function finishRace() {
      const me = FLD.me; me.fin = st.t; const L = FLD.order(), pl = L.indexOf(me) + 1, M = Object.fromEntries(medalTimes(TRK.id)), beaten = L.slice(pl).filter((c) => c.kind === 'peer' && !c.gone).length;
      if (PO) { const q = itemPoints({ place: pl, beaten, touched: ITM.touched }); lastRace = { score: q.total, place: pl, n: L.length }; itHud?.mail(false); itHud?.meet(false); return endParty(q.total, pl === 1 ? 'VICTOIRE !' : `${pl}e PLACE`, `${ITM.touched} adversaire${ITM.touched > 1 ? 's' : ''} touché${ITM.touched > 1 ? 's' : ''}${ITM.parried ? ` · ${ITM.parried} attaque${ITM.parried > 1 ? 's' : ''} parée${ITM.parried > 1 ? 's' : ''}` : ''}`, `place ${nfr(q.place)}${q.hits ? ` · objets ${nfr(q.hits)}` : ''}${q.duel ? ` · ${beaten} collègue${beaten > 1 ? 's' : ''} derrière toi ${nfr(q.duel)}` : ''}`, 'drivepomelo', false); }
      const r = racePoints({ place: pl, beaten, time: st.t, gold: M.or, bronze: M.bronze }); lastRace = { score: r.total, place: pl, n: L.length };
      endParty(r.total, pl === 1 ? 'VICTOIRE !' : `${pl}e PLACE`, `${fmt(st.t)} au tour`, `place ${nfr(r.place)} · chrono ${nfr(r.clock)}${r.duel ? ` · ${beaten} collègue${beaten > 1 ? 's' : ''} derrière toi ${nfr(r.duel)}` : ''}`, 'drivecourse', false);
    }
    // podium : le classement du moment ; ceux qui roulent encore sont classés à la distance
    function showPodium() {
      bits.stop();
      const L = FLD.order().slice(0, 3); pod ||= createPodium({ scene, track, roadY, sun, calm }); repActors = null; rep.stop(); hud.classList.add('tv'); hud.querySelector('.dh-tv b').textContent = 'PODIUM'; H$.fin.className = 'dh-fin';
      pod.show(L.map((c) => ({ root: c === FLD.me ? car.root : riv?.get(c.u) || new THREE.Object3D(), n: c.look.n, g: c.look.g })), 26); riv?.tags(false);
      if (L[0]?.look.d?.victoire) { const q = P[26]; bits.win(L[0].look.d.victoire, q.x, roadY(26, q.x, q.z), q.z, Math.atan2(T[26].x, T[26].z), 6); } // l'effet du vainqueur, pour tout le monde
      car.root.visible = L.includes(FLD.me); car.body.rotation.set(0, 0, 0); st.phase = 'podium'; showTouch(); st.podT = 6.5; if (L.includes(FLD.me)) [660, 880, 1100, 1320].forEach((f, k) => setTimeout(() => beep(f, 0.18), k * 130));
    }
    // traînées et traces des autres : leur voiture glisse quand son cap et sa trajectoire ne vont pas ensemble
    const trPrev = new Map();
    function rivalTrails(dt) {
      for (const c of FLD.cars) {
        if (c === FLD.me || c.gone) continue; const q = trPrev.get(c.u), vx = q ? (c.x - q.x) / dt : 0, vz = q ? (c.z - q.z) / dt : 0, v = Math.hypot(vx, vz); trPrev.set(c.u, { x: c.x, z: c.z, acc: q?.acc || {} });
        if (!q || v < 8 || v > 90 || Math.hypot(c.x - st.x, c.z - st.z) > 90) { markPair(c.u, 'gomme', 0, c, 1.3, 0.75); continue; } const d = Math.atan2(vx, vz) - c.head, sl = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))), b = 1.4;
        markPair(c.u, c.look?.d?.traces || 'gomme', sl < 1.2 ? inkOf(sl) : 0, c, 1.3, 0.75);
        if (sl > 0.13 && c.look?.d?.trainee) bits.trail(c.look.d.trainee, dt, Math.min(1, sl * 3), { x: c.x - Math.sin(c.head) * b, y: roadY(c.idx, c.x, c.z), z: c.z - Math.cos(c.head) * b, vx, vz }, q.acc);
      }
    }
    // hors course (bandeau, ralenti, podium) : le peloton continue, et les autres savent que je suis arrivé
    function raceTick(dt) {
      if (!RC || !FLD || !GO) return; const t = raceT(), io = SAL.io;
      if (st.phase !== 'race' && t > 0) for (let q = 0; q < 3; q++) { FLD.step(dt / 3, t, null, io.owner()); ITM?.step(dt / 3, t, null, io.owner()); }
      for (const c of FLD.cars) if (c.kind === 'peer' && !c.gone && !c.fin && t > 0 && io.lost(c.u)) c.gone = true;
      if (t > -1) io.send(dt, t, () => FLD.cars.filter((c) => c === FLD.me || (c.kind === 'bot' && io.owner())).map(FLD.pack));
      if (st.phase === 'podium') { pod.update(dt, camera); if ((st.podT -= dt) <= 0) endOver?.(); }
    }
    // ── La Course aux Pomelos : objets (race/items.js décide, items3d.js et items-hud.js montrent) ──
    const useItem = () => { if (PO && st.phase === 'race' && ITM && !(st.out > 0) && ITM.use()) beep(740, 0.07); };
    if (PO) itHud = createItemHud(hud, { touch, onUse: () => useItem() });
    const itemView = () => ({ up: ITM.crates.map((c) => c.back <= ITM.t), things: [...ITM.things.values()].map((q) => ({ k: q.k, x: +q.x.toFixed(2), z: +q.z.toFixed(2), idx: q.idx, head: Math.atan2(T[q.idx].x, T[q.idx].z) })), fx: FLD.cars.map((c) => [c.u, (ITM.shield.get(c.u) || 0) > ITM.t ? 1 : 0, (c.meet || 0) > ITM.t ? 'reunion' : (c.mail || 0) > ITM.t && c !== FLD.me ? 'mail' : '']) });
    // ce que les objets font à ma voiture : gaz coupés et vitesse perdue pendant une glissade, adhérence réduite sur le jus, réunion au ralenti. Le volant reste à moi.
    function itemPhysics(dt, racing) {
      const me = FLD?.me; st.out = Math.max(0, (st.out || 0) - dt); st.twirl = twirl(me?.tw, pov.on);
      if (racing && me && ITM) for (const q of ITM.things.values()) if (q.k === 'jus' && Math.hypot(q.x - st.x, q.z - st.z) < 2.7) st.slick = 0.9;
      const was = st.slick > 0; st.slick = Math.max(0, (st.slick || 0) - dt); if (was !== !!st.slickOn || (was && !st.slick)) { st.slickOn = st.slick > 0; setSheet(); }
      if (racing && me && (me.meet || 0) > raceT() && Math.hypot(st.vx, st.vz) > 15) { const k = Math.exp(-0.75 * dt); st.vx *= k; st.vz *= k; }
    }
    const lose = (k) => { st.vx *= k; st.vz *= k; st.yaw *= 0.3; st.dq = 0; };
    const nameOf = (u) => FLD.cars.find((c) => c.u === u)?.look.n.toUpperCase() || '';
    function itemEvent(e) {
      const me = FLD?.me, c = FLD?.cars.find((x) => x.u === e.u); if (!me || !c) return; const mine = c === me, far = Math.hypot(c.x - st.x, c.z - st.z) > 90, y = roadY(c.idx, c.x, c.z);
      if (e.e === 'take') { if (!far) itm3?.burst(c.x, y, c.z, ['#FFC24A', '#FF9E57', '#FFD35E'], 7, 0.2); if (mine) { beep(880, 0.07); setTimeout(() => beep(1180, 0.1), 80); } }
      else if (e.e === 'put') { if (!far) { if (e.k === 'pepin') beep(mine ? 1500 : 1300, 0.05); else if (!mine) beep(300, 0.06); } }
      else if (e.e === 'badge') { if (mine) { flash('BADGE ACTIF · PROCHAINE ATTAQUE BLOQUÉE', 1.5, 'good'); beep(660, 0.1); } }
      else if (e.e === 'mail') { if (mine) flash('MAIL ENVOYÉ À TOUS', 1.2, 'good'); }
      else if (e.e === 'reunion') { if (mine) flash('TOUT LE MONDE EN RÉUNION', 1.5, 'good'); if (!muted) sound.chime(); }
      else if (e.e === 'block') { if (!muted) sound.horn(0.7); const g = ITM?.blocks[0]?.gap ?? e.gap; if (mine) flash(`LA BRIGADE ATTEND ${nameOf(e.to[0])}`, 1.8, 'good'); else if (e.s > me.s) flash(`${e.to[0] === me.u ? 'CONTRÔLE SURPRISE' : 'BARRAGE'} · PASSE ${g < -1 ? 'À GAUCHE' : g > 1 ? 'À DROITE' : 'AU MILIEU'}`, 2.6, 'warn'); }
      else if (e.e === 'hit') {
        if (e.sh) { if (!far) itm3?.burst(c.x, y, c.z, ['#F4EFE6', '#1f9d6c'], 8, 0.12); if (mine) { flash('ATTAQUE PARÉE', 1.2, 'good'); beep(1320, 0.14); } else if (e.by === me.u) flash(`${nameOf(e.u)} A MONTRÉ SON BADGE`, 1.3, 'warn'); return; }
        if (!far && e.k !== 'mail' && e.k !== 'reunion') itm3?.burst(c.x, y, c.z, e.k === 'pepin' ? ['#FFF3D2', '#FF7C86'] : ['#FF7A5C', '#FFA93A'], 9, 0.13);
        if (!mine) { if (e.by === me.u) { flash(`${nameOf(e.u)} TOUCHÉ · +150`, 1.1, 'good'); beep(1040, 0.09); chW += e.k === 'peau' ? 6 : 3; } return; }
        flash(ITEMS[e.k].hit, 1.5, 'bad'); chW += e.k === 'peau' ? 9 : 4;
        if (e.k === 'peau') { lose(0.5); st.out = 0.95; st.stun = Math.max(st.stun || 0, 0.95); thump(7); } else if (e.k === 'pepin') { lose(0.62); st.out = 0.55; st.stun = Math.max(st.stun || 0, 0.7); st.yaw += (Math.random() < 0.5 ? -1 : 1) * 0.9; thump(9); } else if (e.k === 'jus') thump(3); else if (e.k === 'mail') beep(980, 0.08);
      }
    }
    function drawItems(dt) {
      const on = st.phase === 'race' && !!ITM, t = raceT(), rp = repActors?.items; itHud.draw(dt, on || (st.phase === 'count' && !!ITM), ITM?.ready(FLD?.me.u)); itHud.mail(on && (FLD.me.mail || 0) > t); itHud.meet(on && (FLD.me.meet || 0) > t);
      if (!ITM || !itm3) return; const v = rp || itemView(), C = repActors?.cars || FLD.cars, fx = v.fx.map(([u, sh, tag]) => { if (!sh && !tag) return null; const me = u === FLD.me.u, c = me ? { x: st.x, z: st.z, idx: st.idx, head: st.head } : C.find((q) => (q.u || q.id) === u); return c && !c.gone && !(me && pov.on) ? { x: c.x, z: c.z, idx: c.idx, head: c.head, sh, tag: me ? '' : tag } : null; }).filter(Boolean);
      itm3.root.visible = st.phase !== 'podium'; itm3.update(paused ? 0 : dt, { ...v, crates: ITM.crates }, fx);
    }
    // ── Mode Poursuite : la Brigade des Contrôleurs (chase/brain.js décide, chase/brigade.js montre) ──
    let CHS = CH ? createChase(track) : null, chW = 0, hpT = 0, hpN = 0, stormAt = Infinity, repActors = null;
    const rep = EC ? createReplay(track, calm) : null;
    const copyCars = (L) => L.map((c) => ({ id: c.id, x: +c.x.toFixed(2), z: +c.z.toFixed(2), head: +c.head.toFixed(3), idx: c.idx }));
    const actors = () => ({ cars: copyCars(CHS.cars), blocks: CHS.blocks.map((b) => ({ id: b.id, idx: b.idx, s: b.s, gap: b.gap, w: b.w, side: b.side, jump: b.jump, parked: copyCars(b.parked) })) });
    const SAY = {
      level: ['Titre de transport, s’il vous plaît !', 'Vous n’avez pas validé. On vous a vu.', 'Merci de vous ranger sur le bas-côté.', 'Votre pass est expiré depuis novembre !', 'Tous les agents en renfort. Je répète : tous les agents !'],
      hit: ['Attention à la peinture !', 'Ça, c’est retenu sur ma prime !', 'Doucement, c’est une voiture de service !'],
      pass: ['Revenez ! On veut juste discuter !', 'Il est passé ! Il est passé !', 'Ça fera deux amendes !'],
      crash: ['Mon barrage !', 'Je venais de poser les cônes !'], lost: ['On l’a perdu… Qui a la carte ?', 'Terminus pour nous.'],
      caught: ['Ne bougez plus. Titre de transport, s’il vous plaît.'], free: ['Fin de service. On rentre au dépôt.'],
    };
    // le haut-parleur : un carillon, une phrase affichée, et la voix du navigateur s'il en a une en français
    function say(kind, k = null, force = false) {
      if (!force && hpT > 0) return; const L = SAY[kind], txt = L[k ?? hpN++ % L.length]; hpT = 3.6;
      const el = $h('hp'); el.textContent = `« ${txt} »`; el.classList.add('show');
      if (muted) return; sound.chime();
      try { const v = speechSynthesis.getVoices().find((x) => /^fr/i.test(x.lang)); if (v) { const m = new SpeechSynthesisUtterance(txt); m.voice = v; m.lang = v.lang; m.rate = 1.12; m.pitch = 0.8; m.volume = Math.min(1, gainOf(vols.master) * gainOf(vols.fx)); speechSynthesis.cancel(); setTimeout(() => { if (!muted && !disposed) speechSynthesis.speak(m); }, 550); } } catch {}
    }
    function chase(e) {
      if (e.type === 'level') { say('level', e.level - 1, true); flash(`NIVEAU ${e.level}`, 1.4, 'warn'); chW += 1; }
      else if (e.type === 'join') { if (CHS.cars.length === 1) say('level', 0, true); if (!muted) sound.horn(0.6); }
      else if (e.type === 'block') { flash(`BARRAGE · PASSE ${['À GAUCHE', 'AU MILIEU', 'À DROITE'][e.side + 1]}`, 2.6, 'warn'); beep(700, 0.12); }
      else if (e.type === 'pass') { flash(e.clean ? 'BARRAGE PASSÉ · +500' : 'BARRAGE FORCÉ · +100', 1.4, 'good'); if (Math.random() < 0.6) say('pass'); chW += e.clean ? 6 : 3; }
      else if (e.type === 'lost') { flash('CONTRÔLEUR SEMÉ · +400', 1.4, 'good'); say('lost'); chW += 3; }
      else if (e.type === 'hit' || e.type === 'crash') {
        bang(e);
        if (e.v > 4) { if (Math.random() < 0.5) say(e.type); chW += e.v / 3; if (e.v > 8) st.stun = Math.max(st.stun || 0, 0.5); }
      } else if (e.type === 'caught' || e.type === 'free') finishChase(e.type === 'free');
    }
    function drawChase(dt) {
      const b = $h('ch'), m = CHS.meter, on = st.phase === 'race'; b.style.visibility = on ? '' : 'hidden';
      [...b.children[0].children].forEach((i, k) => i.classList.toggle('on', k < CHS.level)); b.children[1].firstChild.style.transform = `scaleX(${m.toFixed(3)})`;
      b.classList.toggle('hot', m > 0.65); b.children[2].textContent = m > 0.65 ? 'DÉGAGE-TOI !' : CHS.closest < 60 ? `CONTRÔLE · ${Math.round(CHS.closest)} M` : 'CONTRÔLE';
      let rear = null; for (const c of CHS.cars) { const dx = c.x - st.x, dz = c.z - st.z, d = Math.hypot(dx, dz), f = dx * Math.sin(st.head) + dz * Math.cos(st.head); if (f < 2 && d < 22 && (!rear || d < rear.d)) rear = { d, s: dx * Math.cos(st.head) - dz * Math.sin(st.head) }; }
      const rg = $h('rear'); rg.style.opacity = on && rear ? Math.min(0.95, (24 - rear.d) / 16) : 0; if (rear) rg.style.left = `${50 - Math.max(-34, Math.min(34, rear.s * 9))}%`; // vu de dos, la gauche de la voiture est à gauche de l'image
      const left = Math.max(0, SERVICE - CHS.t); H$.time.textContent = nfr(CHS.live()); H$.lap.textContent = `FIN DANS ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`; H$.rec.textContent = `${CHS.passed} BARRAGE${CHS.passed > 1 ? 'S' : ''} · ${CHS.lost} SEMÉ${CHS.lost > 1 ? 'S' : ''}`;
      if (hpT > 0 && (hpT -= dt) <= 0) $h('hp').classList.remove('show');
    }
    function finishChase(free) {
      const score = CHS.live(), t = CHS.t, clock = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; lastChase = { score, clock, free, passed: CHS.passed, lost: CHS.lost };
      if (!muted) sound.horn(1); say(free ? 'free' : 'caught', 0, true);
      endParty(score, free ? 'LIBRE !' : 'CONTRÔLÉ !', free ? 'La Brigade a fini son service · +3 000' : `Pris après ${clock}`, `${CHS.passed} barrage${CHS.passed > 1 ? 's' : ''} · ${CHS.lost} contrôleur${CHS.lost > 1 ? 's' : ''} semé${CHS.lost > 1 ? 's' : ''} · ${(CHS.dist / 1000).toFixed(1).replace('.', ',')} km`, 'drivechase', !free);
    }
    // Fin d'une partie de la guerre des écuries : bandeau, ralenti télé, puis l'écran de score
    function endParty(score, title, line, small, mode, last) {
      if (!(mode === 'drivechase' && last)) celebrate();
      st.phase = 'done'; st.doneT = 0;
      H$.fin.innerHTML = `<div><b>${title}</b><div class="t">${nfr(score)} points</div><div class="s rec">${ecuriePts(mode, score)} / 100 POINTS D’ÉCURIE</div><div class="m on"><small>${line ? `${line}<br>` : ''}${small}</small></div></div>`; H$.fin.className = 'dh-fin show';
      flash('', 0.01); H$.center.className = 'dh-center'; H$.center.textContent = ''; $h('dr')?.classList.remove('on');
      beep(880, 0.16); setTimeout(() => beep(1320, 0.4), 160); api.score(score);
      const rid = st.rid, over = () => { if (disposed || st.rid !== rid) return; H$.fin.className = 'dh-fin'; hud.classList.remove('tv'); rep.stop(); repActors = null; $h('hp')?.classList.remove('show'); if (RC && st.phase !== 'podium' && FLD && riv) return showPodium(); if (RC) { SAL.io.leave(); closeRace(); GO = null; } st.phase = 'done'; st.doneT = 9; api.over(score); };
      endOver = over; setTimeout(() => { if (disposed || st.rid !== rid) return; if (!rep.play(last)) return over(); H$.fin.className = 'dh-fin'; hud.classList.add('tv'); hud.querySelector('.dh-tv b').textContent = 'RALENTI'; st.phase = 'replay'; showTouch(); }, 2600);
    }
    let endOver = null;
    function skipReplay() { if (st.phase === 'replay' || st.phase === 'podium') endOver?.(); }
    // ── Orage : une partie sur deux, à un moment imprévu ──
    function stormTick(dt) {
      if (!storm) return;
      if (st.phase === 'race' && st.t > stormAt) { stormAt = Infinity; storm.start(); flash(storm.snow ? 'TEMPÊTE DE NEIGE' : 'L’ORAGE ÉCLATE · ÇA GLISSE', 2.4, 'warn'); }
      const th = storm.update(dt, camera.position, Math.atan2(look.x - camera.position.x, look.z - camera.position.z)); if (th && !muted) sound.thunder(th);
      const w = storm.k > 0.8 ? 2 : storm.k > 0.4 ? 1 : 0; if (w !== wetStep) { wetStep = w; setSheet(); if (DR) DRV.wet = w ? 1.15 : 1; }
      if (!muted) sound.rain(st.phase === 'race' || st.phase === 'done' || st.phase === 'replay' ? storm.k * (storm.snow ? 0.4 : 1) : 0); else sound.rain(0);
    }
    // ── Mode Drift : ce que raconte la série en cours (drift/score.js) ──
    let DRV = createDrift(), drShown = -1;
    const nfr = (n) => Math.round(n).toLocaleString('fr-FR');
    const drMult = (m) => { const i = $h('dr').children[1]; i.textContent = `×${m}`; i.classList.remove('pop'); void i.offsetWidth; i.classList.add('pop'); };
    function drift(e) {
      if (!e) return;
      if (e.type === 'mult') { drMult(e.mult); beep(500 + e.mult * 130, 0.09); }
      else if (e.type === 'flip') flash('ENCHAÎNÉ · +1 AU MULTIPLICATEUR', 1.1, 'good');
      else if (e.type === 'near') flash('MUR FRÔLÉ · +180', 0.9, 'good');
      else if (e.type === 'break') { flash(`SÉRIE CASSÉE · −${nfr(e.lost)}`, 1.5, 'bad'); drMult(1); }
      else if (e.type === 'bank') { if (e.gain >= 300) flash(`+${nfr(e.gain)}${e.mult > 1 ? ` · SÉRIE ×${e.mult}` : ''}`, 1.5, 'good'); drMult(1); }
    }
    function drawDrift() {
      const b = $h('dr'), c = Math.round(DRV.chain), on = st.phase === 'race' && c > 0;
      b.classList.toggle('on', on); b.classList.toggle('near', DRV.near);
      if (c !== drShown) { drShown = c; b.children[0].textContent = nfr(c); }
      b.children[2].textContent = DRV.on ? `${Math.round(Math.abs(DRV.angle) * 57.3)}° · ${Math.round(Math.hypot(st.vx, st.vz) * 3.6)} KM/H` : 'ENCHAÎNE VITE';
      b.children[3].style.transform = `scaleX(${Math.max(0, 1 - DRV.idle / 1.1).toFixed(2)})`;
      const left = Math.max(0, TIME_BASE / 100 - st.t);
      H$.time.textContent = nfr(DRV.total); H$.lap.textContent = `TEMPS ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
      H$.rec.textContent = `${Math.max(0, Math.min(100, Math.round((st.prog / N) * 100)))} % DU TOUR`;
    }
    function finishDrift(late) {
      DRV.bank(); const score = DRV.total; lastDrift = { score, best: DRV.best, angle: Math.round(DRV.topAngle * 57.3), flips: DRV.flips };
      endParty(score, late ? 'TEMPS ÉCOULÉ' : 'ARRIVÉE', '', `Meilleure série ${nfr(DRV.best)} · ${lastDrift.angle}° au plus · ${DRV.flips} enchaînement${DRV.flips > 1 ? 's' : ''}`, 'drivedrift', false);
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
      if (RC && GO && (st.phase === 'intro' || st.phase === 'count')) { st.introT = -raceT() - 3; st.count = Math.min(3.5, -raceT() + dt); } // le même départ pour tous, à l'heure du salon
      if (st.phase === 'intro') { st.introT -= dt; if (st.introT <= 0) { st.phase = 'count'; showTouch(); st.count = 3.5; H$.title.className = 'dh-title'; updateCamera(0, true); } return; }
      if (st.phase === 'count') {
        st.count -= dt;
        const n = Math.ceil(st.count);
        if (n !== st.lastN && n >= 1 && n <= 3) { st.lastN = n; beep(620, 0.14); pop(String(n)); }
        if (st.count <= 0) { st.phase = 'race'; st.t = 0; st.lastN = 0; beep(1240, 0.38); pop('GO !', true); if (touch.on) flash('JOYSTICK POUR TOURNER · BAS POUR FREINER · ÇA ACCÉLÈRE TOUT SEUL', 3); else if (DR) flash('TOURNE + ESPACE POUR PARTIR EN GLISSE', 3); else if (CH) flash('FUIS ! ILS ARRIVENT DERRIÈRE', 2.4, 'warn'); else if (PO) flash('FONCE DANS LES CAGETTES', 3); else if (RC) flash('COLLE-TOI DERRIÈRE POUR L’ASPIRATION', 3); }
        return;
      }
      if (st.phase !== 'race') return;
      st.t = RC ? raceT() : st.t + dt;
      st.frameT += dt;
      if (EC) st.frameT = 0;
      while (st.frameT >= GDT) { st.frameT -= GDT; st.frames.push([+st.x.toFixed(2), +st.z.toFixed(2), +st.head.toFixed(3), st.prog]); }
      const f = st.idx / N;
      // secteurs : temps intermédiaire et écart avec le fantôme
      SECTORS.forEach((c, k) => {
        if (st.cps.has(c) || f < c || f > c + 0.1) return;
        st.cps.add(c); if (EC) return; st.sec.push(st.t);
        const g = st.ghost?.sec?.[k] ?? (st.ghost?.top ? ghostTimeAt(st.prog) : null);
        sectorFlash(k + 1, st.t, g != null ? st.t - g : null);
      });
      if (RC && FLD && st.prog >= FLD.END) return finishRace();
      if (!RC && st.prevF > 0.9 && f < 0.1 && st.cps.size === SECTORS.length) { if (CH) st.cps.clear(); else return DR ? finishDrift() : finish(); }
      // mauvais sens : la voiture remonte la piste depuis près d'une seconde
      const T0 = T[st.idx], back = st.vx * T0.x + st.vz * T0.z < -4;
      st.wrongT = back ? (st.wrongT || 0) + dt : 0;
      if (st.wrongT > 0.8 && msgT <= 0) flash('MAUVAIS SENS', 1, 'warn');
      st.prevF = f;
      if (DR && st.t > TIME_BASE / 100) return finishDrift(true);
      if (!CH && st.t > TIME_BASE / 100) { st.phase = 'done'; st.doneT = 0; lastResult = null; if (RC) { SAL.io.leave(); closeRace(); GO = null; } flash('TEMPS ÉCOULÉ', 3, 'warn'); const rid = st.rid; setTimeout(() => { if (st.rid === rid) api.over(0); }, 1500); }
    }
    function finish() {
      st.phase = 'done'; st.doneT = 0; celebrate();
      const time = st.t, prev = readGhost(), vs = st.ghost?.top ? st.ghost : null; // record perso (sur cet appareil) ; vs : fantôme du n°1
      const best = !prev || time < prev.time;
      if (best) { try { localStorage.setItem(GHOST_KEY, JSON.stringify({ time, car: car?.id, sec: st.sec, f: st.frames, dt: GDT, sig: SIG })); } catch {} }
      lastResult = { time, best: best && !!prev, first: !prev, delta: prev ? time - prev.time : null, sec: st.sec.slice(), ghostSec: prev?.sec || null, ghostTime: prev?.time ?? null, medal: medalOf(TRK.id, time) };
      // arrivée : ralenti, caméra qui tourne autour de la voiture, bandeau avec le temps
      const sub = !prev ? ['', 'PREMIER CHRONO · TON FANTÔME T’ATTEND'] : best ? ['rec', `NOUVEAU RECORD · ${fmtD(time - prev.time)}`] : ['bad', `RECORD ${fmt(prev.time)} · ${fmtD(time - prev.time)}`];
      if (vs && !vs.me) sub[1] += ` · ${esc(vs.name.toUpperCase())} ${fmtD(time - vs.time)}`;
      // médaille du tour, et ce qu'il manque pour la suivante
      const md = lastResult.medal, next = medalTimes(TRK.id).filter(([, t]) => time > t).pop();
      const mdHtml = `<div class="m on">${md ? `<i class="medal ${md}"></i>${MEDAL_NAMES[md]}` : ''}${next ? `<small>${MEDAL_NAMES[next[0]].replace('Médaille ', '').replace('de ', '').replace('d’', '')} à ${fmtD(next[1] - time)} s</small>` : ''}</div>`;
      H$.fin.innerHTML = `<div><b>ARRIVÉE</b><div class="t">${fmt(time)}</div><div class="s ${sub[0]}">${sub[1]}</div>${mdHtml}</div>`; H$.fin.className = 'dh-fin show';
      flash('', 0.01); H$.delta.style.display = 'none'; H$.center.className = 'dh-center'; H$.center.textContent = '';
      H$.s2.className = !prev ? 'on' : time < prev.time ? 'good' : 'bad';
      beep(880, 0.16); setTimeout(() => beep(1320, 0.4), 160);
      const score = Math.max(0, TIME_BASE - Math.round(time * 100));
      lastRun = { score, frames: st.frames.slice(), car: car?.id || CARS[0].id, track: TRK.id, best }; // envoyé au serveur si c'est le meilleur tour de la semaine
      api.score(score);
      const rid = st.rid; setTimeout(() => { if (!disposed && st.rid === rid) { H$.fin.className = 'dh-fin'; api.over(score); } }, decoCur.victoire ? 3600 : 2700);
    }
    // ── Fantôme : mon record (sur cet appareil), le n°1, le joueur juste devant moi, ou n'importe quel joueur ──
    // (classement de la semaine en course libre, du jour au défi, du circuit à l'entraînement)
    const GGAME = D ? 'drivedefi' : api.libre ? 'libre' : 'drive', TOPW = D ? 'N°1 du jour' : 'N°1';
    const GMODE = D ? 'pomel-drive-defi-ghost-mode' : 'pomel-drive-ghost-mode';
    let gMode = (() => { try { const m = localStorage.getItem(GMODE); return ['me', 'top', 'next'].includes(m) || /^p:/.test(m) ? m : 'me'; } catch { return 'me'; } })();
    let gList = null, extraEl = null, lastRun = null, ghostTok = 0;
    const ghostModels = new Map(), ghostRuns = new Map(); // tracés déjà reçus : « joueur:score »
    const runKey = (g) => `${g.id}:${g.score}`;
    // le joueur visé par un mode ; rien s'il n'a pas de tracé
    function target(m = gMode) {
      const L = gList || [], my = L.findIndex((g) => g.id === api.meId?.());
      if (m === 'top') return L[0]?.has ? L[0] : null;
      if (m === 'next') { for (let i = (my < 0 ? L.length : my) - 1; i >= 0; i--) if (L[i].has) return L[i]; return null; }
      return m.startsWith('p:') ? L.find((g) => g.id === m.slice(2) && g.has) || null : null;
    }
    async function loadTop() {
      if (EC) return loadTeam();
      if (!api.call) return;
      try { gList = await api.call('drive_ghost_list', { track: TRK.id, game: GGAME }) || []; } catch { gList = null; }
      if (!disposed) { renderExtra(); fetchGhost(); }
    }
    // le tracé n'est demandé que pour le fantôme choisi ; s'il arrive avant le départ, il prend sa place
    async function fetchGhost() {
      const g = target();
      if (!g || ghostRuns.has(runKey(g))) return;
      const run = await api.call('drive_ghost_of', { user: g.id, track: TRK.id, game: GGAME }).catch(() => null);
      if (!run?.f?.length || disposed) return;
      ghostRuns.set(`${g.id}:${run.score}`, run);
      if (['intro', 'count'].includes(st.phase) && target() === g) { st.ghost = pickGhost(); recText(); buildGhostMesh(); }
    }
    function pickGhost() {
      const g = target(), run = g && ghostRuns.get(runKey(g));
      if (run && Math.hypot(run.f[0][0] - P[4].x, run.f[0][1] - P[4].z) < 8) return { time: (TIME_BASE - run.score) / 100, car: run.car, f: run.f, sec: null, top: true, name: g.pseudo, me: g.id === api.meId?.() };
      return readGhost();
    }
    const recText = () => { H$.rec.textContent = st.ghost?.top ? `FANTÔME ${st.ghost.me ? 'TOI' : st.ghost.name.toUpperCase()} ${fmt(st.ghost.time)}` : st.ghost ? `RECORD ${fmt(st.ghost.time)}` : 'PREMIER ESSAI'; };
    // fantôme translucide, avec la voiture du tour enregistré
    async function buildGhostMesh() {
      const tok = ++ghostTok;
      if (ghostMesh) { scene.remove(ghostMesh); ghostMesh = null; }
      if (!st.ghost || !car || garage) return;
      let src = car;
      const id = st.ghost.car, cfg = id && id !== car.id ? CARS.find((c) => c.id === id) : null;
      if (cfg) {
        if (!ghostModels.has(id)) ghostModels.set(id, loadCar(loader, cfg, BASE + cfg.file).catch(() => null));
        src = (await ghostModels.get(id)) || car;
      }
      if (disposed || tok !== ghostTok || !st.ghost) return;
      ghostMesh = ghostOf(src); ghostMesh.visible = false; scene.add(ghostMesh);
    }
    function setGhostMode(m) {
      if (m !== 'me' && !target(m)) return;
      gMode = m; try { localStorage.setItem(GMODE, m); } catch {}
      renderExtra(); fetchGhost();
    }
    // manette : flèches gauche / droite pour passer d'un fantôme à l'autre
    function cycleGhost() { const M = ['me', 'top', 'next'].filter((m) => m === 'me' || target(m)); setGhostMode(M[(M.indexOf(gMode) + 1) % M.length]); }
    // mode Drift, écran de départ : où en est mon écurie cette semaine
    async function loadTeam() {
      const b = await api.call?.('ecurie_board').catch(() => null); if (disposed || !extraEl || !b) return;
      const g = b.list.find((x) => x.id === b.group_id);
      extraEl.innerHTML = `<a class="pill" href="#/pomel-drive-ecuries">${g ? `${esc(g.name)} · ${nfr(g.pts)} pts${g.rank ? ` · ${g.rank}${g.rank === 1 ? 're' : 'e'}` : ''}` : 'Rejoins une écurie pour lui rapporter des points'}</a>${RC ? '<span class="tag zest" data-busy style="display:none"></span>' : ''}`; busyChip();
    }
    function renderExtra() {
      if (!extraEl || EC) return;
      const mine = readGhost(), L = gList || [], me = api.meId?.(), top = target('top'), next = target('next'), on = target() ? gMode : 'me';
      const lbl = (g) => `${g.id === me ? 'toi' : esc(g.pseudo)} · ${fmt((TIME_BASE - g.score) / 100)}`;
      const topLbl = !L.length ? `${TOPW} : personne encore` : !top ? `${TOPW} ${esc(L[0].pseudo)} : pas encore de fantôme` : `${TOPW} · ${lbl(top)}`;
      const others = L.filter((g) => g.has && g.id !== me);
      extraEl.innerHTML = `<span class="mono xsmall faint">FANTÔME</span><div class="pills"><button class="pill ${on === 'me' ? 'on' : ''}" data-g="me">Mon record${mine ? ` · ${fmt(mine.time)}` : ''}</button><button class="pill ${on === 'top' ? 'on' : ''}" data-g="top" ${top ? '' : 'disabled style="opacity:.5"'}>${topLbl}</button>${next && next !== top ? `<button class="pill ${on === 'next' ? 'on' : ''}" data-g="next">Juste devant · ${lbl(next)}</button>` : ''}</div>
        ${others.length > 1 ? `<select class="input ghost-pick" data-gsel aria-label="Choisir le fantôme d’un joueur"><option value="">Autre joueur…</option>${others.map((g) => `<option value="p:${esc(g.id)}" ${on === `p:${g.id}` ? 'selected' : ''}>${lbl(g)}</option>`).join('')}</select>` : ''}
        <span class="drive-goals">${targetsHtml(TRK.id)}</span>`;
    }

    // Pilote automatique (tests) : vise un point plus loin et module sa vitesse selon le virage
    function autopilot() {
      if (window.__driveAuto === 'fuite') {
        const wr = (x) => Math.atan2(Math.sin(x), Math.cos(x)), ds = track.length / N, sp = Math.hypot(st.vx, st.vz); let off = 0, vt = 60;
        for (const b of CHS.blocks) { const m = (b.s - st.prog) * ds; if (m > -4 && m < 95) off = b.gap; }
        for (let m = 0; m < 90; m += 5) { const i = (st.idx + Math.round(m / ds)) % N, p = T[(i - 6 + N) % N], q = T[(i + 6) % N], c = wr(Math.atan2(q.x, q.z) - Math.atan2(p.x, p.z)) / (12 * ds); vt = Math.min(vt, Math.sqrt((window.__driveLat || 0.8) * 10.3 / Math.max(1e-5, Math.abs(c)) + 2 * 5 * m)); }
        const i = (st.idx + Math.round((6 + sp * 0.45) / ds)) % N, d = wr(Math.atan2(P[i].x + NR[i].x * off - st.x, P[i].z + NR[i].z * off - st.z) - st.head);
        return { gas: sp < vt, brake: sp > vt + 2, axis: Math.max(-1, Math.min(1, d * 2.6)), hand: false };
      }
      if (window.__driveAuto === 'glisse') { // tests du mode Drift : lance la glisse avant le virage et la tient aux gaz
        const wr = (x) => Math.atan2(Math.sin(x), Math.cos(x)), ds = TRK.len / N, sp = Math.hypot(st.vx, st.vz), dir = sp > 3 ? Math.atan2(st.vx, st.vz) : st.head;
        const at = (m) => (st.idx + Math.round(m / ds)) % N, cur = (i) => { const p = T[(i - 6 + N) % N], q = T[(i + 6) % N]; return wr(Math.atan2(q.x, q.z) - Math.atan2(p.x, p.z)) / (12 * ds); };
        const ah = P[at(5 + sp * 0.5)], d = wr(Math.atan2(ah.x - st.x, ah.z - st.z) - dir); let vt = 60, c = 0;
        for (let m = 0; m < 90; m += 5) vt = Math.min(vt, Math.sqrt(0.65 * 10.3 / Math.max(1e-5, Math.abs(cur(at(m)))) + 2 * 4.6 * m));
        for (let k = 0; k < 10; k++) c += cur(at(k * 3 + sp * 0.2)) / 10;
        const on = st.gl > 0, e = sp - vt, axis = Math.max(-1, Math.min(1, d * (on ? 4 : 3)));
        return { gas: e < 0 || on, throttle: Math.max(0.25, Math.min(1, 0.5 - e * 0.4)), brake: e > 2 && !on, axis, hand: Math.abs(c) > 0.006 && sp > 9 && !on && Math.abs(axis) > 0.15 };
      }
      const ahead = P[(st.idx + 22) % N];
      let diff = Math.atan2(ahead.x - st.x, ahead.z - st.z) - st.head;
      while (diff > Math.PI) diff -= 2 * Math.PI; while (diff < -Math.PI) diff += 2 * Math.PI;
      let turn = 0;
      const AP = window.__driveAutoP || { f: 26, la: 90, min: 11 }; // tests : réglages du pilote auto
      for (let k = 0; k < AP.la; k += 6) { const a1 = T[(st.idx + k) % N], a2 = T[(st.idx + k + 6) % N]; turn += Math.abs(Math.atan2(a1.x * a2.z - a1.z * a2.x, a1.x * a2.x + a1.z * a2.z)); }
      const vT = Math.max(AP.min, 54 - turn * AP.f);
      // tests : 'mur' = pied au plancher sans jamais freiner (on se sert des murets pour tourner)
      if (window.__driveAuto === 'cercle' || window.__driveAuto === 'droit') { const v = window.__driveV || 15; return { gas: st.vl < v, brake: st.vl > v + 1.5, left: window.__driveAuto === 'cercle', right: false, hand: false }; }
      if (window.__driveAuto === 'drift') { const over = st.vl > vT + 3; return { gas: st.vl < vT || turn > 1.3, brake: over && turn <= 1.3, left: diff > 0.03, right: diff < -0.03, hand: over && turn > 1.3 }; }
      if (window.__driveAuto === 'mur') return { gas: true, brake: false, left: diff > 0.03, right: diff < -0.03, hand: false };
      return { gas: st.vl < vT, brake: st.vl > vT + 3, left: diff > 0.03, right: diff < -0.03, hand: false };
    }

    // ── Caméra ──
    const camPos = new THREE.Vector3(), look = new THREE.Vector3();
    const povQ = new THREE.Quaternion(), povE = new THREE.Euler(0, 0, 0, 'YXZ'), povL = new THREE.Quaternion(), pov = { on: false, yaw: 0, side: 0, fore: 0 };
    // Vue conducteur : les yeux sont fixés à la voiture (elle penche, monte et plonge avec toi) ; la tête se tourne
    // un peu vers la sortie du virage ou de la glisse, et bouge avec les accélérations.
    function povCamera(dt, snap) {
      const k = snap ? 1 : 1 - Math.exp(-dt * 5), cl = (v, m) => Math.max(-m, Math.min(m, v)), sp = Math.hypot(st.vx, st.vz);
      let slide = st.vl > 3 ? Math.atan2(st.vx, st.vz) - st.head : 0; slide = Math.atan2(Math.sin(slide), Math.cos(slide));
      pov.yaw += (cl(cl(slide, 0.7) * 0.55 + st.steer * 0.3, 0.42) - pov.yaw) * k;
      pov.side += (cl(-st.yaw * sp * 0.0035, 0.045) - pov.side) * k; pov.fore += (cl(-(st.axF || 0) * 0.005, 0.05) - pov.fore) * k;
      car.body.updateWorldMatrix(true, false); car.body.getWorldQuaternion(povQ);
      const e = car.pov.eye, bump = (st.curb ? 0.006 : 0.0012) * Math.min(1, sp / 25) + (st.shake || 0) * 0.05;
      camera.position.set(e.x + pov.side, e.y + (Math.random() - 0.5) * bump, e.z + pov.fore); car.body.localToWorld(camera.position);
      camera.quaternion.copy(povQ).multiply(povL.setFromEuler(povE.set(-0.1, Math.PI + pov.yaw, 0)));
      camera.fov = 60 + Math.min(6, sp * 0.1); camera.updateProjectionMatrix();
      camPos.copy(camera.position); st.camYaw = st.head;
      keyLight.position.set(0, e.y + 0.1, e.z - 0.25); car.body.localToWorld(keyLight.position);
    }
    function updateCamera(dt, snap) {
      if (st.phase === 'podium') { car?.pov?.show(false); pov.on = false; camPos.copy(camera.position); const q = P[26], y = roadY(26, q.x, q.z); sunLight.position.set(q.x + sun.x * 160, y + sun.y * 160, q.z + sun.z * 160); sunLight.target.position.set(q.x, y, q.z); return; }
      if (st.phase === 'replay' && rep.on) { car?.pov?.show(false); pov.on = false; rep.camera(camera, st); camPos.copy(camera.position); look.set(st.x, 0, st.z); sunLight.position.set(st.x + sun.x * 160, roadY(st.idx, st.x, st.z) + sun.y * 160, st.z + sun.z * 160); sunLight.target.position.set(st.x, roadY(st.idx, st.x, st.z), st.z); return; }
      const inside = camMode === 2 && !!car?.pov && !garage && !st.devCam && (st.phase === 'count' || st.phase === 'race');
      if (inside !== pov.on) { pov.on = inside; pov.yaw = pov.side = pov.fore = 0; if (!garage) keyLight.intensity = inside ? (amb.night || amb.headlights ? 0.25 : 0.5) * car.pov.light : 0; }
      const cab = inside || (garage?.look === 'in' && !st.devCam); car?.pov?.show(cab); for (const h of car?.halos || []) h.visible = !cab; // vus du volant, les halos des phares gêneraient
      if (inside) povCamera(dt, snap); else outsideCamera(dt, snap);
      sunLight.position.set(st.x + sun.x * 160, roadY(st.idx, st.x, st.z) + sun.y * 160, st.z + sun.z * 160);
      sunLight.target.position.set(st.x, roadY(st.idx, st.x, st.z), st.z);
    }
    function outsideCamera(dt, snap) {
      const fx = Math.sin(st.head), fz = Math.cos(st.head), gy = roadY(st.idx, st.x, st.z);
      const slope = track.alt ? SL[st.idx] * (T[st.idx].x * fx + T[st.idx].z * fz) : 0; // pente devant la voiture
      if (import.meta.env.DEV && st.devCam) { // caméra libre pour les captures en local : [x, y, z, visée x, y, z]
        const [x, y, z, lx, ly, lz] = st.devCam; camera.position.set(x, y, z); camera.lookAt(lx, ly, lz); camera.fov = 55; camera.updateProjectionMatrix(); camPos.copy(camera.position);
      } else if (garage?.look === 'in' && car?.pov) { // habitacle : on regarde depuis le siège, le doigt tourne la tête
        drag.t = Math.max(0, drag.t - dt); const e = car.pov.eye; car.body.updateWorldMatrix(true, false); camera.position.set(e.x, e.y, e.z - 0.05); car.body.localToWorld(camera.position);
        camera.quaternion.copy(car.body.getWorldQuaternion(povQ)).multiply(povL.setFromEuler(povE.set(-0.13, Math.PI + (e.x ? Math.sign(e.x) * 0.3 : -0.12) + Math.max(-0.9, Math.min(0.9, st.orbit)), 0)));
        camera.fov = 56; camera.updateProjectionMatrix(); camPos.copy(camera.position); keyLight.position.set(e.x * 0.3, e.y + 0.15, e.z); car.body.localToWorld(keyLight.position);
      } else if (garage) {
        drag.t = Math.max(0, drag.t - dt);
        if (!drag.on && !drag.t && !garage.stk?.on) st.orbit += dt * 0.16;
        const R = ((carStatsCur?.length || 4.4) * 1.05 + 3.4) * (!garage.look ? 1 : garage.look === 'cote' ? 1.02 : garage.look === 'fete' ? 1.15 : 0.86);
        camera.position.set(st.x + Math.sin(st.orbit) * R, gy + (st.camH ?? (garage.look === 'haut' ? 2.7 : 1.35)), st.z + Math.cos(st.orbit) * R);
        camera.lookAt(st.x, gy + (garage.look === 'haut' ? 1.05 : garage.look === 'fete' ? 1.15 : 0.62), st.z); camera.fov = 34; camera.updateProjectionMatrix();
        camPos.copy(camera.position);
        keyLight.position.set(st.x + Math.sin(st.orbit + 0.7) * 4, gy + 4.2, st.z + Math.cos(st.orbit + 0.7) * 4);
      } else if (st.phase === 'intro') { // survol : de haut et devant, la caméra plonge derrière la voiture
        const k = 1 - Math.max(0, st.introT) / INTRO, e = k * k * (3 - 2 * k), i = (st.idx + 80) % N, j = st.idx;
        const A = [P[i].x + NR[i].x * 30, Math.max(ALT[i], gy) + 26, P[i].z + NR[i].z * 30], M = [P[j].x + NR[j].x * 16 + fx * 14, gy + 7, P[j].z + NR[j].z * 16 + fz * 14], B = [st.x - fx * 6.6, gy + 2.35, st.z - fz * 6.6];
        const q = (a, m, b) => (1 - e) * (1 - e) * a + 2 * (1 - e) * e * m + e * e * b;
        camera.position.set(q(A[0], M[0], B[0]), q(A[1], M[1], B[1]), q(A[2], M[2], B[2]));
        camera.lookAt(st.x + fx * 3 * e, gy + 1 + (1 - e) * 0.5, st.z + fz * 3 * e); camera.fov = 50 + 8 * e; camera.updateProjectionMatrix();
        camPos.copy(camera.position); st.camYaw = st.head;
      } else if (st.phase === 'done' && (st.doneT || 0) < 3.7 && hud.classList.contains('fete')) { // effet d'arrivée : on passe devant la voiture pour voir la fête
        const R = (carStatsCur?.length || 4.4) + 3.6, q = P[st.idx], nr = NR[st.idx], off = (x, z) => Math.abs((x - q.x) * nr.x + (z - q.z) * nr.z), at = (s) => off(st.x + Math.sin(st.head + s * 0.5) * R, st.z + Math.cos(st.head + s * 0.5) * R);
        if (!st.feteS) st.feteS = at(1) <= at(-1) ? 1 : -1; // du côté de la piste, pas derrière le muret
        const a = st.head + st.feteS * (0.5 + (st.doneT || 0) * 0.07 + (calm ? 0 : 1.5 * Math.exp(-(st.doneT || 0) * 2.6)));
        camera.position.set(st.x + Math.sin(a) * R, gy + 1.5, st.z + Math.cos(a) * R); camera.lookAt(st.x, gy + 1.5, st.z); camera.fov = 50; camera.updateProjectionMatrix(); camPos.copy(camera.position); st.camYaw = st.head;
      } else if (st.phase === 'done' && (st.doneT || 0) < 2.7) { // arrivée : la caméra tourne autour de la voiture
        const a = st.head + 2.2 + (st.doneT || 0) * 0.55, R = 8;
        camPos.lerp(new THREE.Vector3(st.x + Math.sin(a) * R, gy + 1.9, st.z + Math.cos(a) * R), snap ? 1 : 1 - Math.exp(-dt * 5));
        camera.position.copy(camPos); camera.lookAt(st.x, gy + 0.8, st.z); camera.fov = 48; camera.updateProjectionMatrix();
      } else if (st.phase === 'idle' || st.phase === 'salon') { // vitrine : la caméra tourne autour de la voiture
        st.orbit += dt * 0.25;
        camera.position.set(st.x + Math.sin(st.orbit) * 7.5, gy + 2.2, st.z + Math.cos(st.orbit) * 7.5);
        camera.lookAt(st.x, gy + 0.8, st.z); camera.fov = 45; camera.updateProjectionMatrix();
        camPos.copy(camera.position);
      } else {
        const [back, up, ahead] = [CH ? [8.2, 3, 3] : PO ? [7.4, 2.9, 3] : [6.6, 2.35, 3], [4.8, 1.75, 3]][camMode] || [4.8, 1.75, 3]; // 3e vue : povCamera ; poursuite : plus de recul, pour voir la Brigade sur les côtés
        // Caméra poursuite : elle suit le cap avec un léger retard et glisse vers la trajectoire réelle
        // quand la voiture dérape (on voit l'angle de la glisse au lieu d'une caméra collée au capot).
        const sp = Math.hypot(st.vx, st.vz), velYaw = sp > 3 ? Math.atan2(st.vx, st.vz) : st.head;
        let slideA = velYaw - st.head; while (slideA > Math.PI) slideA -= 2 * Math.PI; while (slideA < -Math.PI) slideA += 2 * Math.PI;
        const target = st.head + (st.vl > 0 ? Math.max(-0.5, Math.min(0.5, slideA)) * 0.55 : 0);
        if (snap || st.camYaw == null) st.camYaw = st.head;
        let dy = target - st.camYaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
        st.camYaw += dy * (1 - Math.exp(-dt * 6));
        const cfx = Math.sin(st.camYaw), cfz = Math.cos(st.camYaw);
        const want = new THREE.Vector3(st.x - cfx * back, gy + up - slope * back * 0.5, // la caméra ne suit la pente qu'à moitié : on voit la côte se dresser et la descente plonger
         st.z - cfz * back);
        if (snap) camPos.copy(want); else camPos.lerp(want, 1 - Math.exp(-dt * 10));
        camera.position.copy(camPos);
        if (st.shake) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * st.shake * 0.25, (Math.random() - 0.5) * st.shake * 0.2, 0));
        look.set(st.x + fx * ahead, gy + slope * ahead * 0.6 + 1.1, st.z + fz * ahead);
        camera.lookAt(look);
        camera.fov = 58 + Math.min(14, Math.abs(st.vl) * 0.28); camera.updateProjectionMatrix();
      }
    }

    // ── Son (audio.js : moteur cylindre par cylindre, pneus, route, vent) ──
    // Son coupé : bouton haut-parleur (ou touche M), retenu d'une partie à l'autre sur cet appareil
    const sound = createDriveAudio();
    let muted = (() => { try { return localStorage.getItem('pomel-drive-mute') === '1'; } catch { return false; } })();
    const SND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
    const SND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
    const syncSnd = () => { const b = $h('snd'); if (!b) return; b.innerHTML = muted ? SND_OFF : SND_ON; b.classList.toggle('off', muted); b.title = `Réglages du son${muted ? ' (coupé)' : ''} · M coupe tout`; b.setAttribute('aria-label', b.title); };
    // Autoradio (radio.js) : allumé ou éteint, retenu sur cet appareil
    let nowT = 0;
    const radio = createRadio((t) => { const n = $h('now'); n.textContent = `♪ ${t}`; n.classList.add('show'); clearTimeout(nowT); nowT = setTimeout(() => n.classList.remove('show'), 4000); });
    const syncRadio = () => { const b = $h('radio'); b.classList.toggle('on', radio.on); b.setAttribute('aria-pressed', String(radio.on)); $h('next').style.display = radio.on && radio.many ? '' : 'none'; if (!radio.on) $h('now').classList.remove('show'); };
    const toggleRadio = () => { if (radio.toggle() && muted) setMuted(false); syncRadio(); };
    syncRadio();
    // Klaxon : touche H, bouton, clic du joystick gauche ; les autres l'entendent en course en direct
    hud.classList.toggle('klx', !!api.kit?.()); let hornT = 0;
    function honk() { if (!api.kit?.() || paused || !['race', 'count', 'done'].includes(st.phase) || performance.now() - hornT < 1000) return; hornT = performance.now(); audioStart(); if (!muted) sound.honk(decoCur.klaxon); SAL.io?.honk(); }
    $h('horn').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); honk(); });
    $h('radio').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); toggleRadio(); });
    $h('next').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); radio.next(); });
    const audioStart = () => { if (!muted) { sound.start(carStatsCur?.id || CARS[0].id); radio.wake(); } };
    function setMuted(m) {
      muted = m;
      try { localStorage.setItem('pomel-drive-mute', m ? '1' : '0'); } catch {}
      if (!m) audioStart(); // coupé : updateAudio() ramène le volume à zéro
      syncSnd();
    }
    syncSnd();
    $h('snd').addEventListener('click', (e) => { e.stopPropagation(); openMixer(); });
    // Réglages du son (mixer.js) : la course se met en pause, chaque curseur fait entendre son bruit, puis on repart après un court délai
    const vols = loadVolumes(), demo = { k: null, until: 0, bipT: 0, by: 0 };
    let resumeT = 0;
    const applyVols = () => { const g = Object.fromEntries(Object.entries(vols).map(([k, v]) => [k, gainOf(v)])); sound.volumes(g); radio.volume(g.master * g.radio); };
    applyVols();
    const resume = () => { clearTimeout(resumeT); resumeT = 0; if (demo.by) { demo.by = 0; paused = false; flash('', 0.01); api.paused?.(false); } };
    const mixer = createMixer({
      volumes: vols, muted: () => muted, setMuted: (m) => setMuted(m), radioOn: () => radio.on, toggleRadio: () => toggleRadio(),
      change(k) {
        audioStart(); applyVols();
        if (k === 'radio') { demo.until = 0; return; }
        demo.k = k; demo.until = performance.now() + 1300;
        if (k === 'fx' && !demo.bipT) demo.bipT = setTimeout(() => { demo.bipT = 0; if (!mixer.open) return; beep(880, 0.16); thump(9); }, 220);
      },
      closed() { demo.until = 0; if (demo.by) { flash('ON REPART…', 9); resumeT = setTimeout(resume, 1200); } },
    });
    function openMixer() {
      if (mixer.open) return;
      clearTimeout(resumeT); resumeT = 0;
      Object.keys(keys).forEach((k) => (keys[k] = false));
      if (!RC && !paused && ['intro', 'count', 'race'].includes(st.phase)) { paused = true; demo.by = 1; flash('PAUSE', 9999); api.paused?.(true); }
      audioStart(); mixer.show();
    }
    const thump = (v) => { if (!muted) sound.thump(v); };
    const beep = (f, d) => { if (!muted) sound.beep(f, d); };
    const pop = (t, go) => { const c = H$.center; c.textContent = t; c.className = 'dh-center'; void c.offsetWidth; c.className = `dh-center pop${go ? ' go' : ''}`; };
    function updateAudio() {
      const racing = st.phase === 'race' || st.phase === 'done';
      st.gear = st.gi === -1 ? 'R' : racing && Math.abs(st.vl) < 0.5 && !(st.thr > 0) ? 'N' : st.phase === 'race' || st.phase === 'done' ? st.gi + 1 : 'N';
      const rn = Math.min(1, st.rpmN || 0);
      H$.rpm.setAttribute('stroke-dasharray', `${(rn * 100).toFixed(1)} 100`); H$.rpm.classList.toggle('red', rn > 0.92);
      if (st.shifted && st.phase === 'race' && !muted) sound.clunk();
      st.shifted = 0;
      if (carStatsCur) sound.setCar(carStatsCur.id);
      const on = (st.phase === 'count' || st.phase === 'race' || st.phase === 'done' || st.phase === 'replay') && !muted && !paused;
      // réglages ouverts : le bruit du curseur touché, seul
      const show = mixer.open && !muted && performance.now() < demo.until ? demo.k : null;
      if (show !== demo.last) { demo.last = show; sound.solo(show === 'master' ? null : show); }
      if (show) sound.update({ on: true, duck: false, rpm: show === 'fx' ? 0 : 4200, rpmN: 0.6, load: 0.8, thr: 1, boost: 0.6, speed: 32, slip: show === 'tyres' ? 0.3 : 0, spin: 0, curb: show === 'road', hand: false });
      else sound.update({ on, duck: radio.on && pov.on, rpm: (st.erpm || 0) * 60 / (2 * Math.PI), rpmN: rn, load: st.load || 0, thr: st.thr || 0, boost: st.boost || 0, speed: st.vl || 0, slip: st.slip || 0, spin: st.spin || 0, curb: !!st.curb, hand: !!st.inp?.hand });
      radio.update(mixer.open ? !muted : (on || st.phase === 'intro') && !muted && !paused, pov.on); car?.pov?.radio(radio.on ? radio.title() : '', st.t);
    }

    // ── Boucle ──
    const clock = new THREE.Clock();
    let acc = 0, raf = 0, fpsN = 0, fpsT = 0, quality = 2, scoreT = 0, warmup = 2, slowN = 0, deltaT = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(RC ? 0.12 : 0.05, clock.getDelta());
      if (!ready || !car) { if (ready) { sky.update(dt, camera.position); post.render(dt); } return; }
      if (!paused) {
        if (st.phase === 'done') st.doneT = (st.doneT || 0) + dt;
        const ts = st.phase === 'done' && st.doneT < 1.4 ? 0.35 : 1; // ralenti à l'arrivée
        acc += dt * ts * ((import.meta.env.DEV && window.__driveFF) || 1);
        let steps = 0;
        if (st.phase === 'replay') { acc = 0; const q = rep.step(dt, st); if (q) repActors = q.actors; else endOver(); }
        while (acc >= 1 / 120 && steps < 2400) { physics(1 / 120); race(1 / 120); acc -= 1 / 120; steps++; }
      }
      if (st.phase !== 'podium') sit(car.root, st.idx, st.x, st.z, st.head + (PO ? st.twirl || 0 : 0));
      if (RC) { raceTick(dt); if (riv && FLD && st.phase !== 'podium') riv.update(dt, repActors?.cars || FLD.cars, camera.position); if (riv && FLD && !repActors && !paused && dt > 0) rivalTrails(dt); }
      if (PO) { drawItems(dt); if (brig && st.phase !== 'idle' && st.phase !== 'salon') brig.update(dt, { cars: [], blocks: st.phase === 'podium' ? [] : repActors?.blocks || ITM?.blocks || [], player: st, flash: !calm }); }
      if (CH && brig && st.phase !== 'idle') { brig.update(paused ? 0 : dt, { ...(repActors || CHS), player: st, flash: !calm }); if (st.phase === 'done' && CHS.over === 'caught' && Math.abs(st.vl) < 0.6) brig.arrest(st); else brig.arrest(st, false); }
      if (!paused) stormTick(dt);
      if (st.phase !== 'podium') car.body.rotation.set(st.pitch, 0, st.roll);
      if (!paused) tyreMarks();
      if (!paused) { effects(dt); sceneryUpdate?.(dt); car.livery?.update(dt, st.phase === 'race' ? -(st.ayF || 0) : 0, st.phase === 'race' ? st.axF || 0 : 0, calm); }
      for (const w of car.wheels) { w.spin.rotation.x = st.along / car.radius; if (w.front) w.steer.rotation.y = st.steer; }
      car.pov?.update(st.steer, st.rpmN || 0, String(st.gear), Math.abs(st.vl) * 3.6, (st.erpm || 0) * 0.00955);
      if (ghostMesh) {
        // Fantôme lissé : on glisse entre deux images enregistrées (position et cap par le plus court chemin)
        const f = st.ghost.f, gdt = st.ghost.dt || 0.1, on = st.phase === 'race' || st.phase === 'done';
        const q = Math.max(0, st.t / gdt - 1), i = Math.min(f.length - 1, Math.floor(q)), j = Math.min(f.length - 1, i + 1), k = Math.min(1, q - i);
        const A = f[i], B = j > i && Math.hypot(f[j][0] - f[i][0], f[j][1] - f[i][1]) < 12 ? f[j] : f[i]; // voiture replacée : on saute, sans glisser à travers le décor
        ghostMesh.visible = on && !!A;
        if (on && A) {
          let dh = B[2] - A[2]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
          const gx = A[0] + (B[0] - A[0]) * k, gz = A[1] + (B[1] - A[1]) * k;
          sit(ghostMesh, (((4 + (A[3] || 0)) % N) + N) % N, gx, gz, A[2] + dh * k); // les 3 axes : la copie d'une voiture tournée de plus de 90° arrive avec x et z à 180° (fantôme en miroir)
          // tout près de toi il s'efface presque au lieu de clignoter
          const d = Math.hypot(gx - st.x, gz - st.z), mat = ghostMesh.userData.mat;
          if (mat) mat.opacity = 0.28 * Math.min(1, Math.max(pov.on ? 0 : 0.15, (d - (pov.on ? 4 : 1.5)) / 4)); // vue conducteur : pas de fantôme dans l'habitacle
        }
      }
      padMenu();
      updateCamera(dt);
      if (msgT > 0) { msgT -= dt; if (msgT <= 0) H$.msg.className = 'dh-msg'; }
      updateAudio();
      // HUD
      if (st.phase !== 'idle' && st.phase !== 'salon') {
        if (RC) drawRace(dt); else if (DR) drawDrift(); else if (CH) drawChase(dt); else H$.time.textContent = fmt(st.phase === 'race' || st.phase === 'done' ? st.t : 0);
        if (!EC) H$.lap.textContent = `SECTEUR ${Math.min(SECTORS.length + 1, st.sec.length + 1)}/${SECTORS.length + 1}`;
        if (st.phase === 'race') { const bar = H$[`s${st.sec.length}`]; if (bar && !bar.className) bar.className = 'cur'; }
        if (st.phase === 'race' && st.t > 1.2 && H$.center.textContent) { H$.center.textContent = ''; H$.center.className = 'dh-center'; }
        H$.speed.textContent = Math.round(Math.abs(st.vl) * 3.6);
        { const on = (st.dqOn || 0) > 0.15; if (on !== st.dqHud) { st.dqHud = on; H$.speedo.classList.toggle('boost', on); if (on && !st.dqTold) { st.dqTold = true; flash('RELANCE DE DÉRIVE', 1.1, 'good'); } } }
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
      if (st.phase === 'race' && (scoreT += dt) > 0.1) { scoreT = 0; if (!RC) api.score(EC ? (DR ? DRV : CHS).live() : Math.max(0, TIME_BASE - Math.round(st.t * 100))); }
      sky.update(dt, camera.position);
      post.render(dt, Math.abs(st.vl) / ((carStatsCur || CARS[0]).top || 60) * (pov.on ? 0.5 : 1)); // vue conducteur : moins de flou, le tableau de bord reste net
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
    if (import.meta.env.DEV) window.__driveCam = (m) => { camMode = m; updateCamera(0, true); };
    if (import.meta.env.DEV) window.__drivePlace = (i) => { place(i); st.stun = 0; st.stuckT = 0; };
    if (import.meta.env.DEV) window.__driveSetStats = (o) => { carStatsCur = { ...(carStatsCur || CARS[0]), ...o }; return carStatsCur; };
    if (import.meta.env.DEV) window.__driveSim = (sec) => { for (let i = 0; i < sec * 120 && st.phase !== 'done'; i++) { physics(1 / 120); race(1 / 120); } return { phase: st.phase, t: st.t, sec: st.sec }; }; // tests : simule sans attendre l'affichage

    function begin() {
      if (RC && !GO) return openSalon();
      st.ghost = EC ? null : pickGhost();
      if (EC) {
        rep.reset(); repActors = null; hud.classList.remove('tv'); wetStep = 0; chW = 0; st.liveW = 0;
        storm ||= createStorm({ scene, post, sunLight, roadMat, snow: theme === 'neige', night: !!amb.night, calm }); storm.reset(); setSheet();
        stormAt = (import.meta.env.DEV && window.__driveStorm) || (Math.random() < 0.5 ? (DR ? 14 + Math.random() * 20 : 28 + Math.random() * 40) : Infinity);
        if (RC) stormAt = +GO.storm > 0 ? +GO.storm : Infinity; // le même orage pour tous
      }
      if (CH) { CHS = createChase(track, { grip: TRK.grip || 1 }); brig?.clear(); hpT = 0; $h('hp').classList.remove('show'); if (import.meta.env.DEV) window.__chase = CHS; }
      if (DR) { DRV = createDrift(); drMult(1); if (import.meta.env.DEV) window.__drift = DRV; }
      buildGhostMesh();
      st.rid = (st.rid || 0) + 1;
      Object.assign(st, { phase: 'intro', introT: INTRO, count: 3.5, lastN: 0, cps: new Set(), sec: [], t: 0, prevF: 0, prog: 0, frames: [], frameT: 0, wrongT: 0, doneT: 0, stun: 0, stuckT: 0 });
      H$.title.innerHTML = `<b>${TRK.name}</b><span>${AMBIANCES[TRK.amb].name.toUpperCase()} · ${(track.length / 1000).toFixed(2).replace('.', ',')} KM${track.alt ? ` · ▲ ${climbOf(TRK)} M` : ' · 1 TOUR'}</span><small>${touch.on ? 'TOUCHE L’IMAGE' : 'UNE TOUCHE'} POUR PASSER</small>`;
      H$.title.className = 'dh-title show'; H$.fin.className = 'dh-fin'; hud.classList.remove('fete'); H$.center.className = 'dh-center'; H$.center.textContent = '';
      recText();
      for (let k = 0; k < 3; k++) H$[`s${k}`].className = '';
      if (garage) { garage = null; hud.classList.remove('expo'); gDemo.t = 0; podium.visible = false; keyLight.intensity = 0; $h('fs').style.display = ''; viewOffset(); setupCar(false); }
      bits.stop(); place(4); if (RC) setGrid(); lastResult = null; marks.clear(); showRaceHud(true); showTouch(); updateCamera(0, true);
      api.score(EC ? 0 : TIME_BASE);
    }
    return {
      idle() { if (RC) { SAL.io?.leave(); GO = null; closeRace(); } if (EC) { rep.stop(); repActors = null; hud.classList.remove('tv'); storm?.reset(); brig?.clear(); } st.phase = 'idle'; place(4); showRaceHud(false); showTouch(); H$.title.className = 'dh-title'; },
      start() { mixer.close(); clearTimeout(resumeT); resumeT = 0; demo.by = 0; if (document.activeElement?.tagName === 'SELECT') document.activeElement.blur(); audioStart(); Object.keys(keys).forEach((k) => (keys[k] = false)); paused = false; if (RC) { SAL.io?.leave(); GO = null; } if (ready) begin(); else wantStart = true; },
      refresh() { setupCar(); },
      redeco() { if (car) setupCar(false); }, // l'écurie vient d'arriver : la voiture prend ses couleurs
      // écran de départ : choix du fantôme (mon record ou le n°1 de la semaine)
      mountExtra(el) {
        if (!el) return;
        extraEl = el;
        el.addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (b && !b.disabled) setGhostMode(b.dataset.g); });
        el.addEventListener('change', (e) => { if (e.target.matches('[data-gsel]')) setGhostMode(e.target.value || 'me'); });
        el.addEventListener('keydown', (e) => e.stopPropagation()); // Entrée dans la liste ne lance pas la course
        renderExtra(); loadTop();
      },
      // envoi du chrono : avec le circuit et la voiture, pour les records par circuit
      async submit(act, { score, token, trace }) {
        if (EC) return act('drive_mode_submit', { mode: PO ? 'drivepomelo' : RC ? 'drivecourse' : DR ? 'drivedrift' : 'drivechase', score, token, trace }, { quiet: true });
        const car = lastRun?.car || CARS[0].id;
        try { return await act('drive_submit', { mode: GGAME, track: TRK.id, car, score, token, trace }, { quiet: true }); }
        catch (e) { // base pas encore à jour : la course compte quand même pour la semaine ou le défi
          if (api.libre || !/could not find the function|schema cache/i.test(e?.message || '')) throw e;
          return act('score_submit', { game: GGAME, score, token, trace });
        }
      },
      // score accepté : on envoie le tracé s'il est le meilleur de la période (fantômes) ou un record du circuit
      afterScore(r, score) {
        if (EC) return loadTeam();
        if (!api.call || !lastRun || lastRun.score !== score) return;
        const run = lastRun; lastRun = null;
        const frames = run.frames.filter((_, i) => i % 2); // 20 images/s ici, 10 au serveur
        const jobs = [];
        if (r?.track_record) jobs.push(api.call('drive_record_ghost', { track: run.track, score, frames }));
        // course libre : meilleur tour de la semaine (le serveur le dit) ; défi : record du jour sur cet appareil
        if (D ? run.best : !api.libre && r?.week_best === score) jobs.push(api.call('drive_ghost_save', { track: run.track, car: run.car, score, frames, game: GGAME }));
        Promise.allSettled(jobs).then(loadTop);
      },
      // garage : sel = { car, paint } montre cette voiture sur le podium ; null referme la salle d'exposition
      showroom(sel) {
        const was = !!garage, view = garage?.look; garage = sel || null; if (!garage) { bits.stop(); marks.clear(); gDemo.t = 0; } if (!garage?.stk?.on) edit.stop();
        if (garage && !was) { st.phase = 'idle'; hud.classList.remove('survol'); place(4); showRaceHud(false); st.orbit = 0.95; }
        if (garage && (garage.look || null) !== (view || null)) { st.camH = null; st.orbit = garage.look === 'in' ? 0 : st.head + ({ av: 0.55, ar: Math.PI + 0.6, cote: 1.35, haut: 0.75, fete: 0.8 }[garage.look] ?? 0.95); drag.t = garage.look ? 5 : 0; }
        hud.classList.toggle('expo', !!garage);
        podium.visible = !!garage && garage.look !== 'in'; podium.position.set(st.x, roadY(st.idx, st.x, st.z), st.z);
        keyLight.intensity = garage ? (garage.look === 'in' ? 0.7 : amb.night || amb.headlights ? 22 : 6) : 0;
        if (raceHudExtra) raceHudExtra.style.display = garage ? 'none' : '';
        $h('fs').style.display = garage ? 'none' : '';
        viewOffset(); setupCar(false);
        const t = garage?.demo; if (t && decoCur[t]) { if (t === 'klaxon') { audioStart(); if (!muted) sound.honk(decoCur.klaxon); } else if (t === 'victoire') { bits.stop(); bits.win(decoCur.victoire, st.x, roadY(st.idx, st.x, st.z), st.z, st.head, 3.5, true); } else { bits.stop(); marks.clear(); gDemo.k = t; gDemo.t = gDemo.T = t === 'traces' ? 4.5 : 3; } drag.t = 5; }
      },
      // réglage des autocollants : mise à jour immédiate, sans relire les réglages ; où poser le prochain
      stickers: (list, sel) => car?.livery?.stickers(list, sel), stickerSpot: (shift) => edit.center(shift),
      key(e, down) {
        const k = e.code || e.key;
        if (['ArrowUp', 'KeyW', 'KeyZ'].includes(k) || e.key === 'ArrowUp') keys.gas = down;
        if (['ArrowDown', 'KeyS'].includes(k) || e.key === 'ArrowDown') keys.brake = down;
        if (['ArrowLeft', 'KeyA', 'KeyQ'].includes(k) || e.key === 'ArrowLeft') keys.left = down;
        if (['ArrowRight', 'KeyD'].includes(k) || e.key === 'ArrowRight') keys.right = down;
        if (k === 'Space' || e.key === ' ') keys.hand = down;
        if (!down) return;
        if (st.phase === 'intro' && !RC) st.introT = 0; // n'importe quelle touche passe le survol
        if (k === 'KeyR' && (!RC || st.phase === 'race')) { if (DR) drift(DRV.hit()); if (CH) CHS.meter += 0.08; place(st.idx); flash('VOITURE REPLACÉE', 1); }
        if (k === 'Enter' || k === 'NumpadEnter' || k === 'Backspace') { restart(); return; }
        if (PO && !e.repeat && ['KeyE', 'KeyX'].includes(k)) useItem();
        if (k === 'KeyC') camMode = (camMode + 1) % 3;
        if (k === 'KeyM') setMuted(!muted);
        if (k === 'KeyH' && !e.repeat) honk();
        if (k === 'KeyT' && !e.repeat) toggleRadio();
        if (k === 'KeyN' && !e.repeat) radio.next();
        audioStart();
      },
      live: RC, // course en direct : jamais en pause, même onglet caché
      pause() { if (RC && st.phase !== 'idle') return false; const txt = matchMedia('(pointer: coarse)').matches ? 'PAUSE · TOUCHE POUR REPRENDRE' : 'PAUSE · P POUR REPRENDRE'; if (resumeT) { clearTimeout(resumeT); resumeT = 0; demo.by = 0; flash(txt, 9999); } if (!paused) { paused = true; flash(txt, 9999); } return !demo.by; }, togglePause() { if (RC) { if (st.phase === 'race') flash('EN DIRECT : PAS DE PAUSE', 1.4); return false; } if (demo.by) { resume(); return false; } paused = !paused; flash(paused ? 'PAUSE' : '', paused ? 9999 : 0.01); return paused; },
      dispose() {
        disposed = true; SAL.io?.close(); riv?.dispose(); itm3?.dispose(); cancelAnimationFrame(raf); ro.disconnect(); ro2.disconnect(); hud.remove();
        clearTimeout(resumeT); clearTimeout(demo.bipT); demo.by = 0; mixer.dispose(); sound.close(); radio.close(); clearTimeout(nowT);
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
    const D = defiOfDay(), c = SHOP_CARS[D.car % SHOP_CARS.length];
    return `Aujourd’hui : <b>${D.track.name}</b> en <b>${c.name}</b>, réglages d’origine. La même voiture pour tout le monde : seul ton pilotage compte. Nouveau défi demain.`;
  },
  rewardText: 'Classement du jour à part : à minuit, le top 3 gagne 1 000 / 600 / 300 Pomels. Gains par course plus petits que la course libre.',
  garage: null,
  create: (canvas, api) => ENGINE.create(canvas, { ...api, defi: true }),
};
// Entraînement (#/pomel-drive-libre/<circuit>) : n'importe quel circuit, dans les deux sens. Ni Pomels ni classement
// de la semaine, mais le tour compte pour le record du circuit et les médailles.
const libre = (t) => ({
  ...ENGINE,
  title: 'Drive · <b>entraînement</b>', kicker: `Entraînement · ${t.name}`, track: t,
  intro: `<b>${t.name}</b> (${AMBIANCES[t.amb].name.toLowerCase()}). ${t.text}`,
  rewardText: 'Entraînement : pas de Pomels et rien pour la semaine, mais tes records de circuit et tes médailles comptent.',
  create: (canvas, api) => ENGINE.create(canvas, { ...api, libre: t }),
});
// Drift (#/pomel-drive-drift) : un tour du circuit de la semaine, des points à la glisse, qui comptent aussi pour l'écurie
let lastDrift = null, lastChase = null, lastRace = null;
const DRIFT = {
  ...ENGINE,
  title: 'Drive · <b>drift</b>', kicker: 'Drift · la guerre des écuries',
  get intro() { const t = trackOfWeek(); return `<b>${t.name}</b>, un tour. Plus tu glisses longtemps, vite et en travers, plus ta série grossit. Change de côté sans t’arrêter pour monter jusqu’à ×5, frôle les murs, mais n’y touche pas : la série en cours serait perdue.`; },
  controls: '← → + ESPACE PARTIR EN GLISSE · GARDE LES GAZ (↑) ET TOURNE POUR LA TENIR · ↓ FREINER · R REPLACER · ENTRÉE RECOMMENCER · C CAMÉRA · P PAUSE',
  rewardText: 'Environ 8 Pomels pour 1 000 points. Chaque partie rapporte aussi 1 à 100 points à ton écurie : le maximum est à 40 000.',
  fmt: null,
  overTitle: (score) => `<b>${Math.round(score).toLocaleString('fr-FR')}</b> points${lastDrift?.score === score ? ` · meilleure série ${lastDrift.best.toLocaleString('fr-FR')}` : ''}`,
  create: (canvas, api) => ENGINE.create(canvas, { ...api, drift: true }),
};
// Poursuite (#/pomel-drive-poursuite) : fuir la Brigade des Contrôleurs jusqu'à l'amende, ou jusqu'à la fin de leur service (2 min 30)
const CHASE = {
  ...ENGINE,
  title: 'Drive · <b>poursuite</b>', kicker: 'Poursuite · la guerre des écuries',
  get intro() { return `<b>${trackOfWeek().name}</b>, sans titre de transport. La Brigade des Contrôleurs te prend en chasse : ne te laisse pas coincer, vise le passage dans les barrages, et tiens 2 min 30, jusqu’à la fin de leur service. Plus ça dure, plus ils sont nombreux, et plus chaque mètre rapporte.`; },
  controls: '↑ ACCÉLÉRER · ↓ FREINER · ← → DIRIGER · ESPACE FREIN À MAIN · R REPLACER (LA JAUGE MONTE) · ENTRÉE RECOMMENCER · C CAMÉRA · P PAUSE',
  rewardText: 'Environ 20 Pomels pour 1 000 points. Chaque partie rapporte aussi 1 à 100 points à ton écurie : le maximum est à 15 000.',
  fmt: null,
  overTitle: (score) => `<b>${Math.round(score).toLocaleString('fr-FR')}</b> points${lastChase?.score === score ? ` · ${lastChase.free ? 'jamais contrôlé' : `en fuite ${lastChase.clock}`}` : ''}`,
  create: (canvas, api) => ENGINE.create(canvas, { ...api, chase: true }),
};
// Course en direct (#/pomel-drive-course) : un tour à six, contre les collègues présents ; les pilotes du jeu complètent la grille
const COURSE = {
  ...ENGINE,
  title: 'Drive · <b>course en direct</b>', kicker: 'Course en direct · la guerre des écuries',
  get intro() { return `<b>${trackOfWeek().name}</b>, un tour, six voitures. On s’attend quelques secondes au salon, puis tout le monde part en même temps. Les places vides sont prises par les pilotes du jeu. Suis une voiture de près pour profiter de son aspiration, puis déboîte.`; },
  controls: '↑ ACCÉLÉRER · ↓ FREINER · ← → DIRIGER · ESPACE FREIN À MAIN · R REPLACER · C CAMÉRA · M SON · PAS DE PAUSE EN DIRECT',
  rewardText: 'Des points pour ta place, ton chrono et chaque collègue battu. Environ 30 Pomels pour 1 000 points, et 1 à 100 points pour ton écurie : le maximum est à 9 000.',
  fmt: null,
  overTitle: (score) => (lastRace?.score === score ? `<b>${lastRace.place === 1 ? 'Victoire' : `${lastRace.place}e sur ${lastRace.n}`}</b> · ${Math.round(score).toLocaleString('fr-FR')} points` : `<b>${Math.round(score).toLocaleString('fr-FR')}</b> points`),
  create: (canvas, api) => ENGINE.create(canvas, { ...api, course: true }),
};
// La Course aux Pomelos (#/pomel-drive-pomelos) : la course en direct, avec des objets à ramasser et des voitures toutes égales
const POMELOS = {
  ...COURSE,
  title: 'La Course aux <b>Pomelos</b>', kicker: 'Course aux Pomelos · à armes égales',
  get intro() { return `<b>${trackOfWeek().name}</b>, un tour, six voitures qui roulent toutes pareil. Traverse les cagettes pour gagner un objet, et lance-le au bon moment : peau de pomelo, pépin, jus renversé… Plus tu es loin derrière, plus l’objet est fort. Dans ce mode, le garage ne change que ton style.`; },
  controls: '↑ ACCÉLÉRER · ↓ FREINER · ← → DIRIGER · E LANCER L’OBJET · ESPACE FREIN À MAIN · R REPLACER · C CAMÉRA · M SON · MANETTE : B POUR L’OBJET · PAS DE PAUSE EN DIRECT',
  rewardText: 'Des points pour ta place, chaque adversaire touché et chaque collègue battu. Environ 30 Pomels pour 1 000 points, et 1 à 100 points pour ton écurie : le maximum est à 8 000.',
  create: (canvas, api) => ENGINE.create(canvas, { ...api, pomelos: true }),
};
Object.defineProperty(POMELOS, 'track', { get: () => trackOfWeek() });
Object.defineProperty(COURSE, 'track', { get: () => trackOfWeek() });
Object.defineProperty(CHASE, 'track', { get: () => trackOfWeek() });
Object.defineProperty(DRIFT, 'track', { get: () => trackOfWeek() });
Object.defineProperty(ENGINE, 'track', { get: () => trackOfWeek() });
ENGINE.variant = (game, mode, arg) => (mode === 'libre' ? libre(trackById(arg) || trackOfWeek()) : game === 'drivedefi' ? { ...DEFI, track: defiOfDay().track } : game === 'drivedrift' ? DRIFT : game === 'drivechase' ? CHASE : game === 'drivecourse' ? COURSE : game === 'drivepomelo' ? POMELOS : ENGINE);
export default ENGINE;
