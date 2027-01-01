// Animation d'achat (déc. 2026) : un colis kraft tombe, tremble, s'ouvre, et l'objet sort avec la couleur de sa rareté.
// unbox({ preview, name, rarity, kind, onEquip, equipLabel }) → Promise (résolue à la fermeture)
import { esc } from './dom.js';
import { icon } from './icons.js';
import { zestBurst } from './ui.js';
import { RARITIES } from './rarity.js';

export function unbox({ preview = '', name = '', rarity = 'commun', kind = 'Nouvel objet', mystery = false, onEquip = null, equipLabel = 'Équiper' }) {
  return new Promise((resolve) => {
    const reduce = document.documentElement.dataset.motion === 'reduce';
    const R = RARITIES[rarity] || RARITIES.commun;
    const ov = document.createElement('div');
    ov.className = `unbox r-${rarity} ${reduce ? 'reduce' : ''}`;
    ov.style.setProperty('--rc', R.color);
    ov.innerHTML = `<div class="ub-rays"></div>
      <div class="ub-stage">
        <div class="ub-box ${mystery ? 'mystery' : ''}" aria-hidden="true"><div class="ub-lid"><i></i></div><div class="ub-body"><i></i><span>${mystery ? '?' : 'POMEL'}</span></div></div>
        <div class="ub-item" role="dialog" aria-label="${esc(name)}">
          <span class="rar-tag r-${rarity}">${R.label}</span>
          <div class="ub-preview">${preview}</div>
          <span class="label">${esc(kind)}</span>
          <b class="ub-name">${esc(name)}</b>
          <div class="row" style="justify-content:center;gap:10px">${onEquip ? `<button class="btn btn-primary" data-ub="equip">${icon('check')}${esc(equipLabel)}</button>` : ''}<button class="btn ${onEquip ? 'btn-ghost' : 'btn-primary'}" data-ub="close">Super !</button></div>
        </div>
      </div>`;
    document.body.appendChild(ov);
    const close = () => { ov.classList.add('out'); setTimeout(() => ov.remove(), 260); resolve(); };
    const t0 = reduce ? 0 : 1250; // chute + tremblement, puis ouverture
    setTimeout(() => {
      ov.classList.add('open');
      const r = ov.querySelector('.ub-stage').getBoundingClientRect();
      setTimeout(() => zestBurst(r.left + r.width / 2, r.top + r.height * 0.45, rarity === 'legendaire' ? 60 : rarity === 'epique' ? 42 : 28), reduce ? 0 : 160);
      ov.querySelector('[data-ub="close"]')?.focus({ preventScroll: true });
    }, t0);
    ov.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-ub]');
      if (b?.dataset.ub === 'equip') { b.disabled = true; await onEquip?.(); close(); return; }
      if (b?.dataset.ub === 'close' || (e.target === ov && ov.classList.contains('open'))) close();
    });
    const onKey = (e) => { if (e.key === 'Escape' && ov.classList.contains('open')) { close(); removeEventListener('keydown', onKey); } };
    addEventListener('keydown', onKey);
  });
}
