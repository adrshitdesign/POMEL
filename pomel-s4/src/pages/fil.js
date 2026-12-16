import { api } from '../api/index.js';
import { bus } from '../lib/ui.js';
import { act, store } from '../lib/store.js';
import { feedItemHtml } from '../lib/feed.js';
import { esc } from '../lib/dom.js';
import { icon } from '../lib/icons.js';
import { avatarHtml } from '../lib/people.js';

// Filtres du fil : par grande famille d'événements
const FILTERS = [['tout', 'Tout', null], ['jeux', 'Jeux et records', ['record', 'game', 'carriere', 'bp', 'roulette', 'pfc', 'defi']], ['pokepom', 'PokePom', ['pokepom']], ['social', 'Social', ['quete', 'mission', 'proverbe', 'gift', 'group', 'join', 'veteran', 'event']], ['marche', 'Marché', ['hotel', 'marche', 'shop', 'bet', 'conquete', 'jardin']]];

export default {
  async mount(el) {
    let filter = 'tout';
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">En direct <span class="dot pulse" style="margin-left:6px"></span></span><h1 class="h1">Ce qui se passe<br><b>à l’étage.</b></h1>
      <p class="lead">Records, captures rares, défis, ventes, nouveautés qui ouvrent : tout tombe ici en temps réel. Réagis, ça fait plaisir.</p></div>
      <a class="card hover prov-mini hidden" href="#/proverbe" data-prov></a>
      <div class="pills scroll-x" role="tablist">${FILTERS.map(([k, l]) => `<button class="pill ${k === filter ? 'on' : ''}" data-filter="${k}" role="tab">${l}</button>`).join('')}</div>
      <ul class="list feed" data-feed><li class="muted">Chargement…</li></ul>
    </div>`;
    const list = el.querySelector('[data-feed]');
    // Le proverbe du jour, en haut du fil (il n'a plus son propre onglet)
    api.call('proverbe_today').then((p) => {
      const box = el.querySelector('[data-prov]'); if (!box || !p) return;
      box.innerHTML = `<span class="label">${icon('quote')}Proverbe du jour</span>
        <div class="row" style="flex-wrap:nowrap;gap:14px">${avatarHtml(p.author, 'sm')}<div class="stack grow" style="--gap:2px">${p.text ? `<b class="prov-text">« ${esc(p.text)} »</b><span class="muted xsmall">— ${esc(p.author?.pseudo || '')}</span>` : p.mine ? '<b class="prov-text">C’est ton tour : écris le proverbe du jour (+500 Pomels)</b>' : `<span class="muted small">${esc(p.author?.pseudo || '')} n’a pas encore publié son proverbe.</span>`}</div>${icon('chevron')}</div>`;
      box.classList.remove('hidden'); box.classList.toggle('urgent', !!(p.mine && !p.text));
    }).catch(() => {});
    let items = await api.call('feed_list', { limit: 100 });
    const visible = (f) => { const F = FILTERS.find((x) => x[0] === filter)[2]; return !F || F.includes(f.kind); };
    const draw = () => {
      const shown = items.filter(visible);
      list.innerHTML = shown.length ? shown.map((f) => feedItemHtml(f, { relative: true, reacts: true, meId: store.me.id })).join('') : '<li class="muted">Rien pour l’instant.</li>';
    };
    draw();
    el.addEventListener('click', async (e) => {
      const fb = e.target.closest('[data-filter]');
      if (fb) { filter = fb.dataset.filter; el.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('on', b === fb)); draw(); return; }
      const rb = e.target.closest('[data-freact]');
      if (rb) {
        const r = await act('feed_react', { id: rb.dataset.fid, emoji: rb.dataset.freact }, { refresh: false }).catch(() => null);
        if (r) { const f = items.find((x) => String(x.id) === String(r.id)); if (f) { f.reactions = r.reactions; draw(); } }
      }
    });
    return bus.on('rt:feed', (f) => { if (items.some((x) => x.id === f.id)) return; items.unshift(f); if (visible(f)) list.insertAdjacentHTML('afterbegin', feedItemHtml(f, { relative: true, fresh: true, reacts: true, meId: store.me.id })); });
  },
};
