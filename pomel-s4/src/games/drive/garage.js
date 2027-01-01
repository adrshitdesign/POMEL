// Garage de Pomel Drive : salle d'exposition dans l'image du jeu (la voiture tourne sur un podium, on la fait
// pivoter au doigt). Voitures par rang, performances, réglages, kits, peinture, crédits.
// Progression : la Citadine (rang D) est offerte ; chaque rang suivant s'achète avec la voiture d'avant et un permis
// (meilleur chrono). Les kits de préparation donnent des points de réglage. Le serveur vérifie tout (shop_buy).
// Sur un cadre étroit (téléphone), le panneau passe sous l'image.
import { ACCENTS } from './ecuries.js';
import { KIT_SLOTS, KIT_FINISH } from './kit.js';
import { ARC } from './extras.js';
import { PLATE_MAX, PLATE_STYLES, cleanPlate, plateOk, plateText } from './plaque.js';
import { refreshMe } from '../../lib/store.js';
import { BOTH, FLIP, SIZE_MAX, SIZE_MIN, STICKERS, STICKER_MAX, earnHint, stickerUrl } from './stickers.js';
import { markThumb } from './marks.js';
import { icon } from '../../lib/icons.js';
import { esc } from '../../lib/dom.js';
import { nf } from '../../lib/fmt.js';
import { SHOP, scoreText } from '../../data/catalog.js';
import { zeroTo100 as physZeroTo100 } from './physics.js';
import { CARS, DECO_SLOTS, SHOP_CARS, ownedCars, SCENERY_CREDITS, TUNING, UP_NAMES, TUNING_MAX, KITS, tuningBudget, carItem, hasCar, loadSetup, saveSetup, carStats } from './cars.js';

const RANK_COLOR = { D: '#A3B4A8', C: '#86D19A', B: '#7aa7ff', A: '#FF7C86', S: '#F5CF4A' };
const rankTag = (r, big) => `<span class="dg-rank${big ? ' big' : ''}" style="background:${RANK_COLOR[r]}">${r}</span>`;
// 0 à 100 km/h : la vraie physique de la course (moteur, boîte, adhérence, traînée), gardée en mémoire
const z100 = new Map();
const zeroTo100 = (s) => { const k = `${s.id}|${s.accel}|${s.top}|${s.grip}`; if (!z100.has(k)) z100.set(k, physZeroTo100(s)); return z100.get(k); };
const STATS = [
  ['Vitesse de pointe', (s) => s.top, 46, 77, (s) => `${Math.round(s.top * 3.6)} km/h`],
  ['Accélération', (s) => -zeroTo100(s), -10.8, -5, (s) => `0-100 en ${zeroTo100(s).toFixed(1).replace('.', ',')} s`],
  ['Adhérence', (s) => s.grip, 0.9, 1.36, (s) => `${Math.round(s.grip * 100)}`],
  ['Braquage', (s) => s.steer, 0.85, 1.4, (s) => `${Math.round(s.steer * 100)}`],
];

const CSS = `
.dg { position: absolute; inset: 0; pointer-events: none; color: #F4EFE6; font-family: var(--font); z-index: 3; animation: pmFade .25s var(--ease); }
.dg.hidden { display: none; }
.dg > * { pointer-events: auto; }
.dg::before { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(100deg, rgba(5, 8, 10, .55), transparent 42%), linear-gradient(0deg, rgba(5, 8, 10, .4), transparent 26%); }
.dg-glass { background: rgba(8, 11, 13, .72); border: 1px solid rgba(255, 255, 255, .09); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border-radius: 16px; }
.dg-head { position: absolute; top: 14px; left: 16px; max-width: calc(100% - 360px); pointer-events: none; text-shadow: 0 2px 16px rgba(0, 0, 0, .7); }
.dg-head .eyebrow { color: #F5CF4A; }
.dg-name { display: flex; align-items: center; gap: 10px; font: 800 clamp(22px, 3.2vw, 34px)/1.05 var(--font); margin: 6px 0 4px; letter-spacing: -.01em; }
.dg-text { font-size: 13px; color: #cfd6d0; max-width: 340px; margin: 0; }
.dg-rank { display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: 6px; font: 800 11px var(--mono); color: #16191a; flex: none; }
.dg-rank.big { width: 30px; height: 30px; border-radius: 9px; font-size: 15px; }
.dg-top { position: absolute; top: 12px; right: 12px; display: flex; gap: 8px; }
.dg-btn { height: 36px; padding: 0 14px; border-radius: 10px; border: 1px solid rgba(255, 255, 255, .14); background: rgba(8, 11, 13, .72); color: #F4EFE6; font: 600 13px var(--font); display: inline-flex; align-items: center; gap: 8px; cursor: pointer; }
.dg-btn svg { width: 16px; height: 16px; }
.dg-btn.go { background: #F5CF4A; color: #16191a; border-color: #F5CF4A; }
.dg-btn:disabled { opacity: .5; cursor: default; }
.dg-btn:focus-visible, .dg-car:focus-visible, .dg-step:focus-visible, .dg-sw:focus-visible, .dg-arrow:focus-visible { outline: 2px solid #F5CF4A; outline-offset: 2px; }
.dg-cars { position: absolute; left: 16px; bottom: 14px; display: flex; align-items: center; gap: 6px; padding: 6px; }
.dg-arrow { width: 34px; height: 34px; border-radius: 10px; border: 0; background: transparent; color: #F4EFE6; display: grid; place-items: center; cursor: pointer; }
.dg-arrow svg { width: 18px; height: 18px; }
.dg-car { position: relative; width: 40px; height: 40px; border-radius: 11px; border: 1px solid rgba(255, 255, 255, .1); background: rgba(255, 255, 255, .04); display: grid; place-items: center; cursor: pointer; padding: 0; }
.dg-car[aria-checked="true"] { border-color: #F5CF4A; background: rgba(245, 207, 74, .16); box-shadow: 0 0 0 3px rgba(245, 207, 74, .18); }
.dg-car .lk { position: absolute; right: -3px; bottom: -3px; width: 14px; height: 14px; color: #F4EFE6; background: #16191a; border-radius: 5px; padding: 2px; }
.dg-car .on { position: absolute; top: -4px; right: -4px; width: 9px; height: 9px; border-radius: 50%; background: #86D19A; box-shadow: 0 0 0 2px #16191a; }
.dg-hint { position: absolute; left: calc((100% - 312px) / 2); bottom: 74px; transform: translateX(-50%); font: 600 10px var(--mono); letter-spacing: .14em; color: rgba(244, 239, 230, .6); pointer-events: none; white-space: nowrap; }
.dg-panel { position: absolute; top: 58px; right: 12px; bottom: 12px; width: 300px; overflow: auto; padding: 14px; display: flex; flex-direction: column; gap: 14px; scrollbar-width: thin; }
.dg-sec { display: flex; flex-direction: column; gap: 8px; }
.dg-label { font: 600 10px var(--mono); letter-spacing: .16em; text-transform: uppercase; color: #A3B4A8; display: flex; justify-content: space-between; gap: 8px; }
.dg-stat { display: grid; grid-template-columns: 1fr auto; gap: 4px 10px; font-size: 12px; }
.dg-stat b { font: 600 12px var(--mono); color: #F4EFE6; }
.dg-bar { grid-column: 1 / -1; height: 5px; border-radius: 3px; background: rgba(255, 255, 255, .1); overflow: hidden; position: relative; }
.dg-bar i { position: absolute; inset: 0 auto 0 0; border-radius: 3px; background: #7FD8A0; }
.dg-bar i.base { background: #F5CF4A; } /* jaune : la voiture d'origine ; vert : ce que les réglages ajoutent */
.dg-tune { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 6px; font-size: 12px; }
.dg-stat s { opacity: .55; font-weight: 400; margin-right: 4px; }
.dg-tune small { display: block; color: #A3B4A8; font-size: 11px; }
.dg-steps { display: flex; align-items: center; gap: 4px; }
.dg-step { width: 26px; height: 26px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, .14); background: transparent; color: #F4EFE6; display: grid; place-items: center; cursor: pointer; padding: 0; }
.dg-step svg { width: 14px; height: 14px; }
.dg-step:disabled { opacity: .35; cursor: default; }
.dg-pip { width: 9px; height: 9px; border-radius: 3px; background: rgba(255, 255, 255, .12); }
.dg-pip.on { background: #F5CF4A; }
.dg-sws { display: flex; flex-wrap: wrap; gap: 8px; }
.dg-sw { position: relative; width: 30px; height: 30px; border-radius: 50%; border: 2px solid rgba(255, 255, 255, .18); cursor: pointer; padding: 0; }
.dg-sw.on { border-color: #F5CF4A; box-shadow: 0 0 0 3px rgba(245, 207, 74, .25); }
.dg-sw .lk { position: absolute; right: -4px; bottom: -4px; width: 14px; height: 14px; color: #F5CF4A; background: #16191a; border-radius: 5px; padding: 2px; }
.dg-act { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 12px; background: rgba(255, 255, 255, .05); font-size: 12px; line-height: 1.4; }
.dg-act .ok { color: #86D19A; }
.dg-act .dg-btn { justify-content: center; height: 40px; }
.dg-credits { font-size: 11px; color: #A3B4A8; }
.dg-credits summary { cursor: pointer; }
.dg-credits a { color: inherit; }
.dg-credits ul { margin: 6px 0 0; padding-left: 16px; }
/* cadre étroit : l'image garde la voiture et le choix, le panneau passe dessous */
.dg-sheet { width: var(--fw); max-width: 100%; color: var(--text); }
.dg-sheet .dg-panel { position: static; width: auto; overflow: visible; border-radius: var(--r-lg); background: var(--surface); border: 1px solid var(--line-2); backdrop-filter: none; }
.dg-sheet .dg-label, .dg-sheet .dg-tune small, .dg-sheet .dg-credits { color: var(--muted); }
.dg-sheet .dg-stat b, .dg-sheet .dg-step { color: var(--text); }
.dg-sheet .dg-step { border-color: var(--line-3); }
.dg-sheet .dg-bar, .dg-sheet .dg-pip:not(.on) { background: var(--line-2); }
.dg-sheet .dg-act { background: var(--surface-2); }
.dg-sheet .dg-act .ok { color: var(--leaf); }
.dg-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 12px; background: rgba(255, 255, 255, .07); }
.dg-tabs button, .dg-chips button { border: 0; background: none; color: inherit; font: 600 13px var(--font, sans-serif); padding: 9px 12px; border-radius: 9px; cursor: pointer; min-height: 38px; }
.dg-tabs .on { background: #F5CF4A; color: #0D1712; } .dg-sheet .dg-tabs, .dg-sheet .dg-chips button:not(.on) { background: var(--surface-2); }
.dg-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; } .dg-chips button { background: rgba(255, 255, 255, .08); display: inline-flex; align-items: center; gap: 6px; } .dg-chips button svg { width: 13px; height: 13px; opacity: .7; } .dg-chips .on { background: #F5CF4A !important; color: #0D1712; }
.dg-num { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .dg-num b { min-width: 40px; text-align: center; font: 800 24px var(--font, sans-serif); font-variant-numeric: tabular-nums; } .dg-num .dg-step { width: auto; min-width: 36px; font-weight: 700; font-size: 12px; }
.dg-tabs.trois { grid-template-columns: repeat(4, 1fr); } .dg-tabs.trois button { padding: 9px 2px; } .dg-duo { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; } .dg-duo button { min-height: 44px; padding: 6px 10px; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; gap: 2px; border: 0; border-radius: 9px; background: rgba(255, 255, 255, .08); color: inherit; font: 600 12.5px/1.2 var(--font, sans-serif); text-align: left; cursor: pointer; } .dg-duo small { display: inline-flex; align-items: center; gap: 4px; font: 600 11px var(--mono); opacity: .8; } .dg-duo svg { width: 11px; height: 11px; } .dg-duo .on { background: #F5CF4A !important; color: #0D1712; } .dg-sheet .dg-duo button, .dg-sheet .dg-stk button, .dg-sheet .dg-plq input { background: var(--surface-2); }
.dg-stk { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; } .dg-stk button { position: relative; aspect-ratio: 1; padding: 4px; border: 2px solid transparent; border-radius: 10px; background: rgba(255, 255, 255, .08); color: inherit; font: 600 11px var(--font, sans-serif); cursor: pointer; } .dg-stk img { width: 100%; height: 100%; display: block; object-fit: contain; } .dg-rng { display: grid; grid-template-columns: 62px 1fr; align-items: center; gap: 8px; font-size: 12.5px; } .dg-rng input { width: 100%; height: 32px; margin: 0; accent-color: #F5CF4A; cursor: pointer; touch-action: pan-y; } .dg-duo .dg-mk { position: relative; padding-left: 34px; } .dg-mk i { position: absolute; left: 7px; top: 6px; bottom: 6px; width: 20px; border-radius: 5px; background: #2c3136 center / 100% auto; } .dg-stk .on { border-color: #F5CF4A; } .dg-stk .lk { position: absolute; right: 2px; bottom: 2px; width: 15px; height: 15px; padding: 2px; border-radius: 5px; background: #16191a; color: #F5CF4A; } .dg-stk .lk svg { width: 11px; height: 11px; display: block; }
.dg-plq { display: flex; gap: 8px; } .dg-plq input { flex: 1; min-width: 0; height: 44px; padding: 0 12px; border: 1px solid rgba(255, 255, 255, .16); border-radius: 9px; background: rgba(255, 255, 255, .08); color: inherit; font: 800 20px var(--font, sans-serif); letter-spacing: .08em; text-transform: uppercase; text-align: center; } .dg-plq input[aria-invalid="true"] { border-color: #FF7C86; } .dg-try { position: sticky; bottom: -14px; z-index: 2; margin: 0 -14px -14px; padding: 12px 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; background: #10181a; border-top: 1px solid rgba(255, 255, 255, .14); font-size: 12.5px; line-height: 1.3; } .dg-try b { display: block; font-size: 13.5px; } .dg-try .dg-btn { height: 42px; flex: none; } .dg-sheet .dg-try { background: var(--surface); border-color: var(--line-3); }
/* téléphone : la liste défile dans son cadre, la voiture reste à l'écran */
.dg-sheet.col .dg-panel { overflow: hidden auto; max-height: max(270px, calc(100dvh - var(--gh, 190px) - 234px - env(safe-area-inset-bottom, 0px))); }
.dg-sub { margin-bottom: 0; } .dg-sub button { padding: 7px 11px; font-size: 12.5px; min-height: 36px; } :is(.dg-duo, .dg-stk, .dg-plq) :is(button, input):focus-visible { outline: 2px solid #F5CF4A; outline-offset: 2px; }
 .dg-kit { display: grid; gap: 6px; } .dg-kit button { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 40px; padding: 8px 12px; border: 0; border-radius: 9px; background: rgba(255, 255, 255, .08); color: inherit; font: 600 13px var(--font, sans-serif); text-align: left; cursor: pointer; } .dg-kit small { display: inline-flex; align-items: center; gap: 5px; font: 600 11px var(--mono); opacity: .8; } .dg-kit svg { width: 12px; height: 12px; } .dg-kit .on { background: #F5CF4A !important; color: #0D1712; } .dg-sheet .dg-kit button { background: var(--surface-2); } .dg-kit button:focus-visible { outline: 2px solid #F5CF4A; outline-offset: 2px; } .dg-note { margin: 0; font-size: 12px; line-height: 1.45; opacity: .75; }
.dg-team { width: 100%; justify-content: center; }
.dg.narrow .dg-head { max-width: calc(100% - 120px); top: 10px; left: 12px; }
.dg.narrow .dg-name { font-size: 20px; margin: 2px 0 0; }
.dg.narrow .dg-text, .dg.narrow .dg-hint, .dg.narrow .dg-top .go { display: none; }
.dg.narrow .dg-cars { left: 50%; transform: translateX(-50%); bottom: 8px; padding: 4px; gap: 4px; }
.dg.narrow .dg-car { width: 34px; height: 34px; }
.dg.narrow .dg-top { top: 8px; right: 8px; }
`;

export function mountGarage(host, { me, act, confirmBox, toast, best, engine, onClose, play, team = () => null, deco: decoOn = () => false, kit: kitOn = () => false, ecuries: ecOn = () => false }) {
  const cars = () => (ecOn() ? CARS : SHOP_CARS); // la voiture de championne se montre avec la guerre des écuries
  if (!document.getElementById('dg-css')) { const s = document.createElement('style'); s.id = 'dg-css'; s.textContent = CSS; document.head.appendChild(s); }
  const frame = host.closest('[data-frame]') || host.parentElement;
  const sheet = document.createElement('div'); sheet.className = 'dg-sheet'; sheet.hidden = true;
  frame.after(sheet);
  host.className = 'dg hidden';
  let setup = loadSetup(ownedCars(me())), view = setup.car, myBest = 0, preview = null, open = false, narrow = false, tab = 'meca', tryD = null, look = null, keep = true; const sub = { deco: 'peinture', kit: 'caisse' }; // tryD : déco essayée, pas encore achetée
  const shown = (i) => (kitOn() || !i.id.startsWith('car_k_')) && (ecOn() || !['car_k_afanion', 'car_k_s_champion'].includes(i.id)); // ce qui parle des écuries attend leur ouverture
  const paints = SHOP.filter((i) => i.type === 'car' && i.cat === 'paint' && shown(i));
  const item = (id) => SHOP.find((i) => i.id === id);
  // état d'achat d'un objet à prérequis : 'owned' | 'buy' | 'req' (objet d'avant manquant) | 'permis'
  const status = (it, owned) => owned.includes(it.id) ? 'owned' : it.req && !owned.includes(it.req) ? 'req' : it.reqScore != null && myBest < it.reqScore ? 'permis' : 'buy';
  const lock = '<span class="lk">' + icon('lock') + '</span>';
  const show = (demo) => { if (open) engine.showroom?.({ look: tab === 'meca' || view !== setup.car ? null : look, demo, ...(kitOn() ? { stk: { get list() { return stk; }, get sel() { return stkOn() ? stkSel : -1; }, on: stkOn() ? stkTask.on : null } } : {}), car: view, paint: preview ?? (view === setup.car ? setup.paint[view] : null) ?? null, ...(decoOn() ? { deco: { ...setup.deco, ...tryD } } : {}) }); };
  const DECO = Object.fromEntries([...DECO_SLOTS, 'sticker'].map((c) => [c, SHOP.filter((i) => i.type === 'car' && i.cat === c && shown(i))]));
  const numHtml = (owned) => { const d = { ...setup.deco, ...tryD }, has = (id) => owned.includes(id); return `<div class="dg-sec"><span class="dg-label"><span>Numéro</span><span>${d.num == null ? 'Aucun' : `n° ${d.num}`}</span></span><div class="dg-num"><button class="dg-step" data-num="-1" aria-label="Numéro précédent">${icon('minus')}</button><b>${d.num ?? '–'}</b><button class="dg-step" data-num="1" aria-label="Numéro suivant">${icon('plus')}</button><button class="dg-step" data-num="10" aria-label="Plus dix">+10</button>${d.num != null ? '<button class="dg-btn" data-num="x">Retirer</button>' : ''}${has('car_d_num') ? '' : `<button class="dg-btn go" data-buynum>${icon('lock')}${nf(item('car_d_num').price)} Pomels</button>`}</div></div>`; };
  // onglet Déco : couleurs de l'écurie, motif et sa couleur, numéro, jantes, néon, fumée (livery.js)
  const decoHtml = (owned) => {
    const d = { ...setup.deco, ...tryD }, t = team(), has = (id) => owned.includes(id), price = (i) => `${esc(i.name)}${has(i.id) ? '' : ` · ${nf(i.price)} Pomels`}`;
    const sws = (slot, title) => `<div class="dg-sec"><span class="dg-label"><span>${title}</span><span>${esc(DECO[slot].find((i) => i.id === d[slot])?.name || 'Aucun')}</span></span><div class="dg-sws" role="radiogroup" aria-label="${title}"><button class="dg-sw ${d[slot] ? '' : 'on'}" data-deco="${slot}" data-id="" title="Aucun" aria-label="${title} : aucun" style="background:repeating-linear-gradient(45deg,#333 0 4px,#555 4px 8px)"></button>${DECO[slot].map((i) => `<button class="dg-sw ${d[slot] === i.id ? 'on' : ''}" data-deco="${slot}" data-id="${i.id}" title="${price(i)}" aria-label="${price(i)}" style="background:${i.value}">${has(i.id) ? '' : lock}</button>`).join('')}</div></div>`;
    return `<div class="dg-sec"><button class="dg-btn dg-team ${d.team && t ? 'go' : ''}" data-team aria-pressed="${!!(d.team && t)}" ${t ? '' : 'disabled'}>${icon('group')}${t ? `Couleurs de l’écurie ${esc(t.name)}` : 'Couleurs d’écurie : rejoins un groupe'}</button></div>
      <div class="dg-sec"><span class="dg-label"><span>Motif</span><span>${esc(DECO.motif.find((i) => i.id === d.motif)?.name || 'Aucun')}</span></span><div class="dg-chips"><button class="${d.motif ? '' : 'on'}" data-deco="motif" data-id="">Aucun</button>${DECO.motif.map((i) => `<button class="${d.motif === i.id ? 'on' : ''}" data-deco="motif" data-id="${i.id}" title="${price(i)}">${has(i.id) ? '' : icon('lock')}${esc(i.name)}</button>`).join('')}</div>
        <div class="dg-sws" role="radiogroup" aria-label="Couleur du motif">${ACCENTS.map((c) => `<button class="dg-sw ${(d.c2 || ACCENTS[0]) === c ? 'on' : ''}" data-c2="${c}" aria-label="Couleur du motif ${c}" style="background:${c}"></button>`).join('')}</div></div>
      ${numHtml(owned)}
      ${sws('jantes', 'Jantes')}${sws('neon', 'Néon')}${sws('fumee', 'Fumée')}`;
  };
  // ── Version complète (drive_garage) : Déco, Pièces et Effets, rangés par petites familles ──
  const SUBS = { deco: [['peinture', 'Peinture', 'cote'], ['motif', 'Motif', null], ['collants', 'Autocollants', 'cote'], ['plaque', 'Numéro et plaque', 'av'], ['lum', 'Lumières', 'av']], kit: [['caisse', 'Carrosserie', null], ['roues', 'Roues', 'cote'], ['toit', 'Toit', 'haut'], ['int', 'Habitacle', 'in']] };
  const LOOK = { aileron: 'ar', arriere: 'ar', avant: 'av', bas: 'cote', hauteur: 'cote', neon: 'cote', vitres: 'cote', phares: 'av', antenne: 'ar', traces: 'haut', fumee: 'ar', trainee: 'ar', victoire: 'fete', klaxon: 'av' };
  const DEMO = ['fumee', 'traces', 'trainee', 'victoire', 'klaxon'], now = () => ({ ...setup.deco, ...tryD });
  const nameOf = (cat, id, none) => esc(DECO[cat].find((i) => i.id === id)?.name || none);
  const tag = (i, owned) => (owned.includes(i.id) ? '' : `<small>${icon('lock')}${i.hidden ? 'à gagner' : nf(i.price)}</small>`);
  const sec = (title, value, body) => `<div class="dg-sec"><span class="dg-label"><span>${title}</span><span>${value}</span></span>${body}</div>`;
  const tiles = (slot, title, none, owned) => { const d = now(); return sec(title, '', `<div class="dg-duo"><button class="${d[slot] ? '' : 'on'}" aria-pressed="${!d[slot]}" data-deco="${slot}" data-id="">${none}</button>${DECO[slot].map((i) => `<button class="${d[slot] === i.id ? 'on' : ''}" aria-pressed="${d[slot] === i.id}" data-deco="${slot}" data-id="${i.id}">${esc(i.name)}${tag(i, owned)}</button>`).join('')}</div>`); };
  const swatches = (slot, title, none, owned) => { const d = now(); return sec(title, nameOf(slot, d[slot], none), `<div class="dg-sws" role="radiogroup" aria-label="${title}"><button class="dg-sw ${d[slot] ? '' : 'on'}" data-deco="${slot}" data-id="" title="${none}" aria-label="${title} : ${none}" style="background:repeating-linear-gradient(45deg,#333 0 4px,#555 4px 8px)"></button>${DECO[slot].map((i) => { const t = `${esc(i.name)}${owned.includes(i.id) ? '' : ` · ${nf(i.price)} Pomels`}`; return `<button class="dg-sw ${d[slot] === i.id ? 'on' : ''}" data-deco="${slot}" data-id="${i.id}" title="${t}" aria-label="${t}" style="background:${i.value === ARC ? 'conic-gradient(#FF4F81,#F5CF4A,#4CFF8A,#29D8FF,#9B5CFF,#FF4F81)' : i.value}">${owned.includes(i.id) ? '' : lock}</button>`; }).join('')}</div>`); };
  // ── Autocollants : posés où l'on veut, voiture par voiture. Ceux pas encore achetés restent à l'essai (jamais enregistrés) ──
  let stk = [], stkSel = -1;
  const stkItem = (v) => DECO.sticker.find((i) => i.value === v), hasStk = (v) => ownedCars(me()).includes(stkItem(v)?.id), stkOn = () => kitOn() && tab === 'deco' && sub.deco === 'collants' && view === setup.car;
  const loadStk = () => { stk = (setup.stk?.[view] || []).filter((x) => hasStk(x[0])).map((x) => [...x]); stkSel = -1; };
  const saveStk = () => { setup.stk = { ...setup.stk, [view]: stk.filter((x) => hasStk(x[0])) }; saveSetup(setup); };
  const stkTask = { get list() { return stk; }, get sel() { return stkSel; }, on(type, a, b) {
    const x = stk[stkSel];
    if (type === 'sel') { stkSel = a; draw(); } else if (type === 'end') { saveStk(); return draw(); } else if (!x) return;
    else if (type === 'move') x.splice(1, 6, ...a); else if (type === 'turn') { x[7] = Math.max(SIZE_MIN, Math.min(SIZE_MAX, a)); x[8] = Math.atan2(Math.sin(b), Math.cos(b)); }
    engine.stickers?.(stk, stkSel);
  } };
  const stkImg = (v, alt = '') => `<img src="${stickerUrl(v)}" alt="${alt}" loading="lazy" draggable="false">`;
  const collants = (owned) => {
    const x = stk[stkSel], others = CARS.filter((c) => c.id !== view && hasCar(c.id, owned)).length, tog = (k, on, l) => `<button class="${on ? 'on' : ''}" aria-pressed="${!!on}" data-stkdo="${k}">${l}</button>`;
    return (stk.length ? sec('Sur la voiture', `${stk.length}/${STICKER_MAX}`, `<div class="dg-stk">${stk.map((q, i) => `<button class="${i === stkSel ? 'on' : ''}" aria-pressed="${i === stkSel}" data-stksel="${i}" aria-label="Régler ${esc(stkItem(q[0])?.name || '')}">${stkImg(q[0])}${owned.includes(stkItem(q[0])?.id) ? '' : lock}</button>`).join('')}</div>`) : '')
      + (x ? sec('Réglage', esc(stkItem(x[0])?.name || ''), `<label class="dg-rng"><span>Taille</span><input type="range" data-stkr="7" min="${SIZE_MIN}" max="${SIZE_MAX}" step="0.01" value="${x[7]}"></label><label class="dg-rng"><span>Rotation</span><input type="range" data-stkr="8" min="-180" max="180" step="1" value="${Math.round((x[8] * 180) / Math.PI)}"></label><div class="dg-chips" style="margin:0">${tog('both', x[9] & BOTH, 'Des deux côtés')}${STICKERS[x[0]].flip ? tog('flip', x[9] & FLIP, 'Retourné') : ''}${stk.length < STICKER_MAX ? '<button data-stkdo="copy">Dupliquer</button>' : ''}<button data-stkdo="del">${icon('close')}Enlever</button></div>`) : '')
      + sec('Ajouter', '', `<div class="dg-stk">${DECO.sticker.map((i) => { const has = owned.includes(i.id), t = `${esc(i.name)}${has ? '' : i.hidden ? ` · à gagner : ${esc(earnHint(i.id))}` : ` · ${nf(i.price)} Pomels`}`; return `<button data-stkadd="${i.value}" title="${t}" aria-label="Ajouter : ${t}">${stkImg(i.value)}${has ? '' : lock}</button>`; }).join('')}</div>`)
      + `<p class="dg-note">${matchMedia('(pointer: coarse)').matches ? 'Touche un autocollant, puis fais-le glisser sur la voiture : portes, capot, toit, vitres, pare-chocs. Deux doigts pour l’agrandir ou le tourner.' : 'Clique un autocollant, puis fais-le glisser sur la voiture : portes, capot, toit, vitres, pare-chocs. Molette : taille. Maj + molette : rotation.'} À côté de la voiture, tu la fais tourner.</p>`
      + (stk.length && others ? '<button class="dg-btn dg-team" data-stkdo="all">Mettre les mêmes sur mes autres voitures</button>' : '');
  };
  const stkDo = (k) => {
    const x = stk[stkSel];
    if (k === 'all') { saveStk(); for (const c of CARS) if (hasCar(c.id, ownedCars(me()))) setup.stk[c.id] = setup.stk[view].map((q) => [...q]); saveSetup(setup); return toast('Autocollants posés sur toutes tes voitures.', { ico: 'car' }); }
    if (!x) return;
    if (k === 'both') x[9] ^= BOTH; else if (k === 'flip') x[9] ^= FLIP; else if (k === 'del') { stk.splice(stkSel, 1); stkSel = -1; }
    else if (k === 'copy' && stk.length < STICKER_MAX) { const q = [...x]; q[2] = Math.min(1, q[2] + 0.06); q[3] += q[3] > 0 ? -0.07 : 0.07; stk.push(q); stkSel = stk.length - 1; }
    saveStk(); draw(); engine.stickers?.(stk, stkSel);
  };
  const stkAdd = (v) => {
    if (stk.length >= STICKER_MAX) return toast(`${STICKER_MAX} autocollants au plus par voiture : enlèves-en un.`);
    const a = engine.stickerSpot?.(((stk.length % 3) - 1) * 0.07) || [0.45, 0.45, 0, 1, 0, 0]; stk.push([v, ...a, STICKERS[v].r > 2 ? 0.42 : 0.5, 0, Math.abs(a[3]) > 0.6 ? BOTH : 0]); stkSel = stk.length - 1; saveStk(); draw(); engine.stickers?.(stk, stkSel);
  };
  const tracesHtml = (owned) => { const d = now(); return sec('Traces de pneus', nameOf('traces', d.traces, 'Gomme'), `<div class="dg-duo"><button class="${d.traces ? '' : 'on'}" aria-pressed="${!d.traces}" data-deco="traces" data-id="">Gomme</button>${DECO.traces.map((i) => `<button class="dg-mk ${d.traces === i.id ? 'on' : ''}" aria-pressed="${d.traces === i.id}" data-deco="traces" data-id="${i.id}"><i style="background-image:url(${markImg(i.value)})"></i>${esc(i.name)}${tag(i, owned)}</button>`).join('')}</div>`); };
  const mkImgs = new Map(), markImg = (v) => { if (!mkImgs.has(v)) mkImgs.set(v, markThumb(v)); return mkImgs.get(v); };
  const plaqueHtml = (owned) => { const d = now(), has = owned.includes('car_k_plaque'), st = d.pstyle || 'blanche'; return sec('Plaque', d.plaque ? esc(d.plaque) : 'Aucune', `<div class="dg-plq"><input data-plq maxlength="${PLATE_MAX}" value="${esc(d.plaque || '')}" placeholder="TON TEXTE" aria-label="Texte de la plaque, ${PLATE_MAX} caractères au plus" autocomplete="off" autocapitalize="characters" spellcheck="false">${has ? '' : `<button class="dg-btn go" data-buyplq style="height:44px">${icon('lock')}${nf(item('car_k_plaque').price)}</button>`}</div><div class="dg-chips" style="margin:0">${PLATE_STYLES.map(([id, l, bg]) => `<button class="${st === id ? 'on' : ''}" aria-pressed="${st === id}" data-pstyle="${id}"><i style="width:12px;height:12px;border-radius:3px;background:${bg};box-shadow:0 0 0 1px rgba(128,128,128,.5)"></i>${l}</button>`).join('')}</div><p class="dg-note" data-plqmsg>${PLATE_MAX} lettres ou chiffres, devant et derrière.</p>`); };
  // essai en cours : la pièce se voit sur la voiture, l'achat se fait d'ici
  const trying = () => { if (stkOn()) { const x = stk[stkSel] && !hasStk(stk[stkSel][0]) ? stk[stkSel] : stk.find((q) => !hasStk(q[0])); if (x) return stkItem(x[0]); } const id = preview || Object.entries(tryD || {}).find(([k]) => DECO_SLOTS.includes(k))?.[1]; return id && !ownedCars(me()).includes(id) ? item(id) : null; };
  const tryHtml = () => { const i = trying(); return i ? `<div class="dg-try" role="status"><span>${i.hidden ? 'À gagner' : 'À l’essai'}<b>${esc(i.name)}</b></span>${i.hidden ? `<span>${esc(earnHint(i.id))}</span>` : `<button class="dg-btn go" data-buytry>Acheter · ${nf(i.price)}</button>`}</div>` : ''; };
  const subsHtml = (t) => `<div class="dg-chips dg-sub" role="tablist" aria-label="Familles">${SUBS[t].map(([id, l]) => `<button role="tab" aria-selected="${sub[t] === id}" class="${sub[t] === id ? 'on' : ''}" data-sub="${id}">${l}</button>`).join('')}</div>`;
  const fullHtml = (owned, paintHtml) => {
    const d = now(), t = team();
    if (tab === 'fx') return tracesHtml(owned) + swatches('fumee', 'Fumée des pneus', 'D’origine', owned) + tiles('trainee', 'Ce qui vole quand tu glisses', 'Rien', owned) + tiles('victoire', 'Effet à l’arrivée', 'Aucun', owned) + tiles('klaxon', 'Klaxon (touche H)', 'Classique', owned) + '<p class="dg-note">Choisis pour essayer. En course en direct, tes collègues les voient et les entendent aussi.</p>';
    const S = sub[tab];
    const body = tab === 'deco' ? {
      peinture: () => `<div class="dg-sec"><button class="dg-btn dg-team ${d.team && t ? 'go' : ''}" data-team aria-pressed="${!!(d.team && t)}" ${t ? '' : 'disabled'}>${icon('group')}${t ? `Couleurs de l’écurie ${esc(t.name)}` : 'Couleurs d’écurie : rejoins un groupe'}</button></div>${paintHtml}${tiles('finition', 'Finition', 'Vernie', owned)}`,
      motif: () => tiles('motif', 'Motif', 'Aucun', owned) + sec('Couleur du motif', '', `<div class="dg-sws" role="radiogroup" aria-label="Couleur du motif">${ACCENTS.map((c) => `<button class="dg-sw ${(d.c2 || ACCENTS[0]) === c ? 'on' : ''}" data-c2="${c}" aria-label="Couleur du motif ${c}" style="background:${c}"></button>`).join('')}</div>`),
      collants: () => collants(owned),
      plaque: () => `${numHtml(owned)}${plaqueHtml(owned)}`, lum: () => swatches('neon', 'Néon', 'Aucun', owned) + swatches('phares', 'Phares', 'D’origine', owned) + swatches('vitres', 'Vitres', 'D’origine', owned),
    }[S]() : {
      caisse: () => sec('Finition des pièces', '', `<div class="dg-chips" style="margin:0">${KIT_FINISH.map(([id, l]) => `<button class="${(d.fini || 'noir') === id ? 'on' : ''}" aria-pressed="${(d.fini || 'noir') === id}" data-fini="${id}">${l}</button>`).join('')}</div>`) + tiles('hauteur', 'Hauteur', 'D’origine', owned) + ['avant', 'bas', 'aileron', 'arriere'].map((s) => tiles(s, KIT_NAMES[s], 'D’origine', owned)).join(''),
      roues: () => tiles('roues', 'Forme des jantes', 'D’origine', owned) + swatches('jantes', 'Couleur des jantes', 'D’origine', owned), toit: () => tiles('toit', 'Sur le toit', 'Rien', owned) + tiles('antenne', 'Antenne', 'Aucune', owned),
      int: () => tiles('miroir', 'Au rétroviseur', 'Rien', owned) + tiles('tableau', 'Sur la planche de bord', 'Rien', owned) + '<p class="dg-note">Visibles en vue conducteur (touche C). Ils bougent avec la voiture.</p>',
    }[S]();
    return `${subsHtml(tab)}${body}${tab === 'kit' && S !== 'int' ? '<p class="dg-note">Pour le style seulement : rien ne change la conduite. Valable sur toutes tes voitures.</p>' : ''}`;
  };
  const KIT_NAMES = { bas: 'Bas de caisse', aileron: 'Aileron', avant: 'Avant', arriere: 'Arrière', toit: 'Sur le toit' };

  const panelHtml = () => {
    const owned = ownedCars(me()), budget = tuningBudget(owned);
    const cfg = CARS.find((c) => c.id === view), mine = hasCar(view, owned), driving = mine && view === setup.car;
    const tuned = carStats(driving ? setup : { car: view, tune: { moteur: 0, boite: 0, pneus: 0, direction: 0 } });
    const base = carStats({ car: view, tune: { moteur: 0, boite: 0, pneus: 0, direction: 0 } });
    const used = Object.values(setup.tune).reduce((a, b) => a + b, 0);
    const cur = setup.paint[setup.car] || null;
    const ci = item(carItem(view)), st = ci && status(ci, owned);
    const nextKit = KITS.map(item).find((k) => !owned.includes(k.id));
    const pct = (v, lo, hi) => Math.round(Math.max(0.05, Math.min(1, (v - lo) / (hi - lo))) * 100);
    let action = '';
    if (!mine && cfg.prize) action = `<span>À gagner : l’écurie en tête de la semaine la conduit jusqu’au lundi suivant.</span><a class="dg-btn go" href="#/pomel-drive-ecuries">${icon('trophy')}Voir les écuries</a>`;
    else if (!mine) {
      const permis = `Permis : un tour en moins de <b>${scoreText('drive', ci.reqScore)}</b><br><span style="opacity:.7">Ton record : ${myBest ? scoreText('drive', myBest) : 'aucun'}</span>`;
      if (st === 'req') action = `<span>Débloque d’abord la ${esc(CARS.find((c) => carItem(c.id) === ci.req)?.name || item(ci.req).name)}.</span><span>${permis}</span>`;
      else if (st === 'permis') action = `<span>${permis}</span><button class="dg-btn" disabled>${icon('lock')}${nf(ci.price)} Pomels</button>`;
      else action = `<span class="ok">Permis obtenu.</span><button class="dg-btn go" data-buy="${ci.id}">${icon('car')}Acheter · ${nf(ci.price)} Pomels</button>`;
    } else if (!driving) action = `<button class="dg-btn go" data-use="${view}">${icon('car')}Prendre cette voiture</button>`;
    const tabs = decoOn() && driving ? `<div class="dg-tabs${kitOn() ? ' trois' : ''}" role="tablist">${[['meca', kitOn() ? 'Méca' : 'Mécanique'], ['deco', 'Déco'], ...(kitOn() ? [['kit', 'Pièces'], ['fx', 'Effets']] : [])].map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>` : '';
    const paintHtml = `<div class="dg-sec"><span class="dg-label"><span>Peinture</span><span>${esc(paints.find((p) => p.id === (preview ?? cur))?.name || 'D’origine')}</span></span><div class="dg-sws" role="radiogroup" aria-label="Peinture">
        <button class="dg-sw ${!(preview ?? cur) ? 'on' : ''}" data-paint="" title="Couleur d’origine" aria-label="Couleur d’origine" style="background:repeating-linear-gradient(45deg,#333 0 4px,#555 4px 8px)"></button>
        ${paints.map((i) => { const has = owned.includes(i.id); return `<button class="dg-sw ${(preview ?? cur) === i.id ? 'on' : ''}" data-paint="${i.id}" title="${esc(i.name)}${has ? '' : ' · ' + nf(i.price) + ' Pomels'}" aria-label="${esc(i.name)}${has ? '' : ', ' + nf(i.price) + ' Pomels'}" style="background:${i.value}">${has ? '' : lock}</button>`; }).join('')}
      </div></div>`;
    if (tabs && tab !== 'meca' && kitOn()) return tabs + fullHtml(owned, paintHtml) + tryHtml();
    if (tabs && tab === 'deco') return tabs + paintHtml + decoHtml(owned);
    return tabs + `<div class="dg-sec">${STATS.map(([name, f, lo, hi, txt]) => `<div class="dg-stat"><span>${name}</span><b>${txt(tuned) !== txt(base) ? `<s>${txt(base).replace('0-100 en ', '')}</s> ` : ''}${txt(tuned)}</b><span class="dg-bar"><i style="width:${pct(f(tuned), lo, hi)}%"></i><i class="base" style="width:${pct(f(base), lo, hi)}%"></i></span></div>`).join('')}</div>
      ${action ? `<div class="dg-act">${action}</div>` : ''}
      ${driving ? `<div class="dg-sec"><span class="dg-label"><span>Réglages</span><span>${budget - used} / ${budget} libre${budget - used > 1 ? 's' : ''}</span></span>
        ${TUNING.map((t) => { const v = setup.tune[t.id]; return `<div class="dg-tune"><span><b>${t.name}</b><small>${Object.entries(t.up).map(([k, u]) => `${UP_NAMES[k]} +${(Math.max(1, v) * u * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`).join(' · ')}${v ? '' : ' par point'}</small></span>
          <span class="dg-steps"><button class="dg-step" data-tune="${t.id}" data-d="-1" aria-label="${t.name} moins" ${v <= 0 ? 'disabled' : ''}>${icon('minus')}</button>
          ${Array.from({ length: TUNING_MAX }, (_, i) => `<i class="dg-pip${i < v ? ' on' : ''}"></i>`).join('')}
          <button class="dg-step" data-tune="${t.id}" data-d="1" aria-label="${t.name} plus" ${v >= TUNING_MAX || used >= budget ? 'disabled' : ''}>${icon('plus')}</button></span></div>`; }).join('')}
        <div class="dg-tune"><small style="grid-column:1/-1">Préparation : ${KITS.map((k) => `<span style="color:${owned.includes(k) ? '#F5CF4A' : 'inherit'}">${esc(item(k).name)}</span>`).join(' · ')}</small>
          ${nextKit ? (status(nextKit, owned) === 'buy' ? `<button class="dg-btn" data-buy="${nextKit.id}" style="grid-column:1/-1;justify-content:center">+2 points de réglage · ${nf(nextKit.price)} Pomels</button>` : '') : ''}</div></div>
      ${tabs ? '' : paintHtml}` : ''}
      <details class="dg-credits"><summary>Crédits : musique et modèles 3D</summary>
        <ul><li>Musique de l’autoradio : @pas2reponse</li>
        ${cars().map((c) => `<li>« ${esc(c.credit.title)} » par <a href="${c.credit.url}" target="_blank" rel="noopener">${esc(c.credit.author)}</a>, CC-BY 4.0 (en jeu : ${esc(c.name)})</li>`).join('')}
        ${SCENERY_CREDITS.map((c) => `<li>« ${esc(c.title)} » par <a href="${c.url}" target="_blank" rel="noopener">${esc(c.author)}</a>, ${esc(c.license)}</li>`).join('')}</ul>
        <p style="margin:6px 0 0">Modèles optimisés pour le web. Logos de marques masqués.</p></details>`;
  };
  const draw = () => {
    if (!open) return;
    const owned = ownedCars(me());
    if (!hasCar(setup.car, owned)) setup.car = CARS[0].id;
    narrow = frame.clientWidth < 620;
    const cfg = CARS.find((c) => c.id === view), mine = hasCar(view, owned);
    const k = cars().indexOf(cfg);
    host.classList.toggle('narrow', narrow);
    const panel = () => (narrow ? sheet : host).querySelector('.dg-panel'), top = panel()?.scrollTop || 0;
    host.innerHTML = `<div class="dg-head"><span class="eyebrow">Garage · ${k + 1}/${cars().length}</span>
        <div class="dg-name">${rankTag(cfg.rank, true)}<span>${esc(cfg.name)}</span></div>
        <p class="dg-text">${esc(cfg.text)}${mine ? (view === setup.car ? ' <b style="color:#86D19A">Au volant.</b>' : '') : ''}</p></div>
      <div class="dg-top"><button class="dg-btn go" data-play>${icon('play')}Jouer</button><button class="dg-btn" data-close aria-label="Fermer le garage">${icon('close')}${narrow ? '' : 'Fermer'}</button></div>
      <div class="dg-cars dg-glass" role="radiogroup" aria-label="Voitures, de la moins bonne à la meilleure">
        <button class="dg-arrow" data-step="-1" aria-label="Voiture précédente"><span style="display:grid;transform:scaleX(-1)">${icon('chevron')}</span></button>
        ${cars().map((c) => { const has = hasCar(c.id, owned); return `<button class="dg-car" role="radio" aria-checked="${c.id === view}" data-car="${c.id}" title="${esc(c.name)}" aria-label="${esc(c.name)}, rang ${c.rank}${has ? '' : ', à débloquer'}">${rankTag(c.rank)}${has ? (c.id === setup.car ? '<i class="on"></i>' : '') : lock}</button>`; }).join('')}
        <button class="dg-arrow" data-step="1" aria-label="Voiture suivante">${icon('chevron')}</button></div>
      ${narrow ? '' : '<span class="dg-hint">GLISSE POUR TOURNER AUTOUR · ← → POUR CHANGER</span>'}
      ${narrow ? '' : `<div class="dg-panel dg-glass">${panelHtml()}</div>`}`;
    sheet.hidden = !narrow;
    sheet.innerHTML = narrow ? `<div class="dg-panel">${panelHtml()}</div>` : ''; sheet.classList.toggle('col', narrow && kitOn()); sheet.style.setProperty('--gh', frame.clientHeight + 'px');
    if (top && keep && panel()) panel().scrollTop = top; keep = true; // la liste reste où elle était
  };
  const viewOf = () => (!kitOn() || tab === 'meca' ? null : tab === 'fx' ? 'ar' : SUBS[tab].find((s) => s[0] === sub[tab])[2]);
  // plaque : le texte se voit sur la voiture pendant la saisie ; gardé s'il est à toi et correct
  const onInput = (e) => {
    const rg = e.target.closest?.('[data-stkr]'); if (rg) { const x = stk[stkSel]; if (x) stkTask.on('turn', rg.dataset.stkr === '7' ? +rg.value : x[7], rg.dataset.stkr === '8' ? (+rg.value * Math.PI) / 180 : x[8]); return; }
    const i = e.target.closest?.('[data-plq]'); if (!i) return; const at = i.selectionStart, t = plateText(i.value), ok = plateOk(t); i.value = t; try { i.setSelectionRange(at, at); } catch {}
    i.setAttribute('aria-invalid', String(!ok)); const m = i.closest('.dg-sec').querySelector('[data-plqmsg]'); m.textContent = ok ? `${PLATE_MAX} lettres ou chiffres, devant et derrière.` : 'Ce texte ne passe pas, essaie autre chose.'; if (!ok) return;
    if (ownedCars(me()).includes('car_k_plaque')) { setup.deco.plaque = cleanPlate(t); saveSetup(setup); } else { tryD = { plaque: cleanPlate(t) }; preview = null; } show();
  };
  const commit = () => { saveSetup(setup); draw(); show(); }; // le moteur relit les réglages en montrant la voiture
  const buy = async (id, msg) => {
    const it = item(id);
    if (!(await confirmBox(msg || `Acheter « ${esc(it.name)} » pour ${nf(it.price)} Pomels ?`, { ok: 'Acheter' }))) return false;
    if (!(await act('shop_buy', { id }, { refresh: false }).catch(() => null))) return false;
    await refreshMe(); // l'objet doit être à moi avant de redessiner (cadenas, autocollant enregistré)
    toast(`${esc(it.name)} : c’est à toi.`, { ico: 'car' });
    return true;
  };
  const pick = (id) => {
    view = id; preview = null; tryD = null; look = viewOf(); loadStk();
    if (hasCar(view, ownedCars(me())) && view !== setup.car) { setup.car = view; return commit(); }
    draw(); show(); best?.().then((b) => { myBest = b; draw(); }); // record à jour (il a pu tomber depuis l'ouverture)
  };
  const onClick = async (e) => {
    if (e.target.closest('[data-close]')) return api.close();
    if (e.target.closest('[data-play]')) { api.close(true); return play?.(); }
    const s = e.target.closest('[data-step]');
    if (s) { const k = (cars().findIndex((c) => c.id === view) + +s.dataset.step + cars().length) % cars().length; return pick(cars()[k].id); }
    const c = e.target.closest('[data-car]');
    if (c) return pick(c.dataset.car);
    const u = e.target.closest('[data-use]');
    if (u) { setup.car = view = u.dataset.use; loadStk(); return commit(); }
    const b = e.target.closest('[data-buy]');
    if (b) {
      const it = item(b.dataset.buy);
      if (!(await buy(it.id))) return;
      if (it.cat === 'model') { setup.car = view = it.car; loadStk(); }
      return commit();
    }
    const t = e.target.closest('[data-tune]');
    if (t) {
      const id = t.dataset.tune, d = +t.dataset.d, used = Object.values(setup.tune).reduce((a, b2) => a + b2, 0), v = setup.tune[id] + d;
      if (v < 0 || v > TUNING_MAX || (d > 0 && used >= tuningBudget(ownedCars(me())))) return;
      setup.tune[id] = v; return commit();
    }
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; tryD = preview = null; loadStk(); keep = false; look = viewOf(); draw(); return show(); }
    const sb = e.target.closest('[data-sub]'); if (sb) { sub[tab] = sb.dataset.sub; tryD = preview = null; loadStk(); keep = false; look = viewOf(); draw(); return show(); }
    if (e.target.closest('[data-buytry]')) {
      const i = trying(); if (i?.cat === 'sticker') { if (!(await buy(i.id, `Acheter l’autocollant « ${esc(i.name)} » pour ${nf(i.price)} Pomels ? Tu pourras en poser autant que tu veux, sur toutes tes voitures.`))) return; saveStk(); return commit(); } const slot = preview ? null : Object.keys(tryD || {}).find((k) => tryD[k] === i?.id); if (!i || !(await buy(i.id, `Acheter « ${esc(i.name)} » pour ${nf(i.price)} Pomels ? Valable sur toutes tes voitures.`))) return;
      if (slot) setup.deco[slot] = i.id; else setup.paint[setup.car] = i.id; tryD = preview = null; return commit();
    }
    const sa = e.target.closest('[data-stkadd]'); if (sa) return stkAdd(sa.dataset.stkadd);
    const sl = e.target.closest('[data-stksel]'); if (sl) { stkSel = +sl.dataset.stksel === stkSel ? -1 : +sl.dataset.stksel; draw(); return engine.stickers?.(stk, stkSel); }
    const sd = e.target.closest('[data-stkdo]'); if (sd) return stkDo(sd.dataset.stkdo);
    const ps = e.target.closest('[data-pstyle]'); if (ps) { setup.deco.pstyle = ps.dataset.pstyle; return commit(); }
    if (e.target.closest('[data-buyplq]')) { const t = cleanPlate(tryD?.plaque); if (!(await buy('car_k_plaque', `Acheter la plaque personnalisée pour ${nf(item('car_k_plaque').price)} Pomels ? Tu pourras changer le texte quand tu veux, sur toutes tes voitures.`))) return; if (t) setup.deco.plaque = t; tryD = null; return commit(); }
    if (e.target.closest('[data-team]')) { setup.deco.team = !setup.deco.team; return commit(); }
    const c2 = e.target.closest('[data-c2]'); if (c2) { setup.deco.c2 = c2.dataset.c2; return commit(); }
    const nb = e.target.closest('[data-num]');
    if (nb) { // le numéro se choisit d'abord, il s'achète une fois pour toutes
      const cur = tryD?.num ?? setup.deco.num, v = nb.dataset.num === 'x' ? null : cur == null ? 7 : (cur + +nb.dataset.num + 100) % 100;
      if (ownedCars(me()).includes('car_d_num') || v == null) { setup.deco.num = v; tryD = null; return commit(); }
      tryD = { ...tryD, num: v }; draw(); return show();
    }
    if (e.target.closest('[data-buynum]')) { if (!(await buy('car_d_num', 'Acheter le numéro de course pour 3 000 Pomels ? Tu pourras en changer quand tu veux, sur toutes tes voitures.'))) return; setup.deco.num = tryD?.num ?? setup.deco.num ?? 7; tryD = null; return commit(); }
    const fi = e.target.closest('[data-fini]'); if (fi) { setup.deco.fini = fi.dataset.fini; return commit(); }
    const dc = e.target.closest('[data-deco]');
    if (dc) {
      const slot = dc.dataset.deco, id = dc.dataset.id || null, demo = DEMO.includes(slot) ? slot : null; tryD = preview = null; if (kitOn() && LOOK[slot]) look = LOOK[slot];
      if (id && kitOn() && !ownedCars(me()).includes(id)) { tryD = { [slot]: id }; draw(); return show(demo); }
      if (id && !ownedCars(me()).includes(id)) { // essai sur la voiture, puis proposition d'achat
        tryD = { [slot]: id }; draw(); show(demo); const it = item(id);
        const okB = await buy(id, `Acheter « ${esc(it.name)} » pour ${nf(it.price)} Pomels ? Valable sur toutes tes voitures.`);
        tryD = null; if (!okB) { draw(); show(); return; }
      }
      setup.deco[slot] = id; saveSetup(setup); draw(); return show(demo);
    }
    const p = e.target.closest('[data-paint]');
    if (p) {
      const id = p.dataset.paint || null; tryD = preview = null;
      if (id && kitOn() && tab === 'deco' && !ownedCars(me()).includes(id)) { preview = id; draw(); return show(); }
      if (id && !ownedCars(me()).includes(id)) { // aperçu sur la voiture, puis proposition d'achat
        preview = id; draw(); show();
        const it = item(id);
        const ok = await buy(id, `Acheter la peinture « ${esc(it.name)} » pour ${nf(it.price)} Pomels ? Elle sera disponible sur toutes tes voitures.`);
        preview = null;
        if (!ok) { draw(); show(); return; }
      }
      setup.paint[setup.car] = id; commit();
    }
  };
  const onKey = (e) => {
    if (!open || e.target.closest?.('input, textarea, select')) return;
    if (e.key === 'Escape') { e.preventDefault(); api.close(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const k = (cars().findIndex((c) => c.id === view) + (e.key === 'ArrowLeft' ? -1 : 1) + cars().length) % cars().length; pick(cars()[k].id); }
  };
  const onResize = () => { if (open && (frame.clientWidth < 620) !== narrow) draw(); };
  const ro = new ResizeObserver(onResize); ro.observe(frame);
  host.addEventListener('click', onClick); sheet.addEventListener('click', onClick); host.addEventListener('input', onInput); sheet.addEventListener('input', onInput); for (const el of [host, sheet]) el.addEventListener('change', (e) => { if (e.target.closest?.('[data-stkr]')) saveStk(); });
  window.addEventListener('keydown', onKey);
  const api = {
    open() {
      setup = loadSetup(ownedCars(me())); view = setup.car; preview = null; tryD = null; open = true; look = viewOf(); loadStk();
      host.classList.remove('hidden'); draw(); show();
      if (narrow && kitOn()) { const bar = document.querySelector('.subnav')?.getBoundingClientRect().bottom || 0; window.scrollBy({ top: frame.getBoundingClientRect().top - Math.min(bar, 150) - 8, behavior: 'instant' }); }
      best?.().then((b) => { myBest = b; draw(); });
      host.querySelector('[data-close]')?.focus({ preventScroll: true });
    },
    close(toRace) {
      if (!open) return;
      open = false; preview = null; tryD = null; host.classList.add('hidden'); sheet.hidden = true; sheet.innerHTML = '';
      if (!toRace) engine.showroom?.(null);
      onClose?.(toRace);
    },
    dispose() { ro.disconnect(); window.removeEventListener('keydown', onKey); sheet.remove(); },
  };
  return api;
}
