import { icon } from '../lib/icons.js';
import { esc, formData } from '../lib/dom.js';
import { nf, timeAgo, countdown } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toast, toastGain, zestBurst, bus } from '../lib/ui.js';
import { avatarHtml, nameHtml } from '../lib/people.js';
import { MISSION_MAX } from '../data/catalog.js';

export default {
  async mount(el) {
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">Missions</span><h1 class="h1">Une mission ouverte,<br><b>premier arrivé, premier servi.</b></h1>
      <p class="lead">Tu lances une mission par jour. La première personne qui l’accepte a 24 h pour la réaliser. Si tu valides, elle touche la récompense et toi un bonus de 75 %.</p></div>
      <form class="card pad-lg" data-form>
        <span class="label">Nouvelle mission <span data-limit></span></span>
        <label class="field"><span>La mission</span><textarea class="textarea" name="text" maxlength="200" placeholder="Ramener des viennoiseries pour l’étage avant 10h" required></textarea></label>
        <div class="row" style="align-items:flex-end"><label class="field" style="max-width:220px"><span>Récompense</span><input class="input" name="reward" type="number" min="10" max="${MISSION_MAX}" value="1500"></label>
        <button class="btn btn-primary" data-submit>${icon('target')}Lancer la mission</button></div>
      </form>
      <section class="section"><span class="eyebrow">Missions</span><div class="grid" style="--min:320px" data-list></div></section>
    </div>`;
    const form = el.querySelector('[data-form]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = formData(form);
      const r = await act('mission_create', { text: d.text, reward: +d.reward }).catch(() => null);
      if (r) { toast('Mission lancée.', { ico: 'target' }); form.reset(); load(); }
    });
    const card = (m) => {
      const id = store.me.id, mine = m.creator_id === id, taker = m.taker_id === id;
      const deadline = m.taken_at ? new Date(m.taken_at).getTime() + 86400000 - Date.now() : 0;
      let status = '', actions = '';
      if (m.status === 'open') { status = '<span class="tag leaf">Libre</span>'; if (!mine) actions = `<button class="btn btn-primary btn-sm" data-do="accept" data-id="${m.id}">Je prends</button>`; else actions = `<button class="btn btn-quiet btn-sm" data-do="cancel" data-id="${m.id}">Annuler</button>`; }
      if (m.status === 'taken') { status = `<span class="tag sky">Prise par ${esc(m.taker?.pseudo || '')} · ${countdown(deadline)}</span>`; if (taker) actions = `<button class="btn btn-primary btn-sm" data-do="complete" data-id="${m.id}">${icon('check')}C’est fait</button>`; }
      if (m.status === 'done') { status = '<span class="tag zest">À valider</span>'; if (mine) actions = `<button class="btn btn-primary btn-sm" data-do="validate" data-id="${m.id}" data-v="1">${icon('check')}Valider</button><button class="btn btn-ghost btn-sm" data-do="validate" data-id="${m.id}" data-v="0">Refuser</button>`; }
      if (m.status === 'validated') status = `<span class="tag leaf">Accomplie par ${esc(m.taker?.pseudo || '')}</span>`;
      const urgent = (mine && m.status === 'done') || (taker && m.status === 'taken');
      return `<article class="card ${urgent ? 'urgent' : ''}">
        <div class="row-between"><div class="row">${avatarHtml(m.creator, 'sm')}${nameHtml(m.creator)}</div>${status}</div>
        <p style="font-size:18px">${esc(m.text)}</p>
        <div class="spacer"></div>
        <div class="row-between"><span class="row"><b class="tnum zest">${nf(m.reward)} Pomels</b><span class="muted xsmall">${timeAgo(m.created_at)}</span></span><div class="row">${actions}</div></div></article>`;
    };
    const load = async () => {
      const all = await api.call('missions_list');
      el.querySelector('[data-list]').innerHTML = all.map(card).join('') || `<div class="empty">${icon('target')}<span>Aucune mission pour l’instant.</span></div>`;
      el.querySelector('[data-limit]').textContent = store.me.mission_today ? '· déjà lancée aujourd’hui' : '· 1 par jour';
      form.querySelector('[data-submit]').disabled = !!store.me.mission_today;
    };
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-do]'); if (!b) return;
      const id = b.dataset.id, v = b.dataset.v === '1';
      const map = { accept: ['mission_accept', { id }], complete: ['mission_complete', { id }], validate: ['mission_validate', { id, ok: v }], cancel: ['mission_cancel', { id }] };
      const [fn, args] = map[b.dataset.do];
      const r = await act(fn, args).catch(() => null);
      if (r && b.dataset.do === 'validate' && v) { toastGain(Math.floor(r.reward * 0.75), 'Bonus créateur'); zestBurst(); }
      if (r && b.dataset.do === 'accept') toast('Mission prise : tu as 24 h.', { ico: 'clock' });
      load();
    });
    load();
    return bus.on('me', () => { form.querySelector('[data-submit]').disabled = !!store.me.mission_today; });
  },
};
