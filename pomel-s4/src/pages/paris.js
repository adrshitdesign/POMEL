import { icon } from '../lib/icons.js';
import { esc, formData } from '../lib/dom.js';
import { nf, timeAgo, countdown } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toast, confirmBox, modal, zestBurst } from '../lib/ui.js';
import { avatarHtml, nameHtml } from '../lib/people.js';
import { shortHead } from '../lib/help.js';
import { BET_TPL } from '../data/templates.js';
import { pageSwitch } from '../lib/pageswitch.js';

export default {
  async mount(el) {
    el.innerHTML = `<div class="page">
      ${pageSwitch('paris')}
      ${shortHead({ eyebrow: 'Paris', title: 'Les paris <b>en cours</b>', actions: `<button class="btn btn-primary btn-sm" data-new>${icon('plus')}Créer un pari</button>`,
        rules: '<p class="small">Un pari à deux choix, avec des cotes fixées à la création (entre 1,20 et 3,00). Les gains sont versés par le système.</p><p class="small">Le créateur touche 20 % du pot à la clôture. Si personne n’a misé sur le bon choix, tout le monde est remboursé.</p>' })}
      <div class="grid" style="--min:340px" data-list></div>
    </div>`;
    const card = (b) => {
      const me = store.me.id, mine = b.creator_id === me, pot = b.total1 + b.total2;
      const pct = pot ? Math.round((b.total1 / pot) * 100) : 50;
      const open = b.status === 'open';
      const odd = (n) => {
        const label = n === 1 ? b.opt1 : b.opt2, odds = n === 1 ? b.odds1 : b.odds2, total = n === 1 ? b.total1 : b.total2;
        const win = b.status === 'closed' && b.winner === n;
        const myBet = b.mine?.choice === n;
        return `<div class="odd ${win ? 'win' : ''}" style="${myBet ? 'border-color:var(--zest)' : ''}">
          <div class="row-between"><b>${esc(label)}</b><span class="ov">×${odds.toFixed(2)}</span></div>
          <span class="muted xsmall">${nf(total)} misés${myBet ? ` · ta mise ${nf(b.mine.amount)}` : ''}</span>
          ${open && !mine && !b.mine ? `<div class="row" style="gap:6px;flex-wrap:nowrap"><input class="input input-sm" type="number" min="10" placeholder="Mise" data-amt="${b.id}-${n}" style="min-width:0"><button class="btn btn-primary btn-sm" data-bet="${b.id}" data-choice="${n}">Miser</button></div>` : ''}
          ${open && mine ? `<button class="btn btn-ghost btn-sm" data-close="${b.id}" data-w="${n}">${icon('check')}Gagnant</button>` : ''}
        </div>`;
      };
      return `<article class="card">
        <div class="row-between"><div class="row">${avatarHtml(b.creator, 'sm')}${nameHtml(b.creator)}</div>
        <span class="tag ${open ? 'leaf' : ''}">${open ? `Ouvert · ${countdown(new Date(b.expires_at) - Date.now())}` : b.status === 'closed' ? 'Clôturé' : 'Expiré'}</span></div>
        <h3 class="card-title">${esc(b.question)}</h3>
        <div class="odds">${odd(1)}${odd(2)}</div>
        <div class="split-bar" aria-hidden="true"><i style="width:${pct}%"></i><i style="width:${100 - pct}%"></i></div>
        <div class="row-between"><span class="muted xsmall">${b.count} parieur${b.count > 1 ? 's' : ''} · pot ${nf(pot)} · ${timeAgo(b.created_at)}</span>${open && mine ? `<button class="btn btn-quiet btn-sm" data-del="${b.id}">${icon('trash')}Annuler</button>` : ''}</div>
      </article>`;
    };
    const load = async () => {
      const all = await api.call('bets_list');
      el.querySelector('[data-list]').innerHTML = all.map(card).join('') || `<div class="empty">${icon('dice')}<span>Aucun pari en cours. Lance le premier.</span></div>`;
    };
    el.addEventListener('click', async (e) => {
      if (e.target.closest('[data-new]')) {
        modal({
          title: 'Nouveau <b>pari</b>',
          body: `<form class="stack" data-action="submit:create">
            <div class="tpls"><span class="label">Une idée ? Touche, puis modifie</span><div class="tpl-row">${BET_TPL.map(([q], i) => `<button type="button" class="tpl" data-action="tpl" data-i="${i}">${esc(q)}</button>`).join('')}</div></div>
            <label class="field"><span>La question</span><input class="input" name="question" maxlength="140" placeholder="Le RER C sera-t-il à l’heure vendredi ?" required></label>
            <div class="form-row"><label class="field"><span>Choix 1</span><input class="input" name="opt1" maxlength="40" required placeholder="Oui"></label><label class="field"><span>Cote 1</span><input class="input" name="odds1" type="number" step="0.05" min="1.2" max="3" value="1.50"></label></div>
            <div class="form-row"><label class="field"><span>Choix 2</span><input class="input" name="opt2" maxlength="40" required placeholder="Non"></label><label class="field"><span>Cote 2</span><input class="input" name="odds2" type="number" step="0.05" min="1.2" max="3" value="2.00"></label></div>
            <p class="hint">Le pari expire après 3 jours sans clôture : les mises sont alors remboursées.</p>
            <div class="row" style="justify-content:flex-end"><button class="btn btn-primary">Créer le pari</button></div></form>`,
          actions: { tpl: (b) => { const f = b.closest('form'), [q, a, o1, c, o2] = BET_TPL[+b.dataset.i]; f.question.value = q; f.opt1.value = a; f.odds1.value = o1; f.opt2.value = c; f.odds2.value = o2; f.question.focus(); }, create: async (f, ev, close) => { const d = formData(f); const r = await act('bet_create', { ...d, odds1: +d.odds1, odds2: +d.odds2 }).catch(() => null); if (r) { close(); toast('Pari lancé.', { ico: 'dice' }); load(); } } },
        });
        return;
      }
      const bet = e.target.closest('[data-bet]');
      if (bet) {
        const amount = +el.querySelector(`[data-amt="${bet.dataset.bet}-${bet.dataset.choice}"]`).value;
        if (!(amount >= 10)) { toast('Mise minimum : 10 Pomels.', { kind: 'err', ico: 'info' }); return; }
        const r = await act('bet_place', { id: bet.dataset.bet, choice: +bet.dataset.choice, amount }).catch(() => null);
        if (r) { toast(`${nf(amount)} Pomels misés.`, { ico: 'dice' }); load(); }
        return;
      }
      const cl = e.target.closest('[data-close]');
      if (cl) {
        if (!(await confirmBox('Clôturer le pari avec ce choix gagnant ? Les gains sont versés tout de suite.', { ok: 'Clôturer' }))) return;
        const r = await act('bet_close', { id: cl.dataset.close, winner: +cl.dataset.w }).catch(() => null);
        if (r) { zestBurst(); load(); }
        return;
      }
      const del = e.target.closest('[data-del]');
      if (del) {
        if (!(await confirmBox('Annuler ce pari ? Toutes les mises sont remboursées.', { ok: 'Annuler le pari', danger: true }))) return;
        await act('bet_delete', { id: del.dataset.del }).catch(() => null); load();
      }
    });
    load();
  },
};
