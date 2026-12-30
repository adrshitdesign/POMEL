import { icon } from '../lib/icons.js';
import { shortHead } from '../lib/help.js';
import { esc } from '../lib/dom.js';
import { timeAgo } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { bus, toast, zestBurst, modal } from '../lib/ui.js';
import { pickPlayer, players } from '../lib/picker.js';
import { avatarHtml, nameHtml } from '../lib/people.js';
import { PFC_REWARD } from '../data/catalog.js';

const HANDS = {
  pierre: { label: 'Pierre', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M7 8l4-4 6 2 3 6-2 6-7 2-6-4-1-5z"/><path d="M9 10l3 1 2 3M13 7l1 3"/></svg>' },
  feuille: { label: 'Feuille', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 14h7M9 17h5"/></svg>' },
  ciseaux: { label: 'Ciseaux', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8 16L19 3M16 16L5 3"/></svg>' },
};

export default {
  async mount(el, { arg }) {
    let target = arg ? (await players()).find((p) => p.id === arg) : null;
    let hand = null;
    el.innerHTML = `<div class="page">
      ${shortHead({ eyebrow: 'Pierre-Feuille-Ciseaux', title: 'Un duel par jour, <b>choisis ta main</b>', rules: `<p class="small">Lance un défi à un·e collègue : ta main reste secrète jusqu’à sa réponse. Une seule partie par jour, lancée ou acceptée.</p><p class="small">${PFC_REWARD} Pomels si tu gagnes, 200 en cas d’égalité, 100 sinon. Les victoires comptent aussi pour ton groupe.</p>` })}
      <section class="split">
        <div class="main card pad-lg">
          <span class="label">Nouveau défi</span>
          <button class="btn btn-ghost" data-pick style="align-self:flex-start">${icon('user')}<span data-to>${target ? esc(target.pseudo) : 'Choisir un adversaire'}</span></button>
          <div class="hands" data-hands>${Object.entries(HANDS).map(([k, h]) => `<button class="hand" data-hand="${k}" aria-pressed="false">${h.svg}<span>${h.label}</span></button>`).join('')}</div>
          <p class="muted small" data-used hidden></p>
          <button class="btn btn-primary btn-lg" data-send>${icon('send')}Envoyer le défi</button>
        </div>
        <div class="side section"><span class="eyebrow">Défis</span><div class="stack" data-list></div></div>
      </section>
    </div>`;
    el.querySelector('[data-pick]').addEventListener('click', async () => { const p = await pickPlayer({ title: 'Défier…' }); if (p) { target = p; el.querySelector('[data-to]').textContent = p.pseudo; } });
    el.querySelector('[data-hands]').addEventListener('click', (e) => { const b = e.target.closest('[data-hand]'); if (!b) return; hand = b.dataset.hand; el.querySelectorAll('[data-hand]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); });
    el.querySelector('[data-send]').addEventListener('click', async () => {
      if (!target || !hand) { toast('Choisis un adversaire et ta main.', { kind: 'err', ico: 'info' }); return; }
      const r = await act('pfc_challenge', { to: target.id, hand }).catch(() => null);
      if (r) { toast(`Défi envoyé à ${esc(target.pseudo)}.`, { ico: 'rock' }); load(); }
    });
    const res = (c) => {
      const me = store.me.id;
      if (c.status !== 'resolved') return '';
      if (c.result === 'draw') return '<span class="tag">Égalité</span>';
      return c.winner_id === me ? '<span class="tag leaf">Gagné</span>' : '<span class="tag flesh">Perdu</span>';
    };
    const load = async () => {
      const list = await api.call('pfc_list');
      const me = store.me.id, used = !!store.me.pfc_today, wait = list.some((c) => c.from_id === me && c.status === 'pending');
      const box = el.querySelector('[data-list]'); if (!box) return;
      el.querySelector('[data-send]').disabled = used || wait;
      const note = el.querySelector('[data-used]'); note.hidden = !(used || wait);
      note.textContent = wait ? 'Ton défi est parti : on attend la réponse. Tu peux l’annuler pour en lancer un autre.' : 'Ta partie du jour est jouée. Reviens demain !';
      el.querySelector('[data-list]').innerHTML = list.map((c) => {
        const incoming = c.to_id === me && c.status === 'pending';
        const other = c.from_id === me ? c.to : c.from;
        return `<article class="card pad-sm ${incoming ? 'urgent' : ''}">
          <div class="row-between"><div class="row">${avatarHtml(other, 'sm')}<span class="small">${c.from_id === me ? 'Toi contre' : 'Défi de'} ${nameHtml(other)}</span></div>${res(c) || (c.status === 'pending' ? '<span class="tag zest">En attente</span>' : '<span class="tag">Annulé</span>')}</div>
          ${c.status === 'resolved' ? `<span class="small muted">${HANDS[c.from_hand].label} contre ${HANDS[c.to_hand].label}</span>` : ''}
          ${incoming && used ? `<span class="small muted">${wait ? 'Annule ton défi en attente pour répondre aujourd’hui, ou attends demain.' : 'Tu pourras répondre demain.'}</span>` : incoming ? `<div class="row">${Object.entries(HANDS).map(([k, h]) => `<button class="btn btn-ghost btn-sm" data-answer="${c.id}" data-h="${k}">${h.label}</button>`).join('')}</div>` : ''}
          ${c.status === 'pending' && c.from_id === me ? `<button class="btn btn-quiet btn-sm" data-cancel="${c.id}" style="align-self:flex-start">Annuler</button>` : ''}
          <span class="muted xsmall">${timeAgo(c.created_at)}</span></article>`;
      }).join('') || '<p class="muted small">Aucun défi pour l’instant.</p>';
    };
    el.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-answer]');
      if (a) {
        const r = await act('pfc_respond', { id: a.dataset.answer, hand: a.dataset.h }).catch(() => null);
        if (r) {
          const win = r.winner_id === store.me.id;
          modal({ title: r.result === 'draw' ? '<b>Égalité.</b>' : win ? 'Tu <b>gagnes.</b>' : 'Tu <b>perds.</b>', body: `<div class="hands">${HANDS[r.to_hand].svg.replace('<svg', '<svg style="width:100%;color:var(--zest)"')}<div class="center h3" style="align-self:center">contre</div>${HANDS[r.from_hand].svg.replace('<svg', '<svg style="width:100%;color:var(--flesh)"')}</div>` });
          if (win) zestBurst();
          load();
        }
        return;
      }
      const c = e.target.closest('[data-cancel]');
      if (c) { await act('pfc_cancel', { id: c.dataset.cancel }).catch(() => null); load(); }
    });
    load();
    return bus.on('rt:pfc', load);
  },
};
