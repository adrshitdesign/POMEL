// Page générique des jeux à score : HUD, overlay, envoi du score, classements.
import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toastGain, zestBurst, toast } from '../lib/ui.js';
import { avatarHtml, nameHtml } from '../lib/people.js';
import { GAMES, gameReward, WEEKLY_PRIZES } from '../data/catalog.js';

const ENGINES = {
  snake: () => import('../games/snake.js'),
  rer: () => import('../games/rer.js'),
  flappy: () => import('../games/flappy.js'),
  tetris: () => import('../games/tetris.js'),
  g2048: () => import('../games/g2048.js'),
};

export default {
  async mount(el, { game }) {
    const G = GAMES[game];
    const E0 = (await ENGINES[game]()).default;
    // Certains jeux ont un cadre plus étroit sur téléphone
    const E = E0.mobileWidth && innerWidth < 600 ? { ...E0, width: E0.mobileWidth } : E0;
    let lbPeriod = 'week', bp = null, running = false;
    el.innerHTML = `<div class="page" style="gap:32px">
      <div class="row-between"><div class="stack" style="--gap:10px"><span class="eyebrow">${esc(E.kicker || 'Arcade')}</span><h1 class="h2">${E.title}</h1></div><div data-bpslot></div></div>
      <div class="game-layout">
        <div class="game-stage ${E.width / E.height > 1.6 ? 'wide' : ''}" style="--gw:${E.width}px;--ar:${(E.width / E.height).toFixed(4)}">
          <div class="game-hud">
            <div class="kpi"><span class="label">${esc(G.unit)}</span><span class="v" data-score>0</span></div>
            <div class="kpi"><span class="label">Pomels</span><span class="v leaf" data-earn>+0</span></div>
            <div class="kpi"><span class="label">Record</span><span class="v" data-best>—</span></div>
          </div>
          <div class="game-frame" data-frame>
            <canvas width="${E.width * 3}" height="${E.height * 3}" data-w="${E.width}" style="aspect-ratio:${E.width}/${E.height}" aria-label="${esc(G.name)}"></canvas>
            <div class="game-overlay" data-overlay>
              ${E.height >= 360 ? `<span class="icon-tile" style="width:64px;height:64px;color:var(--zest)">${icon(G.icon)}</span>` : ''}
              <h2 class="h3" data-ot>${E.title}</h2>
              <p class="muted small" data-os style="max-width:320px">${E.intro}</p>
              <button class="btn btn-primary btn-lg" data-start>${icon('play')}Jouer</button>
              ${E.height >= 360 ? `<span class="mono xsmall faint">${esc(E.controls)}</span>` : ''}
            </div>
          </div>
          ${E.height < 360 ? `<span class="mono xsmall faint">${esc(E.controls)}</span>` : ''}
          ${E.dpad ? `<div class="dpad" data-dpad>${E.dpad}</div>` : ''}
        </div>
        <aside class="game-side">
          <div class="card pad-sm"><span class="label">Gains</span><p class="small muted">${esc(E.rewardText || '')} Plafond : ${nf(G.cap)} Pomels par jour. Classement hebdo : ${WEEKLY_PRIZES.map(nf).join(' / ')} Pomels lundi.</p></div>
          <div class="row-between"><span class="eyebrow">Classement</span><div class="pills">${[['week', 'Semaine'], ['all', 'Saison']].map(([k, l]) => `<button class="pill ${k === lbPeriod ? 'on' : ''}" data-period="${k}">${l}</button>`).join('')}</div></div>
          <ol class="list" data-lb></ol>
        </aside>
      </div>
    </div>`;
    const $ = (s) => el.querySelector(s);
    const canvas = $('canvas');
    const overlay = $('[data-overlay]');

    const loadLb = async () => {
      const rows = await api.call('lb_game', { game, period: lbPeriod }).catch(() => []);
      $('[data-lb]').innerHTML = rows.slice(0, 12).map((p, i) => `<li class="${p.id === store.me.id ? 'me' : ''}"><span class="rank r${i + 1}">${i + 1}</span>${avatarHtml(p, 'sm')}<span class="li-main">${nameHtml(p)}</span><b class="tnum">${nf(p.score)}</b></li>`).join('') || '<li class="muted small">Personne cette semaine. À toi.</li>';
      const all = lbPeriod === 'all' ? rows : await api.call('lb_game', { game, period: 'all' }).catch(() => []);
      const mine = all.find((r) => r.id === store.me.id);
      $('[data-best]').textContent = mine ? nf(mine.score) : '—';
    };
    const loadBp = async () => {
      bp = await api.call('bp_state').catch(() => null);
      const slot = $('[data-bpslot]');
      if (bp && bp.today.game === game && !bp.today.done && bp.palier < 100) slot.innerHTML = `<span class="tag zest" style="height:36px;font-size:12px">${icon('star')}Défi Battle Pass : ${nf(bp.today.threshold)} ${esc(G.unit)}</span>`;
      else slot.innerHTML = '';
    };

    const eng = E.create(canvas, {
      score: (n) => { $('[data-score]').textContent = nf(n); $('[data-earn]').textContent = '+' + nf(gameReward(game, n)); },
      over: async (score) => {
        running = false;
        overlay.classList.remove('hidden');
        $('[data-ot]').innerHTML = E.overTitle ? E.overTitle(score) : `<b>${nf(score)}</b> ${esc(G.unit)}`;
        $('[data-os]').textContent = 'Envoi du score…';
        $('[data-start]').innerHTML = `${icon('refresh')}Rejouer`;
        if (score <= 0) { $('[data-os]').textContent = 'Pas de score cette fois. Retente.'; return; }
        const r = await act('score_submit', { game, score, token }).catch(() => null);
        token = null;
        if (!r) { $('[data-os]').textContent = 'Score non enregistré.'; return; }
        if (r.error) { $('[data-os]').textContent = r.error; return; }
        const parts = [];
        if (r.reward) parts.push(`+${nf(r.reward)} Pomels`);
        if (r.capped) parts.push('plafond du jour atteint');
        if (r.record) parts.push('nouveau record perso');
        $('[data-os]').textContent = parts.join(' · ') || 'Score enregistré.';
        if (r.reward) toastGain(r.reward, G.name);
        if (r.bp) { toast(`<b>Battle Pass</b> : palier ${r.bp.palier} validé.`, { ico: 'star' }); zestBurst(); loadBp(); }
        else if (r.record) zestBurst();
        loadLb();
      },
    });
    let token = null;
    const start = () => {
      overlay.classList.add('hidden'); running = true; $('[data-score]').textContent = '0'; $('[data-earn]').textContent = '+0'; eng.start(); canvas.focus?.();
      // la partie est datée côté serveur : un score doit coller à sa durée
      token = null; api.call('game_start', { game }).then((r) => { token = r.token; }).catch(() => {});
    };
    $('[data-start]').addEventListener('click', start);
    const onKey = (e) => {
      if (!running && (e.key === 'Enter' || e.key === ' ') && !overlay.classList.contains('hidden') && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); start(); return; }
      if (!running) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'p' || e.key === 'Escape') { eng.togglePause?.(); return; }
      eng.key?.(e, e.type === 'keydown');
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    $('[data-dpad]')?.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-k]'); if (b && running) { e.preventDefault(); eng.key?.({ key: b.dataset.k, preventDefault() {} }, true); } });
    $('[data-dpad]')?.addEventListener('pointerup', (e) => { const b = e.target.closest('[data-k]'); if (b && running) eng.key?.({ key: b.dataset.k, preventDefault() {} }, false); });
    el.querySelectorAll('[data-period]').forEach((b) => b.addEventListener('click', () => { lbPeriod = b.dataset.period; el.querySelectorAll('[data-period]').forEach((x) => x.classList.toggle('on', x === b)); loadLb(); }));
    const vis = () => { if (document.hidden && running) eng.pause?.(); };
    document.addEventListener('visibilitychange', vis);
    loadLb(); loadBp(); eng.idle?.();
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); document.removeEventListener('visibilitychange', vis); eng.dispose(); };
  },
};
