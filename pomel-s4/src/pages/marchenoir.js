import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf, timeAgo } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toast, confirmBox, modal, zestBurst } from '../lib/ui.js';
import { avatarHtml, nameHtml } from '../lib/people.js';
import { SHOP_BY_ID } from '../data/catalog.js';
import { rarityOfId, rarityTag } from '../lib/rarity.js';

const ST = { active: ['En vente', 'leaf'], reserved: ['Demande en cours', 'zest'], sold: ['Vendu', ''], cancelled: ['Retiré', ''] };

export default {
  async mount(el) {
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">Marché Noir</span><h1 class="h1">Les titres se revendent<br><b>sous le manteau.</b></h1>
      <p class="lead">Revends un titre que tu possèdes. L’acheteur fait une demande : ses Pomels sont bloqués en séquestre jusqu’à ce que tu acceptes ou refuses.</p></div>
      <div class="row"><button class="btn btn-primary" data-sell>${icon('shades')}Revendre un titre</button></div>
      <section class="section"><span class="eyebrow">Mes annonces</span><div class="grid" style="--min:300px" data-mine></div></section>
      <section class="section"><span class="eyebrow">Le marché</span><div class="grid" style="--min:300px" data-list></div></section>
    </div>`;
    const card = (l) => {
      const me = store.me.id, mine = l.seller_id === me, req = l.requester_id === me;
      const [label, cls] = ST[l.status];
      let actions = '';
      if (mine && l.status === 'active') actions = `<button class="btn btn-quiet btn-sm" data-do="cancel" data-id="${l.id}">Retirer</button>`;
      if (mine && l.status === 'reserved') actions = `<button class="btn btn-primary btn-sm" data-do="respond" data-id="${l.id}" data-v="1">${icon('check')}Vendre à ${esc(l.requester?.pseudo || '')}</button><button class="btn btn-ghost btn-sm" data-do="respond" data-id="${l.id}" data-v="0">Refuser</button>`;
      if (!mine && l.status === 'active') actions = `<button class="btn btn-primary btn-sm" data-do="request" data-id="${l.id}" ${store.me.balance >= l.price && !store.me.owned.includes(l.item_id) ? '' : 'disabled'}>Faire une demande</button>`;
      if (req && l.status === 'reserved') actions = `<span class="muted xsmall">En attente du vendeur</span><button class="btn btn-quiet btn-sm" data-do="cancel" data-id="${l.id}">Retirer ma demande</button>`;
      return `<article class="card ${mine && l.status === 'reserved' ? 'urgent' : ''}">
        <div class="row-between"><div class="row">${avatarHtml(l.seller, 'sm')}${nameHtml(l.seller)}</div><span class="tag ${cls}">${label}</span></div>
        <div class="shop-preview" style="background:#05090A">${rarityTag(rarityOfId(l.item_id))}<span class="title-badge r-${rarityOfId(l.item_id)}" style="font-size:16px;height:34px">${esc(l.name)}</span></div>
        <div class="row-between"><span class="muted xsmall">${timeAgo(l.created_at)}</span><div class="row"><b class="tnum zest">${nf(l.price)}</b>${actions}</div></div>
      </article>`;
    };
    const load = async () => {
      const all = await api.call('marche_list');
      const mine = all.filter((l) => l.seller_id === store.me.id);
      const others = all.filter((l) => l.seller_id !== store.me.id && ['active', 'reserved'].includes(l.status));
      el.querySelector('[data-mine]').innerHTML = mine.map(card).join('') || '<p class="muted small">Aucune annonce.</p>';
      el.querySelector('[data-list]').innerHTML = others.map(card).join('') || `<div class="empty">${icon('shades')}<span>Le marché est calme.</span></div>`;
    };
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-sell]')) {
        const me = store.me;
        const titles = me.owned.filter((id) => id.startsWith('c_') || SHOP_BY_ID[id]?.type === 'title').map((id) => ({ id, name: id.startsWith('c_') ? me.custom_titles[id] : SHOP_BY_ID[id].name }));
        if (!titles.length) { toast('Tu n’as aucun titre à revendre.', { kind: 'err', ico: 'info' }); return; }
        modal({ title: 'Revendre un <b>titre</b>', body: `<form class="stack" data-action="submit:go">
          <label class="field"><span>Titre</span><select class="select input" name="item">${titles.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></label>
          <label class="field"><span>Prix</span><input class="input" name="price" type="number" min="1" required value="5000"></label>
          <p class="hint">Si tu l’as équipé, il sera retiré de ton profil au moment de la vente.</p>
          <div class="row" style="justify-content:flex-end"><button class="btn btn-primary">Mettre en vente</button></div></form>`,
          actions: { go: async (f, ev, close) => { const r = await act('marche_sell', { item_id: f.item.value, price: +f.price.value }).catch(() => null); if (r) { close(); toast('Annonce publiée.', { ico: 'shades' }); load(); } } } });
        return;
      }
      const b = e.target.closest('[data-do]'); if (!b) return;
      const id = b.dataset.id, v = b.dataset.v === '1';
      if (b.dataset.do === 'request' && !(await confirmBox('Tes Pomels seront bloqués jusqu’à la réponse du vendeur. Continuer ?', { ok: 'Faire la demande' }))) return;
      const map = { request: ['marche_request', { id }], respond: ['marche_respond', { id, accept: v }], cancel: ['marche_cancel', { id }] };
      const [fn, args] = map[b.dataset.do];
      const r = await act(fn, args).catch(() => null);
      if (r && b.dataset.do === 'respond' && v) zestBurst();
      load();
    });
    load();
  },
};
