import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toast, confirmBox, modal } from '../lib/ui.js';
import { avatarHtml, nameHtml, groupEmblem, groupBannerClass, groupNameClass } from '../lib/people.js';
import { GROUP_SHOP, BANNERS, BADGES, NAME_STYLES } from '../data/catalog.js';
import { shortHead } from '../lib/help.js';
import { pageSwitch } from '../lib/pageswitch.js';

export default {
  async mount(el) {
    const load = async () => {
      const groups = await api.call('groups_list');
      const mine = groups.find((g) => g.members.some((m) => m.id === store.me.id));
      el.innerHTML = `<div class="page">
        ${pageSwitch('groupes')}
        ${shortHead({ eyebrow: 'Groupes', title: 'Les groupes <b>de l’étage</b>', actions: mine ? '' : `<button class="btn btn-primary btn-sm" data-create>${icon('plus')}Fonder un groupe</button>`,
          rules: '<p class="small">Cinq collègues au plus, un score commun. Chaque semaine, ton groupe marque des points avec vos places dans les classements des jeux et vos duels de PFC.</p><p class="small">Objectif de la semaine : 20 points, plus 20 par membre. Une fois atteint, chaque membre qui a marqué reçoit 750 Pomels, automatiquement.</p><p class="small">La cagnotte sert à acheter bannières, emblèmes et couleurs.</p>' })}
        ${mine ? mineHtml(mine) : ''}
        <section class="section"><span class="eyebrow">Tous les groupes</span>
          <div class="grid" style="--min:300px">${groups.sort((a, b) => b.week_score - a.week_score).map((g, i) => `<article class="card pcard ${groupBannerClass(g)}">
            <div class="row-between"><div class="row"><span class="rank r${i + 1}">${i + 1}</span><span class="icon-tile">${groupEmblem(g)}</span><b class="${groupNameClass(g)}" style="font-size:20px">${esc(g.name)}</b></div><b class="tnum">${nf(g.week_score)} pts</b></div>
            <div class="row" style="gap:-6px">${g.members.map((m) => avatarHtml(m, 'sm')).join('')}<span class="muted xsmall">${g.members.length}/5</span></div>
            ${!mine && g.members.length < 5 ? `<button class="btn btn-ghost btn-sm" data-join="${g.id}" style="align-self:flex-start">Rejoindre</button>` : ''}
          </article>`).join('') || '<p class="muted">Aucun groupe pour l’instant.</p>'}</div></section>
      </div>`;
    };
    const mineHtml = (g) => {
      const chief = g.owner_id === store.me.id;
      return `<section class="card pad-lg pcard ${groupBannerClass(g)}" style="gap:20px">
        <div class="row-between"><div class="row"><span class="icon-tile" style="width:64px;height:64px">${groupEmblem(g)}</span><div class="stack" style="--gap:4px"><span class="label">Ton groupe${chief ? ' · tu es chef' : ''}</span><div class="row" style="gap:8px"><h2 class="h2 ${groupNameClass(g)}" style="font-weight:800;min-width:0;overflow-wrap:anywhere">${esc(g.name)}</h2>${chief ? `<button class="btn btn-ghost btn-sm" data-rename="${esc(g.name)}" aria-label="Renommer le groupe" title="Renommer le groupe" style="flex:none">${icon('edit')}</button>` : ''}</div></div></div>
        <div class="kpis" style="min-width:300px"><div class="kpi"><span class="label">Score semaine</span><span class="v">${nf(g.week_score)}</span></div><div class="kpi"><span class="label">Cagnotte</span><span class="v">${nf(g.cagnotte)}</span></div></div></div>
        ${goalHtml(g)}
        <ul class="list">${g.members.map((m) => `<li>${avatarHtml(m, 'sm')}<span class="li-main">${nameHtml(m)}</span><span class="tnum small">${m.week_pts || 0} pt${m.week_pts > 1 ? 's' : ''}</span>${m.id === g.owner_id ? '<span class="tag zest">Chef</span>' : chief ? `<button class="btn btn-quiet btn-sm" data-kick="${m.id}">Exclure</button>` : ''}</li>`).join('')}</ul>
        <div class="row"><button class="btn btn-primary" data-donate>${icon('coin')}Donner à la cagnotte</button>${chief ? `<button class="btn btn-ghost" data-shop>${icon('bag')}Boutique du groupe</button><button class="btn btn-ghost" data-rename="${esc(g.name)}">${icon('edit')}Renommer le groupe</button>` : ''}<button class="btn btn-danger" data-leave>Quitter le groupe</button></div>
      </section>`;
    };
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-create]')) {
        modal({ title: 'Fonder un <b>groupe</b>', body: `<form class="stack" data-action="submit:go"><label class="field"><span>Nom du groupe</span><input class="input" name="name" maxlength="28" required placeholder="Les Malicieux"></label><div class="row" style="justify-content:flex-end"><button class="btn btn-primary">Fonder</button></div></form>`,
          actions: { go: async (f, ev, close) => { const r = await act('group_create', { name: f.name.value }).catch(() => null); if (r) { close(); load(); } } } });
        return;
      }
      const rn = e.target.closest('[data-rename]');
      if (rn) {
        modal({ title: 'Renommer le <b>groupe</b>', body: `<form class="stack" data-action="submit:go"><label class="field"><span>Nouveau nom</span><input class="input" name="name" minlength="2" maxlength="28" required value="${esc(rn.dataset.rename)}"></label><div class="row" style="justify-content:flex-end"><button class="btn btn-primary">Renommer</button></div></form>`,
          actions: { go: async (f, ev, close) => { const r = await act('group_rename', { name: f.name.value }).catch(() => null); if (r) { close(); toast(`Ton groupe s’appelle maintenant ${esc(r.name)}.`, { ico: 'group' }); load(); } } } });
        return;
      }
      const j = e.target.closest('[data-join]');
      if (j) { const r = await act('group_join', { id: j.dataset.join }).catch(() => null); if (r) { toast(`Bienvenue dans ${esc(r.name)}.`, { ico: 'group' }); load(); } return; }
      const k = e.target.closest('[data-kick]');
      if (k) { if (await confirmBox('Exclure ce membre du groupe ?', { ok: 'Exclure', danger: true })) { await act('group_kick', { user: k.dataset.kick }).catch(() => null); load(); } return; }
      if (e.target.closest('[data-leave]')) { if (await confirmBox('Quitter ton groupe ?', { ok: 'Quitter', danger: true })) { await act('group_leave').catch(() => null); load(); } return; }
      if (e.target.closest('[data-donate]')) {
        modal({ title: 'Donner à la <b>cagnotte</b>', body: `<form class="stack" data-action="submit:go"><label class="field"><span>Montant (Pomels)</span><input class="input" name="amount" type="number" min="10" required value="500"></label><div class="row" style="justify-content:flex-end"><button class="btn btn-primary">Donner</button></div></form>`,
          actions: { go: async (f, ev, close) => { const r = await act('group_donate', { amount: +f.amount.value }).catch(() => null); if (r) { close(); load(); } } } });
        return;
      }
      if (e.target.closest('[data-shop]')) {
        const groups = await api.call('groups_list');
        const g = groups.find((x) => x.owner_id === store.me.id);
        const m = modal({ title: 'Boutique du <b>groupe</b>', wide: true, body: shopBody(g),
          actions: {
            buy: async (b) => { const r = await act('group_buy', { item: b.dataset.item }).catch(() => null); if (r) { m.set(shopBody(r)); load(); } },
            equip: async (b) => { const r = await act('group_equip', { slot: b.dataset.slot, item: b.dataset.item || null }).catch(() => null); if (r) { m.set(shopBody(r)); load(); } },
          } });
      }
    });
    load();
  },
};

function goalHtml(g) {
  if (!g.goal) return '<p class="muted small">À deux ou plus, votre groupe a un objectif chaque semaine : 750 Pomels chacun à la clé.</p>';
  const ok = g.week_score >= g.goal;
  return `<div class="stack" style="--gap:8px"><div class="row-between"><b>${ok ? 'Objectif de la semaine atteint' : 'Objectif de la semaine'}</b><span class="tnum small">${nf(Math.min(g.week_score, g.goal))} / ${nf(g.goal)} pts</span></div>
    <div class="progress"><i style="width:${Math.min(100, (g.week_score / g.goal) * 100)}%"></i></div>
    <span class="muted small">${ok ? `${nf(g.goal_gain)} Pomels versés à chaque membre qui a marqué des points.` : `Encore ${g.goal - g.week_score} pts et chaque membre qui a marqué reçoit ${nf(g.goal_gain)} Pomels.`}</span></div>`;
}
function shopBody(g) {
  return `<p class="muted">Cagnotte : <b class="zest">${nf(g.cagnotte)} Pomels</b></p>
  <div class="grid" style="--min:200px">${GROUP_SHOP.map((i) => {
    const owned = g.owned.includes(i.id), on = g.equip[i.cat] === i.id;
    const preview = i.cat === 'banner' ? '' : i.cat === 'badge' ? `<span class="pbadge" style="color:${BADGES[i.badge].color};width:32px;height:32px">${icon(BADGES[i.badge].icon)}</span>` : `<span class="${NAME_STYLES[i.style].css}" style="font-size:20px">${esc(g.name)}</span>`;
    return `<div class="card pad-sm shop-item"><div class="shop-preview ${i.cat === 'banner' ? 'pcard ' + BANNERS[i.banner] : ''}">${preview}</div><b class="small">${esc(i.name)}</b>
      <div class="row-between"><span class="tnum small">${nf(i.price)}</span>${owned ? (on ? `<button class="btn btn-quiet btn-sm" data-action="equip" data-slot="${i.cat}" data-item="">Retirer</button>` : `<button class="btn btn-ghost btn-sm" data-action="equip" data-slot="${i.cat}" data-item="${i.id}">Équiper</button>`) : `<button class="btn btn-primary btn-sm" data-action="buy" data-item="${i.id}" ${g.cagnotte >= i.price ? '' : 'disabled'}>Acheter</button>`}</div></div>`;
  }).join('')}</div>`;
}
