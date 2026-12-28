// La saison : toutes les ouvertures, dans l'ordre, avec la jauge de l'étage.
import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf, countdown } from '../lib/fmt.js';
import { bus } from '../lib/ui.js';
import { features, roadmap, msUntil, shownName, shownText, shownIcon } from '../lib/features.js';
import { FEATURES } from '../data/roadmap.js';

export function seasonTrack({ compact = false } = {}) {
  const st = features.state;
  if (!st) return '';
  const list = FEATURES.filter((f) => !f.later).map((f) => ({ ...f, ...st.features.find((x) => x.id === f.id) }));
  const maxGoal = Math.max(...list.map((f) => f.goal));
  const coll = st.collective || 0;
  const pct = Math.min(100, (coll / maxGoal) * 100);
  const next = list.filter((f) => !f.open).sort((a, b) => a.day - b.day)[0];
  return `<div class="season-track ${compact ? 'compact' : ''}">
    <div class="st-bar"><i style="width:${pct}%"></i>${list.map((f) => `<span class="st-pin ${f.open ? 'open' : ''} ${next && f.id === next.id ? 'next' : ''}" style="left:${(f.goal / maxGoal) * 100}%" title="${esc(shownName(f))} · ${nf(f.goal)} Pomels">${icon(f.open ? 'check' : 'lock')}</span>`).join('')}</div>
    <div class="row-between mono xsmall muted"><span>L’ÉTAGE A GAGNÉ ${nf(coll)} POMELS DEPUIS LE LANCEMENT</span>${next ? `<span>PROCHAIN PALIER : ${nf(next.goal)}</span>` : '<span>TOUT EST OUVERT</span>'}</div>
  </div>`;
}

export default {
  mount(el) {
    const draw = () => {
      const st = features.state;
      const list = roadmap();
      const open = list.filter((f) => f.open).length;
      el.innerHTML = `<div class="page">
        <div class="page-head"><span class="eyebrow">Saison 4 · Agrume</span>
          <h1 class="h1">La saison s’ouvre<br><b>petit à petit.</b></h1>
          <p class="lead">Au lancement, le socle est là : roulette, arcade, chat, boutique. Le reste arrive au fil des semaines, à sa date, ou plus tôt si l’étage gagne assez de Pomels ensemble. Ce qui se cache derrière ? Surprise.</p>
        </div>
        <section class="card pad-lg stack" style="--gap:18px">
          <div class="row-between"><span class="label">Objectif collectif</span><span class="tag ${open === list.length ? 'leaf' : 'zest'}">${open} / ${list.length} ouvertes</span></div>
          ${seasonTrack()}
        </section>
        <ol class="season-list">${[...list].sort((a, b) => a.day - b.day).map((f) => {
          const ms = msUntil(f);
          const status = f.open ? `<span class="tag leaf">${icon('check')}Ouvert</span>` : f.forced === false ? '<span class="tag">En pause</span>' : `<span class="tag zest">${ms > 0 ? 'Dans ' + countdown(ms) : 'Imminent'}</span>`;
          return `<li class="sl-row ${f.open ? 'open' : ''}">
            <span class="sl-day mono">${new Date(f.opens_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).toUpperCase()}</span>
            <span class="sl-dot">${icon(shownIcon(f))}</span>
            <div class="sl-body"><b>${esc(shownName(f))}</b><span class="muted small">${f.open ? esc(f.pitch) : `<i>${esc(f.hint)}</i>`}</span></div>
            <div class="sl-side">${status}<span class="mono xsmall faint">OU ${nf(f.goal)} POMELS</span></div>
            ${f.open && f.routes[0] ? `<a class="sl-link" href="#/${f.routes[0]}" aria-label="Ouvrir ${esc(f.name)}"></a>` : ''}
          </li>`;
        }).join('')}</ol>
        ${st?.is_admin ? `<a class="btn btn-ghost" href="#/admin" style="align-self:flex-start">${icon('gear')}Piloter les ouvertures</a>` : ''}
      </div>`;
    };
    draw();
    const off = bus.on('features', draw);
    const t = setInterval(draw, 30000);
    return () => { off(); clearInterval(t); };
  },
};
