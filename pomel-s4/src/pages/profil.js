import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf, dateShort } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { bus, toast, modal } from '../lib/ui.js';
import { avatarHtml, nameHtml, titleHtml, titlesHtml, bannerClass, badgeHtml, showcaseHtml } from '../lib/people.js';
import { GAMES } from '../data/catalog.js';
import { timeAgo } from '../lib/fmt.js';
import { openAvatarEditor } from '../lib/avatar-editor.js';
import { offerS3 } from './login.js';
import { SHOP_BY_ID, NAME_STYLES, BANNERS, BADGES } from '../data/catalog.js';
import { TEAMS } from '../data/network.js';
import { isOpen } from '../lib/features.js';

const MOODS = [['☕', 'Au café'], ['🔥', 'En forme'], ['😴', 'Fatigué·e'], ['🎧', 'Concentré·e'], ['🏃', 'À la bourre'], ['🤒', 'Pas en forme'], ['🎉', 'Ça se fête'], ['🍊', 'Agrume'], ['🧠', 'Cerveau en feu'], ['🌴', 'Bientôt en congés']];
const SLOTS = [
  { slot: 'title', label: 'Titres' },
  { slot: 'name', label: 'Effets de pseudo' },
  { slot: 'banner', label: 'Bannières' },
  { slot: 'frame', label: 'Cadres d’avatar' },
  { slot: 'badge', label: 'Badges' },
];

export default {
  mount(el) {
    const draw = () => {
      const me = store.me;
      const items = me.owned.map((id) => ({ id, ...(id.startsWith('c_') ? { type: 'title', name: me.custom_titles[id], custom: true } : SHOP_BY_ID[id]) })).filter((i) => i.type);
      el.innerHTML = `<div class="page">
        <section class="profile-card pcard ${bannerClass(me)}">
          <button class="btn-quiet" data-avatar style="border:0;background:none;padding:0;border-radius:50%;position:relative" aria-label="Modifier mon avatar">${avatarHtml(me, 'xl')}<span class="chip" style="position:absolute;right:-6px;bottom:-6px;height:34px;padding:0 10px">${icon('edit')}</span></button>
          <div class="stack grow" style="--gap:10px">
            <span class="eyebrow">Mon profil</span>
            <h1 class="h1" style="font-weight:800">${nameHtml(me, { link: false })}</h1>
            <div class="row">${titlesHtml(me)}${me.group ? `<a class="tag" href="#/groupes">${icon('group')}${esc(me.group.name)}</a>` : ''}${me.team ? `<span class="tag"><span class="dot" style="background:${TEAMS[me.team].color}"></span>${esc(TEAMS[me.team].name)}</span>` : ''}${me.veteran ? `<span class="tag zest">${icon('star')}Vétéran S3</span>` : ''}</div>
            <p class="muted" data-bio>${me.bio ? esc(me.bio) : 'Pas encore de bio.'} <button class="btn btn-quiet btn-sm" data-editbio>${icon('edit')}Modifier</button></p>
          </div>
          <div class="kpis tight" style="flex:1 1 280px">
            <div class="kpi"><span class="label">Solde</span><span class="v">${nf(me.balance)}</span></div>
            ${isOpen('battlepass') ? `<div class="kpi"><span class="label">Battle Pass</span><span class="v">${me.bp_palier}<span class="faint" style="font-size:16px">/100</span></span></div>` : `<div class="kpi"><span class="label">Gagné en S4</span><span class="v">${nf(me.total_earned || 0)}</span></div>`}
            <div class="kpi"><span class="label">Série</span><span class="v">${me.streak.days} j</span></div>
          </div>
        </section>

        <section class="card pad-lg mood-card">
          <div class="stack" style="--gap:6px"><span class="label">Humeur du jour</span><span class="muted small">Visible à côté de ton pseudo jusqu’à minuit.</span></div>
          <div class="mood-row">${MOODS.map(([e, l]) => `<button class="mood ${me.status?.emoji === e ? 'on' : ''}" data-mood="${e}" title="${l}" aria-label="${l}" aria-pressed="${me.status?.emoji === e}">${e}</button>`).join('')}</div>
          <form class="row" data-moodform><input class="input" name="text" maxlength="60" placeholder="Un mot sur ta journée (facultatif)" value="${esc(me.status?.text || '')}"><button class="btn btn-ghost">${icon('check')}Enregistrer</button>${me.status ? `<button type="button" class="btn btn-quiet" data-moodclear>Effacer</button>` : ''}</form>
        </section>

        <section class="card pad-lg stack" style="--gap:14px">
          <div class="row-between"><div class="stack" style="--gap:4px"><span class="label">Ma vitrine</span><span class="muted small">Trois objets que tout le monde voit sur ton profil.</span></div><button class="btn btn-ghost btn-sm" data-editshow ${items.length ? '' : 'disabled'}>${icon('edit')}Choisir</button></div>
          ${showcaseHtml(me, SHOP_BY_ID) || `<p class="muted small">${items.length ? 'Rien en vitrine pour l’instant.' : 'Achète ou gagne des objets pour remplir ta vitrine.'}</p>`}
          ${me.last_game ? `<span class="mono xsmall muted">DERNIÈRE PARTIE : ${esc(GAMES[me.last_game.game]?.name || me.last_game.game).toUpperCase()} · ${nf(me.last_game.score)} ${esc(GAMES[me.last_game.game]?.unit || '').toUpperCase()} · ${timeAgo(me.last_game.at).toUpperCase()}</span>` : ''}
        </section>

        ${me.s3 ? `<section class="card row-between"><div class="stack" style="--gap:4px"><span class="label">Saison 3</span><b>Compte relié : ${esc(me.s3.pseudo)}</b></div><a class="btn btn-ghost" href="#/wrapped/s3">${icon('wrapped')}Mon Wrapped S3</a></section>`
          : `<section class="card row-between"><div class="stack" style="--gap:4px"><span class="label">Saison 3</span><b>Tu jouais déjà l’an dernier ?</b><span class="muted small">Relie ton ancien compte pour ton Wrapped S3 et le titre Vétéran.</span></div><button class="btn btn-primary" data-s3>${icon('star')}Relier mon compte S3</button></section>`}

        <section class="card row-between"><div class="stack" style="--gap:4px"><span class="label">Sécurité</span><b>Mot de passe</b><span class="muted small">Tu as reçu un mot de passe provisoire ? Change-le ici.</span></div><button class="btn btn-ghost" data-pw>${icon('lock')}Changer</button></section>

        ${items.length ? SLOTS.map(({ slot, label }) => {
          const list = items.filter((i) => i.type === slot);
          if (!list.length) return `<section class="row-between empty-slot"><span class="eyebrow">${label}</span><span class="muted small">Rien encore. <a href="#/boutique">Voir la boutique ${icon('arrow')}</a></span></section>`;
          if (slot === 'title') {
            const shown = new Set([me.equip.title, ...(me.equip.titles || [])].filter(Boolean));
            return `<section class="section"><div class="row-between"><span class="eyebrow">${label}</span><span class="label">${shown.size} affiché${shown.size > 1 ? 's' : ''} sur ${list.length}</span></div>
            <p class="muted small" style="margin-top:-4px">Affiche autant de titres que tu veux sur ton profil. Le <b style="color:var(--zest)">principal</b> apparaît aussi à côté de ton pseudo, partout sur Pomel.</p>
            <div class="grid" style="--min:220px">${list.map((i) => titleCard(i, me.equip.title === i.id, shown.has(i.id))).join('')}</div></section>`;
          }
          return `<section class="section"><div class="row-between"><span class="eyebrow">${label}</span><span class="label">${list.length} objet${list.length > 1 ? 's' : ''}</span></div>
          <div class="grid" style="--min:220px">${[{ id: null, name: 'Aucun', none: true }, ...list].map((i) => itemCard(i, slot, me.equip[slot] === i.id)).join('')}</div></section>`;
        }).join('') : `<section class="empty collection-empty">
          <div class="ce-art" aria-hidden="true"><span class="title-badge">Usager du RER C</span><span class="title-badge">Petit pépin</span><span class="title-badge">Roi du calage</span></div>
          <b style="color:var(--text);font-size:20px">Ta collection est vide.</b>
          <span class="small" style="max-width:420px">Les titres, effets de pseudo, bannières et badges s’achètent à la Boutique${isOpen('battlepass') ? ', se gagnent au Battle Pass' : ''}${isOpen('hotel') ? ' ou s’inventent à l’Hôtel des Ventes' : ''}.</span>
          <div class="row" style="justify-content:center"><a class="btn btn-primary" href="#/boutique">${icon('bag')}Boutique</a>${isOpen('battlepass') ? `<a class="btn btn-ghost" href="#/battle-pass">${icon('star')}Battle Pass</a>` : ''}</div>
        </section>`}
      </div>`;

      el.querySelector('[data-avatar]').addEventListener('click', async () => {
        const av = await openAvatarEditor(store.me.avatar, store.me.pseudo, store.me.s3?.wrapped?.avatar || null);
        if (av) { await act('profile_update', { avatar: av }).catch(() => null); toast('Avatar enregistré.', { ico: 'check' }); }
      });
      el.querySelector('[data-editbio]').addEventListener('click', () => {
        modal({
          title: 'Ta <b>bio</b>',
          body: `<form class="stack" data-action="submit:save"><label class="field"><span>160 caractères max</span><textarea class="textarea" name="bio" maxlength="160">${esc(store.me.bio || '')}</textarea></label><div class="row" style="justify-content:flex-end"><button class="btn btn-primary">Enregistrer</button></div></form>`,
          actions: { save: async (f, e, close) => { await act('profile_update', { bio: f.bio.value }).catch(() => null); close(); } },
        });
      });
      el.querySelector('[data-s3]')?.addEventListener('click', () => offerS3());
      el.querySelector('[data-pw]')?.addEventListener('click', () => {
        modal({
          title: 'Changer de mot de passe',
          body: `<form class="stack" data-action="submit:save"><label class="field"><span>Nouveau mot de passe (6 caractères minimum)</span><input class="input" type="password" name="pw" minlength="6" maxlength="72" required autocomplete="new-password"></label><label class="field"><span>Encore une fois</span><input class="input" type="password" name="pw2" minlength="6" maxlength="72" required autocomplete="new-password"></label><p class="alert hidden" data-pwerr></p><div class="row" style="justify-content:flex-end"><button class="btn btn-primary">Enregistrer</button></div></form>`,
          actions: {
            save: async (form, e, close) => {
              e.preventDefault();
              const errEl = form.querySelector('[data-pwerr]'), fail = (m) => { errEl.textContent = m; errEl.classList.remove('hidden'); };
              if (form.pw.value !== form.pw2.value) return fail('Les deux mots de passe ne sont pas identiques.');
              try { await api.changePassword({ password: form.pw.value }); close(); toast('Mot de passe changé.', { ico: 'check' }); } catch (err) { fail(err.message || 'Erreur'); }
            },
          },
        });
      });
      let mood = store.me.status?.emoji || null;
      el.querySelectorAll('[data-mood]').forEach((b) => b.addEventListener('click', () => { mood = b.dataset.mood; el.querySelectorAll('[data-mood]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); }));
      el.querySelector('[data-moodform]').addEventListener('submit', async (e) => { e.preventDefault(); if (!mood) { toast('Choisis d’abord une humeur.', { ico: 'info' }); return; } await act('profile_mood', { emoji: mood, text: e.target.text.value }).catch(() => null); toast('Humeur du jour enregistrée.', { ico: 'check' }); });
      el.querySelector('[data-moodclear]')?.addEventListener('click', async () => { await act('profile_mood', { emoji: null }).catch(() => null); });
      el.querySelector('[data-editshow]')?.addEventListener('click', () => {
        const chosen = new Set(store.me.showcase || []);
        modal({
          title: 'Ta <b>vitrine</b>',
          body: `<form class="stack" data-action="submit:save"><p class="muted small">Coche jusqu’à trois objets.</p><div class="show-pick">${items.map((i) => `<label class="show-opt"><input type="checkbox" name="it" value="${esc(i.id)}" ${chosen.has(i.id) ? 'checked' : ''}><span>${esc(i.name)}</span><em>${{ title: 'Titre', name: 'Effet', banner: 'Bannière', badge: 'Badge' }[i.type] || ''}</em></label>`).join('')}</div><div class="row" style="justify-content:flex-end"><button class="btn btn-primary">Enregistrer</button></div></form>`,
          actions: { save: async (f, e, close) => { const ids = [...f.querySelectorAll('input[name=it]:checked')].map((x) => x.value).slice(0, 3); await act('profile_showcase', { ids }).catch(() => null); close(); } },
        });
      });
      el.querySelectorAll('[data-tshow]').forEach((b) => b.addEventListener('click', async () => {
        await act('title_show', { item_id: b.dataset.tshow, on: b.dataset.on === '1' }).catch(() => null);
      }));
      el.querySelectorAll('[data-equip]').forEach((b) => b.addEventListener('click', async () => {
        await act('equip', { slot: b.dataset.slot, item_id: b.dataset.equip || null }).catch(() => null);
      }));
    };
    draw();
    return bus.on('me', draw);
  },
};

function titleCard(i, main, shown) {
  return `<div class="card pad-sm shop-item title-card ${shown ? 'shown' : ''}" style="${main ? 'border-color:var(--zest)' : ''}">
    <div class="shop-preview"><span class="title-badge ${main ? 'main' : ''}" style="font-size:14px;height:30px">${esc(i.name)}</span></div>
    <div class="row-between" style="gap:6px;flex-wrap:wrap">
      ${main ? `<span class="tag zest">${icon('star')}Principal</span><button class="btn btn-quiet btn-sm" data-slot="title" data-equip="">Retirer</button>`
        : shown ? `<button class="btn btn-ghost btn-sm" data-slot="title" data-equip="${esc(i.id)}">${icon('star')}Principal</button><button class="btn btn-quiet btn-sm" data-tshow="${esc(i.id)}" data-on="0">Masquer</button>`
        : `<button class="btn btn-ghost btn-sm" data-tshow="${esc(i.id)}" data-on="1">${icon('check')}Afficher</button><button class="btn btn-quiet btn-sm" data-slot="title" data-equip="${esc(i.id)}">${icon('star')}Principal</button>`}
    </div>
  </div>`;
}
function itemCard(i, slot, on) {
  let preview = '';
  if (i.none) preview = `<span class="muted">Aucun</span>`;
  else if (slot === 'title') preview = `<span class="title-badge" style="font-size:14px;height:30px">${esc(i.name)}</span>`;
  else if (slot === 'name') preview = `<span class="${NAME_STYLES[i.style]?.css || ''}">${esc(store.me.pseudo)}</span>`;
  else if (slot === 'banner') preview = i.none ? '' : `<span class="nameplate">${avatarHtml(store.me, 'sm')}<span class="np-txt"><b>${esc(store.me.pseudo)}</b></span></span>`;
  else if (slot === 'frame') preview = i.none ? '' : avatarHtml(store.me, 'lg', { frame: i.id });
  else if (slot === 'badge') preview = `<span class="pbadge" style="color:${BADGES[i.badge]?.color};width:34px;height:34px">${icon(BADGES[i.badge]?.icon)}</span>`;
  return `<div class="card pad-sm shop-item" style="${on ? 'border-color:var(--zest)' : ''}">
    <div class="shop-preview ${slot === 'banner' && !i.none ? 'pcard ' + (BANNERS[i.banner] || '') : ''}">${preview}</div>
    <div class="row-between"><b class="small">${esc(i.name)}</b>${on ? '<span class="tag zest">Équipé</span>' : `<button class="btn btn-ghost btn-sm" data-slot="${slot}" data-equip="${i.id || ''}">${i.none ? 'Retirer' : 'Équiper'}</button>`}</div>
  </div>`;
}
