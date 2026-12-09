// Page « Bientôt » : remplace une fonctionnalité pas encore ouverte.
// Compte à rebours, jauge collective, et ce qui arrive ensuite.
import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf, dateShort } from '../lib/fmt.js';
import { bus } from '../lib/ui.js';
import { features, loadFeatures, roadmap, msUntil, shownName } from '../lib/features.js';
import { FEATURE_BY_ID } from '../data/roadmap.js';

export function clock(ms) {
  if (ms <= 0) return { d: 0, h: 0, m: 0, s: 0 };
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}
const pad = (n) => String(n).padStart(2, '0');

export function lockArt(f, size = 'lg') {
  return `<div class="lock-art ${size}" aria-hidden="true">
    <svg class="la-slice" viewBox="0 0 200 200"><circle cx="100" cy="100" r="98" fill="#F5CF4A"/><circle cx="100" cy="100" r="90" fill="#F6EBD3"/>${Array.from({ length: 11 }, (_, i) => { const a0 = (i / 11) * Math.PI * 2 + 0.05, a1 = ((i + 1) / 11) * Math.PI * 2 - 0.05; return `<path d="M100 100 L${100 + 82 * Math.cos(a0)} ${100 + 82 * Math.sin(a0)} A82 82 0 0 1 ${100 + 82 * Math.cos(a1)} ${100 + 82 * Math.sin(a1)} Z" fill="#FF7C86"/>`; }).join('')}</svg>
    <div class="la-disc">${f.open ? `<span class="la-ico">${icon(f.icon)}</span>` : '<span class="la-q">?</span>'}</div>
    <div class="la-tape"><span>BIENTÔT · BIENTÔT · BIENTÔT · BIENTÔT · BIENTÔT · BIENTÔT ·</span></div>
  </div>`;
}

export default {
  mount(el, { feature }) {
    const draw = () => {
      const f = roadmap().find((x) => x.id === feature.id) || feature;
      const st = features.state;
      const coll = st?.collective || 0;
      const left = Math.max(0, (f.goal || 0) - coll);
      const pct = f.goal ? Math.min(100, (coll / f.goal) * 100) : 0;
      const after = f.after ? roadmap().find((x) => x.id === f.after) : null;
      const afterLocked = after && !after.open;
      const next = roadmap().filter((x) => !x.open && x.id !== f.id).sort((a, b) => a.day - b.day).slice(0, 3);
      el.innerHTML = `<div class="page soon-page">
        <section class="soon-hero">
          <div class="stack" style="--gap:22px">
            <span class="eyebrow">Bientôt sur Pomel · ${esc(shownName(f))}</span>
            <h1 class="display">Quelque chose<br><b>se prépare.</b></h1>
            <p class="lead">Indice : <i>${esc(f.hint || '')}</i></p>
            ${f.forced === false ? `<div class="alert">L’équipe a mis cette nouveauté en pause. Elle reviendra vite.</div>` : `
            <div class="soon-clock" data-clock aria-live="off"></div>
            <p class="muted small">Ouverture prévue le <b style="color:var(--text)">${f.opens_at ? new Date(f.opens_at).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : '—'}</b>${afterLocked ? `, juste après la ${esc(shownName(after).toLowerCase())}` : ''}.</p>`}
          </div>
          ${lockArt(f)}
        </section>

        ${f.forced === false ? '' : `<section class="card pad-lg soon-goal">
          <div class="row-between"><span class="label">Objectif de l’étage</span><span class="mono xsmall muted">${nf(coll)} / ${nf(f.goal)} POMELS</span></div>
          <div class="progress lg" role="progressbar" aria-label="Objectif collectif" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
          <p class="muted">${left > 0 ? `Encore <b style="color:var(--text)">${nf(left)} Pomels</b> gagnés à plusieurs, et ça ouvre avant la date. Roulette, jeux, quêtes : tout compte, sauf les virements entre vous.` : 'Objectif atteint : l’ouverture arrive dans quelques instants.'}</p>
        </section>`}

        ${next.length ? `<section class="section">
          <div class="row-between"><span class="eyebrow">Et ensuite</span><a class="btn btn-quiet btn-sm" href="#/saison">Toute la saison ${icon('arrow')}</a></div>
          <div class="soon-next">${next.map((x) => `<a class="card hover soon-mini" href="#/saison"><span class="gt-ico">${icon('lock')}</span><span class="label">${x.opens_at ? dateShort(x.opens_at).toUpperCase() : ''}</span><b>${esc(shownName(x))}</b><span class="muted small"><i>${esc(x.hint)}</i></span></a>`).join('')}</div>
        </section>` : ''}
      </div>`;
      tick();
    };
    const tick = () => {
      const c = el.querySelector('[data-clock]');
      if (!c) return;
      const f = roadmap().find((x) => x.id === feature.id) || feature;
      const ms = msUntil(f);
      const t = clock(ms);
      c.innerHTML = [['jours', t.d], ['h', pad(t.h)], ['min', pad(t.m)], ['s', pad(t.s)]].map(([l, v]) => `<div class="sc-cell"><b class="tnum">${v}</b><span>${l}</span></div>`).join('<i>:</i>');
      if (ms <= 0) { clearInterval(timer); loadFeatures(); }
    };
    draw();
    const timer = setInterval(tick, 1000);
    const off = bus.on('features', draw);
    return () => { clearInterval(timer); off(); };
  },
};
