// Cloche : notifications personnelles, alertes du navigateur, installation de l'appli.
import { api } from '../api/index.js';
import { icon } from './icons.js';
import { esc } from './dom.js';
import { timeAgo } from './fmt.js';
import { bus, toast } from './ui.js';
import { sfx } from './sfx.js';
import { pushState, pushOn, pushOff } from './push.js';

let lastTop = null;
let installEvt = null;
let pushed = false; // cet appareil reçoit déjà les notifications du serveur

const ICO = { prime: 'coin', quete: 'sword', mission: 'check', pfc: 'rock', pokepom: 'pokepom', chat: 'chat', defi: 'trophy', fil: 'sparkle', mention: 'chat', depasse: 'podium' };

export function bellHtml() {
  return `<div class="bell">
    <button class="chip bellchip" data-action="bell" aria-haspopup="true" aria-expanded="false" aria-label="Notifications">${icon('bell')}<span class="dot pulse hidden" data-belldot></span></button>
    <div class="bell-pop hidden" role="dialog" aria-label="Notifications"><div class="bell-head"><b>Notifications</b><button class="btn btn-quiet btn-sm" data-action="bellRead">Tout lu</button></div><div class="bell-list" data-belllist><p class="muted small">Chargement…</p></div><div class="bell-foot" data-bellfoot></div></div>
  </div>`;
}

function browserAlert(n) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted' || !document.hidden || pushed) return;
    const nt = new Notification('Pomel', { body: n.text, icon: './icons/icon-192.png', tag: 'pomel-' + n.id });
    nt.onclick = () => { window.focus(); if (n.link) location.hash = n.link; nt.close(); };
  } catch {}
}

export async function refreshInbox({ silent = false } = {}) {
  let r;
  try { r = await api.call('inbox_list'); } catch { return; }
  const items = r.items || [];
  document.querySelectorAll('[data-belldot]').forEach((d) => d.classList.toggle('hidden', !r.unread));
  const top = items[0]?.id ?? 0;
  if (lastTop !== null && top > lastTop) {
    const fresh = items.filter((n) => n.id > lastTop && !n.read).slice(0, 3);
    if (fresh.length && !silent) {
      sfx('notif');
      document.querySelectorAll('[data-action="bell"]').forEach((b) => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); });
    }
    fresh.forEach((n) => { if (!silent) toast(esc(n.text), { ico: ICO[n.kind] || 'bell' }); browserAlert(n); });
  }
  lastTop = top;
  const list = document.querySelector('[data-belllist]');
  if (list) {
    list.innerHTML = items.length
      ? items.map((n) => `<a class="bell-item ${n.read ? '' : 'new'}" href="${esc(n.link || '#/accueil')}"><span class="bell-ico">${icon(ICO[n.kind] || 'bell')}</span><span class="bell-txt">${esc(n.text)}<em>${timeAgo(n.at)}</em>${n.kind === 'depasse' ? '<b class="bell-go">Prends ta revanche</b>' : ''}</span></a>`).join('')
      : '<p class="muted small bell-empty">Rien de neuf. Les défis, échanges, quêtes et mentions arriveront ici.</p>';
  }
  const foot = document.querySelector('[data-bellfoot]');
  if (foot) {
    const st = await pushState().catch(() => 'off'); pushed = st === 'on';
    const canAsk = st === 'off' && 'Notification' in window && Notification.permission === 'default';
    const push = { ask: `<button class="btn btn-primary btn-sm" data-action="pushOn">${icon('bell')}Me prévenir même site fermé</button>`, on: '<span class="muted xsmall">Notifications actives sur cet appareil, de 8 h à 22 h.</span><button class="btn btn-quiet btn-sm" data-action="pushOff">Couper</button>', ios: '<span class="muted xsmall">Pour être prévenu sur iPhone : <b>Partager → Sur l’écran d’accueil</b>, puis ouvre Pomel depuis l’icône.</span>', denied: '<span class="muted xsmall">Notifications bloquées : autorise-les dans les réglages de ton navigateur.</span>' }[st] || '';
    foot.innerHTML = `${push}${canAsk ? `<button class="btn btn-ghost btn-sm" data-action="bellAsk">${icon('bell')}Alertes du navigateur</button>` : ''}${installEvt ? `<button class="btn btn-ghost btn-sm" data-action="install">${icon('download')}Installer l’appli</button>` : ''}`;
  }
}

export function bellActions(root) {
  return {
    bell: (el) => {
      const pop = root.querySelector('.bell-pop');
      const open = pop.classList.toggle('hidden');
      el.setAttribute('aria-expanded', String(!open));
      if (!open) refreshInbox({ silent: true });
    },
    bellRead: async () => { try { await api.call('inbox_read'); } catch {} refreshInbox({ silent: true }); bus.emit('acted'); },
    bellAsk: async () => { try { const p = await Notification.requestPermission(); if (p === 'granted') toast('Alertes activées : on te prévient même quand l’onglet est en arrière-plan.', { ico: 'bell' }); } catch {} refreshInbox({ silent: true }); },
    pushOn: async () => { try { if (await pushOn()) toast('C’est activé : défis, échanges et dépassements arrivent sur cet appareil.', { ico: 'bell' }); } catch { toast('Impossible d’activer les notifications ici.', { kind: 'err', ico: 'info' }); } refreshInbox({ silent: true }); },
    pushOff: async () => { await pushOff().catch(() => {}); refreshInbox({ silent: true }); },
    install: async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch {} installEvt = null; refreshInbox({ silent: true }); },
  };
}

// Appli installable : service worker (hors démo dans une page intégrée) et invite d'installation
export const installReady = () => !!installEvt;
export async function promptInstall() { if (!installEvt) return false; const e = installEvt; e.prompt(); const r = await e.userChoice.catch(() => null); installEvt = null; return r?.outcome === 'accepted'; }
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; bus.emit('installable'); });
export function setupPwa() {
  const embedded = window.top !== window.self;
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !embedded) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
