// Ouverture d'un booster : le sachet tombe, se déchire, les cartes en sortent, puis se retournent une à une.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const TINT = { 'Commune': '#c9ced6', 'Peu commune': '#58d07a', 'Rare': '#4aa3ff', 'Épique': '#b06bff', 'Légendaire': '#f7cd52' };
const calm = () => document.documentElement.dataset.motion === 'reduce'; // réglage du site (ou de l'appareil)

// Gerbe d'étincelles et de confettis au centre d'un élément
export function burst(host, at, { n = 18, colors = ['#f7cd52'], far = 130 } = {}) {
  if (calm() || !at) return;
  const a = at.getBoundingClientRect(), h = host.getBoundingClientRect(), box = document.createElement('div');
  box.className = 'burst'; box.style.left = `${a.left - h.left + a.width / 2}px`; box.style.top = `${a.top - h.top + a.height / 2}px`;
  for (let k = 0; k < n; k++) {
    const s = document.createElement('i'), ang = (k / n) * Math.PI * 2 + Math.random() * 0.5, d = far * (0.5 + Math.random() * 0.7);
    s.style.cssText = `--x:${Math.cos(ang) * d}px;--y:${Math.sin(ang) * d}px;--r:${Math.random() * 540 - 270}deg;--t:${600 + Math.random() * 500}ms;background:${colors[k % colors.length]}`;
    if (k % 3 === 0) s.className = 'star';
    box.appendChild(s);
  }
  host.appendChild(box); setTimeout(() => box.remove(), 1200);
}

export function openPack(root, pack, { base, cardHTML, names, index = 1, total = 1, sfx = () => {}, onZoom = () => {} }) {
  return new Promise((resolve) => {
    const ov = document.createElement('div'); ov.className = 'opening'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Ouverture du booster');
    ov.innerHTML = `<div class="op-rays"></div><div class="op-stage">
      ${total > 1 ? `<div class="plate dark op-num">Booster ${index} sur ${total}</div>` : ''}
      <button class="op-pack" aria-label="Déchirer le booster"><span class="op-tilt"><span class="op-body"></span><span class="op-top"></span><span class="op-shine"></span></span></button>
      <div class="op-hint">Touche le booster pour le déchirer</div></div>`;
    ov.style.setProperty('--pack', `url("${base}booster.webp")`);
    root.appendChild(ov);
    const packEl = ov.querySelector('.op-pack');
    packEl.addEventListener('pointermove', (e) => {
      const b = packEl.getBoundingClientRect();
      packEl.style.setProperty('--ry', `${((e.clientX - b.left) / b.width - 0.5) * 26}deg`); packEl.style.setProperty('--rx', `${(0.5 - (e.clientY - b.top) / b.height) * 18}deg`);
    });
    packEl.addEventListener('pointerleave', () => { packEl.style.setProperty('--ry', '0deg'); packEl.style.setProperty('--rx', '0deg'); });
    packEl.focus({ preventScroll: true });
    packEl.addEventListener('click', async () => {
      ov.querySelector('.op-hint').textContent = '\u00a0';
      packEl.classList.add('shake'); sfx('click'); await wait(420);
      packEl.classList.add('torn'); ov.classList.add('flash'); setTimeout(() => ov.classList.remove('flash'), 620); sfx('pop');
      burst(ov, packEl, { n: 30, colors: ['#f7cd52', '#fff2b3', '#ff7c86', '#b06bff'], far: 210 });
      await wait(560); reveal();
    }, { once: true });

    function reveal() {
      const more = index < total;
      ov.querySelector('.op-stage').innerHTML = `
        ${total > 1 ? `<div class="plate dark op-num">Booster ${index} sur ${total}</div>` : ''}
        <div class="reveal">${pack.map((d, k) => `<button class="flip" data-k="${k}" style="--tint:${TINT[d.rarete]};--d:${k * 90}ms" aria-label="Carte ${k + 1}, face cachée"><span class="inner">
          <span class="face back"><span class="card"><img src="${base}cartes/_dos.webp" alt=""></span></span>
          <span class="face front">${cardHTML(d.id, { holo: d.holo })}</span></span></button>`).join('')}</div>
        <div class="op-hint">Touche les cartes pour les retourner</div>
        <div class="row center"><button class="btn" data-all>Tout retourner</button><button class="btn primary" data-done hidden>${more ? 'Booster suivant' : 'Continuer'}</button>${more ? '<button class="btn" data-skip>Tout voir d’un coup</button>' : ''}</div>`;
      const flips = [...ov.querySelectorAll('.flip')], done = ov.querySelector('[data-done]'), all = ov.querySelector('[data-all]');
      // chaque carte part du centre du sachet
      const c = ov.querySelector('.reveal').getBoundingClientRect();
      flips.forEach((f) => { const b = f.getBoundingClientRect(); f.style.setProperty('--fx', `${c.left + c.width / 2 - b.left - b.width / 2}px`); f.style.setProperty('--fy', `${c.top + c.height / 2 - b.top - b.height / 2}px`); f.classList.add('deal'); });
      sfx('click');
      let queue = Promise.resolve();
      const turn = async (f) => {
        if (f.classList.contains('on')) return;
        const d = pack[+f.dataset.k], big = d.rarete === 'Légendaire';
        f.classList.add('on'); f.setAttribute('aria-label', names(d.id));
        if (d.rarete === 'Épique' || big) { f.classList.add('slow'); await wait(620); }
        else await wait(230);
        f.classList.add('lit'); sfx(big ? 'win' : d.rarete === 'Épique' || d.rarete === 'Rare' ? 'coin' : 'pop');
        const tint = TINT[d.rarete];
        if (d.rarete !== 'Commune') burst(ov, f, { n: { 'Peu commune': 10, 'Rare': 18, 'Épique': 28, 'Légendaire': 44 }[d.rarete], colors: [tint, '#fff'], far: big ? 260 : 130 });
        await wait(260);
        if (d.isNew) f.insertAdjacentHTML('beforeend', '<span class="stamp">Nouvelle</span>');
        if (big) await legend(d);
        if (flips.every((x) => x.classList.contains('on'))) { done.hidden = false; all.hidden = true; ov.querySelector('.op-hint').textContent = 'Touche une carte pour la voir en grand'; }
      };
      const legend = (d) => new Promise((ok) => {
        const l = document.createElement('div'); l.className = 'op-legend';
        l.innerHTML = `<div class="op-rays gold"></div><div class="op-lcard">${cardHTML(d.id, { holo: d.holo })}</div><div class="plate gold">Légendaire !</div>`;
        ov.appendChild(l); burst(ov, l, { n: 60, colors: ['#f7cd52', '#fff2b3', '#ff7c86', '#ffffff'], far: 340 });
        let over = false; const end = () => { if (over) return; over = true; l.remove(); ok(); };
        l.addEventListener('click', end); setTimeout(end, 3200);
      });
      flips.forEach((f) => f.addEventListener('click', () => { if (f.classList.contains('on')) onZoom(pack[+f.dataset.k].id); else turn(f); }));
      all.addEventListener('click', () => { all.disabled = true; for (const f of flips) queue = queue.then(() => turn(f)); });
      const end = (r) => { ov.classList.add('bye'); setTimeout(() => ov.remove(), 180); resolve(r); };
      done.addEventListener('click', () => end('next'));
      ov.querySelector('[data-skip]')?.addEventListener('click', () => end('skip'));
    }
  });
}

// Le reste d'un coffret, tout d'un coup
export function recap(root, packs, { cardHTML, onZoom = () => {} }) {
  return new Promise((resolve) => {
    const order = ['Légendaire', 'Épique', 'Rare', 'Peu commune', 'Commune'], list = packs.flat().sort((a, b) => order.indexOf(a.rarete) - order.indexOf(b.rarete));
    const ov = document.createElement('div'); ov.className = 'opening scroll';
    ov.innerHTML = `<div class="op-stage"><div class="plate op-num">${list.length} cartes</div><div class="cardgrid op-recap">${list.map((d, k) => `<div class="pop" style="--d:${Math.min(k * 45, 900)}ms;--tint:${TINT[d.rarete]}">${cardHTML(d.id, { holo: d.holo, isNew: d.isNew })}</div>`).join('')}</div>
      <button class="btn primary" data-done>Continuer</button></div>`;
    root.appendChild(ov);
    ov.addEventListener('click', (e) => { const c = e.target.closest('[data-card]'); if (c) onZoom(c.dataset.card); if (e.target.closest('[data-done]')) { ov.remove(); resolve(); } });
  });
}
