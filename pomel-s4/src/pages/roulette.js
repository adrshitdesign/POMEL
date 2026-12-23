import { icon } from '../lib/icons.js';
import { nf, countdown } from '../lib/fmt.js';
import { store } from '../lib/store.js';
import { bus } from '../lib/ui.js';
import { mountFruit } from '../lib/fruit.js';
import { ROULETTE_PRIZES } from '../data/catalog.js';

export default {
  mount(el) {
    const total = ROULETTE_PRIZES.reduce((a, p) => a + p.w, 0);
    el.innerHTML = `<div class="page">
      <section class="hero">
        <div class="hero-text">
          <span class="eyebrow">Roulette · 1 tirage par jour</span>
          <h1 class="display">Lance<br><b>le pomelo.</b></h1>
          <p class="lead">Attrape le fruit et lance-le d’un coup sec, comme une roue. Il s’arrête sur un quartier : c’est ton gain du jour. Ouverture chaque matin à 9h15.</p>
          <div class="row" data-state></div>
          <div class="card deep" style="max-width:560px">
            <span class="label">Probabilités</span>
            <div class="stack" style="--gap:8px">${ROULETTE_PRIZES.map((p) => `<div class="row" style="gap:12px;flex-wrap:nowrap"><b class="tnum" style="width:70px">${nf(p.amount)}</b><div class="progress sm" style="flex:1"><i style="width:${(p.w / Math.max(...ROULETTE_PRIZES.map((x) => x.w))) * 100}%"></i></div><span class="mono xsmall muted" style="width:40px;text-align:right">${Math.round((p.w / total) * 100)} %</span></div>`).join('')}</div>
          </div>
        </div>
        <div class="hero-fruit" data-fruit></div>
      </section>
    </div>`;
    const fruit = mountFruit(el.querySelector('[data-fruit]'), { size: 520 });
    const state = el.querySelector('[data-state]');
    const draw = () => {
      const me = store.me;
      const next = (() => { const t = new Date(); if (t.getHours() > 9 || (t.getHours() === 9 && t.getMinutes() >= 15)) t.setDate(t.getDate() + 1); t.setHours(9, 15, 0, 0); return t - Date.now(); })();
      state.innerHTML = me.can_spin
        ? `<button class="btn btn-primary btn-lg" data-spin>${icon('roulette')}Lancer pour moi</button><span class="muted small">ou lance le fruit à la main</span>`
        : `<span class="tag ${me.spun_today ? 'leaf' : ''}">${me.spun_today ? 'Tirage fait aujourd’hui' : 'Pas encore ouvert'}</span><span class="muted small">Prochain tirage dans ${countdown(next)}</span>`;
      state.querySelector('[data-spin]')?.addEventListener('click', () => fruit.spin());
    };
    draw();
    const off = bus.on('me', () => { draw(); fruit.caption(); });
    return () => { off(); fruit.dispose(); };
  },
};
