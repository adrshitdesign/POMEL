import { icon } from '../lib/icons.js';
import { avatarHtml } from '../lib/people.js';
import { isOpen, features } from '../lib/features.js';
import { esc } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { bus, confirmBox, toast } from '../lib/ui.js';
import { SHOP, SHOP_BY_ID, NAME_STYLES, BANNERS, BADGES, shopExpired } from '../data/catalog.js';
import { rarityOf, rarityTag, RARITIES } from '../lib/rarity.js';
import { unbox } from '../lib/unbox.js';

const TABS = [['title', 'Titres'], ['name', 'Pseudo'], ['banner', 'Bannières'], ['frame', 'Cadres animés'], ['badge', 'Badges']];
const KIND = { title: 'Titre', name: 'Effet de pseudo', banner: 'Bannière', frame: 'Cadre animé', badge: 'Badge' };

// Prix affiché : le réglage d'économie de l'admin s'applique (arrondi à 50) ; vitrine du jour : -25 %
const basePrice = (i) => Math.ceil((i.price * (features.state?.eco?.shop || 1)) / 50) * 50;
let deals = { ids: [], off: 25 };
const isDeal = (i) => deals.ids.includes(i.id);
const priceOf = (i) => (isDeal(i) ? Math.ceil((i.price * (1 - deals.off / 100) * (features.state?.eco?.shop || 1)) / 50) * 50 : basePrice(i));
const coin = (s = 15) => icon('coin').replace('class="ico ', `style="width:${s}px;height:${s}px;display:inline;vertical-align:-2px;color:var(--zest)" class="ico `);

// Aperçu d'un objet sur la carte du joueur
export function previewHtml(i, me, big = false) {
  const t = big ? 'font-size:14px;height:28px' : 'font-size:12px;height:24px';
  if (i.type === 'title') return `<span class="nameplate">${avatarHtml(me, 'sm')}<span class="np-txt"><b>${esc(me.pseudo)}</b><span class="title-badge r-${rarityOf(i)}" style="${t}">${esc(i.name)}</span></span></span>`;
  if (i.type === 'name') return `<span class="${NAME_STYLES[i.style]?.css || ''}" style="font-size:${big ? 30 : 24}px">${esc(me.pseudo)}</span>`;
  if (i.type === 'frame') return `<span class="nameplate">${avatarHtml(me, 'lg', { frame: i.id })}<span class="np-txt"><b>${esc(me.pseudo)}</b><span class="faint xsmall">Cadre animé</span></span></span>`;
  if (i.type === 'banner') return `<span class="nameplate pcard ${BANNERS[i.banner]}" style="padding:10px 14px;border-radius:14px">${avatarHtml(me, 'sm')}<span class="np-txt"><b>${esc(me.pseudo)}</b><span class="faint xsmall">Ta carte de profil</span></span></span>`;
  if (i.type === 'badge') return `<span class="nameplate">${avatarHtml(me, 'sm')}<span class="np-txt"><b class="row" style="gap:6px">${esc(me.pseudo)}<span class="pbadge pb-${i.badge} rb-${rarityOf(i)}" style="color:${BADGES[i.badge].color};width:24px;height:24px">${icon(BADGES[i.badge].icon)}</span></b><span class="faint xsmall">Badge équipé</span></span></span>`;
  return '';
}

export default {
  mount(el) {
    let tab = 'title', mysteryDone = false;
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">Monop’ · Boutique</span><h1 class="h1">Dépense tes Pomels,<br><b>soigne ton profil.</b></h1>
      <p class="lead">Titres, effets de pseudo, bannières, cadres et badges. Plus c’est rare, plus ça brille.${isOpen('battlepass') ? ' Les objets du Battle Pass ne s’achètent pas : ils se méritent.' : ''}</p></div>
      <section class="vitrine" data-vitrine></section>
      <div class="row-between"><div class="pills" role="tablist">${TABS.map(([k, l]) => `<button class="pill ${k === tab ? 'on' : ''}" data-tab="${k}" role="tab">${l}</button>`).join('')}</div>
      <span class="chip">${icon('coin')}<b class="tnum" data-bal>${nf(store.me.balance)}</b><span class="label">Pomels</span></span></div>
      <div class="rar-legend">${['commun', 'rare', 'epique', 'legendaire'].map((r) => rarityTag(r)).join('')}</div>
      <div class="grid" style="--min:240px" data-grid></div>
    </div>`;
    const buyBtn = (i, me, extra = '') => {
      const owned = me.owned.includes(i.id), equipped = me.equip[i.type] === i.id, afford = me.balance >= priceOf(i);
      return owned ? (equipped ? '<span class="tag zest">Équipé</span>' : `<button class="btn btn-ghost btn-sm" data-equip="${i.id}" data-slot="${i.type}">Équiper</button>`)
        : `<button class="btn btn-primary btn-sm ${extra}" data-buy="${i.id}" ${afford ? '' : 'disabled'}>Acheter</button>`;
    };
    const priceHtml = (i, me) => {
      const owned = me.owned.includes(i.id), afford = me.balance >= priceOf(i);
      return isDeal(i) ? `<span class="row" style="gap:6px"><s class="faint small tnum">${nf(basePrice(i))}</s><b class="tnum zest">${coin()} ${nf(priceOf(i))}</b></span>`
        : `<b class="tnum ${afford || owned ? '' : 'faint'}">${coin()} ${nf(priceOf(i))}</b>`;
    };
    const midnight = () => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/Paris' })); const h = 23 - d.getHours(), m = 59 - d.getMinutes(); return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`; };
    const drawVitrine = () => {
      const me = store.me, box = el.querySelector('[data-vitrine]');
      const items = deals.ids.map((id) => SHOP_BY_ID[id]).filter(Boolean);
      if (!items.length) { box.innerHTML = ''; return; }
      box.innerHTML = `<div class="row-between"><span class="eyebrow">${icon('sparkle')}Vitrine du jour · -${deals.off} %</span><span class="mono xsmall muted">Change dans ${midnight()}</span></div>
        <div class="vitrine-grid">
          ${items.map((i, k) => { const r = rarityOf(i); return `<article class="vit-card r-${r}" style="--rc:${RARITIES[r].color};--d:${k * 0.08}s">
            <span class="vit-off">-${deals.off} %</span>${rarityTag(r)}
            <div class="vit-preview">${previewHtml(i, me, true)}</div>
            <div class="stack" style="--gap:2px"><span class="label">${KIND[i.type]}</span><b class="vit-name">${esc(i.name)}</b></div>
            <div class="row-between">${priceHtml(i, me)}${buyBtn(i, me)}</div></article>`; }).join('')}
          <article class="vit-card mystery" style="--d:.24s">
            <span class="vit-off">1 / jour</span>
            <div class="mys-box" aria-hidden="true"><div class="ub-box mystery small"><div class="ub-lid"><i></i></div><div class="ub-body"><i></i><span>?</span></div></div></div>
            <div class="stack" style="--gap:2px"><span class="label">Colis mystère</span><b class="vit-name">Un objet au hasard que tu n’as pas</b><span class="muted xsmall">Valeur de 3 000 à 25 000 Pomels.</span></div>
            <div class="row-between"><b class="tnum">${coin()} ${nf(deals.mystery_price || 7500)}</b>${mysteryDone ? '<span class="tag">Demain</span>' : `<button class="btn btn-primary btn-sm" data-mystery ${me.balance >= (deals.mystery_price || 7500) ? '' : 'disabled'}>Ouvrir</button>`}</div></article>
        </div>`;
    };
    const draw = () => {
      const me = store.me;
      el.querySelector('[data-bal]').textContent = nf(me.balance);
      drawVitrine();
      const items = SHOP.filter((i) => i.type === tab && !i.hidden && (!shopExpired(i) || me.owned.includes(i.id))).sort((a, b) => (!!b.until - !!a.until) || a.price - b.price); // éditions limitées en tête
      el.querySelector('[data-grid]').innerHTML = items.map((i) => {
        const owned = me.owned.includes(i.id), r = rarityOf(i);
        return `<div class="card pad-sm shop-item r-${r} ${owned ? 'owned' : ''}" style="--rc:${RARITIES[r].color}">
          <div class="shop-preview ${i.type === 'banner' ? 'pcard ' + BANNERS[i.banner] : ''}">${i.type === 'banner' ? previewHtml(i, me).replace(/class="nameplate pcard [^"]*"[^>]*>/, 'class="nameplate">') : previewHtml(i, me)}${owned ? `<span class="owned-mark tag leaf">${icon('check')}</span>` : ''}${i.until ? '<span class="rar-tag r-exclusif">Édition limitée</span>' : rarityTag(r)}${isDeal(i) ? `<span class="vit-off sm">-${deals.off} %</span>` : ''}${i.until && !shopExpired(i) ? `<span class="vit-off sm" style="background:var(--sky)">Jusqu’au ${new Date(i.until + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span>` : ''}</div>
          <div class="stack" style="--gap:2px"><b>${esc(i.name)}</b>${i.desc ? `<span class="muted xsmall">${esc(i.desc)}</span>` : ''}</div>
          <div class="row-between">${priceHtml(i, me)}${buyBtn(i, me)}</div>
        </div>`;
      }).join('');
    };
    const loadDeals = async () => { const d = await api.call('shop_deals').catch(() => null); if (d) { deals = d; mysteryDone = !!d.mystery_done; draw(); } };
    el.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) { tab = t.dataset.tab; el.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b === t)); draw(); return; }
      const b = e.target.closest('[data-buy]');
      if (b) {
        const it = SHOP.find((x) => x.id === b.dataset.buy);
        if (!(await confirmBox(`Acheter <b>${esc(it.name)}</b> pour ${nf(priceOf(it))} Pomels ?${isDeal(it) ? ` <span class="zest">(vitrine du jour, -${deals.off} %)</span>` : ''}`, { ok: 'Acheter' }))) return;
        const r = await act('shop_buy', { id: it.id }).catch(() => null);
        if (r) unbox({ preview: previewHtml(it, store.me, true), name: it.name, rarity: rarityOf(it), kind: KIND[it.type], onEquip: () => act('equip', { slot: it.type, item_id: it.id }).catch(() => null) });
        return;
      }
      if (e.target.closest('[data-mystery]')) {
        if (!(await confirmBox(`Ouvrir un colis mystère pour ${nf(deals.mystery_price || 7500)} Pomels ? Tu reçois un objet au hasard que tu n’as pas encore.`, { ok: 'Ouvrir' }))) return;
        const r = await act('shop_mystery').catch(() => null);
        if (r?.item) {
          mysteryDone = true;
          const it = SHOP_BY_ID[r.item];
          await unbox({ preview: previewHtml(it, store.me, true), name: it.name, rarity: rarityOf(it), kind: `${KIND[it.type]} · valeur ${nf(basePrice(it))}`, mystery: true, onEquip: () => act('equip', { slot: it.type, item_id: it.id }).catch(() => null) });
          draw();
        }
        return;
      }
      const q = e.target.closest('[data-equip]');
      if (q) { const r = await act('equip', { slot: q.dataset.slot, item_id: q.dataset.equip }).catch(() => null); if (r) toast('Équipé.', { ico: 'check' }); }
    });
    draw();
    loadDeals();
    return bus.on('me', draw);
  },
};
