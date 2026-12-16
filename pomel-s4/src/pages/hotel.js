import { icon } from '../lib/icons.js';
import { esc, formData } from '../lib/dom.js';
import { nf, countdown } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toast, confirmBox } from '../lib/ui.js';
import { avatarHtml, nameHtml } from '../lib/people.js';
import { unbox } from '../lib/unbox.js';

export default {
  async mount(el) {
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">Hôtel des Ventes</span><h1 class="h1">Invente un titre,<br><b>vends-le 24 heures.</b></h1>
      <p class="lead">Chaque jour, tu peux mettre en vente un titre de ton invention. Pendant 24 h, tout le monde peut l’acheter, autant de fois qu’il y a d’acheteurs. Chaque vente te rapporte son prix.</p></div>
      <form class="card pad-lg" data-form>
        <span class="label">Nouveau titre <span data-limit></span></span>
        <div class="row" style="align-items:flex-end">
          <label class="field grow"><span>Le titre</span><input class="input" name="name" maxlength="50" required placeholder="Survivant du RER C"></label>
          <label class="field" style="width:180px"><span>Prix</span><input class="input" name="price" type="number" min="1" required value="2500"></label>
          <button class="btn btn-primary" data-submit>${icon('gavel')}Mettre en vente</button>
        </div>
      </form>
      <section class="section"><span class="eyebrow">En vente</span><div class="grid" style="--min:300px" data-list></div></section>
    </div>`;
    const form = el.querySelector('[data-form]');
    const sync = () => { form.querySelector('[data-submit]').disabled = !!store.me.hotel_today; el.querySelector('[data-limit]').textContent = store.me.hotel_today ? '· déjà mis en vente aujourd’hui' : '· 1 par jour'; };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = formData(form);
      const r = await act('hotel_create', { name: d.name, price: +d.price }).catch(() => null);
      if (r) { toast('Titre en vente pour 24 h.', { ico: 'gavel' }); form.reset(); load(); }
    });
    const load = async () => {
      const list = await api.call('hotel_list');
      el.querySelector('[data-list]').innerHTML = list.map((h) => {
        const mine = h.creator_id === store.me.id;
        return `<article class="card">
          <div class="row-between"><div class="row">${avatarHtml(h.creator, 'sm')}${nameHtml(h.creator)}</div><span class="tag">${icon('clock')}${countdown(new Date(h.created_at).getTime() + 86400000 - Date.now())}</span></div>
          <div class="shop-preview"><span class="rar-tag r-unique">Unique</span><span class="title-badge r-unique" style="font-size:16px;height:34px">${esc(h.name)}</span></div>
          <div class="row-between"><span class="small muted">${h.buyers.length} acheteur${h.buyers.length > 1 ? 's' : ''}</span>
          <div class="row"><b class="tnum zest">${nf(h.price)}</b>${mine ? '<span class="tag">Ton titre</span>' : h.bought ? '<span class="tag leaf">Acheté</span>' : `<button class="btn btn-primary btn-sm" data-buy="${h.id}" ${store.me.balance >= h.price ? '' : 'disabled'}>Acheter</button>`}</div></div>
        </article>`;
      }).join('') || `<div class="empty">${icon('gavel')}<span>Rien en vente en ce moment.</span></div>`;
      sync();
    };
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-buy]'); if (!b) return;
      if (!(await confirmBox('Acheter ce titre ? Il ira dans ton profil, tu pourras l’équiper.', { ok: 'Acheter' }))) return;
      const r = await act('hotel_buy', { id: b.dataset.buy }).catch(() => null);
      if (r) {
        const it = { name: b.closest('article')?.querySelector('.title-badge')?.textContent };
        load();
        unbox({ preview: `<span class="nameplate">${avatarHtml(store.me, 'sm')}<span class="np-txt"><b>${esc(store.me.pseudo)}</b><span class="title-badge r-unique" style="font-size:14px;height:28px">${esc(it?.name || 'Titre')}</span></span></span>`, name: it?.name || 'Nouveau titre', rarity: 'unique', kind: 'Titre de l’Hôtel des Ventes' });
      }
    });
    load();
  },
};
