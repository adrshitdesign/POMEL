// ═══════════════════════════════════════════════════════════
// POKEPOM — le jeu de la S3 tourne tel quel (public/legacy/pommon.js),
// branché sur la nouvelle couche serveur via une petite couche de
// compatibilité. Les sauvegardes passent par le serveur (fini le
// localStorage) et les gains sont plafonnés côté serveur.
// ═══════════════════════════════════════════════════════════
import { api } from '../api/index.js';
import { store, refreshMe } from '../lib/store.js';
import { esc } from '../lib/dom.js';
import { cleanForeign } from '../lib/foreign.js';
import { toast, confirmBox } from '../lib/ui.js';
import { dayKey } from '../lib/fmt.js';
import { icon } from '../lib/icons.js';
import { startPokepomSkin } from '../lib/pokepom-skin.js';
import { startPokepomFit } from '../lib/pokepom-fit.js';
import '../styles/pokepom.css';
import { isOpen } from '../lib/features.js';

let loaded = null;

function installCompat() {
  const me = store.me;
  const st = (window.state = window.state || {});
  Object.assign(st, { code: me.id, name: me.pseudo, balance: me.balance, history: [] });
  window._currentPage = 'pokepom';
  window._mobileSidenavOpen = false;
  window.getTodayKey = () => dayKey();
  window.escapeHTML = (s) => esc(s);
  window.migrateAccount = (a) => a;
  window.saveAccount = async () => {};
  window.refreshUI = () => refreshMe();
  window.closeMobileSidenav = () => {};
  window.renderHomePvp = () => {};
  window.distributeReliably = async () => {}; // les primes hebdo PvP seront versées par le serveur
  window.showToast = (msg) => toast(esc(String(msg)), { ico: 'pokepom' });
  // Ce qui vient des autres joueurs (PvP, ligue, combats, échanges) est nettoyé avant
  // d'arriver au jeu ; seule ta propre sauvegarde est lue telle quelle.
  const mine = 'pommon/' + me.id;
  const own = (path) => { const p = String(path || '').replace(/\/+$/, ''); return p === mine || p.startsWith(mine + '/'); };
  window.pmS4Api = async (fn, args) => cleanForeign(await api.call(fn, args || {}));
  window.dbGet = async (path) => { const v = await api.call('kv_tree', { path }); return own(path) ? v : cleanForeign(v); };
  window.dbSet = (path, value) => api.call('kv_set', { key: path, value: JSON.parse(JSON.stringify(value ?? null)) });
  window.dbSetStrict = window.dbSet;
  window.dbDelete = (path) => api.call('kv_set', { key: path, value: null });
  window.addBalanceTransaction = async (code, amount, entry = {}) => {
    if (code !== store.me.id) return null; // on ne crédite personne d'autre depuis le navigateur
    const label = String(entry.desc || 'PokePom').replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, '').trim();
    try {
      const r = amount < 0 ? await api.call('pokepom_spend', { amount: -amount, label }) : await api.call('pokepom_reward', { amount, label });
      st.balance = r.balance;
      if (amount > 0 && !(r.reward >= amount) && window.PM_CAP_DAY !== dayKey()) { window.PM_CAP_DAY = dayKey(); toast('Tu as atteint le maximum de Pomels à gagner dans PokePom aujourd’hui. L’aventure continue, les gains reprennent demain.', { ico: 'coin' }); }
      refreshMe();
      return { ...st, balance: r.balance };
    } catch (e) { toast(esc(e.message || 'Opération refusée.'), { kind: 'err', ico: 'info' }); return null; }
  };
  // Mini « db.ref » façon Firebase : set / update / once / on (sondage) / off
  window.db = {
    ref(path) {
      let timer = null;
      return {
        set: (v) => window.dbSet(path, v),
        update: (v) => api.call('kv_set', { key: path, value: JSON.parse(JSON.stringify(v)), merge: true }),
        once: async () => { const v = await window.dbGet(path); return { val: () => v, exists: () => v != null }; },
        on(evt, cb) {
          let last;
          const poll = async () => { try { const v = await window.dbGet(path); const s = JSON.stringify(v); if (s !== last) { last = s; cb({ val: () => v, exists: () => v != null }); } } catch {} };
          poll(); timer = setInterval(poll, 2500);
          return cb;
        },
        off() { clearInterval(timer); },
        transaction: async (fn) => { const cur = await window.dbGet(path); const next = fn(cur); if (next !== undefined) await window.dbSet(path, next); return { committed: true, snapshot: { val: () => next } }; },
      };
    },
  };
}

const script = (file) => new Promise((resolve, reject) => {
  const s = document.createElement('script');
  s.src = new URL('legacy/' + file + '?v=' + __LEGACY_V__, document.baseURI).href; // ?v= : nouvelle version = nouveau téléchargement
  s.onload = () => resolve();
  s.onerror = reject;
  document.body.appendChild(s);
});
// Le jeu de la S3, puis l'extension S4 (Région 3, histoire, légendaires)
function loadScript() {
  if (loaded) return loaded;
  loaded = script('pommon.js').then(() => script('pommon-hd.js')).then(() => script('pommon-maps.js')).then(() => script('pommon-s4.js')).then(() => script('pommon-int.js')).then(() => script('pommon-team.js')).then(() => script('pommon-mon.js')).then(() => script('pommon-fx.js')).then(() => script('pommon-duel.js')).then(() => script('pommon-joueurs.js'));
  return loaded;
}

export default {
  async mount(el, { arg = null } = {}) {
    el.innerHTML = `<div class="page" style="gap:20px">
      <div class="row-between pm-head"><div class="stack" style="--gap:10px"><span class="eyebrow">PokePom · Aventure</span><h1 class="h2">Attrape-les, <b>entraîne-les.</b></h1></div>
      <div class="row" style="gap:10px"><span class="tag">${icon('lock')}Sauvegarde sur ton compte</span><button type="button" class="btn btn-ghost btn-sm pm-fsbtn" data-pmfs>${icon('expand')}<span>Plein écran</span></button></div></div>
      <div id="main-content" class="pokepom-host legacy-vars"></div>
    </div>`;
    installCompat();
    window.PM_SCROLL = 0;
    window.PM_NET = { id: store.me.id, name: store.me.pseudo, join: (map, onMsg, onReady) => api.room('pokepom-' + map, onMsg, onReady) };
    window.PM_FEATURES = { r3: isOpen('pokepom_r3'), legendaires: isOpen('legendaires') };
    if (import.meta.env.VITE_TEST_ALL === '1' && !import.meta.env.VITE_SUPABASE_URL) window.PM_TEST_ALL = true; // version de test : régions et passages ouverts
    const stopSkin = startPokepomSkin(), stopFit = startPokepomFit();
    // Téléphone à l'horizontale : mode jeu (barres du site masquées, carte à la hauteur de l'écran, croix sur le côté)
    const html = document.documentElement;
    try { html.classList.toggle('pm-lefty', localStorage.getItem('pomel-gaucher') === '1'); } catch {}
    const LAND = matchMedia('(hover: none) and (orientation: landscape) and (max-height: 520px)');
    const onLand = () => {
      html.classList.toggle('pm-land', LAND.matches);
      window.pmS4Fit?.();
      const wrap = document.querySelector('.pm-mapwrap');
      if (wrap) setTimeout(() => wrap.scrollIntoView({ block: LAND.matches ? 'center' : 'start' }), 80);
    };
    // Plein écran : le jeu couvre toute la page (marche aussi sur iPhone), et on demande le vrai plein écran quand il existe.
    // Sur <html> et pas sur le jeu : ses fenêtres et ses dialogues sont posés dans <body>.
    const fsBtn = el.querySelector('[data-pmfs]'), fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    const refit = () => { if (html.classList.contains('pm-fs')) window.pmS4Fit?.(); };
    const setFs = (on) => {
      if (on === html.classList.contains('pm-fs')) return;
      html.classList.toggle('pm-fs', on);
      fsBtn.innerHTML = `${icon(on ? 'shrink' : 'expand')}<span>${on ? 'Quitter' : 'Plein écran'}</span>`;
      fsBtn.setAttribute('aria-label', on ? 'Quitter le plein écran' : 'Plein écran');
      if (on) {
        const ask = html.requestFullscreen || html.webkitRequestFullscreen;
        if (!ask && !matchMedia('(display-mode: standalone)').matches && !sessionStorage.getItem('pomel-fs-tip')) { try { sessionStorage.setItem('pomel-fs-tip', '1'); } catch {} toast('Pour un vrai plein écran sur iPhone : <b>Partager → Sur l’écran d’accueil</b>, puis ouvre Pomel depuis l’icône.', { ico: 'info' }); }
        try { ask?.call(html, { navigationUI: 'hide' })?.catch?.(() => {}); } catch {}
      } else if (fsEl()) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch {} }
      window.pmS4Fit?.();
      setTimeout(() => window.pmS4Fit?.(), 350);
    };
    const onFsChange = () => { if (!fsEl()) setFs(false); };
    fsBtn.addEventListener('click', () => { setFs(!html.classList.contains('pm-fs')); fsBtn.blur(); });
    window.addEventListener('resize', refit);
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    LAND.addEventListener('change', onLand);
    html.classList.toggle('pm-land', LAND.matches);
    const off = (await import('../lib/ui.js')).bus.on('me', (m) => { if (window.state) window.state.balance = m.balance; });
    try {
      const first = !window.pmGoTo;
      await loadScript();
      if (first) await new Promise((r) => setTimeout(r, 600)); // le script s'initialise tout seul
      if (!document.getElementById('page-pokepom')) { window.pmInjectStyles?.(); window.pmInjectUI?.(); }
      const page = document.getElementById('page-pokepom');
      if (page) { page.classList.add('active'); page.style.maxWidth = 'none'; page.style.padding = '0'; }
      await window.pmGoTo('home');
      if (arg === 'raid') setTimeout(() => window.pmS4Raid?.(), 400); // lien « Raid de la semaine » de l'accueil
      if (LAND.matches) onLand();
      // Téléphone : on propose le plein écran d'entrée, sur la carte
      const wrap = document.querySelector('.pm-mapwrap');
      if (wrap && matchMedia('(hover: none)').matches && !html.classList.contains('pm-fs')) {
        wrap.insertAdjacentHTML('beforeend', `<div class="pm-start"><button type="button" class="btn btn-primary btn-lg" data-v="1">${icon('expand')}Jouer en plein écran</button><button type="button" class="btn btn-ghost btn-sm" data-v="0">Rester dans la page</button></div>`);
        wrap.lastElementChild.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; e.currentTarget.remove(); if (b.dataset.v === '1') setFs(true); });
      }
    } catch (e) {
      console.error(e);
      el.querySelector('#main-content').innerHTML = `<div class="empty">${icon('info')}<span>PokePom n’a pas pu se charger.</span></div>`;
    }
    return () => {
      off(); stopSkin(); setFs(false); stopFit();
      try { window.pmS4NetLeave?.(); } catch {}
      window.removeEventListener('resize', refit);
      document.removeEventListener('fullscreenchange', onFsChange); document.removeEventListener('webkitfullscreenchange', onFsChange);
      LAND.removeEventListener('change', onLand); html.classList.remove('pm-land', 'pm-lefty');
      try { window.pmStopMap?.(); window.pmSaveNow?.(); } catch {}
      document.getElementById('page-pokepom')?.remove();
      document.getElementById('pm-info-float')?.remove();
    };
  },
};
