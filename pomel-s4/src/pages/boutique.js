import { icon } from '../lib/icons.js';
import { avatarHtml } from '../lib/people.js';
import { isOpen, features } from '../lib/features.js';
import { esc } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { bus, confirmBox, toast, zestBurst } from '../lib/ui.js';
import { SHOP, NAME_STYLES, BANNERS, BADGES } from '../data/catalog.js';

const TABS = [['title', 'Titres'], ['name', 'Pseudo'], ['banner', 'Bannières'], ['frame', 'Cadres animés'], ['badge', 'Badges']];

// Prix affiché : le réglage d'économie de l'admin s'applique (arrondi à 50)
const priceOf = (i) => Math.ceil((i.price * (features.state?.eco?.shop || 1)) / 50) * 50;

export default {
  mount(el) {
    let tab = 'title';
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">Boutique</span><h1 class="h1">Dépense tes Pomels,<br><b>soigne ton profil.</b></h1>
      <p class="lead">Titres, effets de pseudo, bannières de profil et badges.${isOpen('battlepass') ? ' Les objets du Battle Pass ne s’achètent pas : ils se méritent.' : ''}</p></div>
      <div class="row-between"><div class="pills" role="tablist">${TABS.map(([k, l]) => `<button class="pill ${k === tab ? 'on' : ''}" data-tab="${k}" role="tab">${l}</button>`).join('')}</div>
      <span class="chip">${icon('coin')}<b class="tnum" data-bal>${nf(store.me.balance)}</b><span class="label">Pomels</span></span></div>
      <div class="grid" style="--min:240px" data-grid></div>
    </div>`;
    const draw = () => {
      const me = store.me;
      el.querySelector('[data-bal]').textContent = nf(me.balance);
      const items = SHOP.filter((i) => i.type === tab && !i.hidden).sort((a, b) => a.price - b.price);
      el.querySelector('[data-grid]').innerHTML = items.map((i) => {
        const owned = me.owned.includes(i.id);
        const equipped = me.equip[i.type] === i.id;
        const afford = me.balance >= priceOf(i);
        let preview = '';
        if (i.type === 'title') preview = `<span class="nameplate">${avatarHtml(me, 'sm')}<span class="np-txt"><b>${esc(me.pseudo)}</b><span class="title-badge" style="font-size:12px;height:24px">${esc(i.name)}</span></span></span>`;
        if (i.type === 'name') preview = `<span class="${NAME_STYLES[i.style]?.css || ''}" style="font-size:24px">${esc(me.pseudo)}</span>`;
        if (i.type === 'frame') preview = `<span class="nameplate">${avatarHtml(me, 'lg', { frame: i.id })}<span class="np-txt"><b>${esc(me.pseudo)}</b><span class="faint xsmall">Cadre animé</span></span></span>`;
        if (i.type === 'banner') preview = `<span class="nameplate">${avatarHtml(me, 'sm')}<span class="np-txt"><b>${esc(me.pseudo)}</b><span class="faint xsmall">Ta carte de profil</span></span></span>`;
        if (i.type === 'badge') preview = `<span class="nameplate">${avatarHtml(me, 'sm')}<span class="np-txt"><b class="row" style="gap:6px">${esc(me.pseudo)}<span class="pbadge" style="color:${BADGES[i.badge].color};width:24px;height:24px">${icon(BADGES[i.badge].icon)}</span></b><span class="faint xsmall">Badge équipé</span></span></span>`;
        return `<div class="card pad-sm shop-item" style="${owned ? 'border-color:rgba(134,209,154,.35)' : ''}">
          <div class="shop-preview ${i.type === 'banner' ? 'pcard ' + BANNERS[i.banner] : ''}">${preview}${owned ? `<span class="owned-mark tag leaf">${icon('check')}</span>` : ''}</div>
          <div class="stack" style="--gap:2px"><b>${esc(i.name)}</b>${i.desc ? `<span class="muted xsmall">${esc(i.desc)}</span>` : ''}</div>
          <div class="row-between"><b class="tnum ${afford || owned ? '' : 'faint'}">${icon('coin').replace('class="ico ', 'style="width:15px;height:15px;display:inline;vertical-align:-2px;color:var(--zest)" class="ico ')} ${nf(priceOf(i))}</b>
          ${owned ? (equipped ? '<span class="tag zest">Équipé</span>' : `<button class="btn btn-ghost btn-sm" data-equip="${i.id}" data-slot="${i.type}">Équiper</button>`)
            : `<button class="btn btn-primary btn-sm" data-buy="${i.id}" ${afford ? '' : 'disabled'}>Acheter</button>`}</div>
        </div>`;
      }).join('');
    };
    el.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) { tab = t.dataset.tab; el.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b === t)); draw(); return; }
      const b = e.target.closest('[data-buy]');
      if (b) {
        const it = SHOP.find((x) => x.id === b.dataset.buy);
        if (!(await confirmBox(`Acheter <b>${esc(it.name)}</b> pour ${nf(priceOf(it))} Pomels ?`, { ok: 'Acheter' }))) return;
        const r = await act('shop_buy', { id: it.id }).catch(() => null);
        if (r) { toast(`${esc(it.name)} est à toi.`, { ico: 'bag' }); const rc = b.getBoundingClientRect(); zestBurst(rc.left + rc.width / 2, rc.top); }
        return;
      }
      const q = e.target.closest('[data-equip]');
      if (q) await act('equip', { slot: q.dataset.slot, item_id: q.dataset.equip }).catch(() => null);
    });
    draw();
    return bus.on('me', draw);
  },
};
