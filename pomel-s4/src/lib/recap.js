// Deux écrans d'arrivée : le bilan de la semaine passée (premier passage de la semaine) et « Pendant ton absence » (2 jours ou plus)
import { icon } from './icons.js';
import { esc } from './dom.js';
import { nf, dateShort } from './fmt.js';
import { store } from './store.js';
import { api } from '../api/index.js';
import { modal, zestBurst } from './ui.js';

const seen = (k, v) => { try { const o = localStorage.getItem(k) === v; localStorage.setItem(k, v); return o; } catch { return true; } };
const opened = (opts) => new Promise((res) => modal({ ...opts, onClose: res }));
const dayName = (d) => new Date(d).toLocaleDateString('fr-FR', { weekday: 'long' });

export async function arrivalRecaps(alive) {
  const me = store.me; if (!me) return;
  const free = () => alive() && !document.querySelector('.modal-backdrop, .noel, .wl');
  const d = new Date().getDay();
  if (d >= 1 && d <= 3) { // lundi, ou mardi / mercredi pour qui n'est pas passé avant
    const w = await api.call('week_recap').catch(() => null);
    if (w && free() && !seen('pomel-bilan-' + me.id, w.week)) await weekScreen(w);
  }
  if (me.stats?.away && Date.now() - Date.parse(me.stats.back) < 864e5) {
    const a = await api.call('away_recap').catch(() => null);
    if (a && free() && !seen('pomel-absence-' + me.id, me.stats.away)) await awayScreen(a);
  }
}

function weekScreen(w) {
  const prime = w.primes.reduce((s, p) => s + p.amount, 0);
  const p = opened({ title: 'Ta semaine <b>en bref</b>', body: `<div class="rc">
    <div class="rc-big" style="--d:0"><span class="label">Gagné la semaine passée</span><b class="tnum" data-count="${w.won}">0</b><span class="muted">Pomels en ${w.games} partie${w.games > 1 ? 's' : ''}</span></div>
    ${w.best ? `<div class="rc-row" style="--d:1">${icon('sparkle')}<span class="grow"><span class="label">Ton meilleur moment</span><b>${esc(w.best.label)}</b><span class="muted small">${dayName(w.best.at)}, +${nf(w.best.amount)} Pomels</span></span></div>` : ''}
    ${w.primes.length ? `<div class="rc-row" style="--d:2">${icon('trophy')}<span class="grow"><span class="label">Tes places et tes primes</span>${w.primes.slice(0, 6).map((x) => `<span class="rc-prime"><span>${esc(x.label)}</span><b class="leaf">+${nf(x.amount)}</b></span>`).join('')}${w.primes.length > 1 ? `<span class="rc-prime"><b>Total</b><b class="zest">+${nf(prime)}</b></span>` : ''}</span></div>` : `<div class="rc-row" style="--d:2">${icon('trophy')}<span class="grow muted">Pas de prime cette fois. Un seul score dans la semaine suffit pour en toucher une.</span></div>`}
    <a class="btn btn-primary btn-block" href="#/jouer" data-action="close">C’est reparti</a></div>` });
  const el = [...document.querySelectorAll('[data-count]')].pop(), t0 = performance.now(), quick = document.documentElement.dataset.motion === 'reduce';
  const step = (t) => { const k = quick ? 1 : Math.min(1, (t - t0) / 1100); el.textContent = nf(Math.round(w.won * (1 - (1 - k) ** 3))); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  requestAnimationFrame(step);
  if (prime) setTimeout(() => zestBurst(), 700);
  return p;
}

function awayScreen(a) {
  const li = (ico, html) => `<li>${icon(ico)}<span class="grow">${html}</span></li>`;
  const rows = [
    ...(a.duels ? [li('trophy', `<b>${a.duels} défi${a.duels > 1 ? 's' : ''}</b> t’attend${a.duels > 1 ? 'ent' : ''}, à relever aujourd’hui`)] : []),
    ...a.passed.map((x) => li('podium', `<a href="${esc(x.link || '#/classements')}" data-action="close">${esc(x.text)}</a>`)),
    ...a.news.map((x) => li('sparkle', esc(x))),
    ...a.records.map((x) => li('flame', `<b>${esc(x.actor)}</b> ${esc(x.text)}`)),
    ...(a.messages ? [li('chat', `<a href="#/chat" data-action="close">${a.messages} message${a.messages > 1 ? 's' : ''} dans le chat</a>`)] : []),
  ];
  if (!rows.length) return null;
  return opened({ title: 'Pendant <b>ton absence</b>', body: `<p class="muted">Depuis le ${dateShort(a.since)} :</p><ul class="list rc-list">${rows.join('')}</ul><button class="btn btn-primary btn-block" data-action="close">Je m’y remets</button>` });
}
