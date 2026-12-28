// Missions (déc. 2026) : Quêtes et Missions fusionnées en une seule page.
// Une mission est soit pour tout le monde (table missions), soit pour un joueur précis (table quetes).
// 1 nouvelle mission par jour. Plus d'étape « accepter » : on dit « C'est fait », le créateur valide.
import { icon } from '../lib/icons.js';
import { esc, formData } from '../lib/dom.js';
import { nf, timeAgo } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toast, toastGain, zestBurst, bus, confirmBox } from '../lib/ui.js';
import { pickPlayer, players } from '../lib/picker.js';
import { avatarHtml, nameHtml } from '../lib/people.js';
import { MISSION_MAX } from '../data/catalog.js';
import { shortHead } from '../lib/help.js';
import { MISSION_TPL } from '../data/templates.js';

export default {
  async mount(el, { arg }) {
    let target = null, kind = 'all';
    if (arg) { target = (await players()).find((p) => p.id === arg) || null; if (target) kind = 'one'; }
    el.innerHTML = `<div class="page">
      ${shortHead({ eyebrow: 'Missions', title: 'À faire <b>dans l’étage</b>', actions: `<button class="btn btn-primary btn-sm" data-newm aria-expanded="${!!target}">${icon('plus')}Lancer une mission</button>`,
        rules: `<p class="small">Une mission à lancer par jour, pour tout le monde ou pour quelqu’un. Pas besoin d’accepter : quand c’est fait, on clique « C’est fait » et le créateur valide.</p><p class="small">La récompense vient du système (${nf(MISSION_MAX)} max), et toi, tu touches la moitié en bonus.</p>` })}
      <form class="card pad-lg mi-form ${target ? '' : 'hidden'}" data-form>
        <div class="row-between"><span class="label">Nouvelle mission <span data-limit></span></span>
          <div class="pills" role="tablist"><button type="button" class="pill" data-kind="all" role="tab">${icon('users')}Pour tout le monde</button><button type="button" class="pill" data-kind="one" role="tab">${icon('user')}Pour quelqu’un</button></div></div>
        <button type="button" class="btn btn-ghost" data-pick style="align-self:flex-start">${icon('user')}<span data-to>${target ? esc(target.pseudo) : 'Choisir un·e joueur·se'}</span></button>
        <div class="tpls"><span class="label">Une idée ? Touche, puis modifie</span><div class="tpl-row">${MISSION_TPL.map(([t, n], i) => `<button type="button" class="tpl" data-tpl="${i}">${esc(t)}<b>${nf(n)}</b></button>`).join('')}</div></div>
        <label class="field"><span>La mission</span><textarea class="textarea" name="text" maxlength="200" placeholder="Ramener des viennoiseries pour l’étage avant 10h" required></textarea></label>
        <div class="row" style="align-items:flex-end"><label class="field" style="max-width:220px"><span>Récompense</span><input class="input" name="reward" type="number" min="10" max="${MISSION_MAX}" value="1000"></label>
        <button class="btn btn-primary" data-submit>${icon('target')}Lancer la mission</button></div>
      </form>
      <section class="section" data-sec="validate"><span class="eyebrow">À valider</span><div class="stack" data-validate></div></section>
      <section class="section" data-sec="forme"><span class="eyebrow">Pour toi</span><div class="stack" data-forme></div></section>
      <section class="section"><span class="eyebrow">Missions ouvertes à tous</span><div class="grid" style="--min:320px" data-open></div></section>
      <section class="section" data-sec="mine"><span class="eyebrow">Celles que tu as confiées</span><div class="stack" data-mine></div></section>
      <section class="section"><span class="eyebrow">Réussies récemment</span><div class="stack" data-done></div></section>
    </div>`;
    const form = el.querySelector('[data-form]');
    const syncKind = () => {
      form.querySelectorAll('[data-kind]').forEach((b) => b.classList.toggle('on', b.dataset.kind === kind));
      form.querySelector('[data-pick]').classList.toggle('hidden', kind !== 'one');
    };
    const sync = () => {
      const used = !!store.me.mission_today;
      el.querySelector('[data-limit]').textContent = used ? '· déjà lancée aujourd’hui, reviens demain' : '· 1 par jour';
      form.querySelector('[data-submit]').disabled = used;
    };
    syncKind(); sync();
    el.querySelector('[data-newm]').addEventListener('click', (e) => { const h = form.classList.toggle('hidden'); e.currentTarget.setAttribute('aria-expanded', String(!h)); if (!h) form.text.focus({ preventScroll: true }); });
    form.addEventListener('click', async (e) => {
      const tp = e.target.closest('[data-tpl]'); if (tp) { const [t, n] = MISSION_TPL[+tp.dataset.tpl]; form.text.value = t; form.reward.value = n; form.text.focus(); return; }
      const k = e.target.closest('[data-kind]'); if (k) { kind = k.dataset.kind; syncKind(); return; }
      if (e.target.closest('[data-pick]')) { const p = await pickPlayer({ title: 'Mission pour…' }); if (p) { target = p; form.querySelector('[data-to]').textContent = p.pseudo; } }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = formData(form);
      if (kind === 'one' && !target) { toast('Choisis d’abord à qui confier la mission.', { kind: 'err', ico: 'info' }); return; }
      const r = kind === 'one'
        ? await act('quete_create', { target: target.id, text: d.text, reward: +d.reward }).catch(() => null)
        : await act('mission_create', { text: d.text, reward: +d.reward }).catch(() => null);
      if (r) { toast(kind === 'one' ? `Mission confiée à ${target.pseudo}.` : 'Mission lancée pour tout le monde.', { ico: 'target' }); form.reset(); form.classList.add('hidden'); store.me.mission_today = true; sync(); load(); }
    });

    // Une carte pour les deux sortes de missions. src : 'm' (pour tous) ou 'q' (pour un joueur)
    const card = (x) => {
      const me = store.me.id, mine = x.creator_id === me, forMe = x.src === 'q' && x.target_id === me;
      const doer = x.src === 'q' ? x.target : x.taker;
      let tag = '', actions = '';
      if (x.status === 'validated') tag = `<span class="tag leaf">${icon('check')}Réussie par ${esc(doer?.pseudo || '')}</span>`;
      else if (x.status === 'done') {
        tag = `<span class="tag zest">Faite par ${esc(doer?.pseudo || '')} · à valider</span>`;
        if (mine) actions = `<button class="btn btn-primary btn-sm" data-do="validate" data-src="${x.src}" data-id="${x.id}" data-v="1">${icon('check')}Valider</button><button class="btn btn-ghost btn-sm" data-do="validate" data-src="${x.src}" data-id="${x.id}" data-v="0">${x.src === 'q' ? 'Pas encore' : 'Refuser'}</button>`;
      } else {
        tag = x.src === 'q' ? `<span class="tag sky">${icon('user')}Pour ${forMe ? 'toi' : esc(x.target?.pseudo || '')}</span>` : `<span class="tag leaf">${icon('users')}Pour tout le monde</span>`;
        if (forMe) actions = `<button class="btn btn-primary btn-sm" data-do="done" data-src="q" data-id="${x.id}">${icon('check')}C’est fait</button><button class="btn btn-quiet btn-sm" data-do="refuse" data-id="${x.id}">Refuser</button>`;
        else if (x.src === 'm' && !mine) actions = (x.banned || []).includes(me) ? '<span class="muted xsmall">Refusée par le créateur</span>' : `<button class="btn btn-primary btn-sm" data-do="done" data-src="m" data-id="${x.id}">${icon('check')}C’est fait</button>`;
        if (mine) actions = `<button class="btn btn-quiet btn-sm" data-do="cancel" data-src="${x.src}" data-id="${x.id}">Annuler</button>`;
      }
      const urgent = (mine && x.status === 'done') || (forMe && ['pending', 'accepted'].includes(x.status));
      return `<article class="card mi-card ${urgent ? 'urgent' : ''} ${x.src === 'q' ? 'mi-one' : 'mi-all'}">
        <div class="row-between"><div class="row">${avatarHtml(x.creator, 'sm')}<span class="small">${mine ? 'Toi' : nameHtml(x.creator)}</span></div>${tag}</div>
        <p class="mi-text">${esc(x.text)}</p>
        <div class="spacer"></div>
        <div class="row-between"><span class="row"><b class="tnum zest">${nf(x.reward)} Pomels</b><span class="muted xsmall">${timeAgo(x.created_at)}</span></span><div class="row">${actions}</div></div></article>`;
    };
    const fill = (sel, list, empty, hideSec) => {
      const box = el.querySelector(sel);
      box.innerHTML = list.map(card).join('') || (empty ? `<p class="muted small">${empty}</p>` : '');
      if (hideSec) box.closest('[data-sec]').classList.toggle('hidden', !list.length);
    };
    const load = async () => {
      const [qs, ms] = await Promise.all([api.call('quetes_list').catch(() => []), api.call('missions_list').catch(() => [])]);
      const me = store.me.id;
      const all = [...qs.map((q) => ({ ...q, src: 'q' })), ...ms.map((m) => ({ ...m, src: 'm' }))].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      const live = (x) => !['validated', 'cancelled', 'refused'].includes(x.status);
      fill('[data-validate]', all.filter((x) => x.creator_id === me && x.status === 'done'), '', true);
      fill('[data-forme]', all.filter((x) => x.src === 'q' && x.target_id === me && live(x)), 'Personne ne t’a confié de mission en ce moment.');
      fill('[data-open]', all.filter((x) => x.src === 'm' && live(x) && !(x.creator_id === me && x.status === 'done')), '');
      if (!el.querySelector('[data-open]').innerHTML) el.querySelector('[data-open]').innerHTML = `<div class="empty">${icon('target')}<span>Aucune mission ouverte pour l’instant.</span></div>`;
      fill('[data-mine]', all.filter((x) => x.src === 'q' && x.creator_id === me && live(x) && x.status !== 'done'), '', true);
      fill('[data-done]', all.filter((x) => x.status === 'validated').slice(0, 8), 'Rien pour l’instant.');
    };
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-do]'); if (!b) return;
      const id = b.dataset.id, v = b.dataset.v === '1', q = b.dataset.src === 'q';
      if (b.dataset.do === 'done' && !q && !(await confirmBox('Tu as fait cette mission ? Le créateur va recevoir une demande de validation.', { ok: 'C’est fait' }))) return;
      if (b.dataset.do === 'refuse' && !(await confirmBox('Refuser cette mission ? Elle disparaît de ta liste.', { ok: 'Refuser' }))) return;
      const map = {
        done: q ? ['quete_done', { id }] : ['mission_complete', { id }],
        refuse: ['quete_respond', { id, accept: false }],
        validate: q ? ['quete_validate', { id, ok: v }] : ['mission_validate', { id, ok: v }],
        cancel: q ? ['quete_cancel', { id }] : ['mission_cancel', { id }],
      };
      const [fn, args] = map[b.dataset.do];
      const r = await act(fn, args).catch(() => null);
      if (r && b.dataset.do === 'validate' && v) { toastGain(Math.floor((r.reward || 0) / 2), 'Bonus créateur'); zestBurst(); }
      if (r && b.dataset.do === 'done') toast('Bravo ! Le créateur doit maintenant valider.', { ico: 'check' });
      load();
    });
    load();
    return bus.on('me', sync);
  },
};
