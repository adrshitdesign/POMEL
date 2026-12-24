import { icon } from '../lib/icons.js';
import { esc, formData } from '../lib/dom.js';
import { nf, signed, timeAgo, dateShort } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { bus, toastGain, toast, zestBurst, confirmBox } from '../lib/ui.js';
import { api } from '../api/index.js';
import { jarHtml, jarUpdate } from '../lib/fruit.js';
import { pickPlayer } from '../lib/picker.js';
import { STREAK_REWARDS } from '../data/catalog.js';

const TYPE_LABEL = { roulette: 'Roulette', streak: 'Série', gift: 'Cadeau', transfer: 'Virement', shop: 'Boutique', bet: 'Paris', quete: 'Quêtes', mission: 'Missions', hotel: 'Hôtel', marche: 'Marché Noir',
  snake: 'Serpent', rer: 'RER Runner', flappy: 'Flappy', tetris: 'Tetris', g2048: '2048', weekly: 'Classement hebdo', battlepass: 'Battle Pass', pfc: 'PFC', jardin: 'Verger', pokepom: 'PokePom', carriere: 'Carrière', group: 'Groupe', welcome: 'Bienvenue', veteran: 'Vétéran', noel: 'Noël', proverbe: 'Proverbe' };

export default {
  async mount(el, { arg }) {
    let filter = 'all';
    const me = store.me;
    el.innerHTML = `<div class="page">
      <section class="bank-hero">
        <div class="txt">
          <span class="eyebrow">Banque</span>
          <h1 class="h1">Ton bocal,<br><b data-bal>${nf(me.balance)} Pomels.</b></h1>
          <div class="kpis" style="max-width:560px">
            <div class="kpi"><span class="label">Gagné en S4</span><span class="v" data-earned>${nf(me.total_earned)}</span></div>
            <div class="kpi"><span class="label">Dépensé</span><span class="v" data-spent>${nf(me.total_spent)}</span></div>
          </div>
        </div>
        <div class="jar-wrap">${jarHtml(me.balance)}</div>
      </section>

      <section class="grid" style="--min:300px">
        <div class="card" data-streak></div>
        <div class="card" data-gift></div>
        <form class="card" data-transfer>
          <span class="label">Virement</span>
          <h3 class="card-title">Envoyer des <b>Pomels</b></h3>
          <button type="button" class="btn btn-ghost" data-pick>${icon('user')}<span data-to>Choisir un·e destinataire</span></button>
          <div class="form-row"><label class="field"><span>Montant</span><input class="input" name="amount" type="number" min="1" inputmode="numeric" placeholder="500"></label>
          <label class="field"><span>Motif</span><input class="input" name="note" maxlength="60" placeholder="Pour le café"></label></div>
          <button class="btn btn-primary" type="submit">${icon('send')}Envoyer</button>
        </form>
      </section>

      <section class="section">
        <div class="row-between"><span class="eyebrow">Historique</span>
          <div class="pills" role="tablist">${[['all', 'Tout'], ['in', 'Gains'], ['out', 'Dépenses']].map(([k, l]) => `<button class="pill ${k === 'all' ? 'on' : ''}" data-filter="${k}" role="tab">${l}</button>`).join('')}</div></div>
        <ul class="list" data-history><li class="muted">Chargement…</li></ul>
      </section>
    </div>`;

    const drawStreak = () => {
      const m = store.me, s = m.streak;
      const cur = s.claimed_today ? s.days : (s.days >= 5 ? 0 : s.days);
      el.querySelector('[data-streak]').innerHTML = `<span class="label">Série quotidienne</span>
        <h3 class="card-title"><b>${s.days}</b> jour${s.days > 1 ? 's' : ''} d’affilée</h3>
        <div class="row" style="gap:6px;flex-wrap:nowrap">${STREAK_REWARDS.map((r, i) => `<div class="kpi" style="flex:1;padding:10px;align-items:center;${i < cur ? 'background:var(--flesh-soft);border-color:rgba(255,124,134,.4)' : ''}"><span class="label">J${i + 1}</span><b class="tnum small">${r >= 1000 ? r / 1000 + 'k' : r}</b></div>`).join('')}</div>
        <div class="spacer"></div>
        ${s.claimed_today ? '<span class="tag leaf" style="height:40px;justify-content:center">Validée aujourd’hui</span>' : `<button class="btn btn-pink" data-claim>${icon('flame')}Valider ma série · +${nf(STREAK_REWARDS[cur])}</button>`}`;
      el.querySelector('[data-claim]')?.addEventListener('click', async (e) => {
        const r = await act('streak_claim').catch(() => null);
        if (r) { toastGain(r.reward, `Série jour ${r.day}/5`); const b = e.target.getBoundingClientRect(); zestBurst(b.left + b.width / 2, b.top); }
      });
    };
    const drawGift = () => {
      const m = store.me;
      el.querySelector('[data-gift]').innerHTML = `<span class="label">Cadeau surprise</span>
        <h3 class="card-title">Offre un <b>cadeau</b></h3>
        <p class="muted small">Le système offre de 1 à 1 000 Pomels à la personne de ton choix. Une fois par jour, ça ne te coûte rien.</p>
        <div class="spacer"></div>
        ${m.gift_today ? '<span class="tag leaf" style="height:40px;justify-content:center">Cadeau déjà offert aujourd’hui</span>' : `<button class="btn btn-primary" data-giftbtn>${icon('gift')}Offrir un cadeau</button>`}`;
      el.querySelector('[data-giftbtn]')?.addEventListener('click', gift);
    };
    const gift = async () => {
      const p = await pickPlayer({ title: 'À qui offrir le <b>cadeau</b> ?' });
      if (!p) return;
      const r = await act('gift_send', { to: p.id }).catch(() => null);
      if (r) { toast(`<b>${nf(r.amount)} Pomels</b> offerts à ${esc(r.to)}.`, { ico: 'gift' }); zestBurst(); }
    };

    let to = null;
    const form = el.querySelector('[data-transfer]');
    form.querySelector('[data-pick]').addEventListener('click', async () => {
      const p = await pickPlayer({ title: 'Virement à…' });
      if (p) { to = p; form.querySelector('[data-to]').textContent = p.pseudo; }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = formData(form);
      if (!to) { toast('Choisis d’abord un·e destinataire.', { kind: 'err', ico: 'info' }); return; }
      const amount = parseInt(d.amount, 10);
      if (!(amount > 0)) return;
      if (!(await confirmBox(`Envoyer <b>${nf(amount)} Pomels</b> à ${esc(to.pseudo)} ?`, { ok: 'Envoyer' }))) return;
      const r = await act('transfer', { to: to.id, amount, note: d.note }).catch(() => null);
      if (r) { toast(`Virement de ${nf(amount)} Pomels envoyé.`, { ico: 'send' }); form.reset(); loadHistory(); }
    });

    let history = [];
    const drawHistory = () => {
      const rows = history.filter((t) => filter === 'all' || (filter === 'in' ? t.amount > 0 : t.amount < 0));
      el.querySelector('[data-history]').innerHTML = rows.length ? rows.map((t) => `<li>
        <span class="tag ${t.amount >= 0 ? 'leaf' : ''}" style="min-width:110px;justify-content:center">${esc(TYPE_LABEL[t.type] || t.type)}</span>
        <span class="li-main"><span class="ellipsis">${esc(t.label)}</span><span class="muted xsmall">${timeAgo(t.at)}</span></span>
        <b class="tnum ${t.amount >= 0 ? 'leaf' : 'flesh'}">${signed(t.amount)}</b></li>`).join('') : '<li class="muted">Rien ici pour l’instant.</li>';
    };
    const loadHistory = async () => { history = await api.call('history', { limit: 80 }).catch(() => []); drawHistory(); };
    el.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => { filter = b.dataset.filter; el.querySelectorAll('[data-filter]').forEach((x) => x.classList.toggle('on', x === b)); drawHistory(); }));

    drawStreak(); drawGift(); loadHistory();
    if (arg === 'cadeau' && !me.gift_today) setTimeout(gift, 200);
    let bal = me.balance;
    const off = bus.on('me', (m) => {
      drawStreak(); drawGift();
      if (m.balance !== bal) { jarUpdate(el, bal, m.balance); bal = m.balance; el.querySelector('[data-bal]').textContent = `${nf(m.balance)} Pomels.`; el.querySelector('[data-earned]').textContent = nf(m.total_earned); el.querySelector('[data-spent]').textContent = nf(m.total_spent); loadHistory(); }
    });
    return off;
  },
};
