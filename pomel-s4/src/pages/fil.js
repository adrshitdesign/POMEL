import { api } from '../api/index.js';
import { bus } from '../lib/ui.js';
import { act, store } from '../lib/store.js';
import { feedItemHtml } from '../lib/feed.js';

// Filtres du fil : par grande famille d'événements
const FILTERS = [['tout', 'Tout', null], ['jeux', 'Jeux et records', ['record', 'game', 'carriere', 'bp', 'roulette', 'pfc', 'defi']], ['pokepom', 'PokePom', ['pokepom']], ['social', 'Social', ['quete', 'mission', 'proverbe', 'gift', 'group', 'join', 'veteran', 'event']], ['marche', 'Marché', ['hotel', 'marche', 'shop', 'bet', 'conquete', 'jardin']]];

export default {
  async mount(el) {
    let filter = 'tout';
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">En direct <span class="dot pulse" style="margin-left:6px"></span></span><h1 class="h1">Ce qui se passe<br><b>à l’étage.</b></h1>
      <p class="lead">Records, captures rares, défis, ventes, nouveautés qui ouvrent : tout tombe ici en temps réel. Réagis, ça fait plaisir.</p></div>
      <div class="pills scroll-x" role="tablist">${FILTERS.map(([k, l]) => `<button class="pill ${k === filter ? 'on' : ''}" data-filter="${k}" role="tab">${l}</button>`).join('')}</div>
      <ul class="list feed" data-feed><li class="muted">Chargement…</li></ul>
    </div>`;
    const list = el.querySelector('[data-feed]');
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
