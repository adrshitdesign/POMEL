import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { confirmBox, toast } from '../lib/ui.js';
import { api } from '../api/index.js';
import { GAMES, SHOP, BP_REWARD, BP_REROLL_COST, bpThemeFor, BP_THEME_STEPS, SHOP_BY_ID } from '../data/catalog.js';
import { avatarHtml } from '../lib/people.js';

const ROUTE = { snake: 'serpent', rer: 'rer-runner', flappy: 'flappy', tetris: 'tetris', g2048: 'jeu-2048' };

// Thème du mois : 5, 10 et 20 paliers validés ce mois-ci débloquent un titre, une bannière et un cadre animés
function themeCard() {
  const th = bpThemeFor(), me = store.me, d = new Date();
  const mk = d.toISOString().slice(0, 7);
  const n = me.bp?.month?.key === mk ? me.bp.month.n : 0;
  const ids = [`bpm_t${String(th.month + 1).padStart(2, '0')}`, `bpm_${th.id}_b`, `bpm_${th.id}_f`];
  const left = new Date(d.getFullYear(), d.getMonth() + 1, 1) - d;
  return `<section class="card pad-lg bp-theme" style="--th:${th.accent}">
    <div class="row-between"><div class="stack" style="--gap:6px"><span class="label bp-theme-k">Thème du mois · ${esc(d.toLocaleDateString('fr-FR', { month: 'long' }))}</span><h2 class="h2">${esc(th.name)}</h2><span class="muted">${esc(th.tag)}. Encore ${Math.ceil(left / 864e5)} jours.</span></div><span class="bp-theme-n"><b class="tnum">${n}</b><span class="faint">paliers ce mois</span></span></div>
    <div class="progress"><i style="width:${Math.min(100, (n / 20) * 100)}%;background:var(--th)"></i></div>
    <div class="bp-theme-rw">${ids.map((id, k) => { const it = SHOP_BY_ID[id]; const got = me.owned.includes(id); const need = BP_THEME_STEPS[k];
      const prev = it.type === 'frame' ? avatarHtml(me, 'lg', { frame: id }) : it.type === 'banner' ? `<span class="pcard bp-ban ${'banner-' + it.banner}"></span>` : `<span class="title-badge">${esc(it.name)}</span>`;
      return `<div class="bp-rw ${got ? 'got' : n >= need ? 'ok' : ''}"><div class="bp-rw-prev">${prev}</div><b>${esc(it.name)}</b><span class="mono xsmall">${got ? 'DÉBLOQUÉ' : need + ' PALIERS'}</span></div>`; }).join('')}</div>
  </section>`;
}

export default {
  async mount(el) {
    let all = false;
    const draw = (s) => {
      const g = GAMES[s.today.game];
      const rewards = SHOP.filter((i) => i.bp).sort((a, b) => a.bp - b.bp);
      const next = rewards.find((r) => r.bp > s.palier);
      el.innerHTML = `<div class="page">
        <div class="page-head"><span class="eyebrow">Battle Pass · Saison 4</span>
          <h1 class="h1">Palier <b>${s.palier}</b><span class="faint" style="font-weight:300"> / 100</span></h1>
          <p class="lead">Chaque jour, un défi sur un des jeux à score. Tu as raté un jour ? Tu peux en rattraper un par semaine, en faisant deux défis le même jour.</p>
        </div>
        <section class="split">
          <div class="main card pad-lg ${s.today.done ? '' : 'urgent'}" style="gap:18px">
            <span class="label">${s.today.done ? 'DÉFI DU JOUR · VALIDÉ' : (s.today.catchup ? 'RATTRAPAGE' : 'DÉFI DU JOUR') + ' · PALIER ' + (s.palier + 1)}</span>
            <h2 class="h2">${s.today.done ? s.can_catch ? `Validé. <b>Tu en rattrapes un ?</b>` : `Validé. <b>À demain.</b>` : `${nf(s.today.threshold)} ${g.unit}<br><b>au ${g.name}.</b>`}</h2>
            <p class="muted">${s.today.done ? `Tu as gagné ${nf(BP_REWARD)} Pomels. ${s.can_catch ? 'Tu as raté un jour cette semaine : un deuxième défi, et ce palier est rattrapé.' : 'Le prochain défi tombe demain.'}` : `Validation automatique à la fin de ta partie si tu atteins le seuil. Récompense : ${nf(BP_REWARD)} Pomels.`}</p>
            <div class="row">
              ${s.can_catch ? `<button class="btn btn-primary btn-lg" data-catch>${icon('refresh')}Rattraper un jour</button>` : ''}
              ${s.today.done ? '' : `<a class="btn btn-primary btn-lg" href="#/${ROUTE[s.today.game]}">${icon(g.icon)}Jouer au ${esc(g.name)}</a>
              <button class="btn btn-ghost" data-reroll>${icon('refresh')}Autre défi · ${nf(BP_REROLL_COST)} Pomels</button>`}
            </div>
          </div>
          <div class="side card" style="gap:16px">
            <span class="label">Prochaine récompense</span>
            ${next ? `<h3 class="card-title">${esc(next.name)}</h3><span class="tag zest">Palier ${next.bp} · ${next.type === 'title' ? 'titre' : next.type === 'name' ? 'effet de pseudo' : 'bannière'}</span><p class="muted small">Encore ${next.bp - s.palier} palier${next.bp - s.palier > 1 ? 's' : ''}.</p>` : '<h3 class="card-title">Tout est <b>débloqué</b>.</h3>'}
            <div class="progress"><i style="width:${s.palier}%"></i></div>
            <span class="muted small">+${nf(BP_REWARD)} Pomels à chaque palier, un titre tous les 5, un effet tous les 10.</span>
          </div>
        </section>
        ${themeCard()}
        <section class="section">
          <div class="row-between"><span class="eyebrow">Tes 5 prochains paliers</span><button class="btn btn-ghost btn-sm" data-all aria-expanded="${all}">${all ? 'Réduire' : 'Tout voir'}</button></div>
          <ol class="bp-next">${Array.from({ length: Math.min(5, 100 - s.palier) }, (_, k) => { const p = s.palier + 1 + k, r = rewards.find((x) => x.bp === p); return `<li class="card ${k ? '' : 'on'} ${r ? 'gift' : ''}"><span class="label">Palier ${p}</span><b>+${nf(BP_REWARD)} Pomels</b><span class="small ${r ? 'zest' : 'faint'}">${r ? `${icon('gift')}${esc(r.name)}` : k ? `dans ${k} palier${k > 1 ? 's' : ''}` : 'le prochain'}</span></li>`; }).join('') || '<li class="card on"><b>Les 100 paliers sont validés.</b></li>'}</ol>
        </section>
        <section class="section ${all ? '' : 'hidden'}">
          <span class="eyebrow">Les 100 paliers</span>
          <div class="bp-track" role="list">${Array.from({ length: 100 }, (_, i) => { const p = i + 1; const gift = p % 5 === 0; return `<span role="listitem" class="bp-cell ${p <= s.palier ? 'done' : p === s.palier + 1 ? 'next' : ''} ${gift ? 'gift' : ''}" title="Palier ${p}${gift ? ' · récompense' : ''}">${p}</span>`; }).join('')}</div>
        </section>
        <section class="section ${all ? '' : 'hidden'}">
          <span class="eyebrow">Récompenses</span>
          <div class="grid" style="--min:220px">${rewards.map((r) => `<div class="card pad-sm ${r.bp <= s.palier ? '' : 'flat'}" style="${r.bp <= s.palier ? 'border-color:rgba(245,207,74,.35)' : ''}">
            <span class="row-between"><span class="label">PALIER ${r.bp}</span>${r.bp <= s.palier ? `<span class="zest">${icon('check')}</span>` : `<span class="faint">${icon('lock')}</span>`}</span>
            <b>${esc(r.name)}</b><span class="muted xsmall">${r.type === 'title' ? 'Titre' : r.type === 'name' ? 'Effet de pseudo' : 'Bannière animée'}</span></div>`).join('')}</div>
        </section>
      </div>`;
      el.querySelector('[data-all]').addEventListener('click', () => { all = !all; const y = scrollY; draw(s); scrollTo({ top: y, behavior: 'instant' }); });
      el.querySelector('[data-catch]')?.addEventListener('click', async () => { const r = await act('bp_catchup').catch(() => null); if (r) { toast(`Rattrapage : ${GAMES[r.today.game].name}`, { ico: 'star' }); draw(r); } });
      el.querySelector('[data-reroll]')?.addEventListener('click', async () => {
        if (!(await confirmBox(`Tirer un nouveau défi sur un autre jeu pour ${nf(BP_REROLL_COST)} Pomels ?`, { ok: 'Nouveau défi' }))) return;
        const r = await act('bp_reroll').catch(() => null);
        if (r) { toast(`Nouveau défi : ${GAMES[r.today.game].name}`, { ico: 'refresh' }); draw(r); }
      });
    };
    draw(await api.call('bp_state'));
  },
};
