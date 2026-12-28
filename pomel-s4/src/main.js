import './styles/base.css';
import './styles/components.css';
import './styles/shell.css';
import './styles/pages.css';
import './styles/cosmetics.css';
import './styles/confort.css';
import { setupAutoUpdate } from './lib/autoupdate.js';
setupAutoUpdate(); // l'appli installée se met à jour toute seule (voir lib/autoupdate.js)
import { initApi, api } from './api/index.js';
import { store, refreshMe } from './lib/store.js';
import { renderShell } from './shell/shell.js';
import { loadFeatures } from './lib/features.js';
import { applyPrefs } from './lib/prefs.js';

applyPrefs();

async function boot() {
  const app = document.getElementById('app');
  app.innerHTML = `<div style="min-height:100vh;display:grid;place-items:center"><div class="spinner"></div></div>`;
  await initApi();
  const session = await api.session();
  if (!session) {
    const { mountLogin } = await import('./pages/login.js');
    mountLogin(app, async () => { await Promise.all([refreshMe(), loadFeatures({ celebrate: false })]); renderShell(app); });
    return;
  }
  await Promise.all([refreshMe(), loadFeatures({ celebrate: false })]);
  if (!store.me) { await api.signOut(); location.reload(); return; }
  try { localStorage.setItem('pomel-connu', '1'); } catch {}
  renderShell(app);
}

boot().catch((e) => {
  console.error(e);
  document.getElementById('app').innerHTML = `<div style="min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center;font-family:system-ui;color:#F4EFE6">Pomel n’a pas pu démarrer. Recharge la page.</div>`;
});
