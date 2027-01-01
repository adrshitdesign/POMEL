// Garage de Pomel Drive : salle d'exposition dans l'image du jeu (la voiture tourne sur un podium, on la fait
// pivoter au doigt). Voitures par rang, performances, réglages, kits, peinture, crédits.
// Progression : la Citadine (rang D) est offerte ; chaque rang suivant s'achète avec la voiture d'avant et un permis
// (meilleur chrono). Les kits de préparation donnent des points de réglage. Le serveur vérifie tout (shop_buy).
// Sur un cadre étroit (téléphone), le panneau passe sous l'image.
import { ACCENTS } from './ecuries.js';
import { KIT_SLOTS, KIT_FINISH } from './kit.js';
import { icon } from '../../lib/icons.js';
import { esc } from '../../lib/dom.js';
import { nf } from '../../lib/fmt.js';
import { SHOP, scoreText } from '../../data/catalog.js';
import { zeroTo100 as physZeroTo100 } from './physics.js';
import { CARS, SHOP_CARS, ownedCars, SCENERY_CREDITS, TUNING, UP_NAMES, TUNING_MAX, KITS, tuningBudget, carItem, hasCar, loadSetup, saveSetup, carStats } from './cars.js';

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
.dg-hint { position: absolute; left: 50%; bottom: 74px; transform: translateX(-50%); font: 600 10px var(--mono); letter-spacing: .14em; color: rgba(244, 239, 230, .6); pointer-events: none; white-space: nowrap; }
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
.dg-tabs.trois { grid-template-columns: repeat(3, 1fr); } .dg-kit { display: grid; gap: 6px; } .dg-kit button { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 40px; padding: 8px 12px; border: 0; border-radius: 9px; background: rgba(255, 255, 255, .08); color: inherit; font: 600 13px var(--font, sans-serif); text-align: left; cursor: pointer; } .dg-kit small { display: inline-flex; align-items: center; gap: 5px; font: 600 11px var(--mono); opacity: .8; } .dg-kit svg { width: 12px; height: 12px; } .dg-kit .on { background: #F5CF4A !important; color: #0D1712; } .dg-sheet .dg-kit button { background: var(--surface-2); } .dg-kit button:focus-visible { outline: 2px solid #F5CF4A; outline-offset: 2px; } .dg-note { margin: 0; font-size: 12px; line-height: 1.45; opacity: .75; }
.dg-team { width: 100%; justify-content: center; }
.dg.narrow .dg-head { max-width: calc(100% - 120px); top: 10px; left: 12px; }
.dg.narrow .dg-name { font-size: 20px; margin: 2px 0 0; }
.dg.narrow .dg-text, .dg.narrow .dg-hint, .dg.narrow .dg-top .go { display: none; }
.dg.narrow .dg-cars { left: 50%; transform: translateX(-50%); bottom: 8px; padding: 4px; gap: 4px; }
.dg.narrow .dg-car { width: 34px; height: 34px; }
.dg.narrow .dg-top { top: 8px; right: 8px; }
`;

export function mountGarage(host, { me, act, confirmBox, toast, best, engine, onClose, play, team = () => null, deco: decoOn = () => false, kit: kitOn = () => false }) {
  const cars = () => (decoOn() ? CARS : SHOP_CARS); // la voiture de championne se montre avec la guerre des écuries
  if (!document.getElementById('dg-css')) { const s = document.createElement('style'); s.id = 'dg-css'; s.textContent = CSS; document.head.appendChild(s); }
  const frame = host.closest('[data-frame]') || host.parentElement;
  const sheet = document.createElement('div'); sheet.className = 'dg-sheet'; sheet.hidden = true;
  frame.after(sheet);
  host.className = 'dg hidden';
  let setup = loadSetup(ownedCars(me())), view = setup.car, myBest = 0, preview = null, open = false, narrow = false, tab = 'meca', tryD = null; // tryD : déco essayée, pas encore achetée
  const paints = SHOP.filter((i) => i.type === 'car' && i.cat === 'paint');
  const item = (id) => SHOP.find((i) => i.id === id);
  // état d'achat d'un objet à prérequis : 'owned' | 'buy' | 'req' (objet d'avant manquant) | 'permis'
  const status = (it, owned) => owned.includes(it.id) ? 'owned' : it.req && !owned.includes(it.req) ? 'req' : it.reqScore != null && myBest < it.reqScore ? 'permis' : 'buy';
  const lock = '<span class="lk">' + icon('lock') + '</span>';
  const show = () => { if (open) engine.showroom?.({ car: view, paint: preview ?? (view === setup.car ? setup.paint[view] : null) ?? null, ...(decoOn() ? { deco: { ...setup.deco, ...tryD } } : {}) }); };
  const DECO = Object.fromEntries(['motif', 'jantes', 'neon', 'fumee', ...KIT_SLOTS].map((c) => [c, SHOP.filter((i) => i.type === 'car' && i.cat === c)]));
  // onglet Déco : couleurs de l'écurie, motif et sa couleur, numéro, jantes, néon, fumée (livery.js)
  const decoHtml = (owned) => {
    const d = { ...setup.deco, ...tryD }, t = team(), has = (id) => owned.includes(id), price = (i) => `${esc(i.name)}${has(i.id) ? '' : ` · ${nf(i.price)} Pomels`}`;
    const sws = (slot, title) => `<div class="dg-sec"><span class="dg-label"><span>${title}</span><span>${esc(DECO[slot].find((i) => i.id === d[slot])?.name || 'Aucun')}</span></span><div class="dg-sws" role="radiogroup" aria-label="${title}"><button class="dg-sw ${d[slot] ? '' : 'on'}" data-deco="${slot}" data-id="" title="Aucun" aria-label="${title} : aucun" style="background:repeating-linear-gradient(45deg,#333 0 4px,#555 4px 8px)"></button>${DECO[slot].map((i) => `<button class="dg-sw ${d[slot] === i.id ? 'on' : ''}" data-deco="${slot}" data-id="${i.id}" title="${price(i)}" aria-label="${price(i)}" style="background:${i.value}">${has(i.id) ? '' : lock}</button>`).join('')}</div></div>`;
    return `<div class="dg-sec"><button class="dg-btn dg-team ${d.team && t ? 'go' : ''}" data-team aria-pressed="${!!(d.team && t)}" ${t ? '' : 'disabled'}>${icon('group')}${t ? `Couleurs de l’écurie ${esc(t.name)}` : 'Couleurs d’écurie : rejoins un groupe'}</button></div>
      <div class="dg-sec"><span class="dg-label"><span>Motif</span><span>${esc(DECO.motif.find((i) => i.id === d.motif)?.name || 'Aucun')}</span></span><div class="dg-chips"><button class="${d.motif ? '' : 'on'}" data-deco="motif" data-id="">Aucun</button>${DECO.motif.map((i) => `<button class="${d.motif === i.id ? 'on' : ''}" data-deco="motif" data-id="${i.id}" title="${price(i)}">${has(i.id) ? '' : icon('lock')}${esc(i.name)}</button>`).join('')}</div>
        <div class="dg-sws" role="radiogroup" aria-label="Couleur du motif">${ACCENTS.map((c) => `<button class="dg-sw ${(d.c2 || ACCENTS[0]) === c ? 'on' : ''}" data-c2="${c}" aria-label="Couleur du motif ${c}" style="background:${c}"></button>`).join('')}</div></div>
      <div class="dg-sec"><span class="dg-label"><span>Numéro</span><span>${d.num == null ? 'Aucun' : `n° ${d.num}`}</span></span><div class="dg-num"><button class="dg-step" data-num="-1" aria-label="Numéro précédent">${icon('minus')}</button><b>${d.num ?? '–'}</b><button class="dg-step" data-num="1" aria-label="Numéro suivant">${icon('plus')}</button><button class="dg-step" data-num="10" aria-label="Plus dix">+10</button>${d.num != null ? '<button class="dg-btn" data-num="x">Retirer</button>' : ''}${has('car_d_num') ? '' : `<button class="dg-btn go" data-buynum>${icon('lock')}${nf(item('car_d_num').price)} Pomels</button>`}</div></div>
      ${sws('jantes', 'Jantes')}${sws('neon', 'Néon')}${sws('fumee', 'Fumée')}`;
  };
  // onglet Carrosserie : bas de caisse, aileron, avant, arrière, toit, et leur finition (kit.js)
  const KIT_NAMES = { bas: 'Bas de caisse', aileron: 'Aileron', avant: 'Avant', arriere: 'Arrière', toit: 'Sur le toit' };
  const kitHtml = (owned) => {
    const d = { ...setup.deco, ...tryD }, has = (id) => owned.includes(id), fini = d.fini || 'noir';
    return `<div class="dg-sec"><span class="dg-label"><span>Finition des pièces</span></span><div class="dg-chips">${KIT_FINISH.map(([id, l]) => `<button class="${fini === id ? 'on' : ''}" aria-pressed="${fini === id}" data-fini="${id}">${l}</button>`).join('')}</div></div>
      ${KIT_SLOTS.map((s) => `<div class="dg-sec"><span class="dg-label"><span>${KIT_NAMES[s]}</span></span><div class="dg-kit"><button class="${d[s] ? '' : 'on'}" aria-pressed="${!d[s]}" data-deco="${s}" data-id=""><span>D’origine</span></button>${DECO[s].map((i) => `<button class="${d[s] === i.id ? 'on' : ''}" aria-pressed="${d[s] === i.id}" data-deco="${s}" data-id="${i.id}"><span>${esc(i.name)}</span>${has(i.id) ? '' : `<small>${icon('lock')}${nf(i.price)}</small>`}</button>`).join('')}</div></div>`).join('')}
      <p class="dg-note">Pour le style seulement : ces pièces ne changent rien à la conduite. Elles vont sur toutes tes voitures.</p>`;
  };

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
    const tabs = decoOn() && driving ? `<div class="dg-tabs${kitOn() ? ' trois' : ''}" role="tablist">${[['meca', kitOn() ? 'Méca' : 'Mécanique'], ['deco', 'Déco'], ...(kitOn() ? [['kit', 'Pièces']] : [])].map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div>` : '';
    const paintHtml = `<div class="dg-sec"><span class="dg-label"><span>Peinture</span><span>${esc(paints.find((p) => p.id === (preview ?? cur))?.name || 'D’origine')}</span></span><div class="dg-sws" role="radiogroup" aria-label="Peinture">
        <button class="dg-sw ${!(preview ?? cur) ? 'on' : ''}" data-paint="" title="Couleur d’origine" aria-label="Couleur d’origine" style="background:repeating-linear-gradient(45deg,#333 0 4px,#555 4px 8px)"></button>
        ${paints.map((i) => { const has = owned.includes(i.id); return `<button class="dg-sw ${(preview ?? cur) === i.id ? 'on' : ''}" data-paint="${i.id}" title="${esc(i.name)}${has ? '' : ' · ' + nf(i.price) + ' Pomels'}" aria-label="${esc(i.name)}${has ? '' : ', ' + nf(i.price) + ' Pomels'}" style="background:${i.value}">${has ? '' : lock}</button>`; }).join('')}
      </div></div>`;
    if (tabs && tab === 'kit' && kitOn()) return tabs + kitHtml(owned);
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
    sheet.innerHTML = narrow ? `<div class="dg-panel">${panelHtml()}</div>` : '';
  };
  const commit = () => { saveSetup(setup); draw(); show(); }; // le moteur relit les réglages en montrant la voiture
  const buy = async (id, msg) => {
    const it = item(id);
    if (!(await confirmBox(msg || `Acheter « ${esc(it.name)} » pour ${nf(it.price)} Pomels ?`, { ok: 'Acheter' }))) return false;
    if (!(await act('shop_buy', { id }).catch(() => null))) return false;
    toast(`${esc(it.name)} : c’est à toi.`, { ico: 'car' });
    return true;
  };
  const pick = (id) => {
    view = id; preview = null; tryD = null;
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
    if (u) { setup.car = view = u.dataset.use; return commit(); }
    const b = e.target.closest('[data-buy]');
    if (b) {
      const it = item(b.dataset.buy);
      if (!(await buy(it.id))) return;
      if (it.cat === 'model') setup.car = view = it.car;
      return commit();
    }
    const t = e.target.closest('[data-tune]');
    if (t) {
      const id = t.dataset.tune, d = +t.dataset.d, used = Object.values(setup.tune).reduce((a, b2) => a + b2, 0), v = setup.tune[id] + d;
      if (v < 0 || v > TUNING_MAX || (d > 0 && used >= tuningBudget(ownedCars(me())))) return;
      setup.tune[id] = v; return commit();
    }
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; tryD = null; draw(); return show(); }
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
      const slot = dc.dataset.deco, id = dc.dataset.id || null;
      if (id && !ownedCars(me()).includes(id)) { // essai sur la voiture, puis proposition d'achat
        tryD = { [slot]: id }; draw(); show(); const it = item(id);
        const okB = await buy(id, `Acheter « ${esc(it.name)} » pour ${nf(it.price)} Pomels ? Valable sur toutes tes voitures.`);
        tryD = null; if (!okB) { draw(); show(); return; }
      }
      setup.deco[slot] = id; return commit();
    }
    const p = e.target.closest('[data-paint]');
    if (p) {
      const id = p.dataset.paint || null;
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
  host.addEventListener('click', onClick); sheet.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  const api = {
    open() {
      setup = loadSetup(ownedCars(me())); view = setup.car; preview = null; tryD = null; open = true;
      host.classList.remove('hidden'); draw(); show();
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
