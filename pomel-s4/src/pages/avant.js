// Avant l'ouverture : un compte à rebours, la roulette, la série et le profil. Rien d'autre ne se dévoile.
import { icon } from '../lib/icons.js';
import { countdown } from '../lib/fmt.js';
import { bus, toastGain, zestBurst } from '../lib/ui.js';
import { store, act } from '../lib/store.js';
import { mountFruit } from '../lib/fruit.js';
import { features, loadFeatures, msToLaunch } from '../lib/features.js';
import { offerS3 } from './login.js';

const pad = (n) => String(n).padStart(2, '0');
const split = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 }; };

export default {
  async mount(el) {
    const at = new Date(features.state.launch_at);
    const day = at.toLocaleDateString('fr-FR', { weekday: 'long', timeZone: 'Europe/Paris' });
    const date = at.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
    const hour = at.toLocaleTimeString('fr-FR', { hour: 'numeric', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(':', ' h ');
    el.innerHTML = `
    <div class="page prelaunch-page">
      <section class="hero">
        <div class="hero-text stack" style="--gap:26px">
          <span class="eyebrow">Saison 4 · Agrume · Ouverture</span>
          <h1 class="display">Pomel ouvre<br><b>${day}, ${hour}.</b></h1>
          <div class="soon-clock" data-clock aria-live="off"></div>
          <p class="lead">Le ${day} ${date} à ${hour}, tout s’ouvre. D’ici là : lance la roulette, tiens ta série, prépare ton profil… et échauffe-toi au Serpent.</p>
        </div>
        <div class="hero-fruit" data-fruit></div>
      </section>
      <section class="section">
        <span class="eyebrow">En attendant</span>
        <div class="today-grid" data-cards></div>
      </section>
    </div>`;

    const fruit = mountFruit(el.querySelector('[data-fruit]'), { onSpun: () => drawCards() });

    const drawCards = () => {
      const me = store.me;
      const box = el.querySelector('[data-cards]'); if (!box || !me) return;
      const nextSpin = (() => { const t = new Date(); if (t.getHours() > 9 || (t.getHours() === 9 && t.getMinutes() >= 15)) t.setDate(t.getDate() + 1); t.setHours(9, 15, 0, 0); return t - Date.now(); })();
      const streak = me.streak || { days: 0 };
      box.innerHTML = [
        card('roulette', 'var(--zest)', 'ROULETTE · 1 TIRAGE PAR JOUR', 'Tirage <b>du jour</b>',
          me.can_spin ? 'Lance le pomelo juste au-dessus, ou va sur la roulette.' : me.spun_today ? `Prochain tirage dans ${countdown(nextSpin)}.` : 'La roulette tourne à partir de 9 h 15.',
          me.can_spin ? '<a class="btn btn-primary" href="#/roulette">Tourner</a>' : '<div class="tag leaf" style="height:40px;justify-content:center;font-size:12px">Fait pour aujourd’hui</div>'),
        card('flame', 'var(--flesh)', `SÉRIE · ${streak.days} JOUR${streak.days > 1 ? 'S' : ''}`, streak.claimed_today ? 'Série <b>validée</b>' : 'Valide <b>ta série</b>',
          'Passe chaque jour : ta série grimpe, et les bonus avec.',
          streak.claimed_today ? '<div class="tag leaf" style="height:40px;justify-content:center;font-size:12px">À demain</div>' : '<button class="btn btn-pink" data-streak-claim>Valider aujourd’hui</button>'),
        card('snake', 'var(--leaf)', 'SERPENT · AVANT-PREMIÈRE', 'Le Serpent <b>est ouvert</b>',
          'Joue dès maintenant : les gains sont divisés par deux jusqu’à l’ouverture.',
          '<a class="btn btn-primary" href="#/serpent">Jouer</a>'),
        card('user', 'var(--sky)', 'TON PROFIL', 'Prépare <b>ton arrivée</b>',
          me.s3 ? 'Dessine ton avatar avant l’ouverture, et revois ta saison 3 en attendant.' : 'Dessine ton avatar, et relie ton compte de la saison 3 si tu jouais l’an dernier.',
          `<div class="row" style="gap:8px;flex-wrap:wrap"><a class="btn btn-ghost" href="#/profil">${icon('edit')}Mon profil</a>${me.s3 ? `<a class="btn btn-ghost" href="#/wrapped/s3">${icon('wrapped')}Mon Wrapped S3</a>` : `<button class="btn btn-ghost" data-s3>${icon('star')}Relier S3</button>`}</div>`),
      ].join('');
      box.querySelector('[data-streak-claim]')?.addEventListener('click', async () => {
        const r = await act('streak_claim').catch(() => null);
        if (r) { toastGain(r.reward, `Série jour ${r.day}/5`); zestBurst(); }
        drawCards();
      });
      box.querySelector('[data-s3]')?.addEventListener('click', () => offerS3());
    };
    drawCards();
    const offMe = bus.on('me', drawCards);

    let reloading = false;
    const tick = () => {
      const c = el.querySelector('[data-clock]'); if (!c) return;
      const ms = msToLaunch(), t = split(ms);
      c.innerHTML = [['jours', t.d], ['h', pad(t.h)], ['min', pad(t.m)], ['s', pad(t.s)]].map(([l, v]) => `<div class="sc-cell"><b class="tnum">${v}</b><span>${l}</span></div>`).join('<i>:</i>');
      if (ms <= 0 && !reloading) { reloading = true; loadFeatures().then(() => location.reload()); }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => { clearInterval(timer); offMe(); fruit.dispose(); };
  },
};

function card(ic, color, label, title, text, action) {
  return `<article class="card today-card rise">
    <span style="color:${color}">${icon(ic, '').replace('class="ico ', 'style="width:30px;height:30px" class="ico ')}</span>
    <span class="label">${label}</span>
    <h3 class="card-title">${title}</h3>
    <p class="muted small">${text}</p>
    <div class="spacer"></div>${action}</article>`;
}
