import { icon } from '../lib/icons.js';
import { esc, formData } from '../lib/dom.js';
import { nf, timeAgo } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toast, toastGain, zestBurst } from '../lib/ui.js';
import { pickPlayer, players } from '../lib/picker.js';
import { avatarHtml, nameHtml } from '../lib/people.js';
import { QUETE_MAX } from '../data/catalog.js';

const STATUS = { pending: ['En attente de réponse', ''], accepted: ['Acceptée · en cours', 'sky'], done: ['Terminée · à valider', 'zest'], validated: ['Réussie', 'leaf'], refused: ['Refusée', 'flesh'], cancelled: ['Annulée', ''] };

export default {
  async mount(el, { arg }) {
    let target = null;
    if (arg) target = (await players()).find((p) => p.id === arg) || null;
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">Quêtes</span><h1 class="h1">Assigne une mission<br><b>à quelqu’un de précis.</b></h1>
      <p class="lead">La récompense vient du système, pas de ta poche (${nf(QUETE_MAX)} max). Quand tu valides, la personne touche tout et tu reçois la moitié en bonus.</p></div>
      <section class="split">
        <form class="main card pad-lg" data-form>
          <span class="label">Nouvelle quête</span>
          <button type="button" class="btn btn-ghost" data-pick style="align-self:flex-start">${icon('user')}<span data-to>${target ? esc(target.pseudo) : 'Choisir un·e joueur·se'}</span></button>
          <label class="field"><span>La quête</span><textarea class="textarea" name="text" maxlength="200" placeholder="Faire un tour de l’étage en chantant le générique de Pokémon" required></textarea></label>
          <div class="row" style="align-items:flex-end"><label class="field" style="max-width:220px"><span>Récompense</span><input class="input" name="reward" type="number" min="10" max="${QUETE_MAX}" value="1000"></label>
          <button class="btn btn-primary">${icon('sword')}Lancer la quête</button></div>
        </form>
        <div class="side card"><span class="label">Comment ça marche</span>
          <ol class="stack small muted" style="--gap:10px;list-style:decimal;padding-left:18px">
            <li>Tu choisis quelqu’un et tu décris la quête.</li><li>La personne accepte ou refuse.</li><li>Quand c’est fait, elle te prévient.</li><li>Tu valides : récompense pour elle, la moitié en bonus pour toi.</li></ol>
          <span class="muted xsmall">3 quêtes en cours maximum. Sans validation, une quête expire après 3 jours.</span></div>
      </section>
      <section class="section"><span class="eyebrow">Pour toi</span><div class="stack" data-mine></div></section>
      <section class="section"><span class="eyebrow">Celles que tu as lancées</span><div class="stack" data-created></div></section>
      <section class="section"><span class="eyebrow">Réussies récemment</span><div class="stack" data-done></div></section>
    </div>`;
    const form = el.querySelector('[data-form]');
    form.querySelector('[data-pick]').addEventListener('click', async () => { const p = await pickPlayer({ title: 'Quête pour…' }); if (p) { target = p; form.querySelector('[data-to]').textContent = p.pseudo; } });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!target) { toast('Choisis d’abord à qui donner la quête.', { kind: 'err', ico: 'info' }); return; }
      const d = formData(form);
      const r = await act('quete_create', { target: target.id, text: d.text, reward: +d.reward }).catch(() => null);
      if (r) { toast('Quête envoyée.', { ico: 'sword' }); form.reset(); load(); }
    });
    const card = (q, role) => {
      const [label, cls] = STATUS[q.status] || ['', ''];
      const other = role === 'target' ? q.creator : q.target;
      let actions = '';
      if (role === 'target' && q.status === 'pending') actions = `<button class="btn btn-primary btn-sm" data-do="respond" data-id="${q.id}" data-v="1">Accepter</button><button class="btn btn-ghost btn-sm" data-do="respond" data-id="${q.id}" data-v="0">Refuser</button>`;
      if (role === 'target' && q.status === 'accepted') actions = `<button class="btn btn-primary btn-sm" data-do="done" data-id="${q.id}">${icon('check')}C’est fait</button>`;
      if (role === 'creator' && ['accepted', 'done'].includes(q.status)) actions = `<button class="btn btn-primary btn-sm" data-do="validate" data-id="${q.id}" data-v="1">${icon('check')}Valider</button>${q.status === 'done' ? `<button class="btn btn-ghost btn-sm" data-do="validate" data-id="${q.id}" data-v="0">Pas encore</button>` : ''}`;
      if (role === 'creator' && ['pending', 'accepted'].includes(q.status)) actions += `<button class="btn btn-quiet btn-sm" data-do="cancel" data-id="${q.id}">Annuler</button>`;
      return `<article class="card ${actions && (q.status === 'pending' && role === 'target' || q.status === 'done' && role === 'creator') ? 'urgent' : ''}">
        <div class="row-between"><div class="row">${avatarHtml(other, 'sm')}<span class="small">${role === 'target' ? 'de' : role === 'creator' ? 'pour' : ''} ${nameHtml(other)}</span>${role === 'done' ? `<span class="small muted">par ${nameHtml(q.target)}</span>` : ''}</div><span class="tag ${cls}">${label}</span></div>
        <p style="font-size:18px">${esc(q.text)}</p>
        <div class="row-between"><span class="row"><b class="tnum zest">${nf(q.reward)} Pomels</b><span class="muted xsmall">${timeAgo(q.created_at)}</span></span><div class="row">${actions}</div></div></article>`;
    };
    const load = async () => {
      const all = await api.call('quetes_list');
      const id = store.me.id;
      const mine = all.filter((q) => q.target_id === id && !['validated', 'cancelled', 'refused'].includes(q.status));
      const created = all.filter((q) => q.creator_id === id && !['validated', 'cancelled', 'refused'].includes(q.status));
      const done = all.filter((q) => q.status === 'validated').slice(0, 8);
      el.querySelector('[data-mine]').innerHTML = mine.map((q) => card(q, 'target')).join('') || '<p class="muted small">Aucune quête pour toi.</p>';
      el.querySelector('[data-created]').innerHTML = created.map((q) => card(q, 'creator')).join('') || '<p class="muted small">Tu n’as lancé aucune quête en cours.</p>';
      el.querySelector('[data-done]').innerHTML = done.map((q) => card(q, 'done')).join('') || '<p class="muted small">Rien pour l’instant.</p>';
    };
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-do]'); if (!b) return;
      const id = b.dataset.id, v = b.dataset.v === '1';
      const map = { respond: ['quete_respond', { id, accept: v }], done: ['quete_done', { id }], validate: ['quete_validate', { id, ok: v }], cancel: ['quete_cancel', { id }] };
      const [fn, args] = map[b.dataset.do];
      const r = await act(fn, args).catch(() => null);
      if (r && b.dataset.do === 'validate' && v) { toastGain(Math.floor(r.reward / 2), 'Bonus créateur'); zestBurst(); }
      load();
    });
    load();
  },
};
