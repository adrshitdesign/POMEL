// Page générique des jeux à score : HUD, overlay, envoi du score, classements.
import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toastGain, zestBurst, toast, confirmBox } from '../lib/ui.js';
import { sfx } from '../lib/sfx.js';
import { pictosHtml } from '../lib/pictos.js';
import { helpBtn } from '../lib/help.js';
import { openDuel } from '../lib/duel.js';
import { pinHtml } from '../lib/pin.js';
import { afterGame } from '../lib/welcome.js';
import { avatarHtml, nameHtml } from '../lib/people.js';
import { GAMES, gameReward, WEEKLY_PRIZES, scoreText } from '../data/catalog.js';
import { isPrelaunch, msToLaunch, gameClosed, isOpen } from '../lib/features.js';
import { earnStatus, meterHtml } from '../lib/earn.js';
import { CARS, ownedCars } from '../games/drive/cars.js';
import { modesHtml, ecuriesShown, garageShown } from '../games/drive/modes.js';
import { hold } from '../games/common.js';
import { mountPicker, medalDot, medalOfScore } from '../games/drive/circuits.js';

const ENGINES = {
  snake: () => import('../games/snake.js'),
  rer: () => import('../games/rer.js'),
  flappy: () => import('../games/flappy.js'),
  tetris: () => import('../games/tetris.js'),
  g2048: () => import('../games/g2048.js'),
  drive: () => import('../games/drive/engine.js'),
  drivedefi: () => import('../games/drive/engine.js'),
  drivecourse: () => import('../games/drive/engine.js'),
  drivepomelo: () => import('../games/drive/engine.js'),
  drivechase: () => import('../games/drive/engine.js'),
  drivedrift: () => import('../games/drive/engine.js'),
};
const DRIVE = ['drive', 'drivedefi', 'drivedrift', 'drivechase', 'drivecourse', 'drivepomelo']; // pages de Pomel Drive, reliées par des onglets (games/drive/modes.js)

export default {
  async mount(el, { game, mode = null, arg = null }) {
    const trial = () => ['drive_ecuries', 'drive_pomelos'].includes(GAMES[game].feature) && !isOpen(GAMES[game].feature); // admin qui essaie avant l'ouverture : rien n'est compté
    const libre = mode === 'libre'; // Pomel Drive, entraînement : ni gains ni classement de la semaine
    const G = GAMES[game];
    const M = (await ENGINES[game]()).default, E0 = M.variant ? M.variant(game, mode, arg) : M;
    const fmt = (n) => scoreText(game, n);
    // Certains jeux ont un cadre plus étroit sur téléphone
    const E = E0.mobileWidth && innerWidth < 600 ? { ...E0, width: E0.mobileWidth } : E0;
    const PERIODS = libre ? [['track', 'Ce circuit']] : game === 'drive' ? [['week', 'Semaine'], ['track', 'Ce circuit'], ['all', 'Saison']] : game === 'drivedefi' ? [['day', 'Aujourd’hui'], ['week', 'Semaine'], ['all', 'Saison']] : [['week', 'Semaine'], ['all', 'Saison']];
    let picker = null, lbPeriod = PERIODS[0][0], bp = null, running = false;
    // Touches tactiles : l = pouce gauche, r = pouce droit (voir games/common.js)
    const PAD = E.pad || (E.dpad ? { kind: 'free', l: E.dpad } : null);
    const PADSZ = { cross: [112, 206, 182], tetris: [120, 140, 152], rer: [64, 80, 118], free: [120, 140, 190] }[PAD?.kind] || [0, 0, 112];
    const swapable = !!(PAD?.r || E.swap);
    // Partie en cours sur téléphone : la barre du bas s'efface (plus de place, et plus de faux appui à côté des touches)
    const playing = (on) => document.documentElement.classList.toggle('game-run', on);
    const isLefty = () => { try { return localStorage.getItem('pomel-gaucher') === '1'; } catch { return false; } };
    el.innerHTML = `<div class="page" style="gap:32px">
      <div class="row-between"><div class="stack" style="--gap:10px"><span class="eyebrow">${esc(E.kicker || 'Arcade')}</span><h1 class="h2 gn-hide">${E.title}</h1>${DRIVE.includes(game) ? modesHtml(mode || game) : ''}</div><div data-bpslot></div></div>
      ${libre ? '<section data-circuits></section>' : ''}
      <div class="game-layout">
        <div class="game-stage ${E.immersive ? 'immersive' : ''} ${E.width / E.height >= 1.5 ? 'wide' : ''} ${PAD ? 'has-pad' : 'no-pad'} ${isLefty() ? 'lefty' : ''}" style="--gw:${E.width}px;--ar:${(E.width / E.height).toFixed(4)};--padh:${PADSZ[0]}px;--padf:${PADSZ[1]}px;--side:${PADSZ[2]}px">
          <div class="game-hud">
            <div class="kpi"><span class="label">${esc(G.unit)}</span><span class="v" data-score>${G.timeBase ? fmt(G.timeBase) : '0'}</span></div>
            <div class="kpi ${libre ? 'hidden' : ''}"><span class="label">Pomels</span><span class="v leaf" data-earn>+0</span></div>
            <div class="kpi"><span class="label" data-bestlab>Record</span><span class="v" data-best>—</span></div>
            ${swapable ? `<button class="game-fsbtn game-swap" data-swap aria-pressed="${isLefty()}" aria-label="Inverser les touches (gaucher)" title="Inverser les touches (gaucher)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 4L3 8l4 4M3 8h13M17 20l4-4-4-4M21 16H8"/></svg></button>` : ''}
            <button class="game-fsbtn" data-fs aria-label="Plein écran" title="Plein écran">${icon('expand')}</button>
          </div>
          <div class="game-frame" data-frame>
            <canvas width="${E.width * 3}" height="${E.height * 3}" data-w="${E.width}" style="aspect-ratio:${E.width}/${E.height}" aria-label="${esc(G.name)}"></canvas>
            <div class="game-overlay" data-overlay>
              ${E.height >= 360 ? `<span class="icon-tile" style="width:64px;height:64px;color:var(--zest)">${icon(G.icon)}</span>` : ''}
              <h2 class="h3" data-ot>${E.title}</h2>
              <p class="muted small hidden" data-os style="max-width:320px"></p>
              <div data-how>${pictosHtml(game)}${helpBtn(`<p class="small">${E.intro}</p><p class="mono xsmall muted">${esc(E.controls)}</p>`, 'Règles et touches')}</div>
              <div data-end class="end hidden"></div>
              <div class="row" style="gap:10px;justify-content:center"><button class="btn btn-primary btn-lg" data-start>${icon('play')}Jouer</button><button class="btn btn-ghost btn-lg game-fs-offer" data-fs>${icon('expand')}Plein écran</button>${E.garage ? `<button class="btn btn-ghost btn-lg" data-garage-open>${icon('car')}Garage</button>` : ''}</div>
              ${E.startExtra ? '<div data-extra class="row" style="gap:8px;justify-content:center;align-items:center;flex-wrap:wrap"></div>' : ''}
              <div data-end2 class="end-more hidden"></div>
            </div>
            ${E.garage ? '<div data-garage class="hidden"></div>' : ''}
          </div>
          ${E.height < 360 ? `<span class="mono xsmall faint">${esc(E.controls)}</span>` : ''}
          ${E.width / E.height >= 1.5 ? `<span class="rotate-hint" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/></svg>Tourne ton téléphone pour jouer en grand</span>` : ''}
          ${PAD ? `<div class="dpad k-${PAD.kind}" data-dpad><div class="dp-g dp-l">${PAD.l || ''}</div><div class="dp-g dp-r">${PAD.r || ''}</div></div>` : ''}
        </div>
        <aside class="game-side">
          <div class="card pad-sm"><span class="label">${libre ? 'Entraînement' : 'Gains'}</span><p class="small muted">${libre ? esc(E.rewardText) : `${isPrelaunch() ? '<b>Avant-première : gains divisés par deux jusqu’à l’ouverture.</b> ' : ''}${esc(E.rewardText || '')} Plafond : ${nf(G.cap)} Pomels par jour. Classement hebdo : ${WEEKLY_PRIZES.map(nf).join(' / ')} Pomels lundi.`}</p><div data-meter></div></div>
          <div class="row-between"><span class="eyebrow">Classement</span><div class="pills">${PERIODS.map(([k, l]) => `<button class="pill ${k === lbPeriod ? 'on' : ''}" data-period="${k}">${l}</button>`).join('')}</div></div>
          <ol class="list" data-lb></ol>
        </aside>
      </div>
    </div>`;
    const $ = (s) => el.querySelector(s);
    const canvas = $('canvas');
    const overlay = $('[data-overlay]');

    // Téléphone et jeu en largeur : pas la place dans l'écran de départ, les règles en images passent sous le jeu
    if (innerWidth <= 760 && $('.game-stage').classList.contains('wide')) $('.game-frame').after($('[data-how]'));
    let lbRows = [];
    $('[data-lb]').addEventListener('click', (e) => { const b = e.target.closest('[data-lbduel]'); if (b) openDuel(lbRows.find((p) => p.id === b.dataset.lbduel), game); });
    // Pomel Drive : classement du circuit affiché, avec la voiture et la médaille de chacun
    const loadTrackLb = async () => {
      const rows = await api.call('drive_lb', { track: E.track.id }).catch(() => []);
      if (lbPeriod !== 'track') return rows;
      $('[data-lb]').innerHTML = rows.slice(0, 12).map((p, i) => `<li class="${p.id === store.me.id ? 'me' : ''}"><span class="rank r${i + 1}">${i + 1}</span>${avatarHtml(p, 'sm')}<span class="li-main">${nameHtml(p)}<span class="muted xsmall">${esc(CARS.find((c) => c.id === p.car)?.name || '')}</span></span>${medalDot(medalOfScore(E.track.id, p.score))}<b class="tnum">${fmt(p.score)}</b></li>`).join('') || '<li class="muted small">Personne n’a encore couru ici. À toi.</li>';
      return rows;
    };
    // Pendant une partie, la case « Record » montre le prochain score à battre : un collègue, ou ton propre record de la semaine
    let targets = [], ahead = null, bestTxt = '—';
    const setBest = (t) => { bestTxt = t; if (!running || G.timeBase || !targets.length) $('[data-best]').textContent = t; };
    const chase = (n) => {
      if (G.timeBase || !targets.length) return;
      const next = targets.find((t) => t.score > n) || null;
      if (next === ahead) return;
      const passed = ahead && (!next || next.score > ahead.score) && n > 0; ahead = next;
      const box = $('[data-best]').parentElement;
      $('[data-bestlab]').textContent = next ? (next.me ? 'Ton record' : next.pseudo) : 'Devant toi'; $('[data-best]').textContent = next ? nf(next.score) : 'Personne';
      box.classList.add('chase'); if (passed) { box.classList.remove('passed'); void box.offsetWidth; box.classList.add('passed'); }
    };
    const chaseStart = () => { ahead = undefined; chase(0); };
    const chaseEnd = () => { const box = $('[data-best]').parentElement; box.classList.remove('chase', 'passed'); $('[data-bestlab]').textContent = 'Record'; $('[data-best]').textContent = bestTxt; };
    const loadTargets = async () => { if (libre || G.timeBase) return; const r = await api.call('lb_game', { game, period: PERIODS[0][0] }).catch(() => []); targets = r.map((p) => ({ pseudo: p.pseudo, score: +p.score, me: p.id === store.me.id })).filter((p) => p.score > 0).sort((a, b) => a.score - b.score); };
    const loadLb = async () => {
      loadTargets();
      if (lbPeriod === 'track') {
        const rows = await loadTrackLb();
        if (libre) { const m = rows.find((r) => r.id === store.me.id); setBest(m ? fmt(m.score) : '—'); picker?.reload(); }
        return;
      }
      const rows = lbRows = await api.call('lb_game', { game, period: lbPeriod }).catch(() => []);
      $('[data-lb]').innerHTML = rows.slice(0, 12).map((p, i) => `<li class="${p.id === store.me.id ? 'me' : ''}"><span class="rank r${i + 1}">${i + 1}</span>${avatarHtml(p, 'sm')}<span class="li-main">${nameHtml(p)}</span><b class="tnum">${fmt(p.score)}</b>${p.id !== store.me.id ? `<button class="btn btn-quiet btn-icon btn-sm" data-lbduel="${esc(p.id)}" title="Défier" aria-label="Défier ${esc(p.pseudo)}">${icon('trophy')}</button>` : ''}</li>`).join('') || `<li class="muted small">Personne ${lbPeriod === 'day' ? 'aujourd’hui' : 'cette semaine'}. À toi.</li>`;
      const all = lbPeriod === 'all' ? rows : await api.call('lb_game', { game, period: 'all' }).catch(() => []);
      const mine = all.find((r) => r.id === store.me.id);
      setBest(mine ? fmt(mine.score) : '—');
    };
    // Phrase sous le titre de l'écran (envoi, erreur) : vide = cachée
    const say = (t) => { const p = $('[data-os]'); p.textContent = t; p.classList.toggle('hidden', !t); };
    const hideEnd = () => { $('[data-end]').classList.add('hidden'); $('[data-end2]').classList.add('hidden'); };
    // Fin de partie : gain, place, joueur juste devant et écart (calculés ici d'après le classement affiché partout)
    const showEnd = async (r, score, run) => {
      const end = $('[data-end]'), more = $('[data-end2]');
      const chips = [r.capped ? 'plafond du jour atteint' : '', r.record ? 'nouveau record perso' : '', r.ecurie?.name ? `${r.ecurie.gain ? `+${r.ecurie.gain} pts pour` : 'pas mieux pour'} ${esc(r.ecurie.name)} (${r.ecurie.rank === 1 ? '1re' : `${r.ecurie.rank}e`})` : r.ecurie?.pts ? `${r.ecurie.pts} pts d’écurie perdus : rejoins un groupe` : '', r.track_rank && (libre || r.track_record) ? `${r.track_record ? 'ton meilleur tour sur ce circuit' : `ton record ici : ${fmt(r.track_best)}`} (${r.track_rank === 1 ? '1er' : `${r.track_rank}e`})` : '', r.bp ? `Battle Pass : palier ${r.bp.palier}` : ''].filter(Boolean);
      const top = `${r.reward ? `<b class="end-gain">+${nf(r.reward)} Pomels</b>` : ''}${chips.map((c) => `<span class="tag ${c.startsWith('plafond') ? '' : 'zest'}">${c}</span>`).join('')}`;
      end.innerHTML = `<div class="end-top">${top || '<span class="muted">Score enregistré.</span>'}</div>`; end.classList.remove('hidden'); say('');
      if (libre) return; // entraînement : ni défi, ni partage, ni classement de la semaine
      const best = r.best || score, canShare = score > 0;
      more.innerHTML = `<div class="row"><button class="btn btn-ghost btn-sm" data-e-duel>${icon('trophy')}Défier</button>${canShare ? `<button class="btn btn-ghost btn-sm" data-e-share>${icon('chat')}Partager ce score</button>` : ''}</div>${pinHtml(r.reward)}`;
      more.classList.remove('hidden');
      more.querySelector('[data-e-duel]').onclick = () => openDuel(null, game);
      more.querySelector('[data-e-share]')?.addEventListener('click', async (e) => { const b = e.currentTarget; b.disabled = true; const x = await act('score_share', { game, score }, { refresh: false }).catch(() => null); if (x) b.innerHTML = `${icon('check')}Dans le chat`; });
      const per = PERIODS[0][0], rows = await api.call('lb_game', { game, period: per }).catch(() => []);
      if (cur !== run || !rows.length) return;
      const i = rows.findIndex((x) => x.id === store.me.id), when = per === 'day' ? 'aujourd’hui' : 'cette semaine';
      const gap = (a, b) => G.timeBase ? `${((a - b + 1) / 100).toFixed(2).replace('.', ',')} s` : `${nf(a - b + 1)} ${G.unit === 'chrono' ? 'points' : G.unit}`;
      const line = i === 0 ? `<b>1er ${when}.</b> ${rows[1] ? `${esc(rows[1].pseudo)} est à ${gap(rows[0].score - 1, rows[1].score)}.` : 'Personne derrière, pour l’instant.'}`
        : i > 0 ? `<b>${i + 1}e ${when}.</b> Encore ${gap(rows[i - 1].score, rows[i].score)} pour passer <b>${esc(rows[i - 1].pseudo)}</b>.`
        : `Encore ${gap(rows.at(-1).score, Math.min(best, score))} pour entrer dans le classement.`;
      end.insertAdjacentHTML('beforeend', `<p class="end-rank">${line}</p>`);
    };
    const loadMeter = async (force = false) => { const st = await earnStatus(force); const box = $('[data-meter]'); if (box) box.innerHTML = libre || gameClosed(game) ? '' : meterHtml(st, game); };
    loadMeter(true);
    const loadBp = async () => {
      bp = await api.call('bp_state').catch(() => null);
      const slot = $('[data-bpslot]');
      if (!libre && bp && bp.today.game === game && !bp.today.done && bp.palier < 100) slot.innerHTML = `<span class="tag zest" style="height:36px;font-size:12px">${icon('star')}Défi Battle Pass : ${G.timeBase ? 'moins de ' + fmt(bp.today.threshold) : nf(bp.today.threshold) + ' ' + esc(G.unit)}</span>`;
      else slot.innerHTML = '';
    };

    // Trace de la partie, envoyée avec le score : si le serveur repère une triche, l'équipe voit comment elle a été faite
    let tr = null;
    const now = () => performance.now();
    const traceStart = () => { tr = { t0: now(), pauses: 0, pausedMs: 0, pausedAt: 0, hides: 0, hiddenMs: 0, hiddenAt: 0, keys: 0, taps: 0, pts: [] }; };
    const traceOut = () => {
      if (!tr) return null;
      const t = now(), sec = (ms) => Math.round(ms / 100) / 10;
      return {
        dur: sec(t - tr.t0), pauses: tr.pauses, paused: sec(tr.pausedMs + (tr.pausedAt ? t - tr.pausedAt : 0)), hides: tr.hides, hidden: sec(tr.hiddenMs + (tr.hiddenAt ? t - tr.hiddenAt : 0)),
        keys: tr.keys, taps: tr.taps, pts: tr.pts.slice(0, 400), game: eng.trace?.() || null,
        ua: navigator.userAgent.slice(0, 140), screen: `${innerWidth}x${innerHeight}`, touch: matchMedia('(pointer: coarse)').matches,
      };
    };
    const tracePause = (on) => { if (!tr || !!tr.pausedAt === on) return; if (on) { tr.pauses++; tr.pausedAt = now(); } else { tr.pausedMs += now() - tr.pausedAt; tr.pausedAt = 0; } };
    let team = null; // mon écurie (couleurs portées par la voiture)
    const eng = E.create(canvas, {
      team: () => team, kit: garageShown,
      owned: () => ownedCars(store.me),
      restart: () => start(), // recommencer tout de suite (Pomel Drive : bouton, Entrée, manette)
      paused: (on) => tracePause(on), // pause demandée par le jeu (réglages du son de Pomel Drive)
      room: (n, on, ready) => api.room(n, on, ready), pseudo: () => store.me?.pseudo, // course en direct : le salon, mon nom
      invite: trial() ? null : (track) => act('chat_send', { channel: 'jeux', text: `${game === 'drivepomelo' ? 'Course aux Pomelos' : 'Course en direct'} sur Pomel Drive (${track}) : le départ est dans 45 secondes. Qui vient ? Onglet « En direct »${game === 'drivepomelo' ? ', formule « Pomelos »' : ''}.` }, { refresh: false }).then(() => toast('Appel envoyé dans le salon Jeux.', { ico: 'chat' })).catch(() => null), // pas d'appel dans le chat tant que la nouveauté est cachée
      call: (fn, args) => api.call(fn, args), meId: () => store.me?.id, // Pomel Drive : fantôme du n°1
      toggleFs: () => { autoFs = false; setFs(!stage.classList.contains('fs')); }, // bouton plein écran dans l'image du jeu
      score: (n) => { if (tr && !G.timeBase && tr.pts.length < 400) tr.pts.push(Math.round((now() - tr.t0) / 100) / 10); $('[data-score]').textContent = G.timeBase ? fmt(n) : nf(n); chase(n); $('[data-earn]').textContent = '+' + nf(Math.floor(gameReward(game, n) / (msToLaunch() > 0 ? 2 : 1))); }, // avant l'ouverture : gains / 2 (comme le serveur)
      over: async (score) => {
        running = false; held = false; endedAt = now(); playing(false); chaseEnd();
        overlay.classList.remove('hidden');
        $('[data-ot]').innerHTML = E.overTitle ? E.overTitle(score) : (G.timeBase ? `<b>${fmt(score)}</b>` : `<b>${nf(score)}</b> ${esc(G.unit)}`);
        $('[data-overlay] [data-how]')?.classList.add('hidden'); hideEnd(); overlay.classList.add('ended');
        say('Envoi du score…');
        $('[data-start]').innerHTML = `${icon('refresh')}Rejouer`;
        // Chaque partie garde SON jeton. Avant (déc. 2026), un « Rejouer » pendant l'envoi du score
        // effaçait le jeton de la partie suivante : elle était refusée (« partie inconnue »).
        const run = cur, trace = traceOut(), moves = eng.moves ? eng.moves() : null;
        if (score <= 0) { say('Pas de score cette fois. Retente.'); return; }
        if (trial()) { say('Essai avant l’ouverture : ce score n’est pas compté.'); return; }
        const tk = run ? await run.tokenP : null;
        if (!tk) { say('Partie non enregistrée : la connexion a coupé au lancement. Vérifie ton réseau et relance.'); return; }
        const r = await (eng.submit ? eng.submit(act, { score, token: tk, trace }) : act('score_submit', { game, score, token: tk, trace, ...(moves ? { moves } : {}) })).catch(() => null);
        // une nouvelle partie a déjà commencé : on ne touche pas à son écran, juste le gain et les classements
        if (r && !r.error) eng.afterScore?.(r, score);
        if (cur !== run || gone) { if (r?.reward) toastGain(r.reward, G.name); else if (r?.error) toast(esc(r.error), { ico: 'info' }); if (!gone) { loadLb(); loadMeter(true); } return; }
        if (!r) { say('Score non enregistré.'); return; }
        if (r.error) { say(r.error); if (r.cheat || r.frozen) toast(esc(r.error), { ico: 'lock' }); return; }
        // Le gain s'affiche dans l'écran de fin : plus de message par-dessus « Rejouer »
        showEnd(r, score, run);
        if (r.reward) sfx('coin');
        if (r.bp) { zestBurst(); loadBp(); }
        else if (r.record || (r.track_record && r.track_rank === 1)) zestBurst();
        loadLb(); loadMeter(true); afterGame();
      },
    });
    let held = false, gone = false, endedAt = 0; // en pause (touche P ou appli quittée) ; page quittée ; heure de fin de partie
    const togglePause = () => { const p = eng.togglePause?.(); held = typeof p === 'boolean' ? p : !held; tracePause(held); };
    let cur = null; // partie en cours : { tokenP } (jeton du serveur, demandé au lancement, 3 essais si le réseau hoquette)
    const askToken = async () => {
      for (let k = 0; k < 3; k++) {
        try { return await api.call('game_start', { game }); } catch (e) { if (k === 2 || /fermé/i.test(e?.message || '')) throw e; await new Promise((res) => setTimeout(res, 800 * (k + 1))); }
      }
    };
    const start = () => {
      if (gameClosed(game)) { say(`${G.name} est fermé temporairement. Il revient bientôt !`); return; }
      // la partie est datée côté serveur : un score doit coller à sa durée
      traceStart();
      const go = (seed) => { held = false; overlay.classList.add('hidden'); running = true; $('[data-score]').textContent = G.timeBase ? fmt(G.timeBase) : '0'; $('[data-earn]').textContent = '+0'; chaseStart(); eng.start({ seed }); canvas.focus?.({ preventScroll: true }); playing(true); traceStart(); };
      if (E.seeded) {
        // Serpent : le serveur donne la graine (place des fruits) avant le départ, puis rejoue la partie à l'arrivée
        say('Lancement…');
        const run = cur = { tokenP: null };
        run.tokenP = askToken().then((r) => { if (cur === run && !gone) go(r.seed); return r.token; })
          .catch((e) => { say(e?.message || 'Impossible de lancer la partie. Réessaie.'); return null; });
        return;
      }
      const run = cur = { tokenP: null };
      go();
      if (trial()) return;
      run.tokenP = askToken().then((r) => r.token).catch(() => null);
    };
    $('[data-start]').addEventListener('click', start);
    // Téléphone droit, hors plein écran : on cale le jeu sous la barre du haut pour voir le plateau et les touches
    $('[data-start]').addEventListener('click', () => {
      if (stage.classList.contains('fs')) {
        // paysage auto : on tente le vrai plein écran (Android) maintenant qu'il y a un geste
        if (autoFs && !(document.fullscreenElement || document.webkitFullscreenElement)) { try { stage.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {}); } catch {} }
        return;
      }
      fitView();
    });
    function fitView() {
      if (!matchMedia('(hover: none)').matches || stage.classList.contains('fs')) return;
      // la barre est collante : on vise sa position une fois collée, pas celle d'avant le défilement
      const bar = document.querySelector('.subnav') || document.querySelector('.topbar');
      const barBottom = bar ? (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight : 0;
      const top = stage.getBoundingClientRect().top - barBottom - 6;
      if (Math.abs(top) > 4) window.scrollBy({ top, behavior: 'smooth' });
    }
    // ── Plein écran (déc. 2026) : le plateau prend tout l'écran, avec les touches dedans.
    // Vrai plein écran du navigateur quand il existe (ordinateur, Android) ; sinon (iPhone) le plateau couvre la page.
    const stage = $('.game-stage');
    // soft : disposition plein écran sans demander le vrai plein écran du navigateur (pas de geste de l'utilisateur)
    const setFs = (on, soft = false) => {
      stage.classList.toggle('fs', on);
      document.documentElement.classList.toggle('game-fs-on', on);
      el.querySelectorAll('[data-fs]').forEach((b) => { b.setAttribute('aria-label', on ? 'Quitter le plein écran' : 'Plein écran'); });
      const hb = $('.game-fsbtn[data-fs]'); if (hb) hb.innerHTML = icon(on ? 'shrink' : 'expand');
      const ob = $('.game-fs-offer'); if (ob) ob.innerHTML = `${icon(on ? 'shrink' : 'expand')}${on ? 'Quitter le plein écran' : 'Plein écran'}`;
      if (on && !soft) {
        // iPhone : pas de vrai plein écran dans Safari ; le jeu couvre la page, et l'appli sur l'écran d'accueil le fait en vrai
        const api2 = stage.requestFullscreen || stage.webkitRequestFullscreen;
        if (!api2 && !matchMedia('(display-mode: standalone)').matches && !sessionStorage.getItem('pomel-fs-tip')) { try { sessionStorage.setItem('pomel-fs-tip', '1'); } catch {} toast('Pour un vrai plein écran sur iPhone : <b>Partager → Sur l’écran d’accueil</b>, puis ouvre Pomel depuis l’icône.', { ico: 'info' }); }
        try { const p = stage.requestFullscreen?.({ navigationUI: 'hide' }) || stage.webkitRequestFullscreen?.(); p?.then?.(() => { if (E.width > E.height * 1.3) screen.orientation?.lock?.('landscape').catch(() => {}); }).catch?.(() => {}); } catch {}
      } else if (document.fullscreenElement || document.webkitFullscreenElement) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch {} }
      window.dispatchEvent(new Event('resize'));
    };
    el.querySelectorAll('[data-fs]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); autoFs = false; setFs(!stage.classList.contains('fs')); }));
    // Téléphone tourné à l'horizontale : la page passe toute seule en disposition plein écran
    // (jeu au centre, touches de chaque côté) ; on revient à la page en remettant le téléphone droit.
    const LAND = matchMedia('(hover: none) and (orientation: landscape) and (max-height: 520px)');
    let autoFs = false;
    const onLand = () => {
      if (LAND.matches && !stage.classList.contains('fs')) { autoFs = true; setFs(true, true); setTimeout(() => window.dispatchEvent(new Event('resize')), 350); } // iPhone : tailles justes un peu après la rotation
      else if (!LAND.matches && autoFs) { autoFs = false; if (stage.classList.contains('fs')) setFs(false); if (running) setTimeout(fitView, 120); }
    };
    LAND.addEventListener('change', onLand);
    onLand();
    const onFsChange = () => { if (!(document.fullscreenElement || document.webkitFullscreenElement) && stage.classList.contains('fs') && !(autoFs && LAND.matches)) setFs(false); };
    // Gaucher : inverse les côtés des touches (retenu sur l'appareil, partagé avec PokePom et Pomel Drive)
    $('[data-swap]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const on = !stage.classList.contains('lefty');
      stage.classList.toggle('lefty', on);
      e.currentTarget.setAttribute('aria-pressed', String(on));
      try { localStorage.setItem('pomel-gaucher', on ? '1' : '0'); } catch {}
    });
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    // Fermé par un admin : la page reste visible, le bouton Jouer est coupé
    if (gameClosed(game)) {
      overlay.classList.add('closed');
      $('[data-ot]').innerHTML = `${icon('lock')} Fermé pour travaux`;
      say(`${G.name} fait une petite pause. Il revient bientôt, tes records et classements sont gardés.`); $('[data-how]').classList.add('hidden');
      $('[data-start]').disabled = true;
    }
    const onKey = (e) => {
      // Lancer au clavier : seulement un nouvel appui (relâcher la touche tenue au moment de perdre relançait la partie avant
      // d'avoir vu son score), et jamais pendant qu'on écrit, qu'une fenêtre est ouverte ou qu'un autre lien est choisi
      if (!running && (e.key === 'Enter' || e.key === ' ') && !overlay.classList.contains('hidden')) {
        const a = document.activeElement, busy = document.querySelector('[aria-modal="true"]') || a?.matches?.('button, input, select, textarea, summary, [contenteditable]') || (a?.tagName === 'A' && a.hash !== location.hash);
        if (busy) return;
        e.preventDefault();
        if (e.type === 'keydown' && !e.repeat && now() - endedAt > 500) start();
        return;
      }
      if (!running && e.key === 'Escape' && stage.classList.contains('fs') && e.type === 'keydown') { setFs(false); return; }
      if (!running) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      // pause : seulement à l'appui (sinon le relâchement la remettait aussitôt, et la partie avançait image par image)
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') { if (e.type === 'keydown' && !e.repeat && eng.togglePause) togglePause(); return; }
      if (held && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) togglePause(); return; }
      if (tr && e.type === 'keydown' && !e.repeat) tr.keys++;
      eng.key?.(e, e.type === 'keydown');
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    // En pause (retour dans l'appli après une notification ou un appel) : toucher le jeu ou ses touches fait repartir la partie
    stage.addEventListener('pointerdown', (e) => { if (!held || !running || e.target.closest('.game-hud')) return; e.preventDefault(); e.stopPropagation(); togglePause(); }, true);
    $('[data-dpad]')?.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-k]'); if (b && running) { e.preventDefault(); hold(b, e); if (tr) tr.taps++; eng.key?.({ key: b.dataset.k, preventDefault() {} }, true); } });
    ['pointerup', 'pointercancel'].forEach((ev) => $('[data-dpad]')?.addEventListener(ev, (e) => { const b = e.target.closest('[data-k]'); if (b && running) eng.key?.({ key: b.dataset.k, preventDefault() {} }, false); }));
    el.querySelectorAll('[data-period]').forEach((b) => b.addEventListener('click', () => { lbPeriod = b.dataset.period; el.querySelectorAll('[data-period]').forEach((x) => x.classList.toggle('on', x === b)); loadLb(); }));
    const vis = () => {
      if (document.hidden && running && eng.pause && !eng.live) { held = eng.pause() !== false; tracePause(true); } // false : réglages du son ouverts, ils gèrent leur propre pause
      if (!tr) return;
      if (document.hidden) { tr.hides++; tr.hiddenAt = now(); } else if (tr.hiddenAt) { tr.hiddenMs += now() - tr.hiddenAt; tr.hiddenAt = 0; }
    };
    document.addEventListener('visibilitychange', vis);
    if (libre) picker = mountPicker($('[data-circuits]'), { call: (fn, args) => api.call(fn, args), current: E.track });
    loadLb(); loadBp(); eng.idle?.(); eng.mountExtra?.($('[data-extra]'));
    if (DRIVE.includes(game) && ecuriesShown()) api.call('ecurie_board').then((b) => { team = b?.list.find((g) => g.id === b.group_id) || null; if (team) eng.redeco?.(); }).catch(() => {});
    // Garage (Pomel Drive) : salle d'exposition dans l'image du jeu, ouverte depuis l'écran de départ
    const garage = E.garage ? await E.garage($('[data-garage]'), {
      me: () => store.me, act, confirmBox, toast, engine: eng, play: start,
      best: async () => (await api.call('profile_get', { id: store.me.id }).catch(() => null))?.best?.drive || 0, // le permis se passe au chrono, même depuis le drift
      team: () => team, deco: garageShown, kit: garageShown, ecuries: ecuriesShown,
      onClose: (toRace) => { if (!toRace) { overlay.classList.remove('hidden'); $('[data-garage-open]')?.focus({ preventScroll: true }); } },
    }) : null;
    $('[data-garage-open]')?.addEventListener('click', () => { overlay.classList.add('hidden'); garage?.open(); });
    try { if (garage && game === 'drive' && sessionStorage.getItem('pomel-garage')) { sessionStorage.removeItem('pomel-garage'); $('[data-garage-open]')?.click(); } } catch {} // arrivé depuis le trailer
    return () => { gone = true; playing(false); LAND.removeEventListener('change', onLand); setFs(false); document.removeEventListener('fullscreenchange', onFsChange); document.removeEventListener('webkitfullscreenchange', onFsChange); garage?.dispose(); window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); document.removeEventListener('visibilitychange', vis); eng.dispose(); };
  },
};
