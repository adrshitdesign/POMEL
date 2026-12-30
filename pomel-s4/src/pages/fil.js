// « En direct » : le fil des événements. Il vit à côté du chat (voir chat.js) et ne lui envoie jamais de message.
import { api } from '../api/index.js';
import { bus } from '../lib/ui.js';
import { act, store } from '../lib/store.js';
import { feedItemHtml, groupFeed } from '../lib/feed.js';

// Filtres du fil : par grande famille d'événements
const FILTERS = [['tout', 'Tout', null], ['jeux', 'Jeux', ['record', 'game', 'carriere', 'bp', 'roulette', 'pfc', 'defi', 'pokepom']], ['social', 'Social', ['quete', 'mission', 'proverbe', 'gift', 'group', 'join', 'veteran', 'event']], ['marche', 'Marché', ['hotel', 'marche', 'shop', 'bet', 'conquete', 'jardin']]];

export async function mountFeed(el) {
  let filter = 'tout';
  el.innerHTML = `<div class="row-between"><span class="eyebrow">En direct <span class="dot pulse" style="margin-left:6px"></span></span><a class="btn btn-quiet btn-sm" href="#/proverbe">Proverbe du jour</a></div>
    <div class="pills scroll-x" role="tablist">${FILTERS.map(([k, l]) => `<button class="pill ${k === filter ? 'on' : ''}" data-filter="${k}" role="tab">${l}</button>`).join('')}</div>
    <ul class="list feed compact" data-feed><li class="muted">Chargement…</li></ul>`;
  const list = el.querySelector('[data-feed]');
  let items = await api.call('feed_list', { limit: 100 }).catch(() => []);
  const draw = (fresh = null) => {
    const F = FILTERS.find((x) => x[0] === filter)[2], shown = groupFeed(items.filter((f) => !F || F.includes(f.kind)));
    list.innerHTML = shown.length ? shown.map((f) => feedItemHtml(f, { relative: true, fresh: f.id === fresh, reacts: true, meId: store.me.id })).join('') : '<li class="muted">Rien pour l’instant.</li>';
  };
  draw();
  el.addEventListener('click', async (e) => {
    const fb = e.target.closest('[data-filter]');
    if (fb) { filter = fb.dataset.filter; el.querySelectorAll('[data-filter]').forEach((b) => b.classList.toggle('on', b === fb)); draw(); return; }
    const rb = e.target.closest('[data-freact]');
    if (rb) {
      const r = await act('feed_react', { id: rb.dataset.fid, emoji: rb.dataset.freact }, { refresh: false }).catch(() => null);
      if (r) { const f = items.find((x) => String(x.id) === String(r.id)); if (f) { f.reactions = r.reactions; draw(); } }
      return;
    }
    // Les réactions possibles s'ouvrent en touchant la ligne
    const li = e.target.closest('[data-fitem]');
    if (li && !e.target.closest('a')) { const on = li.classList.contains('open'); list.querySelectorAll('.open').forEach((x) => x.classList.remove('open')); li.classList.toggle('open', !on); }
  });
  return bus.on('rt:feed', (f) => { if (items.some((x) => x.id === f.id)) return; items.unshift(f); draw(f.id); });
}
