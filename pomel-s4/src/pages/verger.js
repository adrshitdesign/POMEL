import { icon } from '../lib/icons.js';
import { esc } from '../lib/dom.js';
import { nf } from '../lib/fmt.js';
import { act, store } from '../lib/store.js';
import { api } from '../api/index.js';
import { toast, toastGain, zestBurst } from '../lib/ui.js';
import { segPath } from './login.js';
import { WEEKLY_PRIZES } from '../data/catalog.js';

const UPG = [
  { id: 'autoClicker', name: 'Cueilleur automatique', desc: 'Récolte tout seul, même quand tu n’es pas là. Stock de 1 000.' },
  { id: 'autoSpeed', name: 'Sécateur affûté', desc: 'Une récolte par seconde au lieu de deux.' },
  { id: 'superSpeed', name: 'Échelle double', desc: '2 pépins par récolte automatique.' },
  { id: 'ultraSpeed', name: 'Tracteur', desc: '5 pépins par récolte automatique.' },
  { id: 'stockExt', name: 'Cagette', desc: 'Stock automatique : 2 000.' },
  { id: 'stockExt2', name: 'Palette', desc: 'Stock automatique : 5 000.' },
  { id: 'stockExt3', name: 'Entrepôt', desc: 'Stock automatique : 10 000.' },
  { id: 'secondFruit', name: 'Deuxième arbre', desc: '2 pépins par clic, double récolte auto, +1 000 de stock.' },
];
const REQ = { autoSpeed: 'autoClicker', superSpeed: 'autoSpeed', ultraSpeed: 'superSpeed', stockExt: 'autoClicker', stockExt2: 'stockExt', stockExt3: 'stockExt2', secondFruit: 'autoClicker' };

export default {
  async mount(el) {
    let j = await api.call('jardin_get');
    let pending = 0, local = j.seeds, stock = j.stock, syncing = false;
    el.innerHTML = `<div class="page">
      <div class="page-head"><span class="eyebrow">Le Verger</span><h1 class="h1">Clique, récolte,<br><b>plante ton arbre.</b></h1>
      <p class="lead">Chaque clic sur le pomelo te donne des pépins. Échange-les contre des Pomels (100 pépins = 1 Pomel) ou plante un arbre dans le verger commun pour 10 000 pépins. Lundi, les trois plus gros planteurs de la semaine gagnent ${WEEKLY_PRIZES.map(nf).join(', ')} Pomels.</p></div>
      <section class="split">
        <div class="main card pad-lg" style="align-items:center;text-align:center">
          <span class="label">Tes pépins</span>
          <div class="display tnum" data-seeds style="font-weight:800">${nf(local)}</div>
          <button class="clicker-fruit" data-fruit aria-label="Récolter des pépins"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="98" fill="#F5CF4A"/><circle cx="100" cy="100" r="90" fill="#F6EBD3"/><path d="${segPath(100, 100, 82, 11, 0.045)}" fill="#FF7C86"/><circle cx="100" cy="100" r="8" fill="#F6EBD3"/></svg></button>
          <div class="row" style="justify-content:center"><span class="tag" data-stock></span><button class="btn btn-ghost btn-sm" data-collect>${icon('jar')}Ramasser le stock</button></div>
        </div>
        <div class="side stack">
          <div class="card"><span class="label">Échanger</span>
            <div class="row" style="align-items:flex-end;flex-wrap:nowrap"><label class="field grow"><span>Pomels voulus</span><input class="input" type="number" min="1" data-ex placeholder="50"></label><button class="btn btn-primary" data-exchange>Échanger</button></div>
            <span class="muted xsmall" data-excost>Coût : 0 pépin</span></div>
          <div class="card"><span class="label">Améliorations</span><div class="stack" data-upg style="--gap:10px"></div></div>
        </div>
      </section>
      <section class="section">
        <div class="row-between"><span class="eyebrow">Le verger commun</span><span class="muted small">Clique dans le verger pour planter (10 000 pépins)</span></div>
        <div class="orchard" data-orchard role="button" tabindex="0" aria-label="Planter un arbre dans le verger"></div>
        <ol class="list" data-lb></ol>
      </section>
    </div>`;
    const $ = (s) => el.querySelector(s);
    const drawStats = () => {
      $('[data-seeds]').textContent = nf(Math.floor(local));
      $('[data-stock]').textContent = j.rate ? `Stock auto : ${nf(Math.floor(stock))} / ${nf(j.stock_max)}` : 'Pas de cueilleur automatique';
      $('[data-collect]').disabled = stock < 1;
      $('[data-upg]').innerHTML = UPG.map((u) => {
        const owned = j.upgrades[u.id], locked = REQ[u.id] && !j.upgrades[REQ[u.id]], cost = j.costs[u.id];
        return `<div class="upg"><span class="grow"><b class="small">${u.name}</b><span class="muted xsmall">${u.desc}</span></span>${owned ? `<span class="leaf">${icon('check')}</span>` : `<button class="btn ${locked ? 'btn-quiet' : 'btn-ghost'} btn-sm" data-buy="${u.id}" ${locked || local < cost ? 'disabled' : ''}>${locked ? icon('lock') : nf(cost)}</button>`}</div>`;
      }).join('');
      const want = +$('[data-ex]').value || 0;
      $('[data-excost]').textContent = `Coût : ${nf(want * 100)} pépins`;
    };
    const sync = async (extra = {}) => {
      if (syncing) return; syncing = true;
      const gained = pending; pending = 0;
      try { j = await api.call('jardin_sync', { gained, ...extra }); local = j.seeds + pending; stock = j.stock; } catch { pending += gained; }
      syncing = false; drawStats();
    };
    $('[data-fruit]').addEventListener('click', (e) => {
      const g = j.upgrades.secondFruit ? 2 : 1;
      pending += g; local += g;
      const f = document.createElement('span'); f.className = 'seed-float'; f.textContent = `+${g}`;
      f.style.left = (e.clientX || innerWidth / 2) - 10 + 'px'; f.style.top = (e.clientY || innerHeight / 2) - 20 + 'px';
      document.body.appendChild(f); setTimeout(() => f.remove(), 850);
      $('[data-seeds]').textContent = nf(Math.floor(local));
    });
    $('[data-collect]').addEventListener('click', async () => { const before = local; await sync({ collected: true }); toast(`+${nf(Math.floor(local - before))} pépins ramassés.`, { ico: 'sprout' }); });
    $('[data-ex]').addEventListener('input', drawStats);
    $('[data-exchange]').addEventListener('click', async () => {
      const p = +$('[data-ex]').value || 0; if (p < 1) return;
      await sync();
      const r = await act('jardin_exchange', { pomels: p }).catch(() => null);
      if (r) { j = r; local = r.seeds; toastGain(p, 'Verger'); $('[data-ex]').value = ''; drawStats(); }
    });
    $('[data-upg]').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-buy]'); if (!b) return;
      await sync();
      const r = await act('jardin_upgrade', { id: b.dataset.buy }, { refresh: false }).catch(() => null);
      if (r) { j = r; local = r.seeds; stock = r.stock; toast('Amélioration achetée.', { ico: 'sprout' }); drawStats(); }
    });

    const drawOrchard = (o) => {
      const trees = o.trees.slice().sort((a, b) => a.y - b.y);
      $('[data-orchard]').innerHTML = `<svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><radialGradient id="og" cx="50%" cy="0%" r="90%"><stop offset="0" stop-color="#1E3A28"/><stop offset="1" stop-color="#0D1712"/></radialGradient></defs>
        <rect width="600" height="400" fill="url(#og)"/>
        ${Array.from({ length: 7 }, (_, i) => `<path d="M0 ${120 + i * 45} Q300 ${100 + i * 45} 600 ${120 + i * 45}" stroke="rgba(134,209,154,.06)" fill="none"/>`).join('')}
        ${trees.map((t) => tree(t)).join('')}</svg>`;
      const counts = {};
      o.trees.forEach((t) => (counts[t.author || '?'] = (counts[t.author || '?'] || 0) + 1));
      $('[data-lb]').innerHTML = Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([n, c], i) => `<li><span class="rank r${i + 1}">${i + 1}</span><span class="li-main"><b>${esc(n)}</b></span><b class="tnum">${c} arbre${c > 1 ? 's' : ''}</b></li>`).join('') || '<li class="muted">Personne n’a encore planté cette semaine.</li>';
    };
    const plant = async (x, y) => {
      await sync();
      if (local < 10000) { toast('Il te faut 10 000 pépins pour planter un arbre.', { kind: 'err', ico: 'sprout' }); return; }
      const r = await act('orchard_plant', { x, y }, { refresh: false }).catch(() => null);
      if (r) { drawOrchard(r); j = await api.call('jardin_get'); local = j.seeds; drawStats(); zestBurst(); toast('Arbre planté.', { ico: 'sprout' }); }
    };
    $('[data-orchard]').addEventListener('click', (e) => { const r = e.currentTarget.getBoundingClientRect(); plant((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); });
    $('[data-orchard]').addEventListener('keydown', (e) => { if (e.key === 'Enter') plant(Math.random(), Math.random()); });
    drawOrchard(await api.call('orchard_get'));
    drawStats();

    const tick = setInterval(() => { if (j.rate) { stock = Math.min(j.stock_max, stock + j.rate / (j.interval / 1000)); drawStats(); } }, 1000);
    const syncT = setInterval(() => { if (pending) sync(); }, 4000);
    return () => { clearInterval(tick); clearInterval(syncT); if (pending) api.call('jardin_sync', { gained: pending }).catch(() => {}); };
  },
};

function tree(t) {
  let s = t.seed || 1; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const x = 30 + t.x * 540, y = 60 + t.y * 320, h = 26 + R() * 18, w = 18 + R() * 12;
  const fruits = Array.from({ length: 3 + Math.floor(R() * 3) }, () => `<circle cx="${x + (R() - 0.5) * w * 1.4}" cy="${y - h - (R() - 0.2) * w}" r="${3 + R() * 2}" fill="#F5CF4A"/>`).join('');
  const green = ['#2F6B3E', '#3B7D48', '#2A5E37'][Math.floor(R() * 3)];
  return `<g><ellipse cx="${x}" cy="${y + 2}" rx="${w * 0.9}" ry="5" fill="rgba(0,0,0,.35)"/><rect x="${x - 2.5}" y="${y - h * 0.6}" width="5" height="${h * 0.6}" rx="2" fill="#6B4B2E"/>
    <circle cx="${x}" cy="${y - h}" r="${w}" fill="${green}"/><circle cx="${x - w * 0.5}" cy="${y - h + 5}" r="${w * 0.7}" fill="${green}"/><circle cx="${x + w * 0.5}" cy="${y - h + 4}" r="${w * 0.72}" fill="${green}"/>${fruits}</g>`;
}
