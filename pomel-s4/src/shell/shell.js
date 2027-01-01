import { ROUTES, UNIVERS, GROUPS, groupOf, parseHash } from '../routes.js';
import { icon, logo } from '../lib/icons.js';
import { esc, delegate } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { bus, toastGain, zestBurst, confirmBox } from '../lib/ui.js';
import { store, act, refreshMe } from '../lib/store.js';
import { avatarHtml } from '../lib/people.js';
import { api, MODE } from '../api/index.js';
import { features, loadFeatures, lockedFeatureForRoute, isOpen, isAdmin, isPrelaunch, routeAllowed, seesAll, previewAsPlayer, setPreviewAsPlayer } from '../lib/features.js';
import { FEATURE_BY_ROUTE } from '../data/roadmap.js';
import { bellHtml, bellActions, refreshInbox, setupPwa } from '../lib/inbox.js';
import { prefs, setPref, THEME_LABEL } from '../lib/prefs.js';
import { sfx } from '../lib/sfx.js';
import { countVisit } from '../lib/install.js';
import { maybeTrailer } from '../lib/trailer.js';
import '../lib/help.js';

let current = { name: null, cleanup: null };
let notifs = {};

export function renderShell(root) {
  root.innerHTML = `
  <a class="skip-link" href="#view" data-skip>Aller au contenu</a>
  ${MODE === 'demo' ? `<div class="demo-strip"><span class="dot zest pulse"></span><span>Mode démo<span class="demo-long"> : joueurs et données fictifs, stockés dans ton navigateur</span></span><button class="btn btn-quiet btn-sm" data-action="resetDemo">Réinitialiser</button></div>` : ''}
  <header class="topbar">
    <a class="topbar-logo" href="#/accueil" aria-label="Pomel — accueil">${logo(24)}</a>
    <nav class="univers" aria-label="Univers">
      ${UNIVERS.map((u) => `<a class="univers-tab${u.optional ? ' hidden' : ''}" data-u="${u.id}" href="#/${u.home}">${u.label}<span class="nbadge" data-nb="${u.id}"></span></a>`).join('')}
    </nav>
    <div class="topbar-right">
      <a class="chip wallet" href="#/banque" title="Banque">${icon('coin')}<b class="tnum" data-balance>—</b><span class="label">Pomels</span></a>
      <a class="chip bpchip" href="#/battle-pass" title="Battle Pass">${icon('star')}<b class="tnum" data-bp>0</b><span class="faint">/100</span><span class="dot pulse hidden" data-bpdot></span></a>
      <button class="chip streakchip" data-action="streak" title="Série quotidienne">${icon('flame')}<b data-streak>0</b><span class="faint">j</span><span class="dot pulse hidden" data-streakdot></span></button>
      ${bellHtml()}
      <div class="usermenu">
        <button class="userbtn" data-action="userMenu" aria-haspopup="true" aria-expanded="false" aria-label="Menu du compte"><span data-avatar></span></button>
        <div class="usermenu-pop hidden" role="menu">
          <div class="usermenu-head"><b data-pseudo></b><span class="label" data-usertitle></span></div>
          <a role="menuitem" href="#/profil">${icon('user')}Mon profil</a>
          <a role="menuitem" href="#/banque" data-live>${icon('jar')}Banque</a>
          <a role="menuitem" href="#/wrapped" data-live>${icon('wrapped')}Wrapped</a>
          <a role="menuitem" href="#/saison" data-seesall class="hidden">${icon('map')}La saison</a>
          <a role="menuitem" href="#/regles">${icon('info')}Règles du jeu</a>
          <a role="menuitem" href="#/admin" data-adminlink class="hidden">${icon('gear')}Admin</a>
          <div class="usermenu-sep" role="separator"></div>
          <button role="menuitem" data-action="prefTheme">${icon('sun')}<span>Thème : <b data-pref="theme"></b></span></button>
          <button role="menuitem" data-action="prefSound">${icon('bell')}<span>Sons : <b data-pref="sound"></b></span></button>
          <button role="menuitem" data-action="prefMotion">${icon('sparkle')}<span>Animations : <b data-pref="motion"></b></span></button>
          <div class="usermenu-sep" role="separator"></div>
          <button role="menuitem" data-action="logout">${icon('logout')}Se déconnecter</button>
        </div>
      </div>
    </div>
  </header>
  <nav class="subnav" aria-label="Pages"><button class="subnav-arrow prev" data-scroll="-1" aria-label="Pages précédentes" tabindex="-1">${icon('chevron')}</button><div class="subnav-inner" data-subnav></div><button class="subnav-arrow next" data-scroll="1" aria-label="Pages suivantes" tabindex="-1">${icon('chevron')}</button></nav>
  <main id="view" tabindex="-1"></main>
  <button class="preview-pill hidden" data-action="previewOff">${icon('user')}Aperçu joueur · <b>revenir en admin</b></button>
  <nav class="bottomnav" aria-label="Univers">
    ${UNIVERS.map((u) => `<a class="bn-tab${u.optional ? ' hidden' : ''}" data-u="${u.id}" href="#/${u.home}">${icon(u.icon)}<span>${u.label}</span><span class="nbadge" data-nb="${u.id}"></span></a>`).join('')}
  </nav>`;

  const prefLabels = () => {
    const P = prefs();
    root.querySelectorAll('[data-pref="theme"]').forEach((e) => { e.textContent = THEME_LABEL[P.theme]; });
    root.querySelectorAll('[data-pref="sound"]').forEach((e) => { e.textContent = P.sound ? 'activés' : 'coupés'; });
    root.querySelectorAll('[data-pref="motion"]').forEach((e) => { e.textContent = { auto: 'selon l’appareil', full: 'complètes', reduce: 'réduites' }[P.motion]; });
  };
  delegate(root, {
    ...bellActions(root),
    previewOff: async () => { setPreviewAsPlayer(false); await loadFeatures({ celebrate: false }); },
    prefTheme: () => { const order = ['dark', 'light', 'auto']; setPref('theme', order[(order.indexOf(prefs().theme) + 1) % 3]); prefLabels(); },
    prefSound: () => { setPref('sound', !prefs().sound); prefLabels(); sfx('notif'); },
    prefMotion: () => { const order = ['auto', 'full', 'reduce']; setPref('motion', order[(order.indexOf(prefs().motion) + 1) % 3]); prefLabels(); },
    userMenu: (el) => { const pop = root.querySelector('.usermenu-pop'); const open = pop.classList.toggle('hidden'); el.setAttribute('aria-expanded', String(!open)); },
    logout: async () => { await api.signOut(); location.hash = '#/accueil'; location.reload(); },
    streak: async (el) => {
      if (!store.me || store.me.streak.claimed_today) { location.hash = '#/banque'; return; }
      const r = await act('streak_claim').catch(() => null);
      if (r) { toastGain(r.reward, `Série jour ${r.day}/5`); const b = el.getBoundingClientRect(); zestBurst(b.left + b.width / 2, b.top + b.height / 2); }
    },
    resetDemo: async () => {
      if (!(await confirmBox('Remettre la démo à zéro ? Ton compte de démo sera supprimé.', { ok: 'Réinitialiser', danger: true }))) return;
      const m = await import('../api/demo-server.js'); m.resetDemo(); await api.signOut(); location.reload();
    },
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.usermenu')) root.querySelector('.usermenu-pop')?.classList.add('hidden'); });

  bus.on('me', updateChrome);
  bus.on('notifs', (n) => { notifs = { ...(n || {}), chat: current.name === 'chat' ? 0 : (n?.chat || 0) }; updateBadges(); });
  // Chat : pastille dès qu'un collègue écrit, sauf si on est déjà sur le chat
  bus.on('rt:chat', (m) => {
    if (!m || m.user_id === store.me?.id || current.name === 'chat') return;
    notifs.chat = Math.min(99, (notifs.chat || 0) + 1);
    updateBadges();
    sfx('notif');
    try {
      if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
        const nt = new Notification('Pomel · chat', { body: m.text ? String(m.text).replace(/:sticker:[a-z_]+:/g, '(sticker)').replace(/^:score:.*/, 'Un score à battre').slice(0, 120) : 'Nouveau message', icon: './icons/icon-192.png', tag: 'pomel-chat' });
        nt.onclick = () => { window.focus(); location.hash = '#/chat'; nt.close(); };
      }
    } catch {}
  });
  bus.on('chat:seen', () => { notifs.chat = 0; updateBadges(); });
  let nt; bus.on('acted', () => { clearTimeout(nt); nt = setTimeout(pollNotifs, 400); });
  window.addEventListener('hashchange', () => { route(); if (parseHash().name === 'accueil') maybeTrailer(); });
  const sub = root.querySelector('[data-subnav]');
  sub.addEventListener('scroll', subnavEdges, { passive: true });
  sub.addEventListener('wheel', (e) => { if (sub.scrollWidth > sub.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { sub.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  root.querySelectorAll('[data-scroll]').forEach((b) => b.addEventListener('click', () => sub.scrollBy({ left: +b.dataset.scroll * sub.clientWidth * 0.6, behavior: 'smooth' })));
  window.addEventListener('resize', subnavEdges);
  updateChrome(store.me);
  route();
  pollNotifs();
  setInterval(pollNotifs, 45000);
  setupPwa(); countVisit(); maybeTrailer();
  prefLabels();
  // petit clic sonore sur les boutons d'action (si les sons sont activés)
  root.addEventListener('pointerdown', (e) => { if (e.target.closest('.btn-primary, .pill')) sfx('click'); });
  root.querySelector('[data-skip]')?.addEventListener('click', (e) => { e.preventDefault(); root.querySelector('#view')?.focus(); });
  // fermer les menus en cliquant ailleurs
  document.addEventListener('click', (e) => { if (!e.target.closest('.bell')) root.querySelector('.bell-pop')?.classList.add('hidden'); });
  // Nouvelles ouvertures : on revérifie régulièrement, et on rafraîchit la navigation
  let wasPre = isPrelaunch();
  const syncRoles = () => {
    root.querySelector('[data-adminlink]')?.classList.toggle('hidden', !isAdmin());
    root.querySelector('[data-seesall]')?.classList.toggle('hidden', !seesAll());
    root.querySelector('.preview-pill')?.classList.toggle('hidden', !(isAdmin() && previewAsPlayer()));
    const pre = isPrelaunch();
    document.documentElement.classList.toggle('prelaunch', pre);
    // Avant l'ouverture, l'onglet Jouer mène directement à la roulette
    root.querySelectorAll('[data-u="jouer"]').forEach((a) => a.setAttribute('href', pre ? '#/roulette' : '#/jouer'));
  };
  bus.on('features', () => {
    updateChrome(store.me); syncRoles();
    const pre = isPrelaunch();
    if (pre !== wasPre || (current.lockedRoute && !lockedFeatureForRoute(current.lockedRoute))) { wasPre = pre; route(); }
    renderSubnav(parseHash().name); univers(); updateBadges();
  });
  syncRoles();
  setInterval(() => loadFeatures(), 60000);
}

let inboxSeen = -1;
async function pollNotifs() {
  try {
    const n = await api.call('notifs');
    bus.emit('notifs', n);
    if (n.inbox !== inboxSeen) { inboxSeen = n.inbox; refreshInbox(); }
  } catch {}
}
// Un badge ne compte que si la fonctionnalité est ouverte
const NB_FEATURE = { quetes: 'quetes', missions: 'quetes', pfc: 'pfc', bp: 'battlepass', carriere: 'carriere', marche: 'marche_noir' };
function updateBadges() {
  notifs = Object.fromEntries(Object.entries(notifs).map(([k, v]) => [k, NB_FEATURE[k] && !isOpen(NB_FEATURE[k]) ? 0 : v]));
  const per = { social: (notifs.proverbe || 0) + (notifs.chat || 0), jouer: (notifs.quetes || 0) + (notifs.missions || 0) + (notifs.bp || 0) + (notifs.roulette || 0) + (notifs.carriere || 0), groupes: (notifs.pfc || 0) + (notifs.marche || 0) };
  document.querySelectorAll('[data-nb]').forEach((el) => { const n = per[el.dataset.nb] || 0; el.textContent = n ? String(n) : ''; el.classList.toggle('on', n > 0); });
  document.querySelectorAll('[data-sub-nb]').forEach((el) => { const n = el.dataset.subNb.split(',').reduce((t, k) => t + (notifs[k] || 0), 0); el.textContent = n ? String(n) : ''; el.classList.toggle('on', n > 0); });
  // Messages et notifications non lus : sur l'onglet du navigateur et sur l'icône de l'appli installée
  const unread = (notifs.chat || 0) + (notifs.inbox || 0);
  document.title = (unread ? `(${unread}) ` : '') + document.title.replace(/^\(\d+\) /, '');
  try { if (unread) navigator.setAppBadge?.(unread)?.catch?.(() => {}); else navigator.clearAppBadge?.()?.catch?.(() => {}); } catch {}
}

function updateChrome(me) {
  if (!me) return;
  const q = (s) => document.querySelectorAll(s);
  q('[data-balance]').forEach((el) => {
    const from = Number(el.dataset.v || me.balance), to = me.balance;
    el.dataset.v = to;
    if (from === to) { el.textContent = nf(to); return; }
    const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / 700); el.textContent = nf(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
    el.closest('.wallet')?.classList.add('bump'); setTimeout(() => el.closest('.wallet')?.classList.remove('bump'), 500);
  });
  q('[data-bp]').forEach((el) => (el.textContent = me.bp?.palier ?? 0));
  q('.bpchip').forEach((el) => el.classList.toggle('hidden', !isOpen('battlepass')));
  q('[data-bpdot]').forEach((el) => el.classList.toggle('hidden', !(me.bp?.today && !me.bp.today.done && me.bp.palier < 100)));
  q('[data-streak]').forEach((el) => (el.textContent = me.streak?.days ?? 0));
  q('[data-streakdot]').forEach((el) => el.classList.toggle('hidden', !!me.streak?.claimed_today));
  q('[data-avatar]').forEach((el) => (el.innerHTML = avatarHtml(me)));
  q('[data-pseudo]').forEach((el) => (el.textContent = me.pseudo));
  q('[data-usertitle]').forEach((el) => (el.textContent = me.title || 'Sans titre'));
}

function renderSubnav(name) {
  const r = ROUTES[name];
  const el = document.querySelector('[data-subnav]');
  const nav = document.querySelector('.subnav');
  if (!r || r.u === 'accueil') { nav.classList.add('hidden'); el.innerHTML = ''; return; }
  nav.classList.remove('hidden');
  const pages = Object.entries(ROUTES).filter(([k, x]) => x.u === r.u && !x.hidden && pageShown(k, name));
  // badges : une page cachée (proverbe, quêtes) remonte sur l'onglet qui la porte, et les pages d'un groupe sur le groupe
  const nbKey = { chat: 'chat,proverbe', missions: 'quetes,missions', pfc: 'pfc', 'battle-pass': 'bp', roulette: 'roulette', carriere: 'carriere', 'marche-noir': 'marche' };
  const here = (k) => k === name || r.parent === k;
  const cur = groupOf(name);
  // une entrée par page hors groupe, puis une seule entrée par groupe, dans l'ordre des groupes
  const items = pages.filter(([k]) => !groupOf(k)).map(([k, x]) => ({ k, x }));
  for (const g of Object.keys(GROUPS)) {
    if (!pages.some(([k]) => groupOf(k) === g)) continue;
    const members = GROUPS[g].members.filter((m) => pageShown(m, name));
    if (members.length) items.push({ g, members });
  }
  el.innerHTML = items.map((it) => {
    if (it.g) {
      const solo = it.members.length === 1 && ROUTES[it.members[0]], G = solo || GROUPS[it.g], on = cur === it.g, href = groupTarget(it.g, it.members);
      const nb = it.members.map((m) => nbKey[m]).filter(Boolean).join(',');
      return `<a class="subnav-link ${on ? 'on' : ''}" href="#/${href}" ${on ? 'aria-current="page"' : ''}>${icon(G.icon)}<span>${esc(G.label)}</span>${nb ? `<span class="nbadge" data-sub-nb="${nb}"></span>` : ''}</a>`;
    }
    const { k, x } = it, lock = lockedFeatureForRoute(k);
    return `<a class="subnav-link ${here(k) ? 'on' : ''} ${lock ? 'locked' : ''}" href="#/${k}" ${here(k) ? 'aria-current="page"' : ''}>${icon(lock ? 'lock' : x.icon)}<span>${lock ? 'Bientôt' : esc(x.label)}</span>${nbKey[k] && !lock ? `<span class="nbadge" data-sub-nb="${nbKey[k]}"></span>` : ''}</a>`;
  }).join('');
  nav.classList.toggle('hidden', items.length < 2); // une seule page : la barre ne sert à rien, elle revient à la sortie d'une deuxième
  nav.classList.toggle('few', items.length <= 5); // 5 onglets ou moins : sur téléphone, ils tiennent tous à l'écran
  const on = el.querySelector('.on');
  if (on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  subnavEdges();
  updateBadges();
}
// Page visible dans les menus : autorisée et sortie (les admins voient aussi la page « Bientôt » où ils sont)
// Si l'état des ouvertures n'a pas pu être chargé, une page liée à une nouveauté reste cachée des menus
const pageShown = (k, name) => routeAllowed(k) && ((seesAll() && k === name) || (!lockedFeatureForRoute(k) && (features.loaded || !FEATURE_BY_ROUTE[k])));
// L'onglet d'un groupe mène à la dernière page visitée de ce groupe (retenue sur l'appareil)
const lastInGroup = () => { try { return JSON.parse(localStorage.getItem('pomel-nav-last') || '{}'); } catch { return {}; } };
function groupTarget(g, members) { const l = lastInGroup()[g]; return members.includes(l) ? l : members[0]; }
function rememberGroup(name) {
  const g = groupOf(name); if (!g) return;
  const k = ROUTES[name].parent || name;
  try { localStorage.setItem('pomel-nav-last', JSON.stringify({ ...lastInGroup(), [g]: k })); } catch {}
}
// Rangée de pastilles en haut de page pour passer d'une page du groupe à l'autre
function groupNav(name) {
  const g = groupOf(name); if (!g) return '';
  const k0 = ROUTES[name].parent || name;
  const members = GROUPS[g].members.filter((m) => pageShown(m, name));
  if (members.length < 2) return '';
  const link = (m, cls) => `<a class="${cls} ${m === k0 ? 'on' : ''}" href="#/${m}" ${m === k0 ? 'aria-current="page"' : ''}>${icon(ROUTES[m].icon)}${esc(ROUTES[m].label)}</a>`;
  // Téléphone : le nom de la page devient un menu (« Tetris ▾ ») à la place des pastilles
  return `<details class="gn-menu"><summary>${esc(ROUTES[k0].label)}${icon('down')}</summary><div class="gn-pop">${members.map((m) => link(m, 'gn-link')).join('')}</div></details><nav class="groupnav" aria-label="${esc(GROUPS[g].label)}"><span class="groupnav-label">${icon(GROUPS[g].icon)}${esc(GROUPS[g].label)}</span>${members.map((m) => `<a class="pill ${m === k0 ? 'on' : ''}" href="#/${m}" ${m === k0 ? 'aria-current="page"' : ''}>${icon(ROUTES[m].icon)}${esc(ROUTES[m].label)}</a>`).join('')}</nav>`;
}
// Univers facultatifs (Groupes) : visibles dès qu'une de leurs pages est sortie, y compris pour les admins (sauf quand
// ils sont sur une de ces pages, ouverte par son adresse) ; ils mènent à la première sortie
function univers() {
  const { name } = parseHash();
  for (const u of UNIVERS.filter((x) => x.optional)) {
    const open = Object.entries(ROUTES).filter(([k, x]) => x.u === u.id && !x.hidden && pageShown(k, name)).map(([k]) => k);
    document.querySelectorAll(`[data-u="${u.id}"]`).forEach((a) => { a.classList.toggle('hidden', !open.length); if (open.length) a.setAttribute('href', '#/' + (open.includes(u.home) ? u.home : open[0])); });
  }
  document.querySelector('.bottomnav')?.style.setProperty('--n', String(document.querySelectorAll('.bottomnav .bn-tab:not(.hidden)').length));
}
function subnavEdges() {
  const el = document.querySelector('[data-subnav]'), nav = document.querySelector('.subnav');
  if (!el || !nav) return;
  const over = el.scrollWidth > el.clientWidth + 2;
  nav.classList.toggle('can-prev', over && el.scrollLeft > 4);
  nav.classList.toggle('can-next', over && el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
}

let routeSeq = 0;
async function route() {
  const { name, arg } = parseHash();
  const r = ROUTES[name];
  const seq = ++routeSeq;
  document.querySelectorAll('[data-u]').forEach((el) => el.classList.toggle('on', el.dataset.u === r.u));
  rememberGroup(name);
  if (r.u === 'jouer' && !['jouer', 'roulette', 'battle-pass', 'missions', 'quetes'].includes(name)) { try { localStorage.setItem('pomel-dernier-jeu', r.parent || name); } catch {} }
  renderSubnav(name);
  univers();
  document.querySelector('.usermenu-pop')?.classList.add('hidden');
  if (current.cleanup) { try { current.cleanup(); } catch (e) { console.error(e); } current.cleanup = null; }
  const view = document.getElementById('view');
  document.documentElement.dataset.u = r.u;
  // On garde l'ancienne page tant que la nouvelle charge ; le spinner n'apparaît que si ça traîne
  const slow = setTimeout(() => { if (seq === routeSeq) view.innerHTML = `<div class="page"><div class="row muted" style="gap:14px"><div class="spinner"></div><span class="mono xsmall">CHARGEMENT</span></div></div>`; }, 260);
  const lock = lockedFeatureForRoute(name);
  // Avant le lancement, ou nouveauté pas encore ouverte : retour à l'accueil, sans rien dévoiler
  // (les admins gardent la page « Bientôt » pour savoir où on en est)
  if (!routeAllowed(name, arg) || (lock && !seesAll()) || (name === 'saison' && !seesAll())) {
    clearTimeout(slow);
    if (name !== 'accueil') { location.replace('#/accueil'); return; }
  }
  try {
    // Fonctionnalité pas encore ouverte : page « Bientôt » à la place
    const mod = lock ? (await import('../pages/bientot.js')).default : (await r.load()).default;
    if (seq !== routeSeq) return;
    clearTimeout(slow);
    document.title = lock ? 'Bientôt — Pomel' : `${r.label} — Pomel`;
    updateBadges();
    view.innerHTML = '';
    window.scrollTo({ top: 0 });
    const gn = lock ? '' : groupNav(name);
    if (gn) view.insertAdjacentHTML('beforeend', `<div class="groupnav-wrap">${gn}</div>`);
    const host = document.createElement('div');
    view.appendChild(host);
    view.classList.remove('entering'); void view.offsetWidth; view.classList.add('entering');
    clearTimeout(view._ent); view._ent = setTimeout(() => view.classList.remove('entering'), 900);
    current = { name, lockedRoute: lock ? name : null, cleanup: (await mod.mount(host, { arg, feature: lock, route: name, ...(r.params || {}) })) || null };
    view.focus({ preventScroll: true });
  } catch (e) {
    clearTimeout(slow);
    console.error(e);
    if (seq === routeSeq) view.innerHTML = `<div class="page"><div class="empty">${icon('info')}<span>Cette page n’a pas pu se charger.</span><a class="btn btn-ghost btn-sm" href="#/accueil">Retour à l’accueil</a></div></div>`;
  }
  refreshMe();
}
