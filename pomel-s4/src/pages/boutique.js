import { icon } from '../lib/icons.js';
import { avatarHtml, nameHtml, titleHtml, bannerClass } from '../lib/people.js';
import { basePrice, pinned, setPin } from '../lib/pin.js';
import { isOpen, features } from '../lib/features.js';
import { esc } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { bus, confirmBox, toast, modal } from '../lib/ui.js';
import { SHOP, SHOP_BY_ID, NAME_STYLES, BANNERS, BADGES, shopExpired } from '../data/catalog.js';
import { rarityOf, rarityTag, RARITIES } from '../lib/rarity.js';
import { unbox } from '../lib/unbox.js';
import { carPreview, carKind, carEquip } from '../lib/car-item.js';

const TABS = [['title', 'Titres'], ['name', 'Pseudo'], ['banner', 'Bannières'], ['frame', 'Cadres animés'], ['badge', 'Badges']];
const KIND = { title: 'Titre', name: 'Effet de pseudo', banner: 'Bannière', frame: 'Cadre animé', badge: 'Badge' };

// Prix affiché : le réglage d'économie de l'admin s'applique (arrondi à 50) ; vitrine du jour : -25 %
let deals = { ids: [], off: 25 };
const isDeal = (i) => deals.ids.includes(i.id);
const priceOf = (i) => (isDeal(i) ? Math.ceil((i.price * (1 - deals.off / 100) * (features.state?.eco?.shop || 1)) / 50) * 50 : basePrice(i));
const coin = (s = 15) => icon('coin').replace('class="ico ', `style="width:${s}px;height:${s}px;display:inline;vertical-align:-2px;color:var(--zest)" class="ico `);

// Aperçu d'un objet sur la carte du joueur
export function previewHtml(i, me, big = false) {
  if (i.type === 'car') return carPreview(i);
  const t = big ? 'font-size:14px;height:28px' : 'font-size:12px;height:24px';
  if (i.type === 'title') return `<span class="nameplate">${avatarHtml(me, 'sm')}<span class="np-txt"><b>${esc(me.pseudo)}</b><span class="title-badge r-${rarityOf(i)}" style="${t}">${esc(i.name)}</span></span></span>`;
  if (i.type === 'name') return `<span class="${NAME_STYLES[i.style]?.css || ''}" style="font-size:${big ? 30 : 24}px">${esc(me.pseudo)}</span>`;
  if (i.type === 'frame') return `<span class="nameplate">${avatarHtml(me, 'lg', { frame: i.id })}<span class="np-txt"><b>${esc(me.pseudo)}</b><span class="faint xsmall">Cadre animé</span></span></span>`;
  if (i.type === 'banner') return `<span class="nameplate pcard ${BANNERS[i.banner]}" style="padding:10px 14px;border-radius:14px">${avatarHtml(me, 'sm')}<span class="np-txt"><b>${esc(me.pseudo)}</b><span class="faint xsmall">Ta carte de profil</span></span></span>`;
  if (i.type === 'badge') return `<span class="nameplate">${avatarHtml(me, 'sm')}<span class="np-txt"><b class="row" style="gap:6px">${esc(me.pseudo)}<span class="pbadge pb-${i.badge} rb-${rarityOf(i)}" style="color:${BADGES[i.badge].color};width:24px;height:24px">${icon(BADGES[i.badge].icon)}</span></b><span class="faint xsmall">Badge équipé</span></span></span>`;
  return '';
}

// Essayer avant d'acheter : sa carte de profil et un message du chat, avec l'objet posé dessus
function tryOn(it) {
  const me = store.me, fake = { ...me, equip: { ...me.equip, [it.type]: it.id }, title: it.type === 'title' ? it.name : me.title };
  modal({ title: `Essayer <b>${esc(it.name)}</b>`, body: `<div class="stack tryon" style="--gap:18px">
    <span class="label">Ta carte de profil</span>
    <div class="profile-card pcard ${bannerClass(fake)}">${avatarHtml(fake, 'xl')}<div class="stack grow" style="--gap:8px"><span class="h2" style="font-weight:800">${nameHtml(fake, { link: false })}</span><div class="row">${titleHtml(fake)}</div></div></div>
    <span class="label">Dans le chat</span>
    <div class="card pad-sm"><div class="msg">${avatarHtml(fake, 'sm')}<div class="msg-body"><div class="msg-head">${nameHtml(fake, { link: false })}<span class="mono xsmall faint">12:29</span></div><div class="msg-text">Qui descend manger ?</div></div></div></div>
    <p class="muted small">${me.owned.includes(it.id) ? 'Il est déjà à toi.' : `Prix : <b class="zest">${nf(priceOf(it))} Pomels</b>. Personne d’autre ne voit cet essai.`}</p></div>` });
}

export default {
  mount(el) {
    let tab = 'title', mysteryDone = false, reach = false, sort = 'price', unfold = false;
    const RANK = Object.keys(RARITIES);
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">Monop’ · Boutique</span><h1 class="h1">Dépense tes Pomels,<br><b>soigne ton profil.</b></h1>
      <p class="lead">Titres, effets de pseudo, bannières, cadres et badges. Plus c’est rare, plus ça brille.${isOpen('battlepass') ? ' Les objets du Battle Pass ne s’achètent pas : ils se méritent.' : ''}</p></div>
      <section class="vitrine" data-vitrine></section>
      <div class="row-between"><div class="pills" role="tablist">${TABS.map(([k, l]) => `<button class="pill ${k === tab ? 'on' : ''}" data-tab="${k}" role="tab">${l}</button>`).join('')}</div>
      <span class="chip">${icon('coin')}<b class="tnum" data-bal>${nf(store.me.balance)}</b><span class="label">Pomels</span></span></div>
      <div class="row-between shop-filters"><button class="pill solo" data-reach aria-pressed="false">${icon('coin')}À ma portée</button>
        <div class="pills" role="group" aria-label="Trier">${[['price', 'Par prix'], ['rarity', 'Par rareté']].map(([k, l]) => `<button class="pill ${k === sort ? 'on' : ''}" data-sort="${k}">${l}</button>`).join('')}</div></div>
      <div class="grid" style="--min:240px" data-grid></div>
      <button class="btn btn-ghost hidden" data-unfold style="align-self:center"></button>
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
            <div class="stack" style="--gap:2px"><span class="label">Colis mystère</span><b class="vit-name">Un objet au hasard que tu n’as pas</b><span class="muted xsmall">${isOpen('drive_garage') ? 'Pour ton profil ou pour ta voiture. ' : ''}Valeur de 3 000 à 25 000 Pomels.</span></div>
            <div class="row-between"><b class="tnum">${coin()} ${nf(deals.mystery_price || 7500)}</b>${mysteryDone ? '<span class="tag">Demain</span>' : `<button class="btn btn-primary btn-sm" data-mystery ${me.balance >= (deals.mystery_price || 7500) ? '' : 'disabled'}>Ouvrir</button>`}</div></article>
        </div>`;
    };
    const draw = () => {
      const me = store.me;
      el.querySelector('[data-bal]').textContent = nf(me.balance);
      drawVitrine();
      const list = SHOP.filter((i) => i.type === tab && !i.hidden && (!shopExpired(i) || me.owned.includes(i.id)));
      list.sort((a, b) => (!!b.until - !!a.until) || (sort === 'rarity' ? RANK.indexOf(rarityOf(b)) - RANK.indexOf(rarityOf(a)) : 0) || a.price - b.price); // éditions limitées en tête
      // Trop cher : replié, sauf les quatre objets les plus proches du solde, l'objet épinglé et les éditions limitées
      const far = (i) => !me.owned.includes(i.id) && priceOf(i) > me.balance, pin = pinned()?.id;
      const near = new Set(list.filter(far).sort((a, b) => a.price - b.price).slice(0, 4).map((i) => i.id));
      const keep = (i) => !far(i) || (!reach && (unfold || near.has(i.id) || i.id === pin || i.until));
      const items = list.filter(keep), more = list.length - items.length, uf = el.querySelector('[data-unfold]');
      uf.classList.toggle('hidden', reach || (!more && !unfold)); uf.textContent = unfold ? 'Replier les objets trop chers' : `Voir les ${more} objets plus chers`;
      el.querySelector('[data-grid]').innerHTML = items.map((i) => {
        const owned = me.owned.includes(i.id), r = rarityOf(i);
        return `<div class="card pad-sm shop-item r-${r} ${owned ? 'owned' : ''}" style="--rc:${RARITIES[r].color}">
          <div class="shop-tags">${i.until ? '<span class="rar-tag r-exclusif">Édition limitée</span>' : rarityTag(r)}${owned ? `<span class="tag leaf">${icon('check')}À toi</span>` : ''}${isDeal(i) ? `<span class="tag flesh">-${deals.off} %</span>` : ''}${i.until && !shopExpired(i) ? `<span class="tag sky">Jusqu’au ${new Date(i.until + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span>` : ''}</div>
          <button class="shop-preview ${i.type === 'banner' ? 'pcard ' + BANNERS[i.banner] : ''}" data-try="${i.id}" aria-label="Essayer ${esc(i.name)}">${i.type === 'banner' ? previewHtml(i, me).replace(/class="nameplate pcard [^"]*"[^>]*>/, 'class="nameplate">') : previewHtml(i, me)}<span class="try-hint">Essayer</span></button>
          <div class="stack" style="--gap:2px"><b>${esc(i.name)}</b>${i.desc ? `<span class="muted xsmall">${esc(i.desc)}</span>` : ''}</div>
          <div class="row-between">${priceHtml(i, me)}<span class="row" style="gap:6px;flex-wrap:nowrap">${owned ? '' : `<button class="btn btn-quiet btn-icon btn-sm pin-btn ${i.id === pin ? 'on' : ''}" data-pin="${i.id}" aria-pressed="${i.id === pin}" title="${i.id === pin ? 'Ne plus épingler' : 'Épingler : je veux celui-là'}" aria-label="Épingler ${esc(i.name)}">${icon('target')}</button>`}${buyBtn(i, me)}</span></div>
        </div>`;
      }).join('');
    };
    const loadDeals = async () => { const d = await api.call('shop_deals').catch(() => null); if (d) { deals = d; mysteryDone = !!d.mystery_done; draw(); } };
    el.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-tab]');
      if (t) { tab = t.dataset.tab; el.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('on', b === t)); draw(); return; }
      if (e.target.closest('[data-reach]')) { reach = !reach; const x = el.querySelector('[data-reach]'); x.classList.toggle('on', reach); x.setAttribute('aria-pressed', String(reach)); draw(); return; }
      const so = e.target.closest('[data-sort]'); if (so) { sort = so.dataset.sort; el.querySelectorAll('[data-sort]').forEach((x) => x.classList.toggle('on', x === so)); draw(); return; }
      if (e.target.closest('[data-unfold]')) { unfold = !unfold; draw(); return; }
      const pi = e.target.closest('[data-pin]');
      if (pi) { const on = pinned()?.id !== pi.dataset.pin; setPin(on ? pi.dataset.pin : null); draw(); toast(on ? `<b>${esc(SHOP_BY_ID[pi.dataset.pin].name)}</b> épinglé : on te dit combien il te manque à l’accueil et en fin de partie.` : 'Objet détaché.', { ico: 'target' }); return; }
      const ty = e.target.closest('[data-try]'); if (ty) { tryOn(SHOP_BY_ID[ty.dataset.try]); return; }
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
          const car = it.type === 'car' ? carEquip(it) : null; // pièce du garage : se monte sur la voiture, pas sur le profil
          await unbox({ preview: previewHtml(it, store.me, true), name: it.name, rarity: rarityOf(it), kind: `${car ? carKind(it) : KIND[it.type]} · valeur ${nf(basePrice(it))}`, mystery: true, equipLabel: car?.label, onEquip: car ? car.run : () => act('equip', { slot: it.type, item_id: it.id }).catch(() => null) });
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
