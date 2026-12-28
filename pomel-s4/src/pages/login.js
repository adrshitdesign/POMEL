// Connexion : on se badge pour entrer.
import { logo, icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { api, MODE } from '../api/index.js';
import { zestBurst, modal, toastGain } from '../lib/ui.js';
import { S3_LINK_REWARD } from '../data/catalog.js';

export function mountLogin(root, onDone) {
  // Appareil jamais vu : on propose d'abord de créer un compte
  const known = (() => { try { return Object.keys(localStorage).some((k) => /^(pomel-(connu|nav-last|visites)|sb-)/.test(k)); } catch { return true; } })();
  let tab = known ? 'login' : 'create';
  let x = 0, drag = null, granted = false, busy = false;

  root.innerHTML = `
  <div class="login">
    <svg class="login-bg" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#F5CF4A"/><circle cx="100" cy="100" r="90" fill="#F6EBD3"/><path d="${segPath(100, 100, 82, 11, 0.045)}" fill="#FF7C86"/></svg>
    <header class="login-head">${logo(26)}<div class="row mono xsmall muted" style="gap:20px;letter-spacing:.12em"><span>SAISON 04 · AGRUME</span><span class="row" style="gap:8px"><span class="dot leaf pulse"></span>${MODE === 'demo' ? 'MODE DÉMO' : 'SERVEUR EN LIGNE'}</span></div></header>
    <main class="login-main">
      <section class="login-copy">
        <span class="eyebrow">01 · Entrée</span>
        <h1 class="display">Badge-toi.<br><b>On t’attendait.</b></h1>
        <p class="lead">Nouvelle saison, nouveaux jeux, même RER. Tape ton pseudo et ton mot de passe, puis glisse ton badge dans le lecteur.</p>
        <div class="pills" role="tablist">
          <button class="pill ${known ? 'on' : ''}" role="tab" aria-selected="${known}" data-tab="login">Connexion</button>
          <button class="pill ${known ? '' : 'on'}" role="tab" aria-selected="${!known}" data-tab="create">Créer un compte</button>
        </div>
        <form class="stack login-form" style="--gap:14px" autocomplete="on">
          <label class="field"><span>Pseudo</span><input class="input" name="pseudo" maxlength="20" autocomplete="username" placeholder="ex. Zeste_92" required></label>
          <label class="field"><span>Mot de passe</span><input class="input" name="password" type="password" maxlength="64" autocomplete="${known ? 'current-password' : 'new-password'}" placeholder="6 caractères minimum" required></label>
          <div class="alert hidden" data-alert></div>
          <button class="btn btn-primary btn-lg" type="submit" data-enter>${known ? 'Entrer' : 'Créer mon compte'}</button>
        </form>
        ${MODE === 'demo' ? `<p class="hint">Mode démo : crée un compte avec n’importe quel pseudo, tout reste dans ton navigateur.</p>` : ''}
      </section>
      <section class="login-reader">
        <div class="track" data-track>
          <div class="track-line" aria-hidden="true"></div>
          <div class="track-chev mono" aria-hidden="true">›››</div>
          <button class="badge-card" type="button" data-badge aria-label="Glisser le badge dans le lecteur pour entrer">
            <span class="bc-top"></span>
            <svg class="bc-slice" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="98" fill="#F5CF4A"/><circle cx="100" cy="100" r="90" fill="#F6EBD3"/><path d="${segPath(100, 100, 82, 11, 0.045)}" fill="#FF7C86"/></svg>
            <span class="bc-logo">Pomel.</span>
            <span class="bc-chip"></span>
            <span class="bc-label mono">BADGE COLLABORATEUR</span>
            <span class="bc-name" data-bname>Ton pseudo</span>
            <span class="bc-mat mono">PM-${String(Math.floor(1000 + Math.random() * 8999))} · S04</span>
          </button>
          <div class="reader"><span class="reader-led" data-led></span><span class="reader-slot"></span><span class="mono xsmall muted" style="letter-spacing:.14em">LECTEUR</span></div>
        </div>
        <div class="login-status" role="status" data-status><span class="mono xsmall muted" style="letter-spacing:.12em">● Glisse le badge vers le lecteur — ou appuie dessus</span></div>
      </section>
    </main>
    <footer class="login-foot mono xsmall muted"><span>POMEL — PLATEFORME INTERNE · VERSAILLES</span><span>DA · ADRSHITDESIGN</span></footer>
  </div>`;

  const form = root.querySelector('.login-form');
  const badge = root.querySelector('[data-badge]');
  const track = root.querySelector('[data-track]');
  const led = root.querySelector('[data-led]');
  const status = root.querySelector('[data-status]');
  const alertEl = root.querySelector('[data-alert]');
  const maxX = () => Math.max(60, track.clientWidth - badge.offsetWidth - 64);
  const place = (anim) => { badge.style.transition = anim ? 'transform 520ms cubic-bezier(.2,.9,.25,1.2)' : 'none'; badge.style.transform = `translateX(${x}px) rotate(${drag ? -2 : 0}deg)`; };
  const showErr = (m) => { alertEl.textContent = m; alertEl.classList.remove('hidden'); };

  root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    tab = b.dataset.tab;
    root.querySelectorAll('[data-tab]').forEach((o) => { o.classList.toggle('on', o === b); o.setAttribute('aria-selected', String(o === b)); });
    form.querySelector('[data-enter]').textContent = tab === 'create' ? 'Créer mon compte' : 'Entrer';
    form.password.autocomplete = tab === 'create' ? 'new-password' : 'current-password';
    alertEl.classList.add('hidden');
  }));
  form.pseudo.addEventListener('input', () => { root.querySelector('[data-bname]').textContent = form.pseudo.value.trim() || 'Ton pseudo'; });
  form.addEventListener('submit', (e) => { e.preventDefault(); attempt(); });

  async function attempt() {
    if (busy || granted) return;
    alertEl.classList.add('hidden');
    const pseudo = form.pseudo.value.trim(), password = form.password.value;
    if (!pseudo || !password) { showErr('Tape ton pseudo et ton mot de passe d’abord.'); x = 0; place(true); form.pseudo.focus(); return; }
    busy = true; x = maxX(); place(true);
    status.innerHTML = `<span class="mono xsmall muted" style="letter-spacing:.12em">LECTURE DU BADGE…</span>`;
    try {
      if (tab === 'create') await api.signUp({ pseudo, password }); else await api.signIn({ pseudo, password });
      granted = true;
      try { localStorage.setItem('pomel-connu', '1'); } catch {}
      led.classList.add('ok');
      const t = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      status.innerHTML = `<div class="stack" style="--gap:4px"><span class="mono xsmall leaf" style="letter-spacing:.14em">ACCÈS AUTORISÉ · ${t}</span><span style="font-size:20px">Bonjour <b>${esc(pseudo)}</b>. Le RER C t’a laissé passer.</span></div>`;
      const r = badge.getBoundingClientRect(); zestBurst(r.right, r.top + r.height / 2, 34);
      setTimeout(async () => {
        await onDone();
        if (tab === 'create') (await import('../lib/welcome.js')).startWelcome();
      }, 1100);
    } catch (e) {
      busy = false; x = 0; place(true);
      led.classList.add('ko'); setTimeout(() => led.classList.remove('ko'), 900);
      status.innerHTML = `<span class="mono xsmall flesh" style="letter-spacing:.12em">ACCÈS REFUSÉ</span>`;
      showErr(e.userFacing ? e.message : 'Connexion impossible pour l’instant. Réessaie.');
    }
  }

  badge.addEventListener('pointerdown', (e) => { if (busy || granted) return; drag = { start: e.clientX - x, moved: false }; badge.setPointerCapture?.(e.pointerId); place(false); });
  badge.addEventListener('pointermove', (e) => { if (!drag) return; const nx = Math.min(maxX(), Math.max(0, e.clientX - drag.start)); if (Math.abs(nx - x) > 3) drag.moved = true; x = nx; place(false); });
  const up = () => { if (!drag) return; const moved = drag.moved; drag = null; if (!moved || x >= maxX() * 0.78) attempt(); else { x = 0; place(true); } };
  badge.addEventListener('pointerup', up);
  badge.addEventListener('pointercancel', up);
  badge.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); attempt(); } });
  setTimeout(() => form.pseudo.focus(), 50);
}

// head : étapes de l'arrivée ; later : texte du bouton qui passe ; onClose : la suite, liée ou pas
export function offerS3({ head = '', later = 'Plus tard', onClose } = {}) {
  const m = modal({
    title: 'Tu jouais déjà en <b>saison 3</b> ?',
    onClose,
    body: `${head}<ul class="s3-gifts"><li><b>${S3_LINK_REWARD.toLocaleString('fr-FR')}</b><span>Pomels</span></li><li><b>Vétéran</b><span>titre All Star</span></li><li><b>Avatar</b><span>le tien, retrouvé</span></li><li><b>Wrapped</b><span>ta saison 3</span></li></ul>
      <p class="muted small">Entre ton ancien pseudo et ton ancien mot de passe. Tes anciens Pomels ne sont pas transférés.</p>
      <form class="stack" data-action="submit:link">
        <label class="field"><span>Ancien pseudo (S3)</span><input class="input" name="pseudo" required maxlength="20"></label>
        <label class="field"><span>Ancien mot de passe</span><input class="input" name="password" type="password" required></label>
        ${MODE === 'demo' ? '<p class="hint">Démo : essaie le pseudo « ancien_pomel » et le mot de passe « demo ».</p>' : ''}
        <div class="row" style="justify-content:flex-end"><button type="button" class="btn btn-ghost" data-action="close">${later}</button><button class="btn btn-primary" type="submit">Relier mon compte</button></div>
      </form>`,
    actions: {
      link: async (form, e, close) => {
        try {
          await api.linkS3({ pseudo: form.pseudo.value, password: form.password.value });
          close(); toastGain(S3_LINK_REWARD, 'Retour d’un vétéran'); zestBurst();
          (await import('../lib/store.js')).refreshMe();
        } catch (err) {
          let a = form.querySelector('.alert'); if (!a) { a = document.createElement('div'); a.className = 'alert'; form.prepend(a); }
          a.textContent = err.userFacing ? err.message : 'Liaison impossible pour l’instant.';
        }
      },
    },
  });
  return m;
}

function segPath(cx, cy, r, n, gap) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 + gap, a1 = ((i + 1) / n) * Math.PI * 2 - gap;
    const p = (a, rr) => `${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`;
    d += `M${p((a0 + a1) / 2, 6)} L${p(a0, r)} A${r} ${r} 0 0 1 ${p(a1, r)} Z `;
  }
  return d;
}
export { segPath };
